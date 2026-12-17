const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { buckets, chart, credentials, fetchUsage, main } = require('./bwg-stats')

const sample = timestamp => ({ timestamp, network_in_bytes: 2, network_out_bytes: 3 })

test('rolling windows include the start, exclude the end, and skip gaps', () => {
  for (const days of [1, 7, 30]) {
    const step = days === 1 ? 3600 : 86400
    const end = days * 86400
    const data = [end, step * 2, -1, step - 1, 0].map(sample)
    assert.deepEqual(buckets(data, days, end), [
      { start: 0, bytes: 10 },
      { start: step * 2, bytes: 5 }
    ])
    assert.match(chart(data, days, end), /Total: 15 B$/)
    assert.match(chart([], days, end), /No traffic samples/)
  }
})

test('only prefixed keys work and the environment overrides each local key', t => {
  const cwd = process.cwd()
  const dir = fs.mkdtempSync(join(tmpdir(), 'bwg-test-'))
  t.after(() => {
    process.chdir(cwd)
    fs.rmSync(dir, { recursive: true })
  })
  process.chdir(dir)
  fs.writeFileSync('.env', 'VEID=old\nAPI_KEY=old')
  assert.throws(() => credentials({}), /BWG_VEID/)
  fs.writeFileSync('.env', 'BWG_VEID=123\nBWG_API_KEY="test=key"')
  assert.deepEqual(credentials({ BWG_VEID: '456' }), { veid: '456', api_key: 'test=key' })
})

test('all flag pairs and default select the requested window', async t => {
  t.mock.method(global, 'fetch', async () => Response.json({ error: 0, data: [] }))
  const log = t.mock.method(console, 'log', () => {})
  const original = process.env
  process.env = { ...original, BWG_VEID: '123', BWG_API_KEY: 'fake' }
  t.after(() => { process.env = original })
  for (const [flags, period] of [[['-d', '--day'], '24 hours'], [['', '-w', '--week'], '7 days'], [['-m', '--month'], '30 days']]) {
    for (const flag of flags) {
      const before = log.mock.callCount()
      await main(flag ? [flag] : [])
      assert.equal(log.mock.callCount(), before + 1)
      assert.ok(log.mock.calls[before].arguments[0].includes(period))
    }
  }
  await assert.rejects(main(['-w', '-m']), /Usage/)
  await assert.rejects(main(['daily']), /Usage/)
})

test('network and API error messages omit secrets', async t => {
  const auth = { veid: '123', api_key: 'private-key' }
  const mock = t.mock.method(global, 'fetch', async url => { throw new Error(url) })
  const checkError = expected => error => {
    assert.ok(!error.message.includes(auth.veid))
    assert.ok(!error.message.includes(auth.api_key))
    assert.equal(error.message, expected)
    return true
  }
  await assert.rejects(fetchUsage(auth), checkError('Could not reach BandwagonHost. Check your connection.'))
  mock.mock.mockImplementation(async () => Response.json({ error: 1, message: `${auth.veid} ${auth.api_key}` }))
  await assert.rejects(fetchUsage(auth), checkError('BandwagonHost request failed. Check your credentials and API access.'))
})
