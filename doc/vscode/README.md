# VSCode 扩展实践：A.3 分析与演示

日期：2026-11-16；实际环境 VSCode 1.146.0，窗口标题为 Extension Development Host。源码位于 vscode-extension；安装/F5/测试步骤见 [扩展运行说明](../../vscode-extension/README.md)。本部分不包含 CLI 插件式重构或 deepseek harness。

## 真实截图证据

以下 JPEG 直接来自本机 VSCode 开发宿主的窗口截图，原图保存，没有生成、拼接、标注或重绘。演示数据是 [scene.svg](../../vscode-extension/examples/demo/scene.svg)，同目录有 plain.txt 和名称以 .svg 结尾的 folder.svg 目录。截图中的 U 和圆点分别是 Git 与未保存状态，不能误认为本扩展 []。

### A.1 文件标记

![真实 Explorer 文件标记](screenshots/01-file-badges.jpg)

scene.svg 右侧显示 []；plain.txt、folder.svg 目录和 demo 父目录没有 []。文件名保持原样。普通文件/目录可能有 Git 的 U 或状态圆点，这些不属于本扩展。

### A.2 大纲与点击定位

![真实大纲点击定位](screenshots/02-outline-navigation.jpg)

点击原生 Outline 中 rect#start 后，第 3 行源码高亮，右下状态为 Ln 3, Col 6。树包含 svg、g#flow、g#labels、无 ID 的 text 和未知于 CLI 的 path#link。

### 未保存编辑更新

![未保存 ID 更新](screenshots/03-unsaved-update.jpg)

在编辑器把 start 改成 start-updated，没有保存；源码和 Outline 同时显示新 ID，标签页有未保存圆点。并未执行刷新命令或重启扩展。

### 不完整 XML

![不完整 XML 清空大纲](screenshots/04-incomplete-xml.jpg)

编辑器中缺少 </svg>，Outline 显示 No symbols found in document scene.svg；窗口仍可继续编辑，没有扩展崩溃对话框。

### 修复恢复

![XML 修复后大纲恢复](screenshots/05-repaired-outline.jpg)

在同一宿主修复 XML 后，根、容器和叶子层级恢复。该图在最终保存前捕获，之后恢复有效样例并保存。实际操作为选中专用样例文本后输入相应版本，因此证据证明当前缓冲区响应，不声称只进行过单字符编辑。

## 宿主与插件职责、注册和调用

| 环节 | VSCode | 本扩展 |
|---|---|---|
| 启动 | 读取 manifest、加载 main、调用 activate(context) | activate 构建 Extension |
| 文件标记 | Explorer 枚举可见 URI，调用提供者并绘制 badge | registerFileDecorationProvider 注册实例；stat 判断、返回 FileDecoration('[]') |
| 文件变化 | 调度文件/工作区事件，接收失效通知并重新请求 | 提供者监听创建/删除/重命名，触发 onDidChangeFileDecorations；不改文件 |
| 大纲 | 管理 TextDocument、根据选择器请求符号、绘制原生 Outline | registerDocumentSymbolProvider 注册实例；解析 getText 并适配 |
| 导航和更新 | 使用 selectionRange 定位源码；编辑后重新请求 | 提供准确 range/selectionRange，解析失败返回空结果 |
| 释放 | 销毁 context.subscriptions 中对象 | Extension 逆序释放注册句柄和提供者，清理 watcher、事件与订阅 |

这是控制反转：插件在启动时登记功能实现，实际文件装饰/符号请求由宿主按需回调，插件不直接绘制 Explorer 或自建大纲。没有给全局编辑器设置强制注入配置。

## 文件装饰与经典 Decorator 的对应和差异

二者都能附加表现信息，不必更改被展示内容；本例 [] 不修改 SVG。经典 Decorator 通常同时持有被包装 Component、实现相同接口，并在转发原操作前后增加行为，可层层包装。

本实现没有这样的 Component→Decorator 包装链：SvgFileDecorationProvider 实现宿主契约，接收 URI 后组合 workspace.fs.stat，返回单独的 FileDecoration 元数据；VSCode 合成文件名、图标、Git 状态和 badge。它既不替代文件系统对象，也不把文件读写操作转发给被包装实例。因此“文件装饰”是功能名称，不能仅凭名称断言代码实现经典 Decorator。

从适配角度，提供者把文件系统 FileStat/后缀规则转换为宿主要求的装饰元数据，具有对象适配的作用；明确的独立 Adapter 则是下节的 DocumentSymbolAdapter。

## 大纲 Adapter 的角色与调用关系

| 模式角色 | 本项目对应 |
|---|---|
| Client | SvgDocumentSymbolProvider；外部调用来自 VSCode |
| Adaptee | SvgOutlineNode 源树及 UTF-16 偏移 |
| Target | VSCode DocumentSymbol（嵌套 children）、Range/Position |
| Adapter | DocumentSymbolAdapter.convert(nodes, document) |

调用链：VSCode → Provider.provideDocumentSymbols → Parser.parse(document.getText) → Adapter.convert → document.positionAt → DocumentSymbol[] → VSCode Outline。Adapter 通过组合而非继承完成结构和位置转换；完整 range 覆盖元素，selectionRange 选中开标签名，宿主据此导航。XML 校验/树构建归 Parser；UI 显示归宿主；适配器不承载几何运算或 CLI 命令。

## Phase 1 的复用评估与实际选择

| Phase 1 资源 | 可复用内容 | 不直接复用原因/实际选择 |
|---|---|---|
| SvgCodec | saxes 事件解析、栈维护嵌套的思路 | 限六类型/属性、补 ID、要求画布尺寸，无源范围；未引用该类 |
| XmlElement | 源节点封装和递归访问思路 | 位于 CLI 基础设施内部，缺源码范围；新增 SvgOutlineNode |
| Shape/SvgDocument/工厂 | OO 封装和多态经验 | 面向可编辑几何、唯一 ID 和数值校验；大纲需忠实展示源元素，未引用 |
| tree/emit 的递归遍历 | 按文档顺序递归处理子树 | CLI renderer 输出文本，Outline 需要 DocumentSymbol；使用新 Adapter 递归转换 |
| saxes 依赖 | 同一个 XML 库与事件机制 | 在扩展 package.json 独立声明运行依赖，未抽取共享包 |
| SVG 样例 | 节点/容器/文字的测试思想 | 新建专用演示文件，额外包括 path 和无 ID text |

实际没有复制 CLI 源码文件或导入其内部实现；复用的是解析库、事件/栈/递归的实现方法和设计经验。这避免把 CLI 补 ID、白名单和几何语义错误地移入源码大纲。CLI 工程和 final 标签保持原样。

## 实际问题、修正与验证边界

首次打开 SVG 时 VSCode 默认使用 Image Preview。改为文本后点击 Outline 曾再次打开图片预览，属于宿主编辑器关联行为，之前仅用 API 的范围测试没覆盖。为可复现演示，仅在 examples/demo/.vscode/settings.json 设置 workbench.editorAssociations 的 *.svg 为 default，再点击 rect#start 后定位第 3 行正常。运行说明明确了该前提；不隐瞒首次失败或声称修改过 Provider 算法。

本轮用户明确允许 computer-use，之后才进行实际 UI 演示；早期不使用 GUI 的阶段记录保留其当时事实。五张截图证明实际 UI 标记、导航和未保存更新/异常恢复；14 项自动测试和三套真实宿主报告补充取消、文件失败等难以截图覆盖的情况。未提供异常后每个边界的截图，不能用这五张图代替所有测试。

重现方式：按扩展 README 的 F5 步骤进入 demo，逐项执行体验步骤。实际本轮启动通过 CLI --extensionDevelopmentPath 而非 UI F5 按键完成；F5 配置同样指向此目录，但没有伪称该按键路径已截图验收。


最终干净安装、架构/F5 配置、宿主与 CLI 复核结果见 [最终验收](final-review.md)。
