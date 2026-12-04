import type { MfaApi } from './mock-mfa-api';

export type MfaError = {
  code: 'invalid_code' | 'network_error' | 'expired' | 'rate_limited';
  message: string;
};

export type MfaState =
  | { phase: 'idle' }
  | { phase: 'enrollment_loading' }
  | {
      phase: 'enrollment_ready';
      enrollmentId: string;
      qrCode: string;
    }
  | { phase: 'verifying'; challengeId: string }
  | { phase: 'verified' }
  | { phase: 'completed'; recoveryCodes: string[] }
  | { phase: 'error'; error: MfaError; enrollmentId?: string };

export type MfaController = {
  getState: () => MfaState;
  subscribe: (listener: (state: MfaState) => void) => () => void;
  startEnrollment: () => Promise<void>;
  confirmEnrollment: (input: { code: string }) => Promise<void>;
  startVerification: (input: { challengeId: string }) => void;
  verifyTotp: (code: string) => Promise<void>;
  verifyRecoveryCode: (recoveryCode: string) => Promise<void>;
  reset: () => void;
  dispose: () => void;
};

export type CreateMfaControllerOptions = { api: MfaApi };

/**
 * TDD seam for the future MFA core implementation.
 *
 * Keep this function in the test contract until packages/core exposes the
 * real controller factory. No production implementation belongs in tests.
 */
export function TODO_createMfaController(
  _options: CreateMfaControllerOptions,
): MfaController {
  throw new Error(
    'TODO_createMfaController: replace with the packages/core controller factory',
  );
}
