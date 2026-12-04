# MFA Rstest contract tests

These tests are the first TDD slice for the MFA core flow. They use Rstest's
Node test environment only; no Node server, HTTP listener, or real auth service
is started. `createMockMfaApi()` is the API boundary double and records calls
with `rs.fn()`.

The core package is intentionally empty at this stage. The test-only
`TODO_createMfaController()` function is the replacement seam for the future
`packages/core` controller factory. The suite is expected to fail until that
factory is implemented; the assertions define the initial contract for the
implementation.
