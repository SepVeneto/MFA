import type { MfaError, MfaFlowResult, VerifyController } from '../core'
import { css, html, LitElement } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import {
  DEFAULT_RECOVERY_CODE_FORMATTER,
  getFormatterValueLength,
} from '../components/primitives/recovery-code'
import { renderRecoveryHeader, renderTotpHeader } from './components/header'
import { MfaFlowLifecycle } from './flow'
import '../components/primitives/input'

@customElement('mfa-verify')
export class MfaVerify extends LitElement {
  static styles = css`
    :host {
      --totp-primary: #2563eb;
      --totp-error: #dc2626;
      --totp-radius: 12px;
      --totp-cell-size: 48px;

      font-family: inherit;
      color: #18181b;
    }

    .totp-overlay {
      position: fixed;
      inset: 0;
      z-index: 9999;

      display: grid;
      place-items: center;

      background: rgb(0 0 0 / 42%);
      backdrop-filter: blur(2px);
    }

    .totp-dialog {
      --dialog-width: 500px;

      width: min(var(--dialog-width), calc(100vw - 40px));
      box-sizing: border-box;
      padding: 28px;
      border: 1px solid #e4e4e7;
      border-radius: var(--totp-radius);
      background: #fff;
      color: inherit;
      box-shadow: 0 24px 80px rgb(0 0 0 / 16%);
      overflow: visible;
      animation: dialog-in 160ms ease-out;
      transition: width 160ms ease-out;
    }

    @keyframes dialog-in {
      from {
        opacity: 0;
        transform: translateY(8px) scale(.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .header {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 24px;
    }

    .icon {
      width: 46px;
      height: 46px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      border-radius: 12px;
      color: var(--totp-primary);
      background: #eff6ff;
    }

    .icon svg {
      width: 25px;
      height: 25px;
    }

    .subtitle {
      margin: 0;
      color: #71717a;
      font-size: 13px;
      line-height: 1.5;
    }
    .content {
      margin-top: 26px;
    }

    .label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 9px;
    }

    .hint {
      color: #71717a;
      font-size: 12px;
      line-height: 1.6;
      margin: 0 0 20px;
    }

    .error {
      display: block;
      width: 100%;
      box-sizing: border-box;
      color: var(--totp-error);
      padding: 10px 12px;
      border: 1px solid #fecaca;
      border-radius: 8px;
      background: #fef2f2;
      font-size: 12px;
      font-weight: 600;
      margin-top: 10px;
      min-height: 18px;
    }

    .recovery {
      display: flex;
      align-items: flex-start;
      flex-direction: column;
      gap: 10px;
      padding: 13px;
      margin-top: 18px;
      border-radius: 8px;
      background: #f4f4f5;
    }

    .recovery-icon {
      color: #71717a;
      flex-shrink: 0;
    }

    .recovery-title {
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .recovery-description {
      color: #71717a;
      font-size: 11px;
      line-height: 1.5;
    }

    .recovery button {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-top: 7px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--totp-primary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    footer {
      margin-top: 24px;
    }

    .submit {
      width: 100%;
      height: 44px;
      border: none;
      border-radius: 8px;
      background: var(--totp-primary);
      color: #fff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }

    .submit:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    .cancel {
      width: 100%;
      margin-top: 12px;
      padding: 5px;
      border: none;
      background: none;
      color: #71717a;
      font-size: 12px;
      cursor: pointer;
    }

    .cancel:hover,
    .recovery button:hover {
      text-decoration: underline;
    }

    .security-note {
      text-align: center;
      color: #a1a1aa;
      font-size: 11px;
      margin: 18px 0 0;
    }

    @media (prefers-reduced-motion: reduce) {
      .totp-dialog[open] {
        animation: none;
      }
    }

    @media (max-width: 480px) {
      .totp-dialog {
        padding: 24px 20px;
      }
    }
  `

  @state()
  private accessor error = ''

  @state()
  private accessor loading = false

  @state()
  private accessor code = ''

  @state()
  public accessor showRecovery = true

  @state()
  private accessor verificationMethod: 'totp' | 'recovery' = 'totp'

  @state()
  private accessor recoveryEnabled = false

  @state()
  private accessor recoveryCodeFormatter = DEFAULT_RECOVERY_CODE_FORMATTER

  private verifyPromise: Promise<MfaFlowResult>
  private verifyResolve: (result: MfaFlowResult) => void
  private lifecycle: MfaFlowLifecycle
  private opened = false

  constructor() {
    super()
    const { promise, resolve } = Promise.withResolvers<MfaFlowResult>()
    this.verifyPromise = promise
    this.verifyResolve = resolve
    this.lifecycle = new MfaFlowLifecycle((result) => {
      this.verifyResolve(result)
      this.remove()
    })
  }

  connectedCallback() {
    super.connectedCallback()
  }

  disconnectedCallback() {
    super.disconnectedCallback()

    // A dialog can be briefly detached while its host updates the DOM. Do
    // not turn that transient detach into a cancellation before the flow has
    // even been opened.
    if (!this.opened) {
      return
    }

    queueMicrotask(() => {
      if (!this.isConnected) {
        // Detaching is a host-side event, not a user decision. It settles as
        // `detached` so the business side never mistakes it for a failed
        // authentication, and it never overrides an in-flight verification.
        this.lifecycle.requestCancel('detached')
      }
    })
  }

  @state()
  private accessor controller!: VerifyController

  public async open(
    controller: VerifyController,
    recoveryCodeFormatter?: string,
    enableRecoveryCodes = false,
  ) {
    this.opened = true
    this.controller = controller
    this.recoveryEnabled = enableRecoveryCodes
    if (recoveryCodeFormatter !== undefined) {
      this.recoveryCodeFormatter = recoveryCodeFormatter
    }
    return this.verifyPromise
  }

  private handleInput(evt: CustomEvent<{ value: string }>) {
    this.code = evt.detail.value
  }

  private handleVerify(
    evt: MouseEvent | CustomEvent<{ value?: string }>,
  ) {
    const value = evt instanceof CustomEvent
      ? evt.detail?.value ?? this.code
      : this.code
    return this.runVerification(() =>
      this.verificationMethod === 'recovery'
        ? this.controller.verifyRecoveryCode(value)
        : this.controller.verifyTOTP(value),
    )
  }

  private handleCancel() {
    this.lifecycle.requestCancel('user')
  }

  private switchToRecovery() {
    if (!this.recoveryEnabled) {
      return
    }

    this.verificationMethod = 'recovery'
    this.showRecovery = false
    this.code = ''
    this.error = ''
  }

  private switchToTOTP() {
    this.verificationMethod = 'totp'
    this.showRecovery = true
    this.code = ''
    this.error = ''
  }

  private async runVerification(operation: () => Promise<unknown>) {
    if (this.loading || this.lifecycle.isSettled) {
      return
    }

    this.loading = true
    this.error = ''

    try {
      await this.lifecycle.begin(operation())
      // The server confirmed the verification. Success wins over any
      // cancellation that arrived while the request was in flight.
      this.lifecycle.succeed()
    }
    catch (error) {
      // If a cancellation was deferred, the Dialog is no longer interactive
      // and cannot render the error; settle with the cancellation reason.
      if (this.lifecycle.fail()) {
        return
      }

      this.error = (error as MfaError).message
      await this.updateComplete
    }
    finally {
      if (!this.lifecycle.isSettled) {
        this.loading = false
      }
    }
  }

  render() {
    return html`
      <div class="totp-overlay">
        <div
          class="totp-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledy="totp-title"
        >
          ${this.verificationMethod === 'totp' ? renderTotpHeader() : renderRecoveryHeader()}

          <p id="description" class="hint">
            为了保护你的账户安全，请完成双重身份验证。
          </p>

          <section class="content">
            <label class="label" for="totp-code">
              ${this.verificationMethod === 'recovery'
                ? '恢复码验证'
                : '身份验证器验证码'}
            </label>

            <p class="hint">
              ${this.verificationMethod === 'recovery'
                ? '请输入一条未使用的恢复码完成验证。'
                : '打开身份验证器应用，输入当前显示的 6 位验证码。'}
            </p>

            <div>
            ${this.showRecovery
              ? html`
            <mfa-input
              auto-focus
              style="display: flex; justify-content: center;"
              @input=${this.handleInput}
              @complete=${this.handleVerify}
            ></mfa-input>
              `
              : html`
              <mfa-recovery-code
                auto-focus
                .formatter=${this.recoveryCodeFormatter}
                style="display: flex; justify-content: center;"
                @input=${this.handleInput}
                @complete=${this.handleVerify}
              ></mfa-recovery-code>
              `}
            </div>


            ${this.error
              ? html`
                <div
                  id="totp-error"
                  class="error"
                  role="alert"
                  aria-live="assertive"
                >
                  ${this.error}
                </div>
              `
              : ''}
          </section>

          ${!this.recoveryEnabled
            ? ''
            : this.showRecovery
              ? html`
            <div class="recovery">
              <div style="display: flex; align-items: center; gap: 8px;">
              <div class="recovery-icon">
                <svg width="18" height="18" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="3" y="5" width="18" height="14" rx="2"/>
                  <path d="M7 9h10M7 13h6"/>
                </svg>
              </div>
              <div class="recovery-title">
                找不到验证码？
              </div>
              </div>

              <div>
                <div class="recovery-description">
                  如果无法访问身份验证器，可以使用账户的恢复码完成验证。
                </div>
                <button
                  type="button"
                  ?disabled=${this.loading}
                  @click=${this.switchToRecovery}
                >
                  使用恢复码 →
                </button>
              </div>
            </div>
          `
              : html`
            <div class="recovery">
                <div class="recovery-title">
                  注意
                </div>
              <div class="recovery-description">
              每个恢复码只能使用一次，使用后立即失效。</div>
            </div>
            `}

          <footer>
            <button
              class="submit"
              type="button"
              ?disabled=${this.loading
              || this.code.length !== (this.verificationMethod === 'recovery'
                ? getFormatterValueLength(this.recoveryCodeFormatter)
                : 6)}
              @click=${this.handleVerify}
            >
              ${this.loading ? '正在验证…' : '验证并继续'}
            </button>

            <button
              class="cancel"
              type="button"
              @click=${this.verificationMethod === 'recovery'
                ? this.switchToTOTP
                : this.handleCancel}
            >
              ${this.verificationMethod === 'recovery'
                ? '使用验证码登录'
                : '返回登录'}
            </button>
          </footer>

          <p class="security-note">
            本次验证用于确认你的登录请求
          </p>
        </div>
      </div>
    `
  }
}
