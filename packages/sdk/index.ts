import type {
  MFAAdapter,
  MfaError,
  MfaFlowResult,
} from '../core'
import {
  EnrollController,
  VerifyController,
} from '../core'
import { enroll, verify } from '../default-ui'

export { MfaError } from '../core'

export type {
  ActivationResult,
  EnrollmentInfo,
  MFAAdapter,
  MfaFlowResult,
} from '../core'

export interface MfaOptions {
  adapter: MFAAdapter
  onError?: (error: MfaError) => void
  recoveryCodeFormatter?: string
}

export function createMFA(options: MfaOptions) {
  if (!options?.adapter || typeof options.adapter !== 'object') {
    throw new TypeError('MFA adapter is required')
  }

  const { adapter, onError, recoveryCodeFormatter } = options
  let activeEnrollment: Promise<MfaFlowResult> | null = null
  let activeVerification: Promise<MfaFlowResult> | null = null

  function invokeVerify(): Promise<MfaFlowResult> {
    if (activeVerification) {
      return activeVerification
    }

    const flow = verify(
      new VerifyController(adapter, onError),
      recoveryCodeFormatter,
    ).finally(() => {
      if (activeVerification === flow) {
        activeVerification = null
      }
    })
    activeVerification = flow
    return flow
  }

  function invokeEnroll(): Promise<MfaFlowResult> {
    if (activeEnrollment) {
      return activeEnrollment
    }

    const flow = enroll(new EnrollController(adapter, onError)).finally(() => {
      if (activeEnrollment === flow) {
        activeEnrollment = null
      }
    })
    activeEnrollment = flow
    return flow
  }

  return {
    verify: invokeVerify,
    enroll: invokeEnroll,
  }
}
