import { css, html, LitElement } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import QRCode from 'qrcode'

@customElement('mfa-qrcode')
export class MfaQrcode extends LitElement {
  @property()
  accessor value = ''

  @property({ type: Number })
  accessor size = 200

  @property({ type: Boolean })
  accessor loading = false

  @state()
  private accessor svg = ''

  @state()
  private accessor error = false

  @state()
  private accessor generating = true

  private generation = 0

  static styles = css`
    :host {
      display: inline-block;
    }

    .qrcode-container {
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      text-align: center;
    }

    .qrcode-content {
      width: 100%;
      height: 100%;
    }

    .qrcode-content svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    .qrcode-status {
      padding: 8px;
      color: #6b7280;
      font-size: 12px;
    }

    .qrcode-status.error {
      color: #dc2626;
    }

    .qrcode-skeleton {
      width: 100%;
      height: 100%;
      border-radius: 8px;
      background: linear-gradient(
        90deg,
        #e5e7eb 25%,
        #f3f4f6 37%,
        #e5e7eb 63%
      );
      background-size: 400% 100%;
      animation: qrcode-skeleton-shimmer 1.4s ease infinite;
    }

    @keyframes qrcode-skeleton-shimmer {
      from {
        background-position: 100% 50%;
      }
      to {
        background-position: 0 50%;
      }
    }
  `

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('value') || changed.has('size')) {
      void this.generate()
    }
  }

  private async generate() {
    const generation = ++this.generation

    this.svg = ''
    this.error = false
    this.generating = true

    if (!this.value)
      return

    try {
      const svg = await QRCode.toString(this.value, {
        type: 'svg',
        width: this.size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000',
          light: '#fff',
        },
      })

      if (generation !== this.generation) {
        return
      }

      this.svg = svg
    }
    catch {
      if (generation !== this.generation) {
        return
      }

      this.error = true
    }
    finally {
      if (generation === this.generation) {
        this.generating = false
      }
    }
  }

  private renderBody() {
    if (this.loading || this.generating) {
      return html`<div class="qrcode-skeleton" role="status" aria-label="加载中" aria-busy="true"></div>`
    }

    if (this.error) {
      return html`<span class="qrcode-status error" role="alert">生成二维码失败</span>`
    }

    if (this.svg) {
      return html`<div class="qrcode-content" .innerHTML=${this.svg}></div>`
    }

    return html`<div class="qrcode-skeleton" role="status" aria-label="加载中" aria-busy="true"></div>`
  }

  render() {
    return html`
      <div
        class="qrcode-container"
        style=${`width: ${this.size}px; height: ${this.size}px`}
      >
        ${this.renderBody()}
      </div>
    `
  }
}
