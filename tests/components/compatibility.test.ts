// @rstest-environment happy-dom

import { afterEach, expect, test } from '@rstest/core'
import { MfaInput } from '../../packages/components/primitives/input'
import { createTestClient } from '../support/mfa-client'
import { createMockMfaAdapter } from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  startVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
  document.body.replaceChildren()
})

test('TC-039 registers all public custom elements idempotently', () => {
  createTestClient(createMockMfaAdapter())
  createTestClient(createMockMfaAdapter())

  expect(customElements.get('mfa-input')).toBeTypeOf('function')
  expect(customElements.get('mfa-qrcode')).toBeTypeOf('function')
  expect(customElements.get('mfa-enroll')).toBeTypeOf('function')
  expect(customElements.get('mfa-verify')).toBeTypeOf('function')
})

test('TC-040 supports property passing and custom events without a framework adapter', async () => {
  const element = new MfaInput()
  document.body.append(element)
  await element.updateComplete

  element.value = '123456'
  await element.updateComplete

  let received = ''
  element.addEventListener('complete', (event) => {
    received = (event as CustomEvent<{ value: string }>).detail.value
  })

  const nativeInput = element.shadowRoot?.querySelector('input')
  nativeInput?.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))

  expect(element.value).toBe('123456')
  expect(received).toBe('123456')
})

test('TC-041 isolates component styles and applies CSS variables', async () => {
  const element = new MfaInput()
  element.style.setProperty('--height', '64px')
  document.body.append(element)
  await element.updateComplete

  expect(element.shadowRoot).toBeTruthy()
  expect(element.shadowRoot?.querySelector('.cell')).toBeTruthy()
  expect(element.style.getPropertyValue('--height')).toBe('64px')
  expect(getComputedStyle(element).display).not.toBe('none')
})

test('TC-042 mounts the Dialog outside transformed business containers', async () => {
  const container = document.createElement('div')
  container.style.overflow = 'hidden'
  container.style.transform = 'translateY(10px)'
  document.body.append(container)

  const client = createTestClient(createMockMfaAdapter())
  const { dialog } = await startVerifyFlow(client)

  expect(dialog.parentElement).toBe(document.body)
  expect(container.contains(dialog)).toBe(false)
  expect(dialog.shadowRoot?.querySelector('.totp-overlay')).toBeTruthy()
})
