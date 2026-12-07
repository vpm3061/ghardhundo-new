import assert from 'node:assert/strict'
const origin = process.env.BASE_URL || 'https://orenzaa.com'
const status = await fetch(`${origin}/api/linkedin/manage`)
assert.equal(status.status, 401, 'Anonymous management must be blocked')
const csrf = await fetch(`${origin}/api/linkedin/manage`, { method: 'POST', headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' }, body: '{"action":"disconnect"}' })
assert.equal(csrf.status, 403, 'Cross-origin mutations must be blocked')
const worker = await fetch(`${origin}/api/linkedin/worker`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"id":"00000000-0000-0000-0000-000000000000"}' })
assert.equal(worker.status, 401, 'Unsigned jobs must be blocked')
const callback = await fetch(`${origin}/api/linkedin/callback?state=invalid&code=invalid`, { redirect: 'manual' })
assert.match(callback.headers.get('location'), /connection_failed/, 'Invalid OAuth callback must fail closed')
assert.ok(!callback.headers.get('location').includes('code='))
console.log('PASS: anonymous access, CSRF, unsigned worker requests and invalid OAuth callback blocked')
