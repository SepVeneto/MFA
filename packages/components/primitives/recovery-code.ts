import type { MfaInputEventDetail } from './input'
import { css, html, LitElement } from 'lit'
import { customElement, property, query } from 'lit/decorators.js'

export const DEFAULT_RECOVERY_CODE_FORMATTER = 'xxxxx-xxxxx'

export function getFormatterValueLength(formatter: string) {
  return Array.from(formatter).filter(character => /x/i.test(character)).length
}

@customElement('mfa-recovery-code')
export class MfaRecoveryCode extends LitElement {
  // Keep the native field in an open Shadow DOM so password managers that
  // traverse Shadow DOMs (including Bitwarden) can discover and fill it.
  static shadowRootOptions = { mode: 'open' } as const

  static styles = css`
    :host {
      --height: 50px;
      --width: 50px;
      display: block;
    }
    input {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
      letter-spacing: .18em;
      color: transparent;
      -webkit-text-fill-color: transparent;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      box-sizing: border-box;
      background: transparent;
      outline: none;
      border: 0px none transparent;
      caret-color: transparent;
      touch-action: manipulation;
      z-index: 1;
    }
    input::selection {
      color: transparent;
      background: transparent;
    }
    .input-shell {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 50px;
      max-width: var(--mfa-input-max-width, 360px);
      width: 100%;
      border: 1px solid #dadee3;
      border-radius: 10px;
      background-color: #fff;
      box-sizing: border-box;
    }

    .input-shell:focus-within {
      outline: 2px solid cornflowerblue;
      outline-offset: 1px;
    }

    .formatted-code {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 16px;
      overflow: hidden;
      color: #18181b;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
      font-size: 24px;
      font-weight: 600;
      letter-spacing: .18em;
      line-height: 1;
      box-sizing: border-box;
      pointer-events: none;
    }

    .separator {
      margin-inline: .2em;
      color: #71717a;
      letter-spacing: 0;
    }
  `

  constructor() {
    super()
  }

  @query('input')
  private accessor inputElement!: HTMLInputElement

  @property()
  accessor value = ''

  @property({ type: Boolean, attribute: 'auto-focus' })
  accessor autoFocus = false

  @property()
  accessor formatter = DEFAULT_RECOVERY_CODE_FORMATTER

  private lastCompletedValue = ''

  private getLength() {
    return getFormatterValueLength(this.formatter)
  }

  firstUpdated() {
    if (!this.autoFocus) {
      return
    }
    this.inputElement.focus()
  }

  render() {
    return html`
        <div class="input-shell">
          <input
            name="totp-recovery"
            id="totp-recovery"
            type="text"
            .value=${this.value}
            maxlength=${this.formatter.length}
            spellcheck="false"
            aria-label="恢复码"
            autocomplete="one-time-code"
            @keyup=${this.handleCursorChange}
            @input=${this.handleInput}
          />
          <div class="formatted-code" aria-hidden="true">
            ${Array.from(this.formatter, (character, index) => {
              if (/x/i.test(character)) {
                const valueIndex = this.getValueIndex(index)
                return this.value[valueIndex] || ''
              }

              return html`<span class="separator">${character}</span>`
            })}
          </div>
        </div>
    `
  }

  private handleInput(event: Event) {
    event.stopPropagation()

    const input = event.currentTarget as HTMLInputElement
    const value = this.normalizeValue(input.value)
    if (input.value !== value) {
      input.value = value
    }
    this.value = value
    this.placeCursorAtFirstEmpty(input)

    const length = this.getLength()
    if (value.length < length) {
      this.lastCompletedValue = ''
    }

    if (value.length === length && value !== this.lastCompletedValue) {
      this.lastCompletedValue = value
      this.dispatchEvent(new CustomEvent<MfaInputEventDetail>('complete', {
        detail: { value },
        bubbles: true,
        composed: true,
      }))
    }
    this.dispatchEvent(new CustomEvent<MfaInputEventDetail>('input', {
      detail: { value },
      bubbles: true,
      composed: true,
    }))
  }

  private handleCursorChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement

    if (input.selectionStart !== input.selectionEnd) {
      return
    }

    this.placeCursorAtFirstEmpty(input)
  }

  private placeCursorAtFirstEmpty(input: HTMLInputElement) {
    const index = Math.min(this.value.length, this.getLength() - 1)
    input.setSelectionRange(index, index)
  }

  private normalizeValue(value: string) {
    if (/[<>]/.test(value)) {
      return ''
    }

    return value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, this.getLength())
  }

  private getValueIndex(formatterIndex: number) {
    return Array.from(this.formatter.slice(0, formatterIndex))
      .filter(character => /x/i.test(character))
      .length
  }

  public focus(options?: FocusOptions): void {
    this.inputElement.focus(options)
  }
}
