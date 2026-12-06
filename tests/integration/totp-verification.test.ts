import { expect, test } from '@rstest/core'
import { VerifyController } from '../../packages/core'
import { createMockMfaAdapter } from '../support/mock-mfa-adapter'

test('CHL-001 verifies a TOTP code with the adapter', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await controller.verifyTOTP('123456')

  expect(adapter.verifyTOTP).toHaveBeenCalledTimes(1)
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
})

test('CHL-002 rejects an invalid TOTP code', async () => {
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw Object.assign(new Error('invalid code'), { code: 'invalid_code' })
    },
  })
  const controller = new VerifyController(adapter)

  await expect(controller.verifyTOTP('000000')).rejects.toThrow('invalid code')
  expect(adapter.verifyTOTP).toHaveBeenCalledTimes(1)
})
