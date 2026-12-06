import type { EnrollController, VerifyController } from '../../controller'
import type { MfaEnroll } from './enroll'
import type { MfaVerify } from './verify'
import './verify'
import './enroll'

export async function verify(controller: VerifyController) {
  const dialog = document.createElement('mfa-verify') as MfaVerify
  document.body.appendChild(dialog)

  await dialog.open(controller)

  document.body.removeChild(dialog)
}

export async function enroll(controller: EnrollController) {
  const dialog = document.createElement('mfa-enroll') as MfaEnroll
  document.body.appendChild(dialog)

  await dialog.open(controller)

  document.body.removeChild(dialog)
}
