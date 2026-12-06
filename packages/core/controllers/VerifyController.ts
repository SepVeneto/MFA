import type { MFAAdapter } from '../types'

export class VerifyController {
  private readonly adapter: MFAAdapter
  constructor(adapter: MFAAdapter) {
    this.adapter = adapter
  }

  verifyTOTP(code: string) {
    return this.adapter.verifyTOTP(code)
  }

  verifyRecoveryCode(code: string) {
    return this.adapter.verifyRecoveryCode(code)
  }
}
