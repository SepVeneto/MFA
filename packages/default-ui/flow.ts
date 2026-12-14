import type { MfaFlowResult } from '../core'

/**
 * 取消请求的来源。
 *
 * - `user`：用户在 Dialog 内主动点击取消 / 返回 / 关闭按钮。
 * - `detached`：宿主页面把 Dialog 从 DOM 摘除（框架重渲染、路由切换等），
 *   不代表用户意图。
 */
export type MfaFlowCancelReason = 'user' | 'detached'

export function createCancelResult(
  reason: MfaFlowCancelReason,
): MfaFlowResult {
  return { status: reason === 'user' ? 'cancelled' : 'detached' }
}

/**
 * MFA 流程的结算仲裁器。
 *
 * 解决的核心问题：有在途请求时，取消不得抢先结算。
 * 服务端一旦返回成功，流程结果即为 `success`，无论期间是否出现过
 * 用户取消或宿主摘除；仅当请求失败且取消已被挂起时，才按取消原因结算。
 *
 * 语义约定：
 * - `cancelled` 仅表示用户手动关闭。
 * - `detached` 表示宿主摘除导致流程中断，业务侧不得据此判定认证或绑定失败。
 */
export class MfaFlowLifecycle {
  private settled = false
  private inflight: Promise<unknown> | null = null
  private pendingCancel: MfaFlowCancelReason | null = null

  constructor(private readonly emit: (result: MfaFlowResult) => void) {}

  get isSettled() {
    return this.settled
  }

  /** 登记在途请求；返回原 Promise 供调用方 await。 */
  begin<T>(task: Promise<T>): Promise<T> {
    this.inflight = task as Promise<unknown>
    return task
  }

  /** 请求成功：成功优先，覆盖任何挂起的取消。 */
  succeed() {
    this.inflight = null
    this.commit({ status: 'success' })
  }

  /**
   * 请求失败：若期间有挂起的取消，按其原因结算（Dialog 已不可交互，
   * 无法再展示错误）；否则返回 `null`，由调用方在 Dialog 内展示错误。
   */
  fail(): MfaFlowCancelReason | null {
    this.inflight = null
    const pending = this.pendingCancel
    if (pending) {
      this.commit(createCancelResult(pending))
    }
    return pending
  }

  /**
   * 结束在途请求但不结算，用于“服务端已成功、流程仍有后续步骤”的场景。
   * 返回期间挂起的取消原因（若有），并清除挂起状态：后续请求失败时
   * 不得再引用已经失效的取消。
   */
  end(): MfaFlowCancelReason | null {
    this.inflight = null
    const pending = this.pendingCancel
    this.pendingCancel = null
    return pending
  }

  /**
   * 请求取消。有在途请求时挂起，不结算；先到的原因生效。
   * 摘除后用户无法再点击，因此不会出现 `detached` 覆盖 `user` 的情况。
   */
  requestCancel(reason: MfaFlowCancelReason) {
    if (this.settled) {
      return
    }

    if (this.inflight) {
      this.pendingCancel ??= reason
      return
    }

    this.commit(createCancelResult(reason))
  }

  /** 直接结算，用于与在途请求无关的终态（如用户确认已保存恢复码）。 */
  commit(result: MfaFlowResult) {
    if (this.settled) {
      return
    }

    this.settled = true
    this.emit(result)
  }
}
