# MFA Rstest tests

These tests describe the behavior currently exposed by `packages`:

- Controllers delegate enrollment and verification calls to `MFAAdapter`.
- `<mfa-input>` provides the fixed six-digit native-input/shadow-cell UI.
- `<mfa-qrcode>` renders the states implemented by the current component.

`createMockMfaAdapter()` records adapter calls with `rs.fn()` and uses the
public contract from `packages/core`. Component tests opt into Happy DOM per
file; controller tests run in the Node environment.
