<template>
  <main class="page-shell">
    <p
      v-if="sdkError"
      class="sdk-error-toast"
      role="alert"
    >
      {{ sdkError }}
    </p>

    <div
      class="ambient ambient-left"
      aria-hidden="true"
    />
    <div
      class="ambient ambient-right"
      aria-hidden="true"
    />

    <section
      class="login-card"
      aria-labelledby="page-title"
    >
      <div
        class="brand-mark"
        aria-hidden="true"
      >
        <span />
        <span />
        <span />
      </div>

      <template v-if="step === 'credentials'">
        <p class="eyebrow">
          MFA PLAYGROUND
        </p>
        <h1 id="page-title">
          欢迎回来
        </h1>
        <p class="description">
          登录后使用 TOTP 验证你的身份，体验完整的多因素认证流程。
        </p>

        <form
          class="demo-form"
          @submit.prevent="handleLogin"
        >
          <label class="field">
            <span>账号</span>
            <input
              v-model.trim="name"
              autocomplete="username"
              :disabled="isLoading"
              required
            >
          </label>

          <label class="field">
            <span>密码</span>
            <span class="password-field">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="输入你的密码"
                :disabled="isLoading"
                required
              >
              <button
                class="password-toggle"
                type="button"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                :disabled="isLoading"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '隐藏' : '显示' }}
              </button>
            </span>
          </label>

          <p
            v-if="errorMessage"
            class="message message-error"
            role="alert"
          >
            {{ errorMessage }}
          </p>

          <button
            class="primary-button"
            type="submit"
            :disabled="isLoading"
          >
            <span
              v-if="isLoading"
              class="spinner"
              aria-hidden="true"
            />
            {{ isLoading ? '正在登录…' : '继续' }}
            <span
              v-if="!isLoading"
              aria-hidden="true"
            >→</span>
          </button>
        </form>

        <p class="demo-note">
          <span class="status-dot" />
          Playground 使用本地 Mock API，不会发送真实请求
        </p>
      </template>

      <template v-else-if="step === 'totp'">
        <button
          class="back-button"
          type="button"
          @click="backToCredentials"
        >
          <span aria-hidden="true">←</span> 返回登录
        </button>

        <p class="eyebrow">
          第二步 · 绑定验证器
        </p>
        <h1 id="page-title">
          输入验证码
        </h1>
        <p class="description">
          打开你的身份验证器应用，输入 <strong>{{ name }}</strong> 当前显示的 6 位验证码。
        </p>

        <div style="text-align: center;">
          <mfa-qrcode
            value="otpauth://totp/Example:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&algorithm=SHA1&digits=6&period=30"
          />
        </div>

        <form
          class="demo-form totp-form"
          @submit.prevent
        >
          <div class="code-label-row">
            <span class="code-label">身份验证器验证码</span>
            <span
              class="code-refresh"
              aria-label="验证码每 30 秒刷新"
            >
              <span
                class="refresh-icon"
                aria-hidden="true"
              >↻</span> 每 30 秒刷新
            </span>
          </div>

          <div>{{ totpCode }}</div>
          <mfa-input
            ref="mfaInput"
            v-model="totpCode"
            aria-label="6 位 TOTP 验证码"
            @input="onInput"
            @update:model-value="onUpdate"
            @complete="handleVerify"
          />

          <p
            v-if="errorMessage"
            class="message message-error"
            role="alert"
          >
            {{ errorMessage }}
          </p>

          <button
            class="primary-button"
            type="submit"
            :disabled="isLoading || totpCode.length !== 6"
          >
            <span
              v-if="isLoading"
              class="spinner"
              aria-hidden="true"
            />
            {{ isLoading ? '正在验证…' : '验证并登录' }}
            <span
              v-if="!isLoading"
              aria-hidden="true"
            >→</span>
          </button>
        </form>

        <div class="tip-box">
          <span
            class="tip-icon"
            aria-hidden="true"
          >i</span>
          <p>
            演示验证码：<button
              type="button"
              class="code-hint"
              @click="useDemoCode"
            >
              123456
            </button>
          </p>
        </div>
      </template>

      <template v-else>
        <div
          class="success-icon"
          aria-hidden="true"
        >
          ✓
        </div>
        <p class="eyebrow">
          验证成功
        </p>
        <h1 id="page-title">
          登录完成
        </h1>
        <p class="description">
          TOTP 验证已通过。你现在可以安全地进入应用了。
        </p>
        <div class="success-summary">
          <span class="summary-avatar">{{ name.charAt(0).toUpperCase() }}</span>
          <span>{{ name }}</span>
          <span class="verified-badge">已验证</span>
        </div>
        <button
          class="primary-button"
          type="button"
          @click="resetFlow"
        >
          再试一次 <span aria-hidden="true">↻</span>
        </button>
      </template>
    </section>

    <p class="page-footer">
      安全、简单的多因素认证流程演示
    </p>
  </main>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { MfaError } from '../../packages/core'
import { enroll, verify } from '../../packages/default-ui'
import { createMFA } from '../../packages/sdk'
import { confirm2fa, init2fa, verify2fa, verifyRecoveryCode } from './apis'

type Step = 'credentials' | 'totp' | 'success'

const name = ref('')
const password = ref('')
const totpCode = ref('')
const step = ref<Step>('credentials')
const errorMessage = ref('')
const sdkError = ref('')
const isLoading = ref(false)
const showPassword = ref(false)
const mfaInput = ref<HTMLElement | null>(null)

const mfa = createMFA({
  adapter: {
    getEnrollmentInfo: async () => {
      const res = await init2fa()
      // 请求接口
      return {
        secret: res.data.secret,
        otpauthUri: res.data.qr_code_url,
      }
    },
    activate: async (code) => {
      const res = await confirm2fa(code)
      return Promise.resolve({
        recoveryCodes: res.data.recoveryCodes,
      })
    },
    verifyRecoveryCode: async (code) => {
      const res = await verifyRecoveryCode(code)
      return res.data
    },
    verifyTOTP: async (code) => {
      const res = await verify2fa(code)
      if (res.code !== 0) {
        throw res
      }
      return res.data
    },
  },
  onError: (error) => {
    sdkError.value = error.message
  },
})

function request2fa() {
}

function wait(duration: number) {
  return new Promise(resolve => window.setTimeout(resolve, duration))
}

function onInput(val) {
  console.log('input', val)
}

function onUpdate(val) {
  console.log('update', val)
}

async function handleLogin() {
  if (!name.value || !password.value)
    return

  // errorMessage.value = ''
  // isLoading.value = true
  // await wait(550)
  // isLoading.value = false
  // step.value = 'totp'

  sdkError.value = ''

  try {
    const result = await mfa.verify()
    if (result.status === 'success') {
      step.value = 'success'
    }
  }
  catch (error) {
    sdkError.value = (error as MfaError).message
  }
  // await enroll()
  // await verify()
  console.log('??')
}

function handleCodeComplete(event: Event) {
  const code = (event as CustomEvent<{ value: string }>).detail.value
  totpCode.value = code
  errorMessage.value = ''
}

function useDemoCode() {
  totpCode.value = '123456'
  errorMessage.value = ''
}

async function handleVerify() {
  console.log('verify', totpCode.value)
  if (totpCode.value.length !== 6)
    return

  errorMessage.value = ''
  isLoading.value = true
  await wait(650)
  isLoading.value = false

  if (totpCode.value !== '123456') {
    errorMessage.value = '验证码不正确，请检查身份验证器后重试。'
    return
  }

  step.value = 'success'
}

function backToCredentials() {
  errorMessage.value = ''
  totpCode.value = ''
  step.value = 'credentials'
}

function resetFlow() {
  name.value = ''
  password.value = ''
  totpCode.value = ''
  errorMessage.value = ''
  sdkError.value = ''
  step.value = 'credentials'
}
</script>
