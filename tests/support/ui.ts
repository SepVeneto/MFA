import type { LitElement } from 'lit'
import type { MfaEnroll } from '../../packages/default-ui/enroll'
import type { MfaVerify } from '../../packages/default-ui/verify'
import type { MfaClient, MfaFlowType } from './mfa-client'
import { rs } from '@rstest/core'
import { runClientFlow, settle } from './mfa-client'

type FlowDialog = (MfaEnroll | MfaVerify) & LitElement

function flowSelector(flowType: MfaFlowType) {
  return flowType === 'enrollment' ? 'mfa-enroll' : 'mfa-verify'
}

export async function waitForFlowDialog(flowType: MfaFlowType) {
  const element = await rs.waitFor(() => {
    const dialog = document.querySelector(
      flowSelector(flowType),
    ) as FlowDialog | null
    if (!dialog) {
      throw new Error(`${flowType} Dialog is not mounted`)
    }
    return dialog
  })

  await element.updateComplete
  return element
}

export async function startFlow(client: MfaClient, flowType: MfaFlowType) {
  const result = settle(runClientFlow(client, flowType))
  const dialog = await waitForFlowDialog(flowType)

  return { dialog, result }
}

export async function startEnrollmentFlow(client: MfaClient) {
  const flow = await startFlow(client, 'enrollment')
  const qrcode = await rs.waitFor(() => {
    const element = flow.dialog.shadowRoot?.querySelector('mfa-qrcode')
    if (!element) {
      throw new Error('Enrollment QR code is not rendered')
    }
    return element
  })

  await (qrcode as LitElement).updateComplete
  return flow
}

export async function startVerifyFlow(client: MfaClient) {
  const flow = await startFlow(client, 'verify')
  await rs.waitFor(() => {
    const input = flow.dialog.shadowRoot?.querySelector('mfa-input')
    if (!input) {
      throw new Error('Verification input is not rendered')
    }
    return input
  })

  return flow
}

export function getFlowInput(dialog: FlowDialog) {
  const input = dialog.shadowRoot?.querySelector(
    'mfa-input, mfa-recovery-code',
  ) as LitElement | null
  if (!input) {
    throw new Error('MFA input is not rendered')
  }
  return input
}

export async function enterEnrollmentCode(dialog: FlowDialog, code: string) {
  const input = getFlowInput(dialog)
  input.dispatchEvent(new CustomEvent('input', {
    detail: { value: code },
    bubbles: true,
    composed: true,
  }))
  await dialog.updateComplete
}

export async function enterVerifyCode(dialog: FlowDialog, code: string) {
  const input = getFlowInput(dialog)
  input.dispatchEvent(new CustomEvent('complete', {
    detail: { value: code },
    bubbles: true,
    composed: true,
  }))
  await Promise.resolve()
}

export function findButton(dialog: FlowDialog, label: string) {
  return Array.from(dialog.shadowRoot?.querySelectorAll('button') ?? []).find(
    button => button.textContent?.trim().includes(label),
  )
}

export function cleanupFlowDom() {
  document.querySelectorAll('mfa-enroll, mfa-verify').forEach((element) => {
    element.remove()
  })
}
