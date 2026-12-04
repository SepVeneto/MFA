import { defineConfig } from '@rstest/core';

export default defineConfig({
  testEnvironment: 'node',
  clearMocks: true,
  include: ['tests/**/*.{test,spec}.{ts,tsx}'],
});
