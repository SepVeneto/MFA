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

## 最佳实践

本节是多个业务系统接入后的共性总结，覆盖两类场景：基于 SDK 的常规接入，以及从手写弹窗迁移到 SDK。目标是把 MFA 收敛为登录链路里一个行为可预测的中间步骤。

四条核心结论：

1. **用 Composable 收口，不在页面里直接 `createMFA()`。** 登录页只应关心「拿到 token」，不应关心二维码、恢复码或弹窗生命周期。
2. **必须做 Ticket → Token 桥接。** SDK 只返回 `status`，不返回 token；token 只能由 Adapter 在 `activate` / `verifyTOTP` 成功时回传，因此需要一次显式的桥接。
3. **`success` / `cancelled` / `detached` 三态必须分别处理。** 只判 `cancelled` 会把宿主摘除误判成失败。
4. **后端有恢复码能力就必须显式 `enable`。** 否则后端的恢复码校验接口永远不会被调用，弹窗里也不会出现「使用恢复码」入口。

### 1. 推荐结构：`useMfa()` 组合式封装

推荐形态是「一个 `useMfa()` + 一个 Adapter + 暴露 `verify` / `enroll` 两个方法」。下表是分层职责边界：

| 层次 | 职责 | 不应承担 |
|---|---|---|
| 登录页 / 业务页面 | 判断 ticket 是否存在、是否需要绑定，写入登录态，跳转 | 处理弹窗、二维码、恢复码 |
| `useMfa()` | 持有 ticket 上下文、把状态结算为 token、区分三态 | 保存 token 到持久化存储 |
| Adapter | 一次 HTTP 调用的成功/失败映射、字段名归一化 | 判断业务分支、重试、提示文案 |
| SDK | 弹窗、输入校验、重复提交保护、错误规范化 | 登录态、Challenge、Token |

### 2. Ticket → Token 桥接

这是接入时最容易出错的一环。时序如下：

1. 登录接口返回一次性凭证（下文称 ticket）与「是否需要绑定」的标记，此时**没有 token**。
2. 业务侧把 ticket 写入闭包变量，调用 `mfa.enroll()` 或 `mfa.verify()`。
3. SDK 打开弹窗，用户输入动态码后调用 Adapter。
4. Adapter 拿到后端响应，**把 `data.token` 交给外部持有的 deferred / 变量**。
5. SDK 结算为 `success`，`useMfa()` 把第 4 步拿到的 token 返回给登录页。

直接 `await mfa.verify()` 然后读 `result.status === 'success'` 是拿不到 token 的——`MfaFlowResult` 只有 `status` 字段。这是刻意设计：SDK 不接触凭证。

### 3. 推荐实现模板

下面是一份可直接复制的模板，已包含对后文所列常见缺陷的规避：

```typescript
// composables/useMfa.ts
import { createMFA } from '@sepveneto/mfa'
import { bindMfa, getMfaEnrollment, verifyMfa, verifyRecoveryCode } from './api'

/** 流程被中断（既非成功，也非业务失败） */
export class MfaFlowInterrupted extends Error {
  constructor(readonly reason: 'cancelled' | 'detached') {
    super(reason)
    this.name = 'MfaFlowInterrupted'
  }
}

export function useMfa() {
  let ticket = ''
  let token: string | undefined

  const mfa = createMFA({
    adapter: {
      async getEnrollmentInfo() {
        const { data } = await getMfaEnrollment(ticket)
        // 按后端实际字段名映射，命名差异只允许出现在这一层
        return { secret: data.secret, otpauthUri: data.otpauthUri }
      },
      async activate(code) {
        const { data } = await bindMfa(code, ticket)
        token = data.token
        return { recoveryCodes: data.recoveryCodes }
      },
      async verifyTOTP(code) {
        const { data } = await verifyMfa(code, ticket)
        token = data.token
      },
      async verifyRecoveryCode(code) {
        const { data } = await verifyRecoveryCode(code, ticket)
        token = data.token
      },
    },
    recoveryCodes: { enable: true },
    onError(error) {
      console.error(error)
    },
  })

  async function run(flow: 'verify' | 'enroll', nextTicket: string): Promise<string> {
    ticket = nextTicket
    token = undefined

    try {
      const result = await (flow === 'enroll' ? mfa.enroll() : mfa.verify())

      // 成功优先：只要 Adapter 拿到 token，即使期间发生过摘除也按成功处理
      if (result.status === 'success') {
        if (!token) {
          throw new Error('[mfa] flow succeeded without token, check adapter contract')
        }
        return token
      }

      // cancelled 与 detached 都不是失败，但语义不同，必须分开抛
      throw new MfaFlowInterrupted(result.status)
    }
    finally {
      ticket = ''
      token = undefined
    }
  }

  return {
    verify: (nextTicket: string) => run('verify', nextTicket),
    enroll: (nextTicket: string) => run('enroll', nextTicket),
  }
}
```

模板把 `ticket` 与 `token` 放在 `useMfa()` 的函数作用域内，前提是**一个实例只串行处理一次登录**。`createMFA()` 对同一实例上未完成的流程做了去重：重复调用 `verify()` 会返回同一个 Promise，Adapter 读到的是被新 ticket 覆盖后的闭包变量。因此多入口并行场景（多标签页、PC 端扫码与账号密码双通道、宿主与子应用同时触发）需要为每次尝试单独调用 `useMfa()`，或在调用方串行化。

### 4. 四类常见缺陷

以下问题在接入评审中出现频率最高，且都能稳定复现。模板已规避，存量代码建议按下表核对：

| 缺陷 | 表现 | 修正 |
|---|---|---|
| Deferred 在组合式函数作用域内只创建一次 | 首次取消后该 Promise 永久 `rejected`，用户再次登录直接失败，必须刷新页面 | 每次流程调用新建 deferred |
| 未处理 `detached` | 宿主摘除 Dialog 时没有 token，被兜底分支当作异常抛出，监控里出现假故障 | 显式捕获 `detached`，查询服务端状态或允许重新拉起 |
| 未开启恢复码 | 后端已提供恢复码校验接口，但弹窗无入口，绑定成功也不展示恢复码 | `createMFA({ recoveryCodes: { enable: true } })` |
| 未判断 ticket 是否为空 | 后端对部分账号直接下发 token 时，用 `undefined` 去请求绑定接口 | 先判 ticket 存在，再决定 `enroll` / `verify` |

> `Promise.withResolvers()` 需要 Chrome 119+ / Node 22+。目标浏览器或构建链不确定时，手写 deferred 更稳妥，也便于在每次流程中新建。

### 5. 登录链路的分支判断

ticket 可能不存在（账号未开启 MFA），「是否需要绑定」决定走 `enroll` 还是 `verify`。字段名按后端实际契约替换，分支逻辑如下：

```typescript
const { data } = await login(formData)

const token = data.mfaTicket
  ? data.bindRequired
    ? await mfa.enroll(data.mfaTicket) // 首次登录，强制绑定
    : await mfa.verify(data.mfaTicket) // 已绑定，验证动态码
  : data.token // 未开启 MFA，直接放行

if (token)
  loginTo(token)
```

省略 ticket 判空是最常见的写法错误：它把「后端未返回 ticket」和「需要验证」当成同一件事，一旦后端对部分账号（如 IP 白名单、可信设备、未开启 MFA）直接下发 token，就会用 `undefined` 去请求绑定接口。新增接入方一律按上面的判空写法。

### 6. 三态结算的业务映射

| SDK 状态 | 业务语义 | 建议动作 |
|---|---|---|
| `success` | 认证或绑定已在服务端生效 | 写入 token，进入下一步 |
| `cancelled` | 用户主动点击取消/返回/关闭 | 清空表单、刷新图形验证码、停留登录页；不报错、不打监控 |
| `detached` | 宿主摘除 Dialog，流程中断 | 不打失败监控；重新拉起流程，或先查服务端认证状态 |

`detached` 在默认 UI 下的触发条件是 `document.body` 里的 `<mfa-verify>` / `<mfa-enroll>` 被外部移除。默认 Dialog 由 SDK 挂在 `document.body` 上、也在 `finally` 里自行移除，所以**业务侧不要手动 `remove()` 弹窗节点**——那会被判定为用户无关的摘除。微前端宿主卸载、路由守卫清理 body、全局弹窗管理器接管等场景同样会触发，需要按上表处理。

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
