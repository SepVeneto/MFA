# MFA Playground

基于 Rsbuild + Vue 3 的 Web Components 示例页面。

```bash
pnpm playground:dev
pnpm playground:build
pnpm playground:preview
```

页面通过 `@rsbuild/plugin-vue` 编译 Vue SFC。基础 Web Components 从
`packages/components` 加载，默认绑定与验证弹窗从 `packages/default-ui`
按需导入。
