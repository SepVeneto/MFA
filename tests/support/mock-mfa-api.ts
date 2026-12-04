import { rs } from '@rstest/core';

export const enrollmentFixture = {
  enrollmentId: 'enrollment-001',
  qrCode: 'otpauth://totp/example:user@example.com?secret=JBSWY3DPEHPK3PXP',
};

export const recoveryCodesFixture = ['recovery-001', 'recovery-002'];

export type MfaApi = {
  createEnrollment: () => Promise<typeof enrollmentFixture>;
  confirmEnrollment: (input: {
    enrollmentId: string;
    code: string;
  }) => Promise<{ recoveryCodes: string[] }>;
  verifyTotp: (input: { challengeId: string; code: string }) => Promise<void>;
  verifyRecoveryCode: (input: {
    challengeId: string;
    recoveryCode: string;
  }) => Promise<void>;
};

type MockMfaApiOptions = {
  createEnrollment?: MfaApi['createEnrollment'];
  confirmEnrollment?: MfaApi['confirmEnrollment'];
  verifyTotp?: MfaApi['verifyTotp'];
  verifyRecoveryCode?: MfaApi['verifyRecoveryCode'];
};

/**
 * Test-only API double. It never starts a server and records every request
 * through Rstest mock functions so each test can assert the adapter contract.
 */
export function createMockMfaApi(options: MockMfaApiOptions = {}) {
  const api = {
    createEnrollment: rs.fn(
      options.createEnrollment ?? (async () => enrollmentFixture),
    ),
    confirmEnrollment: rs.fn(
      options.confirmEnrollment ??
        (async () => ({ recoveryCodes: recoveryCodesFixture })),
    ),
    verifyTotp: rs.fn(options.verifyTotp ?? (async () => undefined)),
    verifyRecoveryCode: rs.fn(
      options.verifyRecoveryCode ?? (async () => undefined),
    ),
  };

  return { api, mocks: api };
}

export function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, resolve, reject };
}
