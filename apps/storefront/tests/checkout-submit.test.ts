// Review Focus #5: a slow network plus an impatient click must not place two orders or create a second cart.
// The guard is the page's own state machine, extracted so it can be tested without a browser.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSubmitGuard } from '../src/features/checkout/submit-guard'

test('a second click while the first is in flight is ignored', async () => {
  let calls = 0
  let release: () => void = () => undefined
  const guard = createSubmitGuard()
  const run = () =>
    guard.run(async () => {
      calls += 1
      await new Promise<void>((resolve) => {
        release = resolve
      })
    })

  const first = run()
  const second = run()
  assert.equal(calls, 1)
  release()
  await Promise.all([first, second])
  assert.equal(guard.pending, false)
})

test('after a failure the button works again', async () => {
  const guard = createSubmitGuard()
  await assert.rejects(
    guard.run(async () => {
      throw new Error('network')
    }),
  )
  assert.equal(guard.pending, false)
  let ran = false
  await guard.run(async () => {
    ran = true
  })
  assert.equal(ran, true)
})

test('the pending flag is observable, so the button can show progress', async () => {
  const guard = createSubmitGuard()
  let release: () => void = () => undefined
  const run = guard.run(
    () =>
      new Promise<void>((resolve) => {
        release = resolve
      }),
  )
  assert.equal(guard.pending, true)
  release()
  await run
  assert.equal(guard.pending, false)
})
