import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@rstest/core'

const root = process.cwd()

test('TC-048 requires no additional framework or peer dependencies', () => {
  const pkg = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ) as {
    dependencies?: Record<string, string>
    peerDependencies?: Record<string, string>
    files?: string[]
  }

  expect(pkg.peerDependencies ?? {}).not.toHaveProperty('lit')
  expect(pkg.peerDependencies ?? {}).not.toHaveProperty('qrcode')
  expect(pkg.dependencies ?? {}).not.toHaveProperty('lit')
  expect(pkg.dependencies ?? {}).not.toHaveProperty('qrcode')
  expect(pkg.files).toContain('dist')
})

test('TC-049 ships a standalone SDK bundle', () => {
  const files = readdirSync(join(root, 'dist'))
  const sdkBundle = files.find(file =>
    /^(?:mfa|index)\.(?:js|mjs)$/.test(file),
  )

  expect(sdkBundle).toBeTruthy()
})

test('TC-050 keeps Core independent from the Lit UI entry', () => {
  const core = [
    'packages/core/index.ts',
    'packages/core/types.ts',
    'packages/core/controllers/index.ts',
    'packages/core/controllers/EnrollController.ts',
    'packages/core/controllers/VerifyController.ts',
  ].map(file => readFileSync(join(root, file), 'utf8')).join('\n')
  const enrollmentUi = readFileSync(
    join(root, 'packages/default-ui/enroll.ts'),
    'utf8',
  )

  expect(core).not.toMatch(/from ['"]lit(?:\/[^'"]*)?['"]/)
  expect(enrollmentUi).toMatch(/from ['"]lit['"]/)
})
