import type { MfaDialog } from './dialog'
import './dialog'

export async function requestAuth() {
  const dialog = document.createElement('mfa-dialog') as MfaDialog
  document.body.appendChild(dialog)

  await dialog.open()

  document.body.removeChild(dialog)
}
