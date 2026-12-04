import { expect, test } from '@rstest/core'
import {
  createDeferred,
  createMockMfaApi,
  enrollmentFixture,
  recoveryCodesFixture,
} from '../support/mock-mfa-api'
import { TODO_createMfaController } from '../support/todo-mfa-controller'

test('ENR-001 [P0] completes a TOTP enrollment and returns recovery codes', async () => {
  const { api, mocks } = createMockMfaApi({
    confirmEnrollment: async ({ enrollmentId, code }) => {
      expect({ enrollmentId, code }).toEqual({
        enrollmentId: enrollmentFixture.enrollmentId,
        code: '123456',
      })
      return { recoveryCodes: recoveryCodesFixture }
    },
  })
  const controller = TODO_createMfaController({ api })

  await controller.startEnrollment()
  expect(controller.getState()).toEqual({
    phase: 'enrollment_ready',
    ...enrollmentFixture,
  })

  await controller.confirmEnrollment({ code: '123456' })

  expect(mocks.createEnrollment).toHaveBeenCalledTimes(1)
  expect(mocks.confirmEnrollment).toHaveBeenCalledWith({
    enrollmentId: enrollmentFixture.enrollmentId,
    code: '123456',
  })
  expect(controller.getState()).toEqual({
    phase: 'completed',
    recoveryCodes: recoveryCodesFixture,
  })

  controller.dispose()
})

test('ENR-002 [P0] exposes a normalized error when enrollment creation fails', async () => {
  const { api, mocks } = createMockMfaApi({
    createEnrollment: async () => {
      throw new Error('network unavailable')
    },
  })
  const controller = TODO_createMfaController({ api })

  await expect(controller.startEnrollment()).rejects.toThrow(
    'network unavailable',
  )
  expect(mocks.confirmEnrollment).not.toHaveBeenCalled()
  expect(controller.getState()).toMatchObject({
    phase: 'error',
    error: { code: 'network_error' },
  })

  controller.dispose()
})

test('ENR-005 [P0] keeps enrollment context after an invalid TOTP code', async () => {
  const { api, mocks } = createMockMfaApi({
    confirmEnrollment: async () => {
      throw Object.assign(new Error('code is invalid'), {
        code: 'invalid_code',
      })
    },
  })
  const controller = TODO_createMfaController({ api })

  await controller.startEnrollment()
  await expect(
    controller.confirmEnrollment({ code: '000000' }),
  ).rejects.toThrow('code is invalid')

  expect(mocks.confirmEnrollment).toHaveBeenCalledTimes(1)
  expect(controller.getState()).toMatchObject({
    phase: 'error',
    error: { code: 'invalid_code' },
    enrollmentId: enrollmentFixture.enrollmentId,
  })

  controller.dispose()
})

test('ENR-008 [P0] sends only one confirmation while the request is pending', async () => {
  const confirmation = createDeferred<{ recoveryCodes: string[] }>()
  const { api, mocks } = createMockMfaApi({
    confirmEnrollment: () => confirmation.promise,
  })
  const controller = TODO_createMfaController({ api })

  await controller.startEnrollment()
  const firstSubmit = controller.confirmEnrollment({ code: '123456' })
  const secondSubmit = controller.confirmEnrollment({ code: '123456' })

  expect(mocks.confirmEnrollment).toHaveBeenCalledTimes(1)
  expect(controller.getState()).toMatchObject({ phase: 'enrollment_ready' })

  confirmation.resolve({ recoveryCodes: recoveryCodesFixture })
  await expect(firstSubmit).resolves.toBeUndefined()
  await expect(secondSubmit).resolves.toBeUndefined()
  expect(controller.getState()).toEqual({
    phase: 'completed',
    recoveryCodes: recoveryCodesFixture,
  })

  controller.dispose()
})
