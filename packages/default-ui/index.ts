import type {
  EnrollController,
  MfaFlowResult,
  VerifyController,
} from '../core'
import type { MfaEnroll } from './enroll'
import type { MfaVerify } from './verify'
import './verify'
import './enroll'

export async function verify(
  controller: VerifyController,
  recoveryCodeFormatter?: string,
  enableRecoveryCodes = false,
): Promise<MfaFlowResult> {
  const dialog = document.createElement('mfa-verify') as MfaVerify
  document.body.appendChild(dialog)

  try {
    return await dialog.open(
      controller,
      recoveryCodeFormatter,
      enableRecoveryCodes,
    )
  }
  finally {
    dialog.remove()
    controller.dispose()
  }
}

export async function enroll(
  controller: EnrollController,
  enableRecoveryCodes = false,
): Promise<MfaFlowResult> {
  const dialog = document.createElement('mfa-enroll') as MfaEnroll
  document.body.appendChild(dialog)

  try {
    return await dialog.open(controller, enableRecoveryCodes)
  }
  finally {
    dialog.remove()
    controller.dispose()
  }
}
