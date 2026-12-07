import { createClient } from '@/lib/supabase/server'
import { createClient as createSupabase } from '@supabase/supabase-js'
import { unseal, workerKey } from './linkedin-crypto'
import sharp from 'sharp'

export const LINKEDIN_ORIGIN = 'https://orenzaa.com'
export const LINKEDIN_CALLBACK = `${LINKEDIN_ORIGIN}/api/linkedin/callback`
export async function linkedinAdmin() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user || !user.email_confirmed_at || user.email !== 'tellitorg1@gmail.com') throw new Error('Unauthorized')
  return { db, user }
}
export function sameOrigin(request: Request) {
  return request.headers.get('origin') === new URL(request.url).origin
}
export async function adminAction(action: string, data: Record<string, unknown> = {}) {
  const { db } = await linkedinAdmin()
  const result = await db.rpc('linkedin_admin', { p_action: action, p_data: data })
  if (result.error) throw new Error('LinkedIn settings could not be saved. Please retry.')
  return result.data
}
function workerDb() {
  return createSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
}
async function workerAction(action: string, id: string, data: Record<string, unknown> = {}) {
  const { data: result, error } = await workerDb().rpc('linkedin_worker', { p_key: workerKey(), p_action: action, p_id: id, p_data: data })
  if (error) throw new Error('Posting queue unavailable')
  return result
}
export function caption(p: Record<string, any>) {
  const amount = p.listing_intent === 'rent' ? p.monthly_rent : p.price_min
  const price = amount ? `₹${Number(amount).toLocaleString('en-IN')}${p.listing_intent === 'rent' ? '/month' : ' onwards*'}` : 'Price on enquiry'
  const area = p.super_area || p.carpet_area
  return [String(p.title).slice(0, 220), [price, area ? `${area} sq.ft.` : ''].filter(Boolean).join(' | '), [p.locality || p.sector, p.city].filter(Boolean).join(', '), p.bestForBadge, p.rera_number ? `Project RERA: ${p.rera_number}` : '', `Details & site visit: ${LINKEDIN_ORIGIN}/property/${p.id}`, '*Confirm current price, availability and additional charges with the seller.', '#Orenzaa #RealEstate #Property'].filter(Boolean).join('\n\n').slice(0, 2900)
}
async function imageBytes(source: string) {
  const url = new URL(source, LINKEDIN_ORIGIN)
  const storageHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname
  // Only trusted public asset hosts; no redirects to arbitrary/internal addresses.
  if (url.protocol !== 'https:' || url.port || url.username || url.password || ![storageHost, 'orenzaa.com', 'www.orenzaa.com', 'ganpatilucknow.com', 'www.ganpatilucknow.com'].includes(url.hostname)) throw new Error('Upload the listing photo to Orenzaa before sharing.')
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/') || !response.body) throw new Error('Listing photo could not be loaded.')
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 10 * 1024 * 1024) { await reader.cancel(); throw new Error('Photo exceeds 10 MB. Please use a smaller image.') }
    chunks.push(value)
  }
  return sharp(Buffer.concat(chunks), { limitInputPixels: 40000000 }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer()
}
export async function publishJob(id: string) {
  const job = await workerAction('claim', id)
  if (!job) return
  let submitted = false
  try {
    const p = job.property
    if (!p?.is_active || p.media_review_status !== 'approved') throw new Error('Listing is hidden or its media is not approved.')
    if (!p.photos?.[0]) throw new Error('Add a listing photo before sharing.')
    if (new Date(job.expires_at).getTime() <= Date.now()) throw new Error('LinkedIn connection expired. Reconnect your account.')
    const token = unseal(job.token)
    const headers = { Authorization: `Bearer ${token}`, 'X-Restli-Protocol-Version': '2.0.0', 'Content-Type': 'application/json' }
    const bytes = await imageBytes(p.photos[0])
    const registered = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', { method: 'POST', headers, signal: AbortSignal.timeout(15000), body: JSON.stringify({ registerUploadRequest: { recipes: ['urn:li:digitalmediaRecipe:feedshare-image'], owner: job.author, serviceRelationships: [{ relationshipType: 'OWNER', identifier: 'urn:li:userGeneratedContent' }], supportedUploadMechanism: ['SYNCHRONOUS_UPLOAD'] } }) })
    if (!registered.ok) throw new Error(`LinkedIn image permission failed (${registered.status}). Reconnect or check app permissions.`)
    const asset = (await registered.json()).value
    const uploadUrl = new URL(asset.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl)
    if (uploadUrl.protocol !== 'https:' || !(['linkedin.com', 'licdn.com'].some(host => uploadUrl.hostname === host || uploadUrl.hostname.endsWith(`.${host}`)))) throw new Error('Invalid LinkedIn upload destination')
    const uploaded = await fetch(uploadUrl, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' }, body: new Uint8Array(bytes), redirect: 'error', signal: AbortSignal.timeout(20000) })
    if (!uploaded.ok) throw new Error('LinkedIn image upload failed. Try sharing again.')
    // Recheck connection and visibility immediately before the irreversible API call.
    const allowed = await workerAction('submitting', id)
    if (!allowed) throw new Error('Posting stopped: connection or listing changed.')
    submitted = true
    const post = await fetch('https://api.linkedin.com/v2/ugcPosts', { method: 'POST', headers, signal: AbortSignal.timeout(20000), body: JSON.stringify({ author: job.author, lifecycleState: 'PUBLISHED', specificContent: { 'com.linkedin.ugc.ShareContent': { shareCommentary: { text: caption(p) }, shareMediaCategory: 'IMAGE', media: [{ status: 'READY', media: asset.asset, title: { text: String(p.title).slice(0, 200) } }] } }, visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' } }) })
    if (!post.ok) {
      submitted = false
      throw new Error(`LinkedIn rejected the post (${post.status}). Check permissions or rate limits before sharing again.`)
    }
    const postId = post.headers.get('x-restli-id') || (await post.json().catch(() => ({}))).id
    await workerAction('finish', id, { state: 'posted', post_id: postId || null })
  } catch (error) {
    const message = submitted ? 'Outcome unknown. Check LinkedIn before posting again to avoid duplicates.' : (error instanceof Error ? error.message : 'Posting failed')
    await workerAction('finish', id, { state: submitted ? 'unknown' : 'failed', error: message.slice(0, 250) })
  }
}
