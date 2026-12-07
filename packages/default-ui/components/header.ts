import { html } from 'lit'

export function renderTotpHeader() {
  return html`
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
  `
}

export function renderRecoveryHeader() {
  return html`
    <header class="header">
      <div class="icon-box">
        <svg xmlns="http://www.w3.org/2000/svg"
            width="58" height="63" viewBox="0 0 58 63"
            fill="none">
          <rect x="3" y="3" width="52" height="56"
                rx="13" fill="#EFF7FF"/>

          <path
            d="M26.8 29.8L18.2 38.4L16.2 39.1
              Q13.5 40 13.5 43V46.5
              Q13.5 49.2 16.2 49.2H20.2
              Q23.2 49.2 23.2 46.2V44.2H26
              Q29 44.2 29 41.2V38.8H31.5L34 35.8"
            stroke="#2878D8"
            stroke-width="3.2"
            stroke-linecap="round"
            stroke-linejoin="round"/>

          <path
            d="M26.8 29.8
              A10.5 10.5 0 1 1 34.2 34.7"
            stroke="#2878D8"
            stroke-width="3.2"
            stroke-linecap="round"/>

          <circle cx="36" cy="23.5" r="2.7"
                  fill="#2878D8"/>
        </svg>
      </div>

      <div>
        <h2 class="title" id="dialog-title">
          使用恢复码登录
        </h2>
        <div class="subtitle">
          双重验证 · 恢复码
        </div>
      </div>
    </header>
  `
}
