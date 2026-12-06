import type { MFAAdapter } from '../sdk'

export class EnrollController {
  private adapter: MFAAdapter
  constructor(adapter: MFAAdapter) {
    this.adapter = adapter
  }

  initialize() {
    return this.adapter.getEnrollmentInfo()
  }

  activate(code: string) {
    return this.adapter.activate(code)
  }
}
