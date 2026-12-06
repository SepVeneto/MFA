// @rstest-environment happy-dom

import type { MFAAdapter } from '../../packages/core'
import type { MfaClient } from '../support/mfa-client'
import { afterEach, expect, test } from '@rstest/core'
import { VerifyController } from '../../packages/core'
import { createMFA } from '../../packages/sdk'
import {

  createTestClient,

  settle,
} from '../support/mfa-client'
import {
  createMockMfaAdapter,
} from '../support/mock-mfa-adapter'
import {
  cleanupFlowDom,
  enterVerifyCode,
  startVerifyFlow,
} from '../support/ui'

afterEach(() => {
  cleanupFlowDom()
})

test('TC-001 creates a complete client without starting a flow', () => {
  const adapter = createMockMfaAdapter()
  const client = createTestClient(adapter)

  expect(client).toMatchObject({
    enroll: expect.any(Function),
    verify: expect.any(Function),
  })
  expect(adapter.getEnrollmentInfo).not.toHaveBeenCalled()
  expect(adapter.activate).not.toHaveBeenCalled()
  expect(adapter.verifyTOTP).not.toHaveBeenCalled()
  expect(adapter.verifyRecoveryCode).not.toHaveBeenCalled()
  expect(document.querySelector('mfa-enroll, mfa-verify')).toBeNull()
})

test('TC-002 rejects missing Adapter configuration', () => {
  expect(() =>
    createMFA({} as unknown as Parameters<typeof createMFA>[0]),
  ).toThrow(/adapter/i)
})

test('TC-003 reports an unsupported Adapter operation', async () => {
  const adapter = {
    getEnrollmentInfo: async () => {
      throw new Error('not configured')
    },
  } as unknown as MFAAdapter

  let error: unknown
  try {
    await new VerifyController(adapter).verifyTOTP('123456')
  }
  catch (caught) {
    error = caught
  }

  expect(error).toMatchObject({ code: 'UNSUPPORTED_OPERATION' })
})

test('TC-004 keeps MFAClient instances and Adapters isolated', async () => {
  const adapterA = createMockMfaAdapter()
  const adapterB = createMockMfaAdapter()
  const clientA = createTestClient(adapterA)
  const clientB = createTestClient(adapterB)

  const flowA = await startVerifyFlow(clientA)
  await enterVerifyCode(flowA.dialog, '111111')
  await flowA.result

  const flowB = await startVerifyFlow(clientB)
  await enterVerifyCode(flowB.dialog, '222222')
  await flowB.result

  expect(adapterA.verifyTOTP).toHaveBeenCalledWith('111111')
  expect(adapterA.verifyTOTP).not.toHaveBeenCalledWith('222222')
  expect(adapterB.verifyTOTP).toHaveBeenCalledWith('222222')
  expect(adapterB.verifyTOTP).not.toHaveBeenCalledWith('111111')
})

test('TC-005 follows the documented duplicate-flow policy', async () => {
  const client = createTestClient(createMockMfaAdapter())
  const enroll = (client as Partial<MfaClient>).enroll

  expect(enroll).toBeTypeOf('function')
  if (typeof enroll === 'function') {
    const first = settle(enroll.call(client))
    const second = settle(enroll.call(client))

    await Promise.resolve()
    expect(document.querySelectorAll('mfa-enroll')).toHaveLength(1)
    expect(first).toBeDefined()
    expect(second).toBeDefined()
  }
  expect(document.querySelectorAll('.totp-overlay')).toHaveLength(0)
})
