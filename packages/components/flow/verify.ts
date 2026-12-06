import type { VerifyController } from '../../controller'
import { css, html, LitElement } from 'lit'
import { customElement, state } from 'lit/decorators.js'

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
      width: min(400px, calc(100vw - 40px));
      box-sizing: border-box;
      padding: 28px;
      border: 1px solid #e4e4e7;
      border-radius: var(--totp-radius);
      background: #fff;
      color: inherit;
      box-shadow: 0 24px 80px rgb(0 0 0 / 16%);
      overflow: visible;
      animation: dialog-in 160ms ease-out;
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
      color: var(--totp-error);
      font-size: 12px;
      margin-top: 10px;
      min-height: 18px;
    }

    .error:empty {
      display: none;
    }

    .recovery {
      display: flex;
      align-items: flex-start;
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

  private verifyPromise: Promise<void>
  private verifyResolve: () => void
  private verifyReject: () => void

  constructor() {
    super()
    const { promise, resolve, reject } = Promise.withResolvers<void>()
    this.verifyPromise = promise
    this.verifyResolve = resolve
    this.verifyReject = reject
  }

  @state()
  private accessor controller!: VerifyController

  public async open(controller: VerifyController) {
    this.controller = controller
    return this.verifyPromise
  }

  private async handleVerify(evt: CustomEvent) {
    this.loading = true
    try {
      await this.controller.verifyTOTP(evt.detail.value)
      this.verifyResolve()
    }
    finally {
      this.loading = false
    }
  }

  private handleCancel() {
    this.verifyReject()
  }

  private async handleRecovery(evt: CustomEvent) {
    this.loading = true
    try {
      await this.controller.verifyRecoveryCode(evt.detail.value)
      this.verifyResolve()
    }
    finally {
      this.loading = false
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
          <div class="header">
            <div class="icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
                stroke-linejoin="round">
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <h2 id="title">验证你的身份</h2>
              <p class="subtitle">安全验证 · 双重身份认证</p>
            </div>
          </div>

          <p id="description" class="hint">
            为了保护你的账户安全，请完成双重身份验证。
          </p>

          <section class="content">
            <label class="label" for="totp-code">
              身份验证器验证码
            </label>

            <p class="hint">
              打开 Google Authenticator 或其他身份验证器应用，
              输入当前显示的 6 位验证码。
            </p>

            <mfa-input
              auto-focus
              @complete=${this.handleVerify}
            />

            <div id="totp-error" class="error" role="alert">
              ${this.error}
            </div>
          </section>

          ${this.showRecovery
            ? html`
            <div class="recovery">
              <div class="recovery-icon">
                <svg width="18" height="18" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="3" y="5" width="18" height="14" rx="2"/>
                  <path d="M7 9h10M7 13h6"/>
                </svg>
              </div>

              <div>
                <div class="recovery-title">
                  找不到验证码？
                </div>
                <div class="recovery-description">
                  如果无法访问身份验证器，可以使用账户的恢复码完成验证。
                </div>
                <button
                  type="button"
                  ?disabled=${this.loading}
                  @click=${this.handleRecovery}
                >
                  使用恢复码 →
                </button>
              </div>
            </div>
          `
            : ''}

          <footer>
            <button
              class="submit"
              type="button"
              ?disabled=${this.loading || this.code.length !== 6}
              @click=${this.handleVerify}
            >
              ${this.loading ? '正在验证…' : '验证并继续'}
            </button>

            <button
              class="cancel"
              type="button"
              ?disabled=${this.loading}
              @click=${this.handleCancel}
            >
              返回登录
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
