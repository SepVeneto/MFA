import type { ActivationResult, EnrollmentInfo, MFAAdapter } from '../../packages/core'
import { createMFA } from '../../packages/sdk'

export type MfaFlowMode = 'enrollment' | 'verify'

export interface MfaFlowResult {
  status: 'success' | 'cancelled' | 'error'
}

export interface MfaClient {
  open: (options: { mode: MfaFlowMode }) => Promise<MfaFlowResult>
  createController: (options: { mode: MfaFlowMode }) => {
    dispose: () => void
  }
}

export interface ControllerLike {
  initialize?: () => Promise<EnrollmentInfo>
  activate?: (code: string) => Promise<ActivationResult>
  verifyTOTP?: (code: string) => Promise<unknown>
  verifyRecoveryCode?: (code: string) => Promise<unknown>
  dispose?: () => void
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

export function openClientFlow(
  client: MfaClient,
  mode: MfaFlowMode,
): Promise<unknown> {
  const open = (client as Partial<MfaClient>).open
  if (typeof open === 'function') {
    return open.call(client, { mode })
  }

  const legacy = client as unknown as {
    enroll?: () => Promise<unknown>
    verify?: () => Promise<unknown>
  }
  const legacyFlow = mode === 'enrollment' ? legacy.enroll : legacy.verify
  if (typeof legacyFlow !== 'function') {
    throw new TypeError(`Missing ${mode} flow entry`)
  }

  return legacyFlow.call(client)
}

export function settle<T>(promise: Promise<T>) {
  return Promise.resolve(promise).then(
    value => ({ status: 'fulfilled' as const, value }),
    (error: unknown) => ({ status: 'rejected' as const, error }),
  )
}
