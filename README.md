# MFA

一个基于 TOTP 和 Recovery Code 的多因素认证 Web Components SDK。

SDK 负责绑定、验证、错误规范化和默认 Dialog 交互；业务系统继续负责登录态、Token、Challenge 以及验证成功后的跳转。

## 功能

- TOTP 绑定与激活
- 二维码展示、密钥复制
- 恢复码展示、复制和下载
- TOTP 验证与 Recovery Code 验证
- TOTP / Recovery Code 模式切换
- 重复提交保护
- 网络异常、后端业务异常和 Adapter 能力缺失的统一处理
- Shadow DOM 样式隔离
- 默认 UI 与 Web Components 可在 Vue、React 或原生页面中使用

## 当前入口

当前仓库提供两个浏览器构建产物：

| 产物 | 内容 |
|---|---|
| `dist/mfa.js` | 完整 SDK、默认 Dialog 和基础组件 |
| `dist/mfa-input.js` | 独立验证码输入组件 |

源码中完整 SDK 入口为：

```typescript
import { createMFA } from './packages/sdk'
```

## 快速开始

### 1. 实现 Adapter

Adapter 是 SDK 与业务后端之间的唯一连接点。

```typescript
import type { MFAAdapter } from './packages/core'

const adapter: MFAAdapter = {
  async getEnrollmentInfo() {
    const response = await fetch('/api/mfa/enrollment')
    const data = await response.json()

    if (!response.ok) {
      throw data
    }

    return {
      secret: data.secret,
      otpauthUri: data.otpauthUri,
    }
  },

  async activate(code) {
    const response = await fetch('/api/mfa/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    const data = await response.json()

    if (!response.ok) {
      throw data
    }

    return {
      recoveryCodes: data.recoveryCodes,
    }
  },

  async verifyTOTP(code) {
    const response = await fetch('/api/mfa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })

    if (!response.ok) {
      throw await response.json()
    }
  },

  async verifyRecoveryCode(code) {
    const response = await fetch('/api/mfa/recovery/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })

    if (!response.ok) {
      throw await response.json()
    }
  },
}
```

Adapter 契约：

| 方法 | 用途 | 返回值 |
|---|---|---|
| `getEnrollmentInfo()` | 获取 TOTP 绑定信息 | `EnrollmentInfo` |
| `activate(code)` | 校验动态码并完成绑定 | `ActivationResult` |
| `verifyTOTP(code)` | 验证 TOTP 动态码 | `Promise<unknown>` |
| `verifyRecoveryCode(code)` | 验证恢复码（可选，仅启用恢复码时需要） | `Promise<unknown>` |

```typescript
interface EnrollmentInfo {
  secret: string
  otpauthUri: string
}

interface ActivationResult {
  recoveryCodes?: string[]
}
```

### 2. 创建 MFA 客户端

```typescript
import { createMFA } from './packages/sdk'

const mfa = createMFA({
  adapter,

  onError(error) {
    console.error(error.code, error.message, error.cause)
  },
})
```

`createMFA()` 不会主动请求后端，也不会自动创建 Dialog。

#### 恢复码配置

恢复码能力**默认关闭**，通过 `recoveryCodes` 配置：

```typescript
interface RecoveryCodesOptions {
  enable: boolean
  formatter?: string // 恢复码输入格式，缺省使用内置默认格式 xxxxx-xxxxx
}
```

关闭时（未传 `recoveryCodes` 或 `enable: false`）：

- 验证弹窗不展示“使用恢复码”入口，只保留 TOTP 验证。
- 绑定流程在激活成功后直接完成，不展示恢复码页面。
- Adapter 无需实现 `verifyRecoveryCode()`，`activate()` 也无需返回 `recoveryCodes`。

启用示例：

```typescript
const mfa = createMFA({
  adapter,
  recoveryCodes: {
    enable: true,
    formatter: 'xxxxx-xxxxx',
  },
})
```

### 3. 绑定 2FA

```typescript
const result = await mfa.enroll()

if (result.status === 'success') {
  // 用户已经完成绑定并确认保存恢复码
}
```

绑定流程包含：

1. 获取绑定信息并展示二维码和设置密钥。
2. 用户输入验证器动态码并激活。
3. 激活成功后展示全部恢复码（仅 `recoveryCodes.enable: true` 时；默认激活成功即完成绑定）。
4. 支持复制、下载恢复码。
5. 用户点击“我已安全保存”后流程完成。

如果 `getEnrollmentInfo()` 失败，Dialog 会保持打开，错误显示在原二维码区域，激活按钮保持禁用。

### 4. 验证身份

```typescript
const result = await mfa.verify()

if (result.status === 'success') {
  // 后端验证成功，由业务侧决定后续登录行为
}
```

验证流程包含：

- 默认使用 TOTP 验证码。
- 仅在启用恢复码时，可通过“使用恢复码”切换为恢复码验证。
- Recovery Code 模式下可通过“使用验证码登录”切回 TOTP。
- 验证失败时 Dialog 保持打开并显示错误。
- TOTP 和 Recovery Code 共用同一个 VerifyController。

## 返回结果

```typescript
type MfaFlowStatus = 'success' | 'cancelled' | 'detached'

interface MfaFlowResult {
  status: MfaFlowStatus
}
```

| 状态 | 含义 | 业务侧应如何处理 |
|---|---|---|
| `success` | Controller 对应操作成功 | 认证/绑定已生效，继续后续流程 |
| `cancelled` | **用户在 Dialog 内主动点击取消/返回/关闭按钮** | 用户明确放弃，按取消处理 |
| `detached` | 宿主页面把 Dialog 从 DOM 摘除（框架重渲染、路由切换、弹窗管理器清理等）导致流程中断 | **不是用户意图，也不是失败**；应重新拉起流程或查询服务端状态 |

### 结算规则

1. **`cancelled` 仅由用户手动关闭产生。** 宿主摘除 Dialog 一律结算为 `detached`，业务侧不会把框架重渲染误判为认证或绑定失败。
2. **成功优先。** 只要 Adapter 调用已返回成功，结果即为 `success`，无论期间是否出现过用户取消或宿主摘除。服务端已生效的状态不会被 SDK 覆盖。
3. **在途请求期间取消会被挂起。** 请求发出后，用户的取消点击或宿主摘除都会推迟到请求结算后再处理：
   - 请求成功 → `success`（取消意图被成功覆盖）
   - 请求失败 → 按取消原因结算（`cancelled` 或 `detached`），此时 Dialog 已不可交互，无法再展示错误
4. **绑定流程中激活成功即视为绑定成功。** 启用恢复码时，若 Dialog 在激活成功后被宿主摘除，恢复码无法再展示，结果仍为 `success`——服务端绑定关系已生效，业务侧不得按失败处理。用户需要重新获取恢复码时，应由业务侧提供重新生成入口。
5. **同一微任务内的瞬时摘除会被容忍。** 宿主在同一同步任务内摘除并重新挂载 Dialog，不会触发结算。

SDK 不修改登录态、不保存 Token，也不会自动跳转页面。

### 业务侧建议

```typescript
const result = await mfa.verify()

switch (result.status) {
  case 'success':
    // 后端已验证通过
    break
  case 'cancelled':
    // 用户主动放弃，回到登录页
    break
  case 'detached':
    // Dialog 被宿主摘除，流程未完成但并非失败
    // 建议：重新拉起流程，或查询服务端认证状态后再决定
    break
}
```

> `detached` 是本次修复新增的状态。若业务侧此前用 `result.status !== 'success'` 判断失败，需要显式区分 `cancelled` 与 `detached`，否则会把宿主重渲染误判为认证失败。

## 错误处理

Adapter 抛出的异常由 Controller 统一转换为 `MfaError`。默认 UI 只负责展示规范化的 `message`。

```typescript
class MfaError extends Error {
  readonly code: string
  readonly cause?: unknown
}
```

错误转换规则：

- 网络错误码，例如 `ECONNRESET`、`ETIMEDOUT`，转换为 `NETWORK_ERROR`。
- 后端字符串错误码会被保留。
- 数字错误码会转换为字符串。
- 错误信息依次读取 `message`、`msg`，否则使用默认提示。
- 缺失 Adapter 方法返回 `UNSUPPORTED_OPERATION`。
- Controller 销毁后继续调用返回 `CONTROLLER_DISPOSED`。

原始异常可通过 `error.cause` 获取，用于日志记录或调试；UI 不会直接渲染原始异常结构。

### onError

```typescript
const mfa = createMFA({
  adapter,
  onError(error) {
    reportToMonitoring({
      code: error.code,
      message: error.message,
      cause: error.cause,
    })
  },
})
```

`onError` 用于接收 Controller 处理后的异常，业务页面也可继续在 Dialog 内展示错误。

## 默认 UI 行为

### Enrollment Dialog

- 二维码内容来自 Adapter 返回的 `otpauthUri`。
- 支持复制 TOTP Secret。
- 初始化失败时在二维码区域展示错误。
- 激活失败时保留二维码和输入区域，允许重新输入。
- 恢复码按 Adapter 返回顺序展示。
- 恢复码支持复制和文本文件下载。
- 下载文件名为 `mfa-recovery-codes.txt`。
- 使用弹窗内“取消”按钮终止流程。
- 被宿主从 DOM 摘除时结算为 `detached`，不会报告为 `cancelled`。
- 激活成功后即使 Dialog 被摘除，结果仍为 `success`。

### Verify Dialog

- 自动聚焦验证码输入。
- 仅接受数字验证码，并限制长度。
- 网络或业务错误显示在 Dialog 内。
- Recovery Code 验证失败后可以继续重试。
- TOTP 和 Recovery Code 请求都会阻止重复提交。
- 同一类型的流程重复调用时复用当前未完成的 Promise。
- 被宿主从 DOM 摘除时结算为 `detached`，不会报告为 `cancelled`。
- 验证成功后即使 Dialog 被摘除，结果仍为 `success`。

## 安全边界

- SDK 不处理账号密码。
- SDK 不创建或管理 Challenge。
- SDK 不保存或管理登录 Token。
- SDK 不修改 Cookie、URL 或业务认证状态。
- TOTP Secret、验证码和恢复码不会写入 LocalStorage、SessionStorage 或 IndexedDB。
- 恢复码只在激活成功后的当前流程中展示。
- 复制和下载仅由用户主动操作触发。
- 服务端仍需负责验证码重放防护、限流和恢复码一次性使用校验。

## Web Components

基础组件使用 Shadow DOM：

```html
<mfa-qrcode
  value="otpauth://totp/Example:user@example.com?secret=..."
></mfa-qrcode>

<mfa-input></mfa-input>
```

`mfa-input` 提供：

- `value` 属性
- `auto-focus` 属性
- `input` 事件：`event.detail.value`
- `complete` 事件：输入达到完整长度时触发

## 开发

安装依赖：

```bash
pnpm install
```

运行 Playground：

```bash
pnpm playground:dev
```

运行测试：

```bash
pnpm test
```

构建 SDK：

```bash
pnpm build
```

构建 Playground：

```bash
pnpm playground:build
```

## 兼容性

- 默认 UI 需要浏览器支持 Custom Elements 和 Shadow DOM。
- SDK 内部使用的 Lit 和二维码依赖会包含在构建产物中，业务侧不需要额外安装运行时依赖。
- Core/Controller 保持无 UI 依赖，默认 Dialog 和基础组件会加载 Lit。
