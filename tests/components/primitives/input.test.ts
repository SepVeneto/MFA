// @rstest-environment happy-dom

import type { MfaInputEventDetail } from '../../../packages/components/primitives/input'
import { afterEach, expect, test } from '@rstest/core'
import { MfaInput } from '../../../packages/components/primitives/input'

const mounted: MfaInput[] = []

async function mountInput(properties: Partial<MfaInput> = {}) {
  const element = new MfaInput()
  Object.assign(element, properties)
  document.body.append(element)
  mounted.push(element)
  await element.updateComplete
  return element
}

function getNativeInput(element: MfaInput) {
  return element.shadowRoot?.querySelector('input') as HTMLInputElement
}

function getCells(element: MfaInput) {
  return Array.from(element.shadowRoot?.querySelectorAll('.cell') ?? [])
}

function enterValue(element: MfaInput, value: string) {
  const input = getNativeInput(element)
  input.value = value
  input.dispatchEvent(new Event('input', {
    bubbles: true,
    composed: true,
  }))
  return input
}

afterEach(() => {
  mounted.splice(0).forEach(element => element.remove())
})

test('PRIM-INPUT-001 renders one native input and six code cells', async () => {
  const element = await mountInput({ value: '123456' })
  const input = getNativeInput(element)
  const cells = getCells(element)

  expect(element.shadowRoot?.querySelectorAll('input')).toHaveLength(1)
  expect(cells).toHaveLength(6)
  expect(cells.map(cell => cell.textContent).join('')).toBe('123456')
  expect(input.name).toBe('totp')
  expect(input.id).toBe('totp')
  expect(input.type).toBe('text')
  expect(input.inputMode).toBe('numeric')
  expect(input.pattern).toBe('[0-9]*')
  expect(input.autocomplete).toBe('one-time-code')
  expect(input.maxLength).toBe(6)
  expect(input.getAttribute('aria-label')).toBe('MfaInput')
})

test('PRIM-INPUT-002 emits input details for a partial code', async () => {
  const element = await mountInput()
  const events: CustomEvent<MfaInputEventDetail>[] = []
  element.addEventListener('input', (event) => {
    events.push(event as CustomEvent<MfaInputEventDetail>)
  })

  const input = enterValue(element, '123')
  await element.updateComplete

  expect(element.value).toBe('123')
  expect(events).toHaveLength(1)
  expect(events[0].detail).toEqual({ value: '123' })
  expect(input.selectionStart).toBe(3)
  expect(getCells(element).map(cell => cell.textContent).join('')).toBe('123')
})

test('PRIM-INPUT-003 emits complete once for the same six-digit value', async () => {
  const element = await mountInput()
  const completeEvents: CustomEvent<MfaInputEventDetail>[] = []
  const inputEvents: CustomEvent<MfaInputEventDetail>[] = []

  element.addEventListener('complete', (event) => {
    completeEvents.push(event as CustomEvent<MfaInputEventDetail>)
  })
  element.addEventListener('input', (event) => {
    inputEvents.push(event as CustomEvent<MfaInputEventDetail>)
  })

  enterValue(element, '123456')
  enterValue(element, '123456')
  await element.updateComplete

  expect(completeEvents).toHaveLength(1)
  expect(inputEvents).toHaveLength(2)
  expect(completeEvents[0].detail).toEqual({ value: '123456' })
})

test('PRIM-INPUT-004 emits complete again after the code becomes incomplete', async () => {
  const element = await mountInput()
  const completeEvents: CustomEvent<MfaInputEventDetail>[] = []
  element.addEventListener('complete', (event) => {
    completeEvents.push(event as CustomEvent<MfaInputEventDetail>)
  })

  enterValue(element, '123456')
  enterValue(element, '12345')
  enterValue(element, '654321')
  await element.updateComplete

  expect(completeEvents.map(event => event.detail.value)).toEqual([
    '123456',
    '654321',
  ])
})

test('PRIM-INPUT-005 limits native and displayed values to six digits', async () => {
  const element = await mountInput()

  const input = enterValue(element, '1234567')
  await element.updateComplete

  expect(input.value).toBe('123456')
  expect(element.value).toBe('123456')
  expect(getCells(element).map(cell => cell.textContent).join('')).toBe(
    '123456',
  )
})

test('PRIM-INPUT-006 reflects controlled value changes', async () => {
  const element = await mountInput({ value: '123' })

  expect(getCells(element).map(cell => cell.textContent).join('')).toBe('123')

  element.value = '654321'
  await element.updateComplete

  expect(getNativeInput(element).value).toBe('654321')
  expect(getCells(element).map(cell => cell.textContent).join('')).toBe(
    '654321',
  )
})

test('PRIM-INPUT-007 auto-focuses the native input', async () => {
  const element = await mountInput({ autoFocus: true })
  const input = getNativeInput(element)

  expect(element.shadowRoot?.activeElement).toBe(input)
})

test('PRIM-INPUT-008 highlights the cell at the first empty position', async () => {
  const element = await mountInput({ value: '123' })
  const input = getNativeInput(element)

  input.focus()
  await element.updateComplete

  const activeCells = element.shadowRoot?.querySelectorAll('.cell.active') ?? []
  expect(activeCells).toHaveLength(1)
  expect(getCells(element).indexOf(activeCells[0] as Element)).toBe(3)
  expect(input.selectionStart).toBe(3)

  input.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))
  await element.updateComplete
  expect(getCells(element).findIndex(cell =>
    cell.classList.contains('active'),
  )).toBe(3)

  input.blur()
  await element.updateComplete
  expect(element.shadowRoot?.querySelectorAll('.cell.active')).toHaveLength(0)
})

test('PRIM-INPUT-009 exposes an open shadow input for password managers', async () => {
  const element = await mountInput()
  const input = getNativeInput(element)

  expect(element.shadowRoot).toBeTruthy()
  expect(input.autocomplete).toBe('one-time-code')
  expect(getComputedStyle(input).opacity).not.toBe('0')

  const selection = new Event('selectstart', {
    bubbles: true,
    cancelable: true,
  })
  input.dispatchEvent(selection)

  expect(selection.defaultPrevented).toBe(true)
})
