export function createVueModelEvent(value: any) {
  return new CustomEvent('update:modelValue', {
    detail: { value },
    bubbles: true,
    composed: true,
  })
}
