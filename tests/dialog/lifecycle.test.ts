// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import { createTestClient } from '../support/mfa-client'
import { createMockMfaAdapter } from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterEnrollmentCode,
  enterVerifyCode,
  findButton,
  startEnrollmentFlow,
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

test('TC-038 lets a successful verification win over a cancellation during the request', async () => {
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
    value: { status: 'success' },
  })
  expect(document.querySelector('mfa-verify')).toBeNull()
})

test('TC-038 reports cancelled when the user closes during a request that fails', async () => {
  const verification = createDeferred<void>()
  const client = createTestClient(createMockMfaAdapter({
    verifyTOTP: () => verification.promise,
  }))
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  findButton(dialog, '返回登录')?.click()
  verification.reject(new Error('invalid code'))

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'cancelled' },
  })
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

test('TC-041 returns success when the Dialog is detached while verification succeeds', async () => {
  const verification = createDeferred<void>()
  const client = createTestClient(createMockMfaAdapter({
    verifyTOTP: () => verification.promise,
  }))
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  dialog.remove()
  await flushMicrotasks()
  verification.resolve()

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
})

test('TC-041 returns detached when the Dialog is removed while verification fails', async () => {
  const verification = createDeferred<void>()
  const client = createTestClient(createMockMfaAdapter({
    verifyTOTP: () => verification.promise,
  }))
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  dialog.remove()
  await flushMicrotasks()
  verification.reject(new Error('invalid code'))

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'detached' },
  })
})

test('TC-041 returns detached instead of cancelled when an idle Dialog is removed', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startVerifyFlow(client)

  dialog.remove()
  const outcome = await result

  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'detached' },
  })
})

test('TC-041 returns success when enrollment is detached while activation succeeds', async () => {
  const activation = createDeferred<{ recoveryCodes?: string[] }>()
  const client = createTestClient(createMockMfaAdapter({
    activate: () => activation.promise,
  }))
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  dialog.remove()
  await flushMicrotasks()
  activation.resolve({})

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
})

test('TC-041 returns detached when enrollment is removed while activation fails', async () => {
  const activation = createDeferred<{ recoveryCodes?: string[] }>()
  const client = createTestClient(createMockMfaAdapter({
    activate: () => activation.promise,
  }))
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  dialog.remove()
  await flushMicrotasks()
  activation.reject(new Error('invalid code'))

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'detached' },
  })
})

test('TC-041 never reports cancelled for a detached enrollment with recovery codes', async () => {
  const activation = createDeferred<{ recoveryCodes?: string[] }>()
  const client = createTestClient(createMockMfaAdapter({
    activate: () => activation.promise,
  }), { recoveryCodes: { enable: true } })
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  dialog.remove()
  await flushMicrotasks()
  activation.resolve({ recoveryCodes: ['recovery-001'] })

  const outcome = await result
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
})

test('TC-041 still delivers recovery codes when the user cancels during activation', async () => {
  const activation = createDeferred<{ recoveryCodes?: string[] }>()
  const client = createTestClient(createMockMfaAdapter({
    activate: () => activation.promise,
  }), { recoveryCodes: { enable: true } })
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  findButton(dialog, '取消')?.click()
  activation.resolve({ recoveryCodes: ['recovery-001'] })

  await rs.waitFor(() => {
    const text = dialog.shadowRoot?.textContent ?? ''
    if (!text.includes('绑定成功')) {
      throw new Error('Activation result is not rendered')
    }
    return text
  })

  expect(dialog.shadowRoot?.textContent).toContain('recovery-001')

  findButton(dialog, '我已安全保存')?.click()
  await expect(result).resolves.toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
})

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
}

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })
  return { promise, resolve, reject }
}
