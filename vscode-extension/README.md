# SVG Tools：VSCode 扩展实践

当前阶段：独立工程和启动验证已完成。A.1 文件标记和 A.2 SVG 大纲提供者尚未实现；此时看到的 SVG 大纲可能来自其他已安装扩展，不代表本扩展能力。

## 安装与 F5 启动

需要 Node.js 24、npm、VSCode 1.100 或更新版本。终端进入本目录：

```powershell
npm ci
npm run compile
code .
```

必须在 VSCode 中打开 vscode-extension 文件夹本身，才能使用该目录下的调试配置。按 F5，选择 Run SVG Extension。预启动任务 npm: compile 编译至 dist，随后打开 Extension Development Host，工作区为 examples。可在 src/Extension.ts 的 activate 处设断点验证源码映射。

在开发宿主的命令面板执行 SVG Tools: Show Extension Status，应显示脚手架已激活消息。关闭开发宿主或停止调试即可结束。若只打开整个父工程，请通过“文件→打开文件夹”进入本目录再调试。

本阶段没有发布或安装 VSIX，使用开发宿主加载。不要把源码目录当作可安装的扩展包。

## 命令行检查（无须手动操作 GUI）

```powershell
npm run compile
npm run check
```

真实宿主启动检查使用本机已安装的 code 命令执行：

```powershell
code --new-window --disable-extensions --skip-welcome --skip-release-notes --user-data-dir="$PWD/.test-user-data" --extensions-dir="$PWD/.test-extensions" --extensionDevelopmentPath="$PWD" --extensionTestsPath="$PWD/test/hostSmoke.cjs" "$PWD/examples"
```

VSCode 可能短暂创建测试窗口，测试无需点击。该命令可能在宿主测试结束前返回，不能用启动器 exit 0 判断成功；需检查 reports/host-smoke.json 的 passed=true。测试检查扩展发现、activate、isActive 和命令注册；不检查尚未实现的文件标记/大纲。隔离目录被 Git 忽略，避免第三方扩展影响结果。测试完成后宿主自行退出。若工作区需要信任，请由用户按自己的判断处理；不要为了测试关闭整个编辑器的安全设置。

## 类职责与依赖规划

| 类 | 职责 | 当前状态 |
|---|---|---|
| Extension | 组合根，注册功能、集中释放 Disposable | 已实现状态命令和释放逻辑 |
| SvgFileDecorationProvider | 实现 FileDecorationProvider，判断文件类型并提供 []；目录排除 | 下一阶段 |
| SvgOutlineParser | 对当前文本文档构建带偏移的 XML 元素树，不依赖 vscode | 待实现 |
| SvgOutlineNode | 私有字段保存标签、可选 ID、范围、子节点；维护节点行为 | 待实现 |
| DocumentSymbolAdapter | 将偏移和节点转换为 VSCode Range/DocumentSymbol | 待实现 |
| SvgDocumentSymbolProvider | 宿主回调入口，协调解析、取消处理和适配，异常返回空大纲 | 待实现 |

依赖方向：Extension → providers → parser/adapter；adapter → node、VSCode API；parser/node 不依赖 VSCode 或 CLI。每个生产类独占同名文件。activate 为 VSCode 要求的导出函数，仅构造 Extension，不承载业务逻辑。

## 示例与后续验收

examples/nested.svg 包含根、两层 g、rect 和无 ID text；plain.txt 为非 SVG，directory.svg 是目录，后续用于验证不能按后缀误标目录。outline-baseline.ts 是原生 TypeScript 大纲观察用例。

先完成文件标记，再完成源码位置解析与原生大纲，然后验证未保存编辑、错误 XML 清空/恢复及位置准确性。真实 A.1/A.2 截图、Decorator/Adapter 分析和复用结论在功能实现后补齐，不能将本阶段启动验证当作 A.1—A.3 全部通过。

## Phase 1 复用评估（初步）

现有 SvgCodec 限制六类型/属性、自动补 ID 且不保留源码范围，不直接用于 Outline。可借鉴 saxes XML 解析及遍历方法、复用示例思路；大纲专用解析节点须保留原始 ID 和位置，允许一般 SVG 标签。CLI 领域模型不依赖 VSCode，扩展也不导入 CLI 内部实现。本轮未增加解析库依赖。
