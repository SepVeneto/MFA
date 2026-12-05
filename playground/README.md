# MFA Playground

基于 Rsbuild + Vue 3 的 Web Components 示例页面。

```bash
pnpm playground:dev
pnpm playground:build
pnpm playground:preview
```

页面通过 `@rsbuild/plugin-vue` 编译 Vue SFC，并直接加载
`packages/components/primitives/input.ts` 注册的 `<mfa-input>`。
