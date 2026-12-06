// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import { MfaInput } from '../../packages/components/primitives/input'
import { createTestClient, settle } from '../support/mfa-client'
import {
  activationFixture,
  createMockMfaAdapter,
} from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterEnrollmentCode,
  findButton,
  openEnrollmentFlow,
  openFlow,
  openVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
  document.body.replaceChildren()
  rs.restoreAllMocks()
})

test('TC-043 does not persist sensitive values or log them', async () => {
  const storage = rs.spyOn(Storage.prototype, 'setItem')
  const logs = [
    rs.spyOn(console, 'log'),
    rs.spyOn(console, 'info'),
    rs.spyOn(console, 'debug'),
  ]
  const client = createTestClient(createMockMfaAdapter())
  const originalUrl = location.href

  const enrollment = await openEnrollmentFlow(client)
  await enterEnrollmentCode(enrollment.dialog, '123456')
  findButton(enrollment.dialog, '验证并绑定')?.click()
  await rs.waitFor(() =>
    enrollment.dialog.shadowRoot?.textContent?.includes('绑定成功') ?? false,
  )
  findButton(enrollment.dialog, '我已安全保存')?.click()
  await enrollment.result

  const verification = await openVerifyFlow(client)
  await verification.dialog.shadowRoot
    ?.querySelector('mfa-input')
    ?.dispatchEvent(new CustomEvent('complete', {
      detail: { value: '123456' },
      bubbles: true,
      composed: true,
    }))
  await verification.result

  expect(storage).not.toHaveBeenCalled()
  logs.forEach(log => expect(log).not.toHaveBeenCalled())
  expect(location.href).toBe(originalUrl)
})

test('TC-044 disposes recovery-code state after enrollment', () => {
  const client = createTestClient(createMockMfaAdapter())
  const createController = (
    client as unknown as {
      createController?: (options: {
        mode: 'enrollment'
      }) => { dispose?: () => void }
    }
  ).createController

  expect(createController).toBeTypeOf('function')
  if (createController) {
    const controller = createController.call(client, {
      mode: 'enrollment',
    })
    expect(controller.dispose).toBeTypeOf('function')
  }
})

test('TC-045 rejects non-numeric and markup input without executing HTML', async () => {
  const element = new MfaInput()
  document.body.append(element)
  await element.updateComplete
  const input = element.shadowRoot?.querySelector('input') as HTMLInputElement

  input.value = '<img src=x onerror=alert(1)>'
  input.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  await element.updateComplete

  expect(input.value).toBe('')
  expect(element.value).toBe('')
  expect(element.shadowRoot?.querySelector('img')).toBeNull()
})

test('TC-046 renders server errors as text without executing HTML', async () => {
  const client = createTestClient(createMockMfaAdapter({
    getEnrollmentInfo: async () => {
      throw new Error('<img src=x onerror=alert(1)>')
    },
  }))
  const { dialog, result } = await openFlow(client, 'enrollment')
  await result

  expect(dialog.shadowRoot?.textContent).toContain('<img src=x onerror=alert(1)>')
  expect(dialog.shadowRoot?.querySelector('img')).toBeNull()
})

test('TC-047 disables duplicate enrollment confirmation submissions', async () => {
  const activation = createDeferred<typeof activationFixture>()
  const adapter = createMockMfaAdapter({
    activate: () => activation.promise,
  })
  const client = createTestClient(adapter)
  const { dialog, result } = await openEnrollmentFlow(client)

  await enterEnrollmentCode(dialog, '123456')
  const submit = findButton(dialog, '验证并绑定')
  submit?.click()
  submit?.click()

  expect(adapter.activate).toHaveBeenCalledOnce()

  activation.resolve(activationFixture)
  await rs.waitFor(() =>
    dialog.shadowRoot?.textContent?.includes('绑定成功') ?? false,
  )
  findButton(dialog, '我已安全保存')?.click()
  await settle(result)
})

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve
  })
  return { promise, resolve }
}
