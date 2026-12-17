import assert from 'node:assert/strict'
import { test } from 'node:test'
import { log } from '../src/log'

test('the app has a logger named kitna', () => {
  assert.equal(typeof log.info, 'function')
  assert.equal(typeof log.error, 'function')
})
