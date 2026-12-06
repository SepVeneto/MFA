// @rstest-environment happy-dom

import { afterEach, expect, rs, test } from '@rstest/core'
import QRCode from 'qrcode'
import { MfaQrcode } from '../../../packages/components/primitives/qrcode'

const mounted: MfaQrcode[] = []

async function mountQrcode(properties: Partial<MfaQrcode> = {}) {
  const element = new MfaQrcode()
  Object.assign(element, properties)
  document.body.append(element)
  mounted.push(element)
  await element.updateComplete
  return element
}

afterEach(() => {
  mounted.splice(0).forEach(element => element.remove())
  rs.restoreAllMocks()
})

test('PRIM-QR-001 renders a pending state without a value', async () => {
  const element = await mountQrcode()

  expect(element.shadowRoot?.textContent).toContain('生成中...')
  expect(element.shadowRoot?.querySelector('svg')).toBeNull()
})

test('PRIM-QR-002 renders an SVG for a valid otpauth URI', async () => {
  const element = await mountQrcode({
    value:
      'otpauth://totp/example:user@example.com?secret=JBSWY3DPEHPK3PXP',
    size: 180,
  })

  await rs.waitFor(() => {
    expect(element.shadowRoot?.querySelector('svg')).toBeTruthy()
  })
})

test('PRIM-QR-003 regenerates when value or size changes', async () => {
  const generate = rs.spyOn(QRCode, 'toString')
  const firstValue
    = 'otpauth://totp/example:first@example.com?secret=JBSWY3DPEHPK3PXP'
  const secondValue
    = 'otpauth://totp/example:second@example.com?secret=KRSXG5DSNFXGOIDB'
  const element = await mountQrcode({
    value: firstValue,
    size: 160,
  })

  await rs.waitFor(() => {
    expect(generate).toHaveBeenCalledWith(
      firstValue,
      expect.objectContaining({ width: 160 }),
    )
  })

  element.value = secondValue
  element.size = 220
  await element.updateComplete

  await rs.waitFor(() => {
    expect(generate).toHaveBeenCalledWith(
      secondValue,
      expect.objectContaining({ width: 220 }),
    )
  })
})

test('PRIM-QR-004 shows the error state when generation fails', async () => {
  rs.spyOn(QRCode, 'toString').mockRejectedValueOnce(
    new Error('generation failed'),
  )
  const element = await mountQrcode({ value: 'invalid' })

  await rs.waitFor(() => {
    expect(element.shadowRoot?.textContent).toContain('生成二维码失败')
  })
})
