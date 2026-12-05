import { css, html, LitElement } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import QRCode from 'qrcode'

@customElement('mfa-qrcode')
export class MfaQrcode extends LitElement {
  @property()
  accessor value = ''

  @property({ type: Number })
  accessor size = 200

  @state()
  private accessor svg = ''

  @state()
  private accessor error = false

  static styles = css`
    :host {
      display: inline-block;
    }
  `

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('value') || changed.has('size')) {
      void this.generate()
    }
  }

  private async generate() {
    // const generation =

    this.svg = ''
    this.error = false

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

      this.svg = svg
    }
    catch {
      this.error = true
    }
  }

  render() {
    return html`
      <div>
      ${this.error ? html`<span>生成二维码失败</span>` : this.svg ? html`<div .innerHTML=${this.svg}></div>` : html`<span>生成中...</span>`}
      </div>
    `
  }
}
