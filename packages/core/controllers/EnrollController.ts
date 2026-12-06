import type { ActivationResult, EnrollmentInfo, MFAAdapter } from '../types'
import {
  createControllerDisposedError,
  invokeAdapterMethod,
} from '../errors'
import type { MfaError } from '../errors'

type MfaErrorHandler = (error: MfaError) => void

export class EnrollController {
  private adapter: MFAAdapter | null
  private disposed = false
  private activeInitialization: Promise<EnrollmentInfo> | null = null
  private activeActivation: Promise<ActivationResult> | null = null

  constructor(
    adapter: MFAAdapter,
    private readonly onError?: MfaErrorHandler,
  ) {
    this.adapter = adapter
  }

  initialize(): Promise<EnrollmentInfo> {
    const inactiveError = this.getInactiveError()
    if (inactiveError) {
      return this.fail(inactiveError)
    }

    if (this.activeInitialization) {
      return this.activeInitialization
    }

    const operation = invokeAdapterMethod<EnrollmentInfo>(
      this.adapter,
      'getEnrollmentInfo',
    ).catch((error: MfaError) => {
      this.notifyError(error)
      throw error
    }).finally(() => {
      if (this.activeInitialization === operation) {
        this.activeInitialization = null
      }
    })
    this.activeInitialization = operation
    return operation
  }

  activate(code: string): Promise<ActivationResult> {
    const inactiveError = this.getInactiveError()
    if (inactiveError) {
      return this.fail(inactiveError)
    }

    if (this.activeActivation) {
      return this.activeActivation
    }

    const operation = invokeAdapterMethod<ActivationResult>(
      this.adapter,
      'activate',
      code,
    ).catch((error: MfaError) => {
      this.notifyError(error)
      throw error
    }).finally(() => {
      if (this.activeActivation === operation) {
        this.activeActivation = null
      }
    })
    this.activeActivation = operation
    return operation
  }

  dispose() {
    if (this.disposed) {
      return
    }

    this.disposed = true
    this.adapter = null
    this.activeInitialization = null
    this.activeActivation = null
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
