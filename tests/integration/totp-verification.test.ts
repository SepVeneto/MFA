import { expect, test } from '@rstest/core';
import { createMockMfaApi } from '../support/mock-mfa-api';
import { TODO_createMfaController } from '../support/todo-mfa-controller';

const challengeId = 'challenge-001';

test('CHL-001 [P0] verifies a TOTP challenge with the expected payload', async () => {
  const { api, mocks } = createMockMfaApi();
  const controller = TODO_createMfaController({ api });

  controller.startVerification({ challengeId });
  await controller.verifyTotp('123456');

  expect(mocks.verifyTotp).toHaveBeenCalledTimes(1);
  expect(mocks.verifyTotp).toHaveBeenCalledWith({
    challengeId,
    code: '123456',
  });
  expect(controller.getState()).toEqual({ phase: 'verified' });

  controller.dispose();
});

test('CHL-002 [P0] does not enter verified after an invalid code', async () => {
  const { api } = createMockMfaApi({
    verifyTotp: async () => {
      throw Object.assign(new Error('invalid code'), { code: 'invalid_code' });
    },
  });
  const controller = TODO_createMfaController({ api });

  controller.startVerification({ challengeId });
  await expect(controller.verifyTotp('000000')).rejects.toThrow('invalid code');

  expect(controller.getState()).toMatchObject({
    phase: 'error',
    error: { code: 'invalid_code' },
  });
  expect(controller.getState()).not.toEqual({ phase: 'verified' });

  controller.dispose();
});
