# VSCode A.1—A.3 最终交付复核

日期：2026-11-16。需求来源为用户提供的 phase_cli_2-研-1.md 第一部分。结论：本部分代码、示例、测试、真实截图、分析和运行说明齐备；CLI 插件式重构及 deepseek harness 不在本次交付范围。

## 逐项检查

| 原文要求 | 证据和检查结果 |
|---|---|
| A.1 .svg 文件 [] | 原生 FileDecorationProvider、真实宿主文件测试、01-file-badges.jpg，通过 |
| 不改文件、非 SVG/目录不标记 | FileType 检查、内容哈希、实际截图 plain.txt/folder.svg/demo 不含 []，通过 |
| A.2 原生 Outline 根/容器/叶子 | 原生 registerDocumentSymbolProvider，02-outline-navigation.jpg 和真实命令查询，通过 |
| 标签名及可选 ID | 无 ID text、未知 path/自定义标签、原始 ID 保真测试，通过 |
| 点击源码定位 | 真实鼠标点击 rect#start→第 3 行；完整 range/selectionRange 的宿主断言，通过 |
| 编辑内容后更新 | 未保存 start-updated 实际截图；增量增删/改 ID 与 12 连续版本测试，通过 |
| 不完整 XML 不崩溃 | 五类错误逐个清空/修复测试；04/05 两张真实截图，同一宿主恢复，通过 |
| 先观察原生行为 | observations.md 记录 TypeScript Outline 层级、定位、未保存改名观察，发生于实现 SVG Provider 前 |
| A.3 源码/启动/示例/截图 | vscode-extension 完整独立工程、README、examples/demo、5 张原始 JPEG 及 manifest，通过 |
| 宿主职责与注册回调 | doc/README.md 与 vscode/README.md 给出实际接口、类及调用过程，通过 |
| Decorator/Adapter 分析 | 说明元数据装饰不等同经典包装链，分析组合和 DocumentSymbolAdapter 的模式角色，通过 |
| Phase 1 复用评估 | saxes/事件栈/递归思路复用，未引用带白名单/补 ID/无位置的 CLI 模型及 IO，通过 |
| 过程记录真实性 | 与当前聊天/提交记录交叉核对：最初禁 GUI、后续授权、图片预览问题、空结果断言修正、取消复核和本轮超时均如实记录 |

## 从干净安装开始的验证

- 根目录 npm ci --no-audit --no-fund：成功；npm test：45 项通过；npm run check：通过。
- 扩展目录 npm ci --no-audit --no-fund：成功；原 12 项通过，新增 2 项架构/调试配置测试后 npm test：14 项通过；npm run check：通过。
- npm run test:host：首次因演示宿主占用相同配置目录，60 秒超时，未把该次标记为通过。改为每次新建独立用户配置目录后，fileDecorationHost、outlineHost、editingHost 三套真实宿主测试全部通过；聚合报告 host-suite.json 的 passed=true。
- 新增 TypeScript AST 检查六个生产类：字段私有，唯一例外是 VSCode 契约要求的 readonly 事件出口；类名与文件名一致，依赖均在声明方向内，Parser/Node 不依赖 VSCode，扩展不引用 CLI 内部代码。
- F5 配置检查：extensionHost launch、extensionDevelopmentPath、preLaunchTask 对应 npm compile、main 编译文件及 sourceMap 存在、outFiles 正确、示例路径存在、SVG 文本关联正确。实际启动验证用 CLI，不冒称 UI 按键 F5 流程已经执行。
- 五张 JPEG 的文件签名、字节大小及 SHA-256 与截图时 manifest 一致；全部来自真实开发宿主，没有重绘或生成图。文档相对链接逐项可解析。
- CLI 的 src、根 package.json/package-lock.json 相对 final 没有差异；final 的解引用提交仍为 565584a3e4bc025920c0ed82414e4cb1a9ab8638。

## 本轮修正

补充可重复的架构和 F5 配置测试。修复宿主测试启动器的配置目录复用冲突：现在每次使用 .test-host-profiles/随机目录，保留原有超时和新报告校验，不关闭用户窗口。目录在项目内且 Git 忽略。共享报告仍不支持多个测试任务并行运行，该限制写入运行说明。

远程检查：origin 为 https://github.com/Madder202/EIE50009_lab1.git，fetch 后远程 main 是本地祖先，可以普通快进推送。推送本阶段普通提交，不强制、不改 final、不创建 p2。推送实际结果以 Git 远程引用及最终回复为准。

## 限制

- 没有打包 VSIX 或发布 Marketplace，本次按源码/F5 开发宿主交付。
- F5 按键路径为配置静态检查，加同入口真实宿主运行验证；未自动操作 UI 完成该按键路径。
- SVG 必须作为文本打开；专用示例已配置关联，其他工作区需自行选择文本编辑器。其他扩展可能影响装饰/大纲，隔离宿主用于验收。
- DTD 不支持；不是完整 SVG 规范校验器。同步 XML 解析对超大文件可能阻塞宿主，全量文件装饰失效也有优化空间。
- 截图只证明本机该次真实显示，字体/主题和其他扩展环境可能不同；取消中途状态变化使用故障注入验证，不宣称进行了后台并发解析测试。
- 本部分不会完成小组其余 CLI/dsh 工作，不能据此将整个 Phase 2 标为完成。
