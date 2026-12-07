import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

// Exercise the real publisher with fake network/database boundaries; never post externally.
function harness({ photo = 'https://ganpatilucknow.com/images/about.webp', expired = false, postFailure = '', claim = true } = {}) {
  const calls = [], transitions = []
  const p = { id: 'property-1', title: 'Test shop', price_min: 12200000, super_area: 635, locality: 'Gomti Nagar', city: 'Lucknow', is_active: true, media_review_status: 'approved', photos: [photo], owner_contact: 'PRIVATE-NUMBER' }
  const fakeDb = { rpc: async (_name, args) => {
    transitions.push(args)
    if (args.p_action === 'claim') return { data: claim ? { property: p, author: 'urn:li:person:test', token: 'encrypted', expires_at: expired ? '2000-01-01' : '2099-01-01' } : null }
    return { data: true }
  } }
  const fetchMock = async (url, init = {}) => {
    const href = String(url); calls.push({ href, ...init })
    if (href.includes('registerUpload')) return Response.json({ value: { asset: 'urn:li:digitalmediaAsset:test', uploadMechanism: { 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': { uploadUrl: 'https://api.linkedin.com/mediaUpload/test' } } } })
    if (href.includes('/mediaUpload/')) return new Response(null, { status: 201 })
    if (href.includes('/ugcPosts')) {
      if (postFailure === 'timeout') throw new Error('Timeout')
      if (postFailure === 'rejected') return new Response(null, { status: 403 })
      return new Response(null, { status: 201, headers: { 'x-restli-id': 'urn:li:share:123' } })
    }
    return new Response(new Uint8Array([1,2,3]), { headers: { 'content-type': 'image/webp' } })
  }
  const sharp = () => ({ rotate() { return this }, resize() { return this }, jpeg() { return this }, toBuffer: async () => Buffer.from('jpeg') })
  const module = { exports: {} }
  const source = ts.transpileModule(readFileSync(new URL('../lib/linkedin.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const context = { module, exports: module.exports, Buffer, URL, AbortSignal, fetch: fetchMock, process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test' } }, require: name => {
    if (name === 'sharp') return sharp
    if (name.includes('linkedin-crypto')) return { unseal: () => 'test-token', workerKey: () => 'test-worker' }
    if (name.includes('supabase')) return { createClient: () => fakeDb }
    throw new Error(`Unexpected import ${name}`)
  } }
  vm.runInNewContext(source, context)
  return { publisher: module.exports, calls, transitions }
}
test('image is uploaded before a public photo post; caption excludes private contacts', async () => {
  const h = harness(); await h.publisher.publishJob('job-1')
  const post = h.calls.find(c => c.href.endsWith('/ugcPosts'))
  const body = JSON.parse(post.body)
  assert.equal(body.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory, 'IMAGE')
  assert.match(body.specificContent['com.linkedin.ugc.ShareContent'].shareCommentary.text, /1,22,00,000/)
  assert.ok(!post.body.includes('PRIVATE-NUMBER'))
  assert.equal(h.transitions.at(-1).p_data.state, 'posted')
  assert.equal(h.calls.find(c => c.href.includes('/mediaUpload/')).method, 'PUT')
})
test('private photo hosts and expired tokens cannot produce posts', async () => {
  for (const settings of [{ photo: 'http://127.0.0.1/private' }, { expired: true }]) {
    const h = harness(settings); await h.publisher.publishJob('job-1')
    assert.equal(h.calls.length, 0)
    assert.equal(h.transitions.at(-1).p_data.state, 'failed')
  }
})
test('network ambiguity is not automatically retried; rejection is reported', async () => {
  for (const [postFailure, state] of [['timeout','unknown'], ['rejected','failed']]) {
    const h = harness({ postFailure }); await h.publisher.publishJob('job-1')
    assert.equal(h.transitions.at(-1).p_data.state, state)
    assert.equal(h.calls.filter(c => c.href.endsWith('/ugcPosts')).length, 1)
  }
})
test('already claimed jobs do not send network requests', async () => {
  const h = harness({ claim: false }); await h.publisher.publishJob('job-1')
  assert.equal(h.calls.length, 0)
})
