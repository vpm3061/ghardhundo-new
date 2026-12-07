import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

function key(purpose: string) {
  const secret = process.env.LINKEDIN_CLIENT_SECRET?.trim()
  if (!secret) throw new Error('LinkedIn app is not configured')
  return createHmac('sha256', secret).update(`orenzaa-linkedin-v1:${purpose}`).digest()
}
export function workerKey() { return key('worker').toString('hex') }
export function jobSignature(id: string) { return createHmac('sha256', workerKey()).update(id).digest('hex') }
export function equalSecret(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
export function seal(text: string) {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key('token'), iv)
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url')
}
export function unseal(value: string) {
  const raw = Buffer.from(value, 'base64url')
  const decipher = createDecipheriv('aes-256-gcm', key('token'), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}
