# MFA Rstest tests

Tests are organized by the `TC-001` through `TC-050` cases in
`docs/测试用例编写.md`.

- `TC-030` through `TC-033` are skipped because Headless mode is not part of
  this version.
- Tests may fail where the documented behavior is not implemented yet. Failing
  cases must not be made green by changing production code.
- Adapter calls use independent mocks from `createMockMfaAdapter()`.
- DOM tests use Happy DOM and clean up mounted elements after each case.
