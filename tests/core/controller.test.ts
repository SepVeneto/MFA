import { expect, test } from '@rstest/core'
import {
  EnrollController,
  VerifyController,
} from '../../packages/core'
import {
  activationFixture,
  createMockMfaAdapter,
  enrollmentFixture,
} from '../support/mock-mfa-adapter'

test('CORE-ENR-001 initializes enrollment through the adapter', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter)

  expect(adapter.getEnrollmentInfo).not.toHaveBeenCalled()

  const result = await controller.initialize()

  expect(adapter.getEnrollmentInfo).toHaveBeenCalledTimes(1)
  expect(result).toBe(enrollmentFixture)
})

test('CORE-ENR-002 activates enrollment with the submitted code', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter)

  const result = await controller.activate('123456')

  expect(adapter.activate).toHaveBeenCalledTimes(1)
  expect(adapter.activate).toHaveBeenCalledWith('123456')
  expect(result).toBe(activationFixture)
})

test('CORE-ENR-003 propagates enrollment adapter errors', async () => {
  const failure = new Error('network unavailable')
  const adapter = createMockMfaAdapter({
    getEnrollmentInfo: async () => {
      throw failure
    },
  })
  const controller = new EnrollController(adapter)

  await expect(controller.initialize()).rejects.toBe(failure)
})

test('CORE-VER-001 verifies a TOTP code through the adapter', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await controller.verifyTOTP('123456')

  expect(adapter.verifyTOTP).toHaveBeenCalledTimes(1)
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
})

test('CORE-VER-002 verifies a recovery code through the adapter', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await controller.verifyRecoveryCode('recovery-001')

  expect(adapter.verifyRecoveryCode).toHaveBeenCalledTimes(1)
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledWith('recovery-001')
})

test('CORE-VER-003 propagates verification adapter errors', async () => {
  const failure = new Error('invalid code')
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw failure
    },
  })
  const controller = new VerifyController(adapter)

  await expect(controller.verifyTOTP('000000')).rejects.toBe(failure)
})
