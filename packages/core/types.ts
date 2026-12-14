export interface EnrollmentInfo {
  secret: string
  otpauthUri: string
}

export interface ActivationResult {
  recoveryCodes?: string[]
}

/**
 * 流程终态。
 *
 * - `success`：Controller 对应操作成功。即使期间 Dialog 被宿主摘除，
 *   只要服务端已返回成功，结果即为 `success`。
 * - `cancelled`：用户在 Dialog 内主动点击取消 / 返回 / 关闭按钮。
 *   **仅用户手动关闭才会产生该状态。**
 * - `detached`：宿主页面把 Dialog 从 DOM 摘除（框架重渲染、路由切换、
 *   弹窗管理器清理等）导致流程中断。这不是用户意图，业务侧不得据此
 *   判定认证或绑定失败。
 */
export type MfaFlowStatus = 'success' | 'cancelled' | 'detached'

export interface MfaFlowResult {
  status: MfaFlowStatus
}

export interface MFAAdapter {
  getEnrollmentInfo: () => Promise<EnrollmentInfo>
  activate: (code: string) => Promise<ActivationResult>
  verifyTOTP: (code: string) => Promise<unknown>
  verifyRecoveryCode?: (code: string) => Promise<unknown>
}
