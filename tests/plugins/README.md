# 加载器专用测试插件

sample 是独立测试包，只依赖 core 的公开入口，覆盖四种扩展点；没有 host/builtins 或正式业务插件依赖。每类独立文件，package.json 提供真实 contributes。

先在项目根 `npm run build`，然后 `npm --prefix tests/plugins/sample test`；或 `node --test tests/plugins/sample/standalone.test.mjs`。测试使用注册替身，无需宿主加载器。npm test也包含它。

code-entry.mjs 是真实进程的代码装配入口，静态导入同一个类并从真实package.json读取清单。配置装配复用sample相同源码、顺序与options；loader.test.ts生成固定会话、比较原始stdout/stderr和保存SVG。其余故障包由测试在项目内临时目录生成，避免缓存、跨测试状态和预先安装依赖掩盖问题。
