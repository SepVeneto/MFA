import type { MFAAdapter } from '../core'
import { EnrollController, VerifyController } from '../core'
import { enroll, verify } from '../default-ui'

export type {
  ActivationResult,
  EnrollmentInfo,
  MFAAdapter,
} from '../core'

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
