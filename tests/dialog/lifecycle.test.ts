// @rstest-environment happy-dom

import { afterEach, expect, test } from '@rstest/core'
import { createTestClient } from '../support/mfa-client'
import { createMockMfaAdapter } from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterVerifyCode,
  findButton,
  startVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
})

test('TC-034 creates and removes a Dialog after successful verification', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startVerifyFlow(client)

  expect(document.body.contains(dialog)).toBe(true)
  expect(dialog.shadowRoot?.querySelector('.totp-overlay')).toBeTruthy()

  await enterVerifyCode(dialog, '123456')
  await result

  expect(document.querySelector('mfa-verify')).toBeNull()
})

test('TC-035 keeps the Dialog open on Escape', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await startVerifyFlow(client)

  window.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
  }))
  await Promise.resolve()

  expect(document.body.contains(dialog)).toBe(true)
})

test('TC-036 keeps the Dialog open on overlay clicks', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await startVerifyFlow(client)
  const overlay = dialog.shadowRoot?.querySelector('.totp-overlay')

  overlay?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await Promise.resolve()

  expect(document.body.contains(dialog)).toBe(true)
})

test('TC-037 settles only once when close is triggered repeatedly', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startVerifyFlow(client)
  const cancel = findButton(dialog, '返回登录')

  cancel?.click()
  cancel?.click()
  const outcome = await result

  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'cancelled' },
  })
  expect(document.querySelector('mfa-verify')).toBeNull()
})

test('TC-038 handles closing while a verification request is pending', async () => {
  const verification = createDeferred<void>()
  const client = createTestClient(createMockMfaAdapter({
    verifyTOTP: () => verification.promise,
  }))
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  findButton(dialog, '返回登录')?.click()
  verification.resolve()

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'cancelled' },
  })
  expect(document.querySelector('mfa-verify')).toBeNull()
})

test('TC-039 tolerates a transient Dialog detach during opening', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startVerifyFlow(client)

  dialog.remove()
  document.body.append(dialog)
  await Promise.resolve()

  expect(document.body.contains(dialog)).toBe(true)
  expect(await Promise.race([
    result,
    Promise.resolve('pending'),
  ])).toBe('pending')

  findButton(dialog, '返回登录')?.click()
  await expect(result).resolves.toMatchObject({
    status: 'fulfilled',
    value: { status: 'cancelled' },
  })
})

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve
  })
  return { promise, resolve }
}
