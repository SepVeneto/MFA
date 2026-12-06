// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import { createTestClient } from '../support/mfa-client'
import {
  createMockMfaAdapter,
} from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterVerifyCode,
  findButton,
  openVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
  rs.restoreAllMocks()
})

test('TC-023 displays the TOTP verification interface', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog } = await openVerifyFlow(client)
  const text = dialog.shadowRoot?.textContent ?? ''

  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
  expect(text).toContain('使用恢复码')
  expect(dialog.shadowRoot?.querySelector('mfa-qrcode')).toBeNull()
  expect(text).not.toContain('绑定成功')
  expect(adapter.getEnrollmentInfo).not.toHaveBeenCalled()
  expect(adapter.activate).not.toHaveBeenCalled()
})

test('TC-024 reports TOTP verification success without login side effects', async () => {
  const storage = rs.spyOn(Storage.prototype, 'setItem')
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog, result } = await openVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  const outcome = await result

  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
  expect(outcome).toMatchObject({ status: 'success' })
  expect(storage).not.toHaveBeenCalled()
})

test('TC-025 displays a recoverable TOTP verification error', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await openVerifyFlow(client)

  expect(dialog.shadowRoot?.querySelector('[role="alert"]')).toBeTruthy()
  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
})

test('TC-026 switches to recovery-code input without verifying early', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog } = await openVerifyFlow(client)
  const recovery = findButton(dialog, '使用恢复码')

  recovery?.dispatchEvent(new CustomEvent('click', {
    detail: { value: 'AAAA-BBBB' },
  }))
  await Promise.resolve()

  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
  expect(dialog.shadowRoot?.textContent).toContain('恢复码验证')
})

test('TC-027 verifies a recovery code without calling TOTP', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog, result } = await openVerifyFlow(client)
  const recovery = findButton(dialog, '使用恢复码')

  recovery?.dispatchEvent(new CustomEvent('click', {
    detail: { value: 'AAAA-BBBB' },
  }))
  const outcome = await result

  expect(adapter.verifyRecoveryCode).toHaveBeenCalledOnce()
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledWith('AAAA-BBBB')
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(outcome).toMatchObject({ status: 'success' })
})

test('TC-028 displays a recoverable recovery-code error', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await openVerifyFlow(client)

  expect(dialog.shadowRoot?.querySelector('[role="alert"]')).toBeTruthy()
  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
})

test('TC-029 returns success while leaving login state to the host', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const originalUrl = location.href
  const { dialog, result } = await openVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  const outcome = await result

  expect(outcome).toEqual({ status: 'success' })
  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
  expect(location.href).toBe(originalUrl)
  expect(document.cookie).toBe('')
})
