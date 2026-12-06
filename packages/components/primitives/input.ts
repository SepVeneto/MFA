import { css, html, LitElement } from 'lit'
import { customElement, property, query, state } from 'lit/decorators.js'

export interface MfaInputEventDetail {
  value: string
}

const CODE_LENGTH = 6

@customElement('mfa-input')
export class MfaInput extends LitElement {
  // Keep the native field in an open Shadow DOM so password managers that
  // traverse Shadow DOMs (including Bitwarden) can discover and fill it.
  static shadowRootOptions = { mode: 'open' } as const

  static styles = css`
    :host {
      --height: 50px;
      --width: 50px;
    }
    input {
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
    }
    input::selection {
      color: transparent;
      background: transparent;
    }
    .input-shell {
      position: relative;
      display: flex;
      justify-content: center;
      gap: 8px;
      height: 50px;
      max-width: 360px;
      width: 100%;
    }

    .cell {
      border: 1px solid #dadee3;
      width: 52px;
      height: 52px;
      line-height: var(--height);
      font-size: 36px;
      text-align: center;
      color: black;
      user-select: none;
      background-color: #fff;
      box-sizing: border-box;
      border-radius: 10px;
      flex-grow: 1;
      flex-basis: 0;
    }
    .active {
      outline: 2px solid cornflowerblue;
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

  @state()
  private accessor activeIndex = 0

  @state()
  private accessor inputFocused = false

  private lastCompletedValue = ''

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
            name="totp"
            id="totp"
            type="text"
            .value=${this.value}
            inputmode="numeric"
            pattern="[0-9]*"
            spellcheck="false"
            maxlength=${CODE_LENGTH}
            aria-label="MfaInput"
            autocomplete="one-time-code"
            @focus=${this.handleFocus}
            @blur=${this.handleBlur}
            @keyup=${this.handleCursorChange}
            @input=${this.handleInput}
            @selectstart=${this.handleSelectstart}
          />
          ${Array.from({ length: CODE_LENGTH }, (_, index) => html`
            <div class="${this.getCellClass(index)}">${this.value[index] || ''}</div>
          `)}
        </div>
    `
  }

  private handleSelectstart(event: Event) {
    event.preventDefault()
  }

  private handleInput(event: Event) {
    event.stopPropagation()

    const input = event.currentTarget as HTMLInputElement
    const value = /[<>]/.test(input.value)
      ? ''
      : input.value.replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (input.value !== value) {
      input.value = value
    }
    this.value = value
    this.placeCursorAtFirstEmpty(input)

    if (value.length < CODE_LENGTH) {
      this.lastCompletedValue = ''
    }

    if (value.length === CODE_LENGTH && value !== this.lastCompletedValue) {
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

  private handleFocus(event: FocusEvent) {
    this.inputFocused = true
    this.placeCursorAtFirstEmpty(event.currentTarget as HTMLInputElement)
  }

  private handleBlur() {
    this.inputFocused = false
  }

  private handleCursorChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    this.placeCursorAtFirstEmpty(input)
  }

  private placeCursorAtFirstEmpty(input: HTMLInputElement) {
    const index = Math.min(this.value.length, CODE_LENGTH - 1)
    input.setSelectionRange(index, index)
    this.activeIndex = index
  }

  private getCellClass(index: number) {
    return index === this.activeIndex && this.inputFocused
      ? 'cell active'
      : 'cell'
  }

  public focus(options?: FocusOptions): void {
    this.inputElement.focus(options)
  }
}
