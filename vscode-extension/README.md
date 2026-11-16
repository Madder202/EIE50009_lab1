# SVG Tools：VSCode 扩展实践

当前阶段：独立工程与 A.1 文件标记已实现；A.2 原生 SVG 大纲已实现。验收时可用隔离宿主排除其他 XML/SVG 扩展的大纲干扰。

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
| Extension | 组合根，注册功能、集中释放 Disposable | 已实现状态命令、文件装饰注册及释放 |
| SvgFileDecorationProvider | 实现 FileDecorationProvider，判断文件类型并提供 []；目录排除 | 已实现 |
| SvgOutlineParser | 对当前文本文档构建带偏移的 XML 元素树，不依赖 vscode | 已实现 |
| SvgOutlineNode | 私有字段保存标签、可选 ID、范围、子节点；维护节点行为 | 已实现 |
| DocumentSymbolAdapter | 将偏移和节点转换为 VSCode Range/DocumentSymbol | 已实现 |
| SvgDocumentSymbolProvider | 宿主回调入口，协调解析、取消处理和适配，异常返回空大纲 | 已实现 |

依赖方向：Extension → providers → parser/adapter；adapter → node、VSCode API；parser/node 不依赖 VSCode 或 CLI。每个生产类独占同名文件。activate 为 VSCode 要求的导出函数，仅构造 Extension，不承载业务逻辑。

## 示例与后续验收

examples/nested.svg 包含根、两层 g、rect 和无 ID text；plain.txt 为非 SVG，directory.svg 是目录，后续用于验证不能按后缀误标目录。outline-baseline.ts 是原生 TypeScript 大纲观察用例。

文件标记已完成 API 与真实宿主验证；后续完成源码位置解析与原生大纲，再验证未保存编辑、错误 XML 清空/恢复及位置准确性。真实 A.1/A.2 截图、Decorator/Adapter 分析和复用结论在功能实现后补齐，不能将本阶段启动验证当作 A.1—A.3 全部通过。

## Phase 1 复用评估（初步）

现有 SvgCodec 限制六类型/属性、自动补 ID 且不保留源码范围，不直接用于 Outline。可借鉴 saxes XML 解析及遍历方法、复用示例思路；大纲专用解析节点须保留原始 ID 和位置，允许一般 SVG 标签。CLI 领域模型不依赖 VSCode，扩展也不导入 CLI 内部实现。本轮未增加解析库依赖。


## A.1 文件标记：体验与验证

按前述 F5 步骤打开开发宿主后，在 Explorer 展开 examples：nested.svg 右侧应显示 []；plain.txt、outline-baseline.ts 及 directory.svg 目录不显示该标记。标记不修改名称、内容或父目录。支持大写 .SVG。设置 explorer.decorations.badges 应为开启；Git 等其他扩展也可能提供自己的装饰，可在隔离宿主中排除干扰。

将 SVG 重命名为 .txt 后本扩展不再提供标记，改回 .svg 后恢复；删除后旧 URI 不再提供装饰。文件类型使用 workspace.fs.stat 判断，符号链接仅在宿主返回的 FileType 带 File 标志且不带 Directory 时允许；无法识别的特殊项不给标记。不存在、无权限或文件系统不可用均返回 undefined，不弹错误。取消请求和扩展释放后，迟到的 stat 结果也不会生成装饰。

SvgFileDecorationProvider 持有事件发射器、文件监听器和订阅；创建/删除/重命名后通知 VSCode 刷新装饰。监听整个工作区的路径变化以覆盖父目录重命名，当前采用全量失效，超大工作区可后续优化为定向刷新。内容变化不影响后缀或类型，因此不监听内容修改。provideFileDecoration 每次重新 stat，不缓存过期状态。Extension 统一注册并按逆序释放宿主注册、命令和提供者；dispose 可重复调用。

运行自动化测试：

```powershell
npm test
npm run check
```

真实开发宿主验证：将前面命令行检查的 extensionTestsPath 改为 `$PWD/test/fileDecorationHost.cjs`。执行前删除旧的 reports/file-decoration-host.json（若存在），执行后确认新报告 passed=true，不能依赖启动器返回码。测试会用真实文件系统创建项目内临时样例，调用真实 VSCode 注册 API，通过 WorkspaceEdit 重命名/删除，检查装饰和刷新事件，并自动清理样例。报告保留在 reports/file-decoration-host.json。

2026-11-16 结果：4 项模拟 API 测试全部通过，类型检查通过，VSCode 1.146.0 真实宿主的激活、注册、文件类型、内容哈希、重命名、删除、取消与释放检查通过。本轮按用户要求未使用 GUI 自动化；API 验证不能证明 Explorer 已实际绘制标记，未进行目视或截图验收，A.3 真实截图留到后续演示阶段。


## A.2 原生 SVG Outline

F5 启动后，在开发宿主把 examples/nested.svg 打开为文本（若默认进入预览，使用“重新打开编辑器→文本编辑器”），在 Explorer 下方展开“大纲”。应显示 svg → g#scene → rect#start、g#labels → text。单击 rect#start 应定位到第 4 行的 rect 开始标签。修改 id 后无需保存，大纲应更新；未闭合的 XML 暂时清空，补齐后恢复。

本扩展注册 DocumentSymbolProvider，使用 `**/*.[sS][vV][gG]` 文件模式，不依赖编辑器将 SVG 识别成 xml 还是 plaintext。当前读取 TextDocument.getText，不读取磁盘或改写源码。节点有非空 id 时使用 tag#id，否则只显示 tag；重复 ID 仍按源码显示，不自动生成或校验全局唯一 ID。未知 SVG 元素及属性也保留为大纲节点。

SvgOutlineParser 使用 saxes XML 事件构造 SvgOutlineNode，有完整范围和标签名选择范围。开标签开始事件只用字符串定位当前 `<`，XML 的引号/注释/实体/嵌套校验均由解析器承担，不使用正则解析整份 XML。偏移采用 UTF-16 字符串位置，适配器使用 document.positionAt 转换，因此支持中文、emoji 和 CRLF。DocumentSymbolAdapter 构建嵌套 children，range 从 `<` 到闭标签或自闭合标签结束，selectionRange 覆盖开始标签名，位于 range 内。宿主自行完成树显示、点击导航及文档变化后的重新请求。

遇到不完整 XML、重复属性、未定义实体或非 SVG 根时返回空大纲，不向用户弹出持续错误；修复后下一次请求重建。支持 XML 声明、单双引号属性、多行标签、注释、CDATA、自闭合元素；本功能不是完整 SVG 校验器，DTD 为不支持项。同步解析中检查取消，返回前复核文档版本和取消状态，避免发布过时结果。超大文件仍同步解析，后续可按实测加入后台处理。

自动测试：npm test（目前 12 项）及 npm run check。真实宿主验证使用前述 CLI 启动命令，将 extensionTestsPath 改为 `$PWD/test/outlineHost.cjs`，检查新生成的 reports/outline-host.json。测试通过 vscode.executeDocumentSymbolProvider 验证实际注册、嵌套层级、无 ID/未知标签、未保存 ID 更新、错误 XML 清空及修复；验证完整范围，并用返回的 selectionRange 设置真实编辑器 selection/revealRange 到正确行。未模拟鼠标点击，没有视觉点击截图；仍需后续 A.3 人工演示取证。

## 实际复用与模式分析

没有导入 Phase 1 的 SvgCodec、SvgDocument 或 Shape。原因是 CLI 编解码器会限制图形/属性、补 ID、要求画布尺寸，且缺少源码位置；CLI 领域模型描述可编辑几何而非任意源元素。XmlElement 也未直接复用，因为没有范围字段、位于 CLI 的 IO 内部。实际复用是同一个 saxes 库及其事件驱动解析方案、栈维护嵌套和树递归遍历思路；扩展独立声明运行依赖，未抽取共享包或改动 CLI。新增的是 Outline 专用位置模型与转换器。

DocumentSymbolAdapter 的 Target 为 VSCode DocumentSymbol/Range，Adaptee 为 SvgOutlineNode 的树和 UTF-16 偏移，Client 为 SvgDocumentSymbolProvider；Adapter 组合节点和 TextDocument 的位置转换能力，输出宿主需要的接口对象。VSCode 管理原生视图与请求时机，Provider 是注册后的回调实现，Extension 是生命周期组合根。此设计不需要额外 TreeView/Webview。


## A.1/A.2 完整功能验收入口

```powershell
npm test
npm run check
npm run test:host
```

test:host 在 Windows PowerShell 中运行，使用本机 code 命令和隔离的真实 Extension Development Host，串行执行文件标记、Outline、增量编辑三套宿主测试。自动清除旧聚合报告，等待新报告并对失败/超时返回错误，不依赖启动器退出码。不要与其他同隔离目录的宿主测试同时运行。

当前 12 项自动化测试和 3 套真实宿主场景均通过；原 CLI 45 项回归通过。覆盖新增/删除元素、改 ID、未保存文本、五种错误 XML 修复恢复、12 次连续版本、取消和版本校验、非 SVG 选择器隔离。详见 [验收矩阵](../doc/vscode/acceptance.md)。这仍不代替 A.3 人工界面截图。
