import { expect, test } from '@rstest/core'
import { VerifyController } from '../../packages/core'
import { createMockMfaAdapter } from '../support/mock-mfa-adapter'

test('REC-001 verifies a recovery code with the adapter', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await controller.verifyRecoveryCode('recovery-001')

  expect(adapter.verifyRecoveryCode).toHaveBeenCalledTimes(1)
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledWith('recovery-001')
})

test('REC-002 rejects an invalid recovery code', async () => {
  const adapter = createMockMfaAdapter({
    verifyRecoveryCode: async () => {
      throw Object.assign(new Error('invalid recovery code'), {
        code: 'invalid_code',
      })
    },
  })
  const controller = new VerifyController(adapter)

  await expect(
    controller.verifyRecoveryCode('recovery-invalid'),
  ).rejects.toThrow('invalid recovery code')
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledTimes(1)
})
