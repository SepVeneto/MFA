// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import { MfaError } from '../../packages/core'
import { createTestClient } from '../support/mfa-client'
import {
  createMockMfaAdapter,
} from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterVerifyCode,
  findButton,
  getFlowInput,
  startVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
  rs.restoreAllMocks()
})

test('TC-023 displays the TOTP verification interface', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter, {
    recoveryCodes: { enable: true },
  })
  const { dialog } = await startVerifyFlow(client)
  const text = dialog.shadowRoot?.textContent ?? ''

  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
  expect(text).toContain('使用恢复码')
  expect(dialog.shadowRoot?.querySelector('mfa-qrcode')).toBeNull()
  expect(text).not.toContain('绑定成功')
  expect(adapter.getEnrollmentInfo).not.toHaveBeenCalled()
  expect(adapter.activate).not.toHaveBeenCalled()
})

test('TC-023 hides the recovery-code entry by default', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog } = await startVerifyFlow(client)
  const text = dialog.shadowRoot?.textContent ?? ''

  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
  expect(text).not.toContain('使用恢复码')
  expect(findButton(dialog, '使用恢复码')).toBeUndefined()
  expect(dialog.shadowRoot?.querySelector('mfa-recovery-code')).toBeNull()
})

test('TC-023 keeps the recovery-code entry hidden when enable is false', async () => {
  const client = createTestClient(createMockMfaAdapter(), {
    recoveryCodes: { enable: false, formatter: 'xxxx-xxxx' },
  })
  const { dialog } = await startVerifyFlow(client)

  expect(findButton(dialog, '使用恢复码')).toBeUndefined()
  expect(dialog.shadowRoot?.querySelector('mfa-recovery-code')).toBeNull()
})

test('TC-023 applies the configured recovery-code formatter', async () => {
  const client = createTestClient(createMockMfaAdapter(), {
    recoveryCodes: { enable: true, formatter: 'xxxx-xxxx' },
  })
  const { dialog } = await startVerifyFlow(client)

  findButton(dialog, '使用恢复码')?.click()
  await dialog.updateComplete

  const input = dialog.shadowRoot?.querySelector(
    'mfa-recovery-code',
  ) as HTMLElement & { formatter: string }

  expect(input.formatter).toBe('xxxx-xxxx')
})

test('TC-024 reports TOTP verification success without login side effects', async () => {
  const storage = rs.spyOn(Storage.prototype, 'setItem')
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  const outcome = await result

  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
  expect(storage).not.toHaveBeenCalled()
})

test('TC-025 displays a recoverable TOTP verification error', async () => {
  const apiError = new MfaError('NETWORK_ERROR', '请求过于频繁')
  const onError = rs.fn()
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw apiError
    },
  })
  const client = createTestClient(adapter, { onError })
  const { dialog } = await startVerifyFlow(client)
  const input = getFlowInput(dialog)
  const nativeInput = input.shadowRoot?.querySelector(
    'input',
  ) as HTMLInputElement

  nativeInput.value = '123456'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  const errorElement = await rs.waitFor(() => {
    const element = dialog.shadowRoot?.querySelector<HTMLElement>(
      '#totp-error[role="alert"]',
    )
    if (element?.textContent?.trim() !== '请求过于频繁') {
      throw new Error('Verification error is not rendered')
    }
    return element
  })

  expect(errorElement.textContent?.trim()).toBe('请求过于频繁')
  expect(errorElement.getAttribute('aria-live')).toBe('assertive')
  expect(errorElement.isConnected).toBe(true)
  expect(getComputedStyle(errorElement).display).toBe('block')
  expect(errorElement.parentElement).toBe(
    dialog.shadowRoot?.querySelector('.content'),
  )
  expect(errorElement.closest('mfa-input')).toBeNull()
  expect(
    dialog.shadowRoot?.querySelector('.totp-dialog')?.contains(errorElement),
  ).toBe(true)
  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
  expect(document.body.contains(dialog)).toBe(true)
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
  expect(onError).toHaveBeenCalledWith(apiError)
})

test('TC-026 switches to recovery-code input without verifying early', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter, {
    recoveryCodes: { enable: true },
  })
  const { dialog } = await startVerifyFlow(client)
  const recovery = findButton(dialog, '使用恢复码')

  recovery?.click()
  await dialog.updateComplete

  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
  expect(dialog.shadowRoot?.textContent).toContain('恢复码验证')

  const useTOTP = findButton(dialog, '使用验证码登录')
  expect(useTOTP).toBeTruthy()
  useTOTP?.click()
  await dialog.updateComplete

  expect(dialog.shadowRoot?.textContent).toContain('身份验证器验证码')
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
})

test('TC-027 verifies a recovery code without calling TOTP', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter, {
    recoveryCodes: { enable: true },
  })
  const { dialog, result } = await startVerifyFlow(client)
  const recovery = findButton(dialog, '使用恢复码')

  recovery?.click()
  await dialog.updateComplete
  const input = getFlowInput(dialog)
  const nativeInput = input.shadowRoot?.querySelector('input') as HTMLInputElement
  nativeInput.value = 'abcde-fghij'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  const outcome = await result

  expect(adapter.verifyRecoveryCode).toHaveBeenCalledOnce()
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledWith('ABCDEFGHIJ')
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(outcome).toMatchObject({
    status: 'fulfilled',
    value: { status: 'success' },
  })
})

test('TC-028 displays a recoverable recovery-code error', async () => {
  const client = createTestClient(createMockMfaAdapter({
    verifyRecoveryCode: async () => {
      throw new MfaError('INVALID_CODE', '恢复码无效')
    },
  }), { recoveryCodes: { enable: true } })
  const { dialog } = await startVerifyFlow(client)

  findButton(dialog, '使用恢复码')?.click()
  await dialog.updateComplete
  const input = getFlowInput(dialog)
  const nativeInput = input.shadowRoot?.querySelector('input') as HTMLInputElement
  nativeInput.value = 'abcde-fghij'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  await rs.waitFor(() => {
    const error = dialog.shadowRoot?.querySelector('[role="alert"]')
    if (error?.textContent?.trim() !== '恢复码无效') {
      throw new Error('Recovery error is not rendered')
    }
    return error
  })

  expect(dialog.shadowRoot?.querySelector('[role="alert"]')).toBeTruthy()
  expect(dialog.shadowRoot?.querySelector('mfa-recovery-code')).toBeTruthy()
})

test('TC-029 returns success while leaving login state to the host', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const originalUrl = location.href
  const { dialog, result } = await startVerifyFlow(client)

  await enterVerifyCode(dialog, '123456')
  const outcome = await result

  expect(outcome).toEqual({
    status: 'fulfilled',
    value: { status: 'success' },
  })
  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
  expect(location.href).toBe(originalUrl)
  expect(document.cookie).toBe('')
})
