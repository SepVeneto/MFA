import type { MfaError } from '../errors'
import type { MFAAdapter } from '../types'
import {
  createControllerDisposedError,
  invokeAdapterMethod,
} from '../errors'

type MfaErrorHandler = (error: MfaError) => void

export class VerifyController {
  private adapter: MFAAdapter | null
  private disposed = false
  private activeVerification: Promise<unknown> | null = null

  constructor(
    adapter: MFAAdapter,
    private readonly onError?: MfaErrorHandler,
  ) {
    this.adapter = adapter
  }

  verifyTOTP(code: string) {
    return this.verify('verifyTOTP', code)
  }

  verifyRecoveryCode(code: string) {
    return this.verify('verifyRecoveryCode', code)
  }

  dispose() {
    if (this.disposed) {
      return
    }

    this.disposed = true
    this.adapter = null
    this.activeVerification = null
  }

  private verify(
    operation: 'verifyTOTP' | 'verifyRecoveryCode',
    code: string,
  ) {
    const inactiveError = this.getInactiveError()
    if (inactiveError) {
      return this.fail(inactiveError)
    }

    if (this.activeVerification) {
      return this.activeVerification
    }

    const verification = invokeAdapterMethod<unknown>(
      this.adapter,
      operation,
      code,
    ).catch((error: MfaError) => {
      this.notifyError(error)
      throw error
    }).finally(() => {
      if (this.activeVerification === verification) {
        this.activeVerification = null
      }
    })
    this.activeVerification = verification
    return verification
  }

  private getInactiveError() {
    return this.disposed || !this.adapter
      ? createControllerDisposedError()
      : null
  }

  private fail(error: MfaError) {
    this.notifyError(error)
    return Promise.reject(error)
  }

  private notifyError(error: MfaError) {
    try {
      this.onError?.(error)
    }
    catch {
      // Error observers must not replace the Controller operation error.
    }
  }
}
