# VSCode 原生 Outline 观察与启动验证

日期：2026-11-16；本机 VSCode 1.146.0。需求来源为用户提供的 phase_cli_2-研-1.md，本轮只处理第一部分的工程搭建。

## 实际观察

打开扩展工程中的 examples/outline-baseline.ts，展开资源管理器底部“大纲”。观察到 OutlineDemo 作为父节点，其下显示私有字段 #title、getTitle、updateTitle。点击 updateTitle 后，源码定位到第 7 行第 3 列，面包屑出现 OutlineDemo > updateTitle。

在编辑器第 7 行方法名前输入 observed_，未保存时源码和大纲均更新为 observed_updateTitle，标签页显示未保存圆点。Ctrl+Z 撤销后源码恢复 updateTitle，未保存标记消失。结论：原生 Outline 是层级符号视图，点击节点跳转源码，符号信息反映编辑器当前缓冲区。此观察使用 VSCode 内置 TypeScript 支持，不是尚未实现的 SVG Provider。

观察通过 computer-use 完成。随后用户要求不再使用 computer-use、尽量不用 GUI，已停止一切界面自动化；之后改用命令行和宿主测试代码验证。没有留存 A.1/A.2 的截图，不虚构 SVG 功能证据。

## 工程与启动验证

独立 package.json、锁文件、tsconfig、launch/tasks 配置及 Extension 类已建立。npm install、npm run compile、npm run check 均成功。入口编译为 CommonJS，符合当前 extension host 的 main 入口加载方式；sourceMap 支持 F5 调试。F5 配置已提供，未通过 UI 按 F5 完整执行，实际启动使用相同 extensionDevelopmentPath 的 CLI 测试宿主。

测试隔离第三方扩展，test/hostSmoke.cjs 在真实 Extension Development Host 内检查发现 eie50009-lab.eie50009-svg-tools、activate 成功、isActive=true 和状态命令注册，结果为 passed=true；证据见 ../../vscode-extension/reports/host-smoke.json。状态弹窗未通过界面点击验证，不能将命令注册检查描述为弹窗已目视验收。

## Git 与范围

起始 main 为 807df0a（用户后续添加项目地址的提交），沿用并保留；final 仍指向 565584a。仅增加扩展工程及文档，不改动 CLI 源码、根 package 配置或既有标签。本阶段创建普通提交，不推送，不创建 p2 标签。

原 CLI 回归 npm test：45 项测试全部通过；相对 final 的 src、根 package.json 和 package-lock.json 无差异。


## 2026-11-16：A.1 文件标记阶段（无 GUI 自动化）

新增 SvgFileDecorationProvider，通过 workspace.fs.stat 区分文件和目录，仅对 .svg（大小写不敏感）文件返回 []，propagate=false。异常、取消、删除文件或释放后的请求返回 undefined。事件监听覆盖工作区创建/删除、VSCode 创建/删除/重命名，并统一触发全量装饰刷新；不修改文件。

Extension 注册原生 FileDecorationProvider，保存提供者和注册句柄，逆序释放。4 项模拟 API 测试验证文件标志、目录/特殊项、缺失/权限异常、取消及异步迟到、事件刷新与释放、组合根注册与销毁；全部通过。compile 与 check 通过。

test/fileDecorationHost.cjs 在 VSCode 1.146.0 Extension Development Host 内运行，通过真实注册 API、真实 workspace.fs、WorkspaceEdit 的重命名和删除验证；结果 reports/file-decoration-host.json 为 passed=true。核对 SVG 内容 SHA-256 和名称列表，确认装饰未改文件；.svg→.txt→.svg 时返回值及刷新事件正确，删除后旧 URI 无装饰，后缀为 .svg 的目录不标记。临时目录均已清理。

本轮遵从用户“别用 computer-use，尽量不用 gui”，使用命令行启动测试宿主，未操作界面或捕获截图。实际宿主 API 验证通过，但 Explorer 像素显示尚未目视检查，不将其写成已完成截图验收。下一阶段继续 A.2；A.3 截图待真实演示。


## 2026-11-16：A.2 原生 SVG 大纲阶段

实现 SvgOutlineNode、SvgOutlineParser、DocumentSymbolAdapter、SvgDocumentSymbolProvider，均为独立类文件，字段封装。Extension 通过 registerDocumentSymbolProvider 注册到原生 Outline，注册句柄参与统一释放。解析当前缓冲区，保留完整元素范围及开始标签名范围，不引入 CLI 六类型/属性白名单或补 ID。使用 saxes 的 position（UTF-16）而非按 Unicode 码点计数的 column，因此 emoji/CRLF 的定位测试能匹配 TextDocument.positionAt。

单元测试覆盖嵌套/无 ID/未知标签、单双引号/多行/注释/CDATA/中文、UTF-16 完整范围、自闭合节点、错误 XML 清空与恢复、取消和节点集合封装；连同 A.1 共 8 项通过，compile/check 通过。

真实宿主首轮验证发现测试断言不正确：VSCode 的文档符号命令在 Provider 返回空数组时可能返回 undefined，不能把命令聚合结果固定假设为 []。修正测试归一化空结果，同时单独断言 Provider 返回 []，未改变产品行为。该过程如实保留。

实际复用：仅复用 saxes 库选择和栈/递归遍历思路。未直接引用 CLI SvgCodec（白名单、补 ID、尺寸要求、无位置）、XmlElement（无范围且属内部实现）、领域图形模型（几何编辑语义），新增专用源结构和接口适配。扩展在本目录独立声明运行依赖并保留 VSIX 运行依赖的打包路径，不改 CLI。

本轮继续无 GUI 自动化；宿主 API 验证真实 provider 注册、原生符号命令结果及其用于编辑器定位的 selectionRange，不宣称已经鼠标点击 Outline 或取得截图。A.3 视觉证据仍待人工演示。

复跑后的真实宿主报告 outline-host.json 为 passed=true：通过原生文档符号查询验证根/嵌套/path/无 ID text、未保存修改、完整范围和 selectionRange、错误清空及修复、取消与非 SVG 排除；实际编辑器 selection/reveal 定位至预期第 6 行。


## 2026-11-16：A.1/A.2 更新、异常与隔离验收

新增 Provider 边界测试，实际注入解析/适配抛错、取消和文档版本变化。检查发现范围转换后的最终校验可补强，已在适配后再次验证 token 和 version；既有同步解析仍保持同步。扩展测试由 8 项增为 12 项，全部通过。

新增 editingHost 真实宿主场景：通过增量 WorkspaceEdit 插入嵌套树、删除节点、改 ID；未保存的混合大小写 SVG 查询返回最新名称/层级；中文、emoji、CRLF 和多行标签范围均匹配。五种错误输入逐个清空并修复恢复，随后 12 次连续编辑仍正确。通过实际注册选择器验证 .txt 文档不会被 SVG Provider 处理。allHost 串行运行 A.1、Outline 和编辑套件，全部通过；原 CLI 45 项回归通过。

新增命令行宿主测试入口以核验新报告，避免将 code 启动器返回误当测试通过。未使用 GUI 自动化，未拍摄截图；证据与边界见 acceptance.md。


## 2026-11-16：A.3 真实演示与材料

用户明确允许 computer-use 后，在隔离的 Extension Development Host 运行专用 examples/demo/scene.svg。实际目视并保存五张原始截图：Explorer []、Outline 点击 rect#start 到第 3 行、未保存 start-updated 更新、缺少根闭标签后无符号、修复后层级恢复。演示使用编辑器选中样例全文再输入相应版本，最后恢复有效内容并保存。截图文件未做图像修改，hash 记录见 screenshots/manifest.json。

真实发现：默认 Image Preview 会影响从 Outline 进入源码。仅在 demo 工作区设置 *.svg 使用 default 文本编辑器，之后点击定位正常；没有修改全局设置或扩展生产算法。文档与 F5 配置使用同一演示目录，明确本轮实际宿主通过 CLI 启动，未虚构 F5 按键验证。

A.3 完成宿主/插件职责、注册回调、Decorator 的区别、独立 Adapter 角色与调用链、Phase 1 实际复用和不复用原因；CLI 文档保留。仅普通本地提交，不推送、不变更 final 或创建 p2。


## 2026-11-16：VSCode 部分最终交付复核

重新对照原文 A.1—A.3，从根目录和扩展目录 npm ci 开始验证。CLI 45 项通过；扩展新增 AST 架构检查和 F5 配置检查后 14 项通过。六个生产类字段/文件/依赖规则符合设计；截图 SHA-256 和链接检查通过。未虚构 F5 按键验证，保留静态配置及 CLI 宿主运行证据。

首轮宿主复测因真实演示窗口仍使用同一配置目录而超时。修正 runHost.ps1，每次新建被忽略的独立配置目录，保留新报告校验，未关闭用户窗口；复跑三个套件全部通过。更新最终验收和限制说明。fetch 核对远程 main 是本地祖先，按用户授权普通推送本阶段提交；不移动 final、不创建 p2。实际推送结果另由 Git 引用核验。
