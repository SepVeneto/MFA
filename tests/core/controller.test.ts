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

test('TC-006 initializes EnrollmentController from Adapter data', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter)

  const result = await controller.initialize()

  expect(adapter.getEnrollmentInfo).toHaveBeenCalledTimes(1)
  expect(result).toBe(enrollmentFixture)
  expect(adapter.activate).not.toHaveBeenCalled()
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
})

test('TC-007 activates EnrollmentController through Adapter data', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter)

  const result = await controller.activate('123456')

  expect(adapter.activate).toHaveBeenCalledOnce()
  expect(adapter.activate).toHaveBeenCalledWith('123456')
  expect(result).toBe(activationFixture)
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
})

test('TC-008 verifies TOTP only through the matching Adapter method', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await expect(controller.verifyTOTP('123456')).resolves.toBeUndefined()

  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
  expect(adapter.verifyTOTP).toHaveBeenCalledWith('123456')
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
})

test('TC-009 verifies recovery code only through the matching Adapter method', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new VerifyController(adapter)

  await expect(
    controller.verifyRecoveryCode('AAAA-BBBB'),
  ).resolves.toBeUndefined()

  expect(adapter.verifyRecoveryCode).toHaveBeenCalledOnce()
  expect(adapter.verifyRecoveryCode).toHaveBeenCalledWith('AAAA-BBBB')
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
})

test('TC-010 maps Adapter errors to a unified MfaError', async () => {
  const error = Object.assign(new Error('invalid code'), {
    code: 'INVALID_CODE',
  })
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw error
    },
  })
  const controller = new VerifyController(adapter)

  const result = await controller.verifyTOTP('000000').catch(error => error)

  expect(result).toMatchObject({
    name: 'MfaError',
    code: 'INVALID_CODE',
    message: 'invalid code',
  })
  expect(result).not.toBe(error)
  expect(result.cause).toBe(error)
})

test('TC-010 clears a failed verification without swallowing the error', async () => {
  const error = Object.assign(new Error('invalid code'), {
    code: 'INVALID_CODE',
  })
  let calls = 0
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      calls += 1
      if (calls === 1) {
        throw error
      }
    },
  })
  const controller = new VerifyController(adapter)

  await expect(controller.verifyTOTP('000000')).rejects.toMatchObject({
    code: 'INVALID_CODE',
    message: 'invalid code',
  })
  await expect(controller.verifyTOTP('123456')).resolves.toBeUndefined()

  expect(adapter.verifyTOTP).toHaveBeenCalledTimes(2)
})

test('TC-010 maps backend error payloads in the Controller', async () => {
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw {
        code: 422,
        msg: '请求过于频繁',
        token: 'must-not-leak',
      }
    },
  })
  const controller = new VerifyController(adapter)

  const result = await controller.verifyTOTP('123456').catch(error => error)

  expect(result).toMatchObject({
    name: 'MfaError',
    code: '422',
    message: '请求过于频繁',
  })
  expect(result).not.toHaveProperty('token')
})

test('TC-011 maps network failures to NETWORK_ERROR', async () => {
  const adapter = createMockMfaAdapter({
    verifyTOTP: async () => {
      throw Object.assign(new Error('connection reset'), {
        code: 'ECONNRESET',
      })
    },
  })
  const controller = new VerifyController(adapter)

  const result = await controller.verifyTOTP('123456').catch(error => error)

  expect(result).toMatchObject({ code: 'NETWORK_ERROR' })
  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()
})

test('TC-012 does not submit duplicate activation or verification requests', async () => {
  const activation = createDeferred<typeof activationFixture>()
  const verification = createDeferred<void>()
  const adapter = createMockMfaAdapter({
    activate: () => activation.promise,
    verifyTOTP: () => verification.promise,
  })
  const enrollController = new EnrollController(adapter)
  const verifyController = new VerifyController(adapter)

  const firstActivation = enrollController.activate('123456')
  const secondActivation = enrollController.activate('123456')
  const firstVerification = verifyController.verifyTOTP('123456')
  const secondVerification = verifyController.verifyTOTP('123456')

  expect(adapter.activate).toHaveBeenCalledOnce()
  expect(adapter.verifyTOTP).toHaveBeenCalledOnce()

  activation.resolve(activationFixture)
  verification.resolve()
  await Promise.allSettled([
    firstActivation,
    secondActivation,
    firstVerification,
    secondVerification,
  ])
})

test('TC-013 disposes Controllers and prevents later operations', async () => {
  const adapter = createMockMfaAdapter()
  const controller = new EnrollController(adapter) as EnrollController & {
    dispose?: () => void
  }

  await controller.initialize()
  expect(controller.dispose).toBeTypeOf('function')

  controller.dispose?.()
  const result = await controller.initialize().catch(error => error)

  expect(result).toMatchObject({ code: 'CONTROLLER_DISPOSED' })
})

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })

  return { promise, resolve, reject }
}
