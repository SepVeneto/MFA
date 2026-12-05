// @rstest-environment happy-dom

import type { MfaInputEventDetail } from '../../../packages/components/primitives/input'
import { expect, test } from '@rstest/core'
import {
  MfaInput,

} from '../../../packages/components/primitives/input'

async function mountInput(properties: Partial<MfaInput> = {}) {
  const element = new MfaInput()
  Object.assign(element, properties)
  document.body.append(element)
  await element.updateComplete
  return element
}

function getNativeInput(element: MfaInput) {
  return element.shadowRoot?.querySelector('input') as HTMLInputElement
}

test('PRIM-INPUT-001 renders one native input with six visual cells', async () => {
  const element = await mountInput({
    label: 'Verification code',
    name: 'code',
    type: 'text',
    placeholder: 'Enter code',
    value: '123456',
    required: true,
  })

  const input = getNativeInput(element)

  expect(element.shadowRoot?.querySelector('label')?.textContent).toBe(
    'Verification code',
  )
  expect(element.shadowRoot?.querySelectorAll('input')).toHaveLength(1)
  expect(element.shadowRoot?.querySelectorAll('.cell')).toHaveLength(6)
  expect(input.name).toBe('code')
  expect(input.type).toBe('text')
  expect(input.placeholder).toBe('Enter code')
  expect(input.value).toBe('123456')
  expect(input.autocomplete).toBe('off')
  expect(input.required).toBe(true)

  element.remove()
})

test('PRIM-INPUT-002 updates the value from a single native input', async () => {
  const element = await mountInput()
  const input = getNativeInput(element)

  input.value = '123'
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await element.updateComplete

  expect(element.value).toBe('123')
  expect(element.shadowRoot?.querySelector('.input-cells')?.textContent?.replace(/\s/g, '')).toBe('123')

  element.remove()
})

test('PRIM-INPUT-003 emits complete once when six values are entered', async () => {
  const element = await mountInput()
  const input = getNativeInput(element)
  const events: CustomEvent<MfaInputEventDetail>[] = []
  element.addEventListener('complete', (event) => {
    events.push(event as CustomEvent<MfaInputEventDetail>)
  })

  input.value = '123456'
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))

  await element.updateComplete
  expect(element.value).toBe('123456')
  expect(events).toHaveLength(1)
  expect(events[0].detail).toEqual({ value: '123456' })

  element.remove()
})

test('PRIM-INPUT-004 accepts a six-value clipboard paste in the native input', async () => {
  const element = await mountInput()
  const input = getNativeInput(element)

  // A native input receives the pasted text and then emits input.
  input.value = '123456'
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await element.updateComplete

  expect(element.value).toBe('123456')
  expect(element.shadowRoot?.querySelector('.input-cells')?.textContent?.replace(/\s/g, '')).toBe('123456')

  element.remove()
})

test('PRIM-INPUT-007 keeps the Bitwarden fill target discoverable and visible', async () => {
  const element = await mountInput()
  const input = getNativeInput(element)

  expect(element.shadowRoot).toBeTruthy()
  expect(input.type).toBe('text')
  expect(input.autocomplete).toBe('one-time-code')
  expect(input.inputMode).toBe('numeric')
  expect(input.pattern).toBe('[0-9]*')
  expect(getComputedStyle(input).opacity).not.toBe('0')

  // Bitwarden fills the native input and dispatches input/change events from
  // inside the Shadow DOM. The component must update from that event.
  input.value = '654321'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await element.updateComplete

  expect(element.value).toBe('654321')

  element.remove()
})

test('PRIM-INPUT-005 exposes disabled and error state accessibly', async () => {
  const element = await mountInput({
    disabled: true,
    error: 'Code is invalid',
  })
  const input = getNativeInput(element)

  expect(input.disabled).toBe(true)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe('error')
  expect(element.shadowRoot?.querySelector('[role="alert"]')?.textContent).toBe(
    'Code is invalid',
  )

  element.remove()
})

test('PRIM-INPUT-006 activates only the cell at the cursor', async () => {
  const element = await mountInput({ value: '123' })
  const input = getNativeInput(element)

  input.focus()
  await element.updateComplete
  const cells = Array.from(element.shadowRoot?.querySelectorAll('.cell') ?? [])
  expect(element.shadowRoot?.querySelectorAll('.cell.active')).toHaveLength(1)
  expect(cells.findIndex(cell => cell.classList.contains('active'))).toBe(3)
  expect(input.selectionStart).toBe(3)

  input.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))
  input.setSelectionRange(2, 2)
  input.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
  await element.updateComplete
  expect(element.shadowRoot?.querySelectorAll('.cell.active')).toHaveLength(1)
  expect(cells.findIndex(cell => cell.classList.contains('active'))).toBe(3)

  input.blur()
  input.focus()
  input.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
  await element.updateComplete
  expect(cells.findIndex(cell => cell.classList.contains('active'))).toBe(3)

  input.blur()
  await element.updateComplete
  expect(element.shadowRoot?.querySelectorAll('.cell.active')).toHaveLength(0)

  element.remove()
})
