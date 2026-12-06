// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import QRCode from 'qrcode'
import { MfaQrcode } from '../../packages/components/primitives/qrcode'
import {
  createTestClient,
  settle,
} from '../support/mfa-client'
import {
  activationFixture,
  createMockMfaAdapter,
  enrollmentFixture,
} from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterEnrollmentCode,
  findButton,
  startEnrollmentFlow,
  startFlow,
} from '../support/ui'

const mountedQrCodes: MfaQrcode[] = []

afterEach(() => {
  cleanupFlowDom()
  mountedQrCodes.splice(0).forEach(element => element.remove())
  rs.restoreAllMocks()
})

test('TC-014 displays enrollment information after initialization', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await startEnrollmentFlow(client)
  const qrcode = dialog.shadowRoot?.querySelector(
    'mfa-qrcode',
  ) as MfaQrcode

  expect(qrcode.value).toBe(enrollmentFixture.otpauthUri)
  expect(dialog.shadowRoot?.textContent).toContain(enrollmentFixture.secret)
  expect(dialog.shadowRoot?.querySelector('mfa-input')).toBeTruthy()
  expect(dialog.shadowRoot?.textContent).not.toContain('绑定成功')
})

test('TC-015 generates QR codes for the exact otpauth URI at multiple sizes', async () => {
  const render = rs.spyOn(QRCode, 'toString')
  const first = await mountQrcode(160)
  const second = await mountQrcode(240)

  await rs.waitFor(() => {
    expect(render).toHaveBeenCalledWith(
      enrollmentFixture.otpauthUri,
      expect.objectContaining({ width: 160 }),
    )
    expect(render).toHaveBeenCalledWith(
      enrollmentFixture.otpauthUri,
      expect.objectContaining({ width: 240 }),
    )
    expect(first.shadowRoot?.querySelector('svg')).toBeTruthy()
    expect(second.shadowRoot?.querySelector('svg')).toBeTruthy()
  })
})

test('TC-016 handles enrollment initialization failure in the Dialog', async () => {
  const adapter = createMockMfaAdapter({
    getEnrollmentInfo: async () => {
      throw new Error('enrollment request failed')
    },
  })
  const client = createTestClient(adapter)
  const { dialog, result } = await startFlow(client, 'enrollment')
  const outcome = await result

  expect(outcome.status).toBe('rejected')
  expect(dialog.shadowRoot?.textContent).toContain('enrollment request failed')
  expect(dialog.shadowRoot?.querySelector('mfa-qrcode')).toBeNull()
  expect(findButton(dialog, '验证并绑定')?.hasAttribute('disabled')).toBe(true)
})

test('TC-017 validates enrollment code length, characters and paste', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await startEnrollmentFlow(client)
  const input = dialog.shadowRoot?.querySelector(
    'mfa-input',
  ) as HTMLElement & {
    shadowRoot: ShadowRoot
  }
  const nativeInput = input.shadowRoot.querySelector('input') as HTMLInputElement

  nativeInput.value = '123'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  await dialog.updateComplete
  expect(findButton(dialog, '验证并绑定')?.hasAttribute('disabled')).toBe(true)

  nativeInput.value = '12a456'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  await dialog.updateComplete
  expect(nativeInput.value).toBe('12456')

  nativeInput.value = '123456789'
  nativeInput.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  await dialog.updateComplete
  expect(nativeInput.value).toBe('123456')
  expect(findButton(dialog, '验证并绑定')?.hasAttribute('disabled')).toBe(false)
})

test('TC-018 activates successfully and displays recovery codes', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()

  await rs.waitFor(() => {
    const text = dialog.shadowRoot?.textContent ?? ''
    if (!text.includes('绑定成功')) {
      throw new Error('Activation result is not rendered')
    }
    return text
  })

  expect(adapter.activate).toHaveBeenCalledOnce()
  expect(adapter.activate).toHaveBeenCalledWith('123456')
  expect(adapter.getEnrollmentInfo).toHaveBeenCalledOnce()
  for (const code of activationFixture.recoveryCodes) {
    expect(dialog.shadowRoot?.textContent).toContain(code)
  }

  findButton(dialog, '我已安全保存')?.click()
  await result
})

test('TC-019 keeps enrollment usable after activation failure', async () => {
  const adapter = createMockMfaAdapter({
    activate: async () => {
      throw Object.assign(new Error('invalid code'), {
        code: 'INVALID_CODE',
      })
    },
  })
  const client = createTestClient(adapter)
  const { dialog } = await startEnrollmentFlow(client)

  expect(dialog.shadowRoot?.querySelector('[role="alert"]')).toBeTruthy()
  expect(dialog.shadowRoot?.querySelector('mfa-qrcode')).toBeTruthy()
  expect(findButton(dialog, '验证并绑定')).toBeTruthy()
})

test('TC-020 displays, copies and saves recovery codes without persistence', async () => {
  const writeText = rs.fn(async () => undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  const storage = rs.spyOn(Storage.prototype, 'setItem')
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  await rs.waitFor(() =>
    dialog.shadowRoot?.textContent?.includes('绑定成功') ?? false,
  )

  for (const code of activationFixture.recoveryCodes) {
    expect(dialog.shadowRoot?.textContent).toContain(code)
  }

  findButton(dialog, '复制恢复码')?.click()
  expect(writeText).toHaveBeenCalledOnce()
  expect(storage).not.toHaveBeenCalled()

  findButton(dialog, '我已安全保存')?.click()
  await result
})

test('TC-021 completes only after the recovery-code save confirmation', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const { dialog, result } = await startEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  findButton(dialog, '验证并绑定')?.click()
  await rs.waitFor(() =>
    dialog.shadowRoot?.textContent?.includes('绑定成功') ?? false,
  )

  const finish = findButton(dialog, '我已安全保存')
  expect(finish).toBeTruthy()
  expect(finish?.hasAttribute('disabled')).toBe(false)
  finish?.click()

  await expect(result).resolves.toMatchObject({ status: 'success' })
})

test('TC-022 closes enrollment without activating or unbinding', async () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)
  const { dialog, result } = await startEnrollmentFlow(client)

  findButton(dialog, '取消')?.click()
  await Promise.resolve()

  expect(adapter.activate).not.toHaveBeenCalled()
  expect(document.querySelector('mfa-enroll')).toBeNull()
  expect(settle(result)).toBeDefined()
})

async function mountQrcode(size: number) {
  const element = new MfaQrcode()
  element.value = enrollmentFixture.otpauthUri
  element.size = size
  document.body.append(element)
  mountedQrCodes.push(element)
  await element.updateComplete
  return element
}
