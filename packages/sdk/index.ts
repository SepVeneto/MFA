import { enroll, verify } from '../components/flow'
import { EnrollController, VerifyController } from '../controller'

export interface EnrollmentInfo {
  secret: string
  otpauthUri: string
}

interface ActivationResult {
  recoveryCodes: string[]
}

export interface MFAAdapter {
  getEnrollmentInfo: () => Promise<EnrollmentInfo>
  activate: (code: string) => Promise<ActivationResult>
  verifyTOTP: (code: string) => Promise<unknown>
  verifyRecoveryCode: (code: string) => Promise<unknown>
}

export function createMFA(options: { adapter: MFAAdapter }) {
  const { adapter } = options

  function invokeVerify() {
    const controller = new VerifyController(adapter)
    return verify(controller)
  }

  function invokeEnroll() {
    const controller = new EnrollController(adapter)
    return enroll(controller)
  }
  return {
    verify: invokeVerify,
    enroll: invokeEnroll,
  }
}
