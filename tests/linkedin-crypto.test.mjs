import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seal, unseal, equalSecret, workerKey, jobSignature } from '../lib/linkedin-crypto.ts'

process.env.LINKEDIN_CLIENT_SECRET = 'unit-test-only-not-a-real-secret'
test('webhook signatures are job-specific and do not expose the worker credential', () => {
  assert.notEqual(jobSignature('job-a'), workerKey())
  assert.notEqual(jobSignature('job-a'), jobSignature('job-b'))
  assert.equal(jobSignature('job-a'), jobSignature('job-a'))
})
test('tokens roundtrip but are randomized and authenticated', () => {
  const first = seal('test-access-token'), second = seal('test-access-token')
  assert.notEqual(first, second)
  assert.equal(unseal(first), 'test-access-token')
  const tampered = Buffer.from(first, 'base64url'); tampered[30] ^= 1
  assert.throws(() => unseal(tampered.toString('base64url')))
  assert.throws(() => unseal('bad'))
})
test('worker credential is domain separated and rejects missing or wrong secrets', () => {
  assert.equal(workerKey().length, 64)
  assert.equal(equalSecret(workerKey(), workerKey()), true)
  assert.equal(equalSecret('', workerKey()), false)
  assert.equal(equalSecret('x'.repeat(64), workerKey()), false)
  const saved = process.env.LINKEDIN_CLIENT_SECRET
  delete process.env.LINKEDIN_CLIENT_SECRET
  assert.throws(() => seal('token'))
  process.env.LINKEDIN_CLIENT_SECRET = saved
})
