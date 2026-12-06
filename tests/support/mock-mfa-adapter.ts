import type {
  ActivationResult,
  EnrollmentInfo,
  MFAAdapter,
} from '../../packages/core'
import { rs } from '@rstest/core'

export const enrollmentFixture: EnrollmentInfo = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauthUri:
    'otpauth://totp/example:user@example.com?secret=JBSWY3DPEHPK3PXP',
}

export const activationFixture: ActivationResult = {
  recoveryCodes: ['recovery-001', 'recovery-002'],
}

type MockMfaAdapterOptions = Partial<MFAAdapter>

export function createMockMfaAdapter(
  options: MockMfaAdapterOptions = {},
): MFAAdapter {
  return {
    getEnrollmentInfo: rs.fn(
      options.getEnrollmentInfo ?? (async () => enrollmentFixture),
    ),
    activate: rs.fn(
      options.activate ?? (async () => activationFixture),
    ),
    verifyTOTP: rs.fn(
      options.verifyTOTP ?? (async () => undefined),
    ),
    verifyRecoveryCode: rs.fn(
      options.verifyRecoveryCode ?? (async () => undefined),
    ),
  }
}
