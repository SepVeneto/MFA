import type { MFAAdapter } from './types'

export type MfaErrorCode = string

const networkErrorCodes = new Set([
  'EAI_AGAIN',
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENETUNREACH',
  'ENOTFOUND',
  'ERR_NETWORK',
  'ETIMEDOUT',
  'NETWORK_ERROR',
])

export class MfaError extends Error {
  constructor(
    public readonly code: MfaErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'MfaError'
  }
}

export function createControllerDisposedError() {
  return new MfaError(
    'CONTROLLER_DISPOSED',
    'The MFA controller has been disposed',
  )
}

export function createUnsupportedOperationError(operation: string) {
  return new MfaError(
    'UNSUPPORTED_OPERATION',
    `Unsupported Adapter operation: ${operation}`,
  )
}

export function normalizeMfaError(error: unknown): MfaError {
  if (error instanceof MfaError) {
    return error
  }

  if (isNetworkError(error)) {
    return new MfaError(
      'NETWORK_ERROR',
      '网络请求失败，请稍后重试',
      { cause: error },
    )
  }

  return new MfaError(
    getErrorCode(error),
    getErrorMessage(error),
    { cause: error },
  )
}

export function invokeAdapterMethod<T>(
  adapter: MFAAdapter | null,
  operation: keyof MFAAdapter,
  ...args: unknown[]
): Promise<T> {
  const method = (
    adapter as unknown as Record<string, unknown> | null
  )?.[operation]

  if (typeof method !== 'function') {
    return Promise.reject(createUnsupportedOperationError(operation))
  }

  try {
    return Promise.resolve(
      (method as (...methodArgs: unknown[]) => Promise<T>)
        .apply(adapter, args),
    ).catch((error: unknown) => {
      throw normalizeMfaError(error)
    })
  }
  catch (error) {
    return Promise.reject(normalizeMfaError(error))
  }
}

function isNetworkError(error: unknown) {
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const { code, message } = error as {
    code?: unknown
    message?: unknown
  }

  if (typeof code === 'string' && networkErrorCodes.has(code)) {
    return true
  }

  return typeof message === 'string'
    && /failed to fetch|fetch failed|networkerror/i.test(message)
}

function getErrorCode(error: unknown) {
  if (typeof error !== 'object' || error === null) {
    return 'UNKNOWN_ERROR'
  }

  const { code } = error as { code?: unknown }
  if (typeof code === 'string' && code) {
    return code
  }
  if (typeof code === 'number') {
    return String(code)
  }

  return 'UNKNOWN_ERROR'
}

function getErrorMessage(error: unknown) {
  if (typeof error === 'string' && error) {
    return error
  }

  if (typeof error === 'object' && error !== null) {
    const { message, msg } = error as {
      message?: unknown
      msg?: unknown
    }
    if (typeof message === 'string' && message) {
      return message
    }
    if (typeof msg === 'string' && msg) {
      return msg
    }
  }

  return '操作失败，请稍后重试'
}
