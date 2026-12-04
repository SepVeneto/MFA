import { expect, test } from '@rstest/core';
import { createMockMfaApi } from '../support/mock-mfa-api';
import { TODO_createMfaController } from '../support/todo-mfa-controller';

test('REC-001 [P0] verifies a recovery code through the same challenge flow', async () => {
  const { api, mocks } = createMockMfaApi();
  const controller = TODO_createMfaController({ api });

  controller.startVerification({ challengeId: 'challenge-001' });
  await controller.verifyRecoveryCode('recovery-001');

  expect(mocks.verifyRecoveryCode).toHaveBeenCalledTimes(1);
  expect(mocks.verifyRecoveryCode).toHaveBeenCalledWith({
    challengeId: 'challenge-001',
    recoveryCode: 'recovery-001',
  });
  expect(controller.getState()).toEqual({ phase: 'verified' });

  controller.dispose();
});

test('REC-002 [P0] rejects an invalid recovery code without reporting success', async () => {
  const { api } = createMockMfaApi({
    verifyRecoveryCode: async () => {
      throw Object.assign(new Error('invalid recovery code'), {
        code: 'invalid_code',
      });
    },
  });
  const controller = TODO_createMfaController({ api });

  controller.startVerification({ challengeId: 'challenge-001' });
  await expect(
    controller.verifyRecoveryCode('recovery-invalid'),
  ).rejects.toThrow('invalid recovery code');

  expect(controller.getState()).toMatchObject({
    phase: 'error',
    error: { code: 'invalid_code' },
  });
  expect(controller.getState()).not.toEqual({ phase: 'verified' });

  controller.dispose();
});
