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
  MfaFlowStatus,
} from '../core'

export interface RecoveryCodesOptions {
  /** 是否启用恢复码能力 */
  enable: boolean
  /** 恢复码输入格式，如 `xxxxx-xxxxx`；缺省时使用内置默认格式 */
  formatter?: string
}

export interface MfaOptions {
  adapter: MFAAdapter
  onError?: (error: MfaError) => void
  /**
   * 恢复码配置，缺省或 `enable: false` 时关闭恢复码能力。
   * 关闭后：验证弹窗不提供恢复码入口，绑定流程在激活成功后直接完成。
   */
  recoveryCodes?: RecoveryCodesOptions
}

export function createMFA(options: MfaOptions) {
  if (!options?.adapter || typeof options.adapter !== 'object') {
    throw new TypeError('MFA adapter is required')
  }

  const { adapter, onError, recoveryCodes } = options
  const enableRecoveryCodes = recoveryCodes?.enable === true
  const recoveryCodeFormatter = recoveryCodes?.formatter
  let activeEnrollment: Promise<MfaFlowResult> | null = null
  let activeVerification: Promise<MfaFlowResult> | null = null

  function invokeVerify(): Promise<MfaFlowResult> {
    if (activeVerification) {
      return activeVerification
    }

    const flow = verify(
      new VerifyController(adapter, onError),
      recoveryCodeFormatter,
      enableRecoveryCodes,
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

    const flow = enroll(
      new EnrollController(adapter, onError),
      enableRecoveryCodes,
    ).finally(() => {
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
