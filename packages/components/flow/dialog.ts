import { css, html } from 'lit'

export function renderDialog(content: any) {
  const styles = css`
    :host {
      --totp-radius: 12px;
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
  `
  return html`
    <style>${styles}</style>

    <div class="totp-overlay">
      <div
        class="totp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledy="totp-title"
      >
        ${content}
      </div>
    </div>
  `
}
