import type {
  EnrollController,
  EnrollmentInfo,
  MfaError,
  MfaFlowResult,
} from '../core'
import { css, html, LitElement } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { MfaFlowLifecycle } from './flow'
import '../components/primitives/qrcode'
import '../components/primitives/input'

@customElement('mfa-enroll')
export class MfaEnroll extends LitElement {
  static styles = css`
  .totp-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999;

    display: grid;
    place-items: center;

    background: rgb(0 0 0 / 42%);
    backdrop-filter: blur(2px);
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

  .totp-dialog {
    width: 100%;
    max-width: 460px;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    background: #fff;
    color: #1f2937;
    border-radius: 12px;
    box-shadow: 0 12px 40px rgb(0 0 0 / 18%);
    font-family: system-ui, sans-serif;
  }

  header {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 24px 24px 16px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 14px;
    font-weight: 600;
  }

  p {
    margin: 6px 0 0;
    color: #6b7280;
    font-size: 13px;
    line-height: 1.6;
  }

  .icon-button {
    width: 30px;
    height: 30px;
    border: 0;
    background: transparent;
    color: #6b7280;
    font-size: 22px;
    cursor: pointer;
  }

  .content {
    padding: 0 24px 24px;
  }

  section {
    margin-top: 12px;
  }

  .qr-container {
    display: flex;
    justify-content: center;
    padding: 20px;
  }

  .qr-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 200px;
    height: 200px;
  }

  .secret-details {
    font-size: 12px;
    color: #4b5563;
  }

  .secret-details summary {
    cursor: pointer;
  }

  .secret-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 10px;
    padding: 12px;
    background: #f3f4f6;
    border-radius: 6px;
  }

  .secret-box code {
    overflow-wrap: anywhere;
    font-size: 13px;
    font-weight: 600;
  }

  .text-button {
    flex-shrink: 0;
    border: 0;
    background: transparent;
    color: #2563eb;
    cursor: pointer;
  }

  .divider {
    height: 1px;
    margin: 20px 0;
    background: #e5e7eb;
  }

  .hint {
    text-align: center;
    font-size: 12px;
  }

  .error {
    color: #dc2626;
    text-align: center;
    font-size: 12px;
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 20px;
  }

  .button {
    min-height: 38px;
    padding: 0 16px;
    border-radius: 6px;
    border: 1px solid #d1d5db;
    background: #fff;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }

  .button.primary {
    border-color: #2563eb;
    background: #2563eb;
    color: #fff;
  }

  .button.secondary {
    color: #374151;
  }

  .button.full {
    width: 100%;
  }

  .recovery-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 12px;
    padding: 16px;
    border-radius: 8px;
    background: #f3f4f6;
    text-align: center;
  }

  .recovery-list code {
    font-size: 14px;
    font-weight: 600;
  }

  .actions {
    display: flex;
    gap: 10px;
    margin-top: 14px;
  }

  .actions .button {
    flex: 1;
  }

  .notices {
    margin-top: 20px;
    padding: 14px;
    border-radius: 8px;
    background: #f3f4f6;
    font-size: 13px;
  }

  .notices p {
    font-size: 12px;
  }

  .code-input {
    margin-top: 16px;
    display: flex;
    justify-content: center;
  }

  @media (max-width: 480px) {
    .overlay {
      padding: 12px;
    }

    .header {
      padding: 20px 18px 14px;
    }

    .content {
      padding: 0 18px 20px;
    }
  }
  `

  private promiseEnroll: Promise<MfaFlowResult>
  private resolveEnroll: (result: MfaFlowResult) => void
  private lifecycle: MfaFlowLifecycle
  private opened = false

  constructor() {
    super()

    const { promise, resolve } = Promise.withResolvers<MfaFlowResult>()

    this.promiseEnroll = promise
    this.resolveEnroll = resolve
    this.lifecycle = new MfaFlowLifecycle((result) => {
      this.resolveEnroll(result)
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
        // binding, and it never overrides an in-flight activation.
        this.lifecycle.requestCancel('detached')
      }
    })
  }

  private cancel() {
    this.lifecycle.requestCancel('user')
  }

  @state()
  private accessor controller!: EnrollController

  @state()
  private accessor enrollmentInfo: EnrollmentInfo | null = null

  @state()
  private accessor secretCopied = false

  public async open(
    controller: EnrollController,
    enableRecoveryCodes = false,
  ) {
    this.opened = true
    this.controller = controller
    this.recoveryEnabled = enableRecoveryCodes
    this.error = ''
    this.secretCopied = false
    this.loading = true

    try {
      const info = await controller.initialize()
      if (this.lifecycle.isSettled) {
        return this.promiseEnroll
      }
      this.enrollmentInfo = info
    }
    catch (error) {
      if (this.lifecycle.isSettled) {
        return this.promiseEnroll
      }

      this.error = (error as MfaError).message
      this.loading = false
      await this.updateComplete
      return this.promiseEnroll
    }

    this.loading = false
    return this.promiseEnroll
  }

  private async copySecret() {
    const clipboard = navigator.clipboard
    if (!clipboard?.writeText || !this.enrollmentInfo?.secret) {
      this.showCopyError()
      return
    }

    this.error = ''
    try {
      await clipboard.writeText(this.enrollmentInfo.secret)
      this.secretCopied = true
    }
    catch (error) {
      this.showCopyError(error)
    }
  }

  private showCopyError(error?: unknown) {
    this.error = error instanceof Error && error.message
      ? error.message
      : '复制失败，请手动复制'
  }

  @state()
  private accessor error = ''

  @state()
  private accessor code = ''

  @state()
  private accessor loading = false

  private handleCodeInput(evt: CustomEvent) {
    this.code = evt.detail.value
  }

  private async handleActivate() {
    if (this.loading || this.lifecycle.isSettled || !this.enrollmentInfo) {
      return
    }

    this.loading = true
    this.error = ''

    try {
      const res = await this.lifecycle.begin(
        this.controller.activate(this.code),
      )

      // 未启用恢复码时，激活成功即完成绑定流程。
      // 服务端绑定关系已生效，成功优先于任何挂起的取消。
      if (!this.recoveryEnabled) {
        this.lifecycle.succeed()
        return
      }

      // 启用恢复码时仍需交付恢复码。
      // 绑定已在服务端生效，绝不能回退为 cancelled / detached；
      // 若 Dialog 已被宿主摘除，恢复码无法再展示，只能直接结算 success。
      const pending = this.lifecycle.end()
      if (pending === 'detached' || !this.isConnected) {
        this.lifecycle.succeed()
        return
      }

      // 用户在途时点过取消，但激活已成功且 Dialog 仍可交互：
      // 取消意图被成功覆盖，继续交付恢复码，避免用户丢失恢复码。
      this.recoveryCodes = res?.recoveryCodes ?? []
      this.step = 'recovery'
    }
    catch (error) {
      // 若期间有挂起的取消，Dialog 已不可交互，按取消原因结算。
      if (this.lifecycle.fail()) {
        return
      }

      this.error = (error as MfaError).message
    }
    finally {
      if (!this.lifecycle.isSettled) {
        this.loading = false
      }
    }
  }

  private renderSetup() {
    return html`
      <header>
        <div>
          <h2 id="dialog-title">绑定身份验证器</h2>
          <p id="dialog-description">
            使用身份验证器应用生成动态验证码，
            为账号增加额外的安全保护。
          </p>
        </div>

        <button
          class="icon-button"
          type="button"
          aria-label="关闭"
          @click=${() => this.cancel()}
        >
          ×
        </button>
      </header>

      <div class="content">
        <section>
          <h3>① 扫描二维码</h3>
          <p>
            使用 腾讯身份验证器、Google Authenticator、
            Microsoft Authenticator 或其他兼容 TOTP
            的应用扫描二维码。
          </p>

          <div class="qr-container">
            <div class="qr-box">
              ${this.error && !this.enrollmentInfo
                ? html`
                  <p class="error" role="alert">
                    ${this.error}
                  </p>
                `
                : html`
                  <mfa-qrcode
                    .value=${this.enrollmentInfo?.otpauthUri ?? ''}
                    ?loading=${!this.enrollmentInfo && this.loading}
                  ></mfa-qrcode>
                `}
            </div>
          </div>

          ${this.enrollmentInfo
            ? html`
              <details class="secret-details">
                <summary>无法扫描？手动输入设置密钥</summary>

                <div class="secret-box">
                  <code>${this.enrollmentInfo.secret}</code>

                  <button
                    type="button"
                    class="text-button"
                    @click=${this.copySecret}
                  >
                    ${this.secretCopied ? '已复制' : '复制密钥'}
                  </button>
                </div>
              </details>
            `
            : ''}
        </section>

        <div class="divider"></div>

        <section>
          <h3>② 输入动态验证码</h3>
          <p>
            在身份验证器应用中找到刚添加的账号，
            输入当前显示的 6 位验证码。
          </p>

          <mfa-input
            class="code-input"
            @input=${this.handleCodeInput}
          ></mfa-input>
          ${this.error && this.enrollmentInfo
            ? html`<p class="error" role="alert">
                ${this.error}
              </p>`
            : this.error
              ? ''
              : html`<p class="hint">
                验证码每 30 秒更新一次
              </p>`}
          
          <footer>
            <button
              type="button"
              class="button secondary"
              @click=${() => this.cancel()}
            >
              取消
            </button>

            <button
              class="button primary"
              ?disabled=${this.loading
              || !this.enrollmentInfo
              || this.code.length !== 6}
              @click=${this.handleActivate}
            >
              ${this.loading ? '验证中...' : '验证并绑定'}
            </button>
          </footer>
        </section>
      </div>
    `
  }

  @state()
  private accessor recoveryCodes: string[] = []

  @state()
  private accessor recoveryEnabled = false

  @state()
  private accessor copied = false

  private async copyRecoveryCodes() {
    const text = this.recoveryCodes.join('\n')
    const clipboard = navigator.clipboard
    if (!clipboard?.writeText) {
      this.showCopyError()
      return
    }

    this.error = ''
    try {
      await clipboard.writeText(text)
      this.copied = true
    }
    catch (error) {
      this.showCopyError(error)
    }
  }

  private downloadRecoveryCodes() {
    if (!this.recoveryCodes.length) {
      return
    }

    const content = this.recoveryCodes.join('\n')
    const blob = new Blob([content], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = 'mfa-recovery-codes.txt'
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  private finish() {
    this.lifecycle.commit({ status: 'success' })
  }

  private renderRecovery() {
    return html`
      <header>
        <div>
          <h2 id="dialog-title">绑定成功</h2>
          <p id="dialog-description">
            身份验证器已成功绑定。
            请保存以下恢复码，以便在无法使用身份验证器时恢复账号访问。
          </p>
        </div>
      </header>

      <div class="content">
        <section>
          <h3>恢复码</h3>

          <div class="recovery-list">
            ${this.recoveryCodes.map(
              code => html`
                <code>${code}</code>
              `,
            )}
          </div>

          <div class="actions">
            <button
              type="button"
              class="button secondary"
              data-action="copy"
              @click=${this.copyRecoveryCodes}
            >
              ${this.copied ? '已复制' : '复制恢复码'}
            </button>

            <button
              type="button"
              class="button secondary"
              @click=${this.downloadRecoveryCodes}
            >
              下载恢复码
            </button>
          </div>

          ${this.error
            ? html`<p class="error" role="alert">
                ${this.error}
              </p>`
            : ''}
        </section>

        <div class="notices">
          <strong>请妥善保存</strong>
          <p>
            每个恢复码只能使用一次。
            关闭此窗口后，将无法再次查看这些恢复码。
          </p>
        </div>

        <footer>
          <button
            type="button"
            class="button primary full"
            @click=${this.finish}
          >
            我已安全保存
          </button>
        </footer>
      </div.
    `
  }

  @state()
  private accessor step: 'setup' | 'recovery' = 'setup'

  render() {
    return html`
      <div class="totp-overlay">
        <div
          class="totp-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledy="totp-title"
        >
          ${this.step === 'setup' ? this.renderSetup() : this.renderRecovery()}
        </div>
      </div>
    `
  }
}
