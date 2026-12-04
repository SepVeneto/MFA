import { expect, test } from '@rstest/core';
import {
  createMockMfaApi,
  enrollmentFixture,
} from '../support/mock-mfa-api';
import { TODO_createMfaController } from '../support/todo-mfa-controller';

test('CORE-001 [P0] creates an idle controller without calling the API', () => {
  const { api, mocks } = createMockMfaApi();
  const controller = TODO_createMfaController({ api });

  expect(controller.getState()).toEqual({ phase: 'idle' });
  expect(mocks.createEnrollment).not.toHaveBeenCalled();
  expect(mocks.confirmEnrollment).not.toHaveBeenCalled();

  controller.dispose();
});

test('CORE-002 [P0] notifies subscribers and stops after unsubscribe', async () => {
  const { api } = createMockMfaApi();
  const controller = TODO_createMfaController({ api });
  const statesA: unknown[] = [];
  const statesB: unknown[] = [];

  const unsubscribeA = controller.subscribe((state) => statesA.push(state));
  controller.subscribe((state) => statesB.push(state));

  await controller.startEnrollment();
  unsubscribeA();
  controller.reset();

  expect(statesA).toHaveLength(2);
  expect(statesB).toHaveLength(3);

  controller.dispose();
});

test('CORE-004 [P1] reset clears enrollment context and returns to idle', async () => {
  const { api } = createMockMfaApi();
  const controller = TODO_createMfaController({ api });

  await controller.startEnrollment();
  expect(controller.getState()).toEqual({
    phase: 'enrollment_ready',
    ...enrollmentFixture,
  });

  controller.reset();

  expect(controller.getState()).toEqual({ phase: 'idle' });
  controller.dispose();
});
