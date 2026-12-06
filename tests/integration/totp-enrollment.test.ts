import { expect, test } from '@rstest/core'
import { EnrollController } from '../../packages/core'
import {
  activationFixture,
  createMockMfaAdapter,
  enrollmentFixture,
} from '../support/mock-mfa-adapter'

test('ENR-001 initializes and activates a TOTP enrollment', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter)

  const enrollment = await controller.initialize()
  const activation = await controller.activate('123456')

  expect(enrollment).toEqual(enrollmentFixture)
  expect(activation).toEqual(activationFixture)
  expect(adapter.getEnrollmentInfo).toHaveBeenCalledTimes(1)
  expect(adapter.activate).toHaveBeenCalledTimes(1)
  expect(adapter.activate).toHaveBeenCalledWith('123456')
})

test('ENR-002 leaves activation untouched when initialization fails', async () => {
  const adapter = createMockMfaAdapter({
    getEnrollmentInfo: async () => {
      throw new Error('network unavailable')
    },
  })
  const controller = new EnrollController(adapter)

  await expect(controller.initialize()).rejects.toThrow('network unavailable')
  expect(adapter.activate).not.toHaveBeenCalled()
})
