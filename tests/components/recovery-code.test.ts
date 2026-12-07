// @rstest-environment happy-dom

import { afterEach, expect, test } from '@rstest/core'
import {
  DEFAULT_RECOVERY_CODE_FORMATTER,
  MfaRecoveryCode,
} from '../../packages/components/primitives/recovery-code'

afterEach(() => {
  document.body.replaceChildren()
})

test('normalizes pasted recovery codes while keeping separators visual-only', async () => {
  const element = new MfaRecoveryCode()
  document.body.append(element)
  await element.updateComplete

  const nativeInput = element.shadowRoot?.querySelector('input') as HTMLInputElement
  const inputValues: string[] = []
  const completedValues: string[] = []
  element.addEventListener('input', (event) => {
    inputValues.push((event as CustomEvent<{ value: string }>).detail.value)
  })
  element.addEventListener('complete', (event) => {
    completedValues.push((event as CustomEvent<{ value: string }>).detail.value)
  })

  nativeInput.value = 'abcde-fghij'
  nativeInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await element.updateComplete

  expect(element.formatter).toBe(DEFAULT_RECOVERY_CODE_FORMATTER)
  expect(element.value).toBe('ABCDEFGHIJ')
  expect(nativeInput.value).toBe('ABCDEFGHIJ')
  expect(inputValues.at(-1)).toBe('ABCDEFGHIJ')
  expect(completedValues).toEqual(['ABCDEFGHIJ'])
  expect(element.shadowRoot?.querySelector('.formatted-code')?.textContent)
    .toContain('ABCDE-FGHIJ')
  expect(element.shadowRoot?.querySelector('.separator')?.textContent).toBe('-')

  nativeInput.value = ''
  nativeInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await element.updateComplete

  expect(element.value).toBe('')
  expect(inputValues.at(-1)).toBe('')
})

test('derives displayed positions and completion length from formatter', async () => {
  const element = new MfaRecoveryCode()
  element.formatter = 'xxxx - xxxx'
  document.body.append(element)
  await element.updateComplete

  const nativeInput = element.shadowRoot?.querySelector('input') as HTMLInputElement
  nativeInput.value = 'ab12 - cd34'
  nativeInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await element.updateComplete

  expect(element.value).toBe('AB12CD34')
  expect(element.shadowRoot?.querySelector('.formatted-code')?.textContent)
    .toContain('AB12 - CD34')
})
