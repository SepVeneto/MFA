export interface EnrollmentInfo {
  secret: string
  otpauthUri: string
}

export interface ActivationResult {
  recoveryCodes?: string[]
}

export interface MfaFlowResult {
  status: 'success' | 'cancelled'
}

export interface MFAAdapter {
  getEnrollmentInfo: () => Promise<EnrollmentInfo>
  activate: (code: string) => Promise<ActivationResult>
  verifyTOTP: (code: string) => Promise<unknown>
  verifyRecoveryCode?: (code: string) => Promise<unknown>
}
