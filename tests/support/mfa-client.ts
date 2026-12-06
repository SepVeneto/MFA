import type { MFAAdapter, MfaFlowResult } from '../../packages/core'
import { createMFA } from '../../packages/sdk'

export type MfaFlowType = 'enrollment' | 'verify'

export interface MfaClient {
  enroll: () => Promise<MfaFlowResult>
  verify: () => Promise<MfaFlowResult>
}

type CreateMFAOptions = Parameters<typeof createMFA>[0]

export function createTestClient(
  adapter: MFAAdapter,
  options: Record<string, unknown> = {},
): MfaClient {
  const input = {
    adapter,
    ...options,
  } as unknown as CreateMFAOptions

  return createMFA(input) as unknown as MfaClient
}

export function runClientFlow(
  client: MfaClient,
  flowType: MfaFlowType,
): Promise<unknown> {
  const flow = flowType === 'enrollment' ? client.enroll : client.verify
  if (typeof flow !== 'function') {
    throw new TypeError(`Missing ${flowType} flow entry`)
  }

  return flow.call(client)
}

export function settle<T>(promise: Promise<T>) {
  return Promise.resolve(promise).then(
    value => ({ status: 'fulfilled' as const, value }),
    (error: unknown) => ({ status: 'rejected' as const, error }),
  )
}
