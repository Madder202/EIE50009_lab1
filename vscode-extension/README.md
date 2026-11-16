# SVG Tools：VSCode 扩展实践（A.1—A.3）

本扩展为 Explorer 中的 SVG 文件附加 [] 标记，并在原生 Outline 展示带源码定位的 SVG 元素树。支持当前未保存的编辑；错误 XML 暂时清空大纲，修复后恢复。完整分析和真实截图见 [A.3 演示材料](../doc/vscode/README.md)。CLI 使用根工程的独立命令，扩展无需启动 CLI。

## 安装和 F5 启动

环境：Node.js 24、npm、VSCode 1.100 或以上；实际验证 VSCode 1.146.0 / Windows。

```powershell
cd "C:\Users\sakura\Desktop\高级软件开发\EIE50009_lab1\vscode-extension"
npm ci
npm run compile
code .
```

必须打开 vscode-extension 目录本身，才能使用其 .vscode 配置。按 F5 选择 Run SVG Extension；预启动任务 npm: compile 编译到 dist，Extension Development Host 打开 examples/demo。可以在 src/Extension.ts 的 activate 入口设断点，编译 sourceMap 支持源码调试。关闭开发宿主或在调试窗口停止会话即可退出。

这是开发源码的运行方式，不需要发布 Marketplace 或安装 VSIX。本轮实际启动用 CLI 的 extensionDevelopmentPath 加载同一编译入口，未通过 UI 按 F5 全流程取证。

## 体验与演示

1. 开发宿主中打开 scene.svg，展开 Explorer 和底部 Outline。scene.svg 右侧应有 []；plain.txt 和 folder.svg 目录无 []，demo 父目录也无 []。U 是 Git 的未跟踪标志，与本扩展标记不同。
2. 大纲应有 svg → g#flow，下含 rect#start、g#labels → text 和 path#link。text 没有 ID，因此仅显示标签名；path 不受 Phase 1 六类型限制。
3. 点击 rect#start，源码应定位至第 3 行的 rect 标签（状态栏 Ln 3, Col 6）。
4. 把第 3 行 start 改为 start-updated，暂不保存。大纲自动更新为 rect#start-updated，标签页保留未保存圆点。
5. 临时去掉根闭标签 </svg>，等大纲显示无符号。补回标签，大纲恢复，不需重启。
6. 最后恢复 start 和完整 XML 并保存，避免留下错误样例。

示例工作区 .vscode/settings.json 将 *.svg 关联到 default 文本编辑器，确保 Outline 导航进入源码。本机演示初次点击曾切回默认图片预览；仅在该示例工作区设置关联后定位正常，没有修改用户全局设置。在其他工作区也遇到相同情况时，可用“Reopen Editor With / 重新打开方式→Text Editor / 文本编辑器→设为默认”，或自行加入：

```json
"workbench.editorAssociations": { "*.svg": "default" }
```

Explorer 标记显示需要 explorer.decorations.badges=true。其他扩展可能贡献自己的标记和大纲；隔离开发宿主可排除干扰。文件后缀大小写不敏感；目录、无法 stat、缺失文件不标记；重命名/删除触发失效刷新。符号链接仅在宿主返回 File 标志且不含 Directory 时标记，不修改文件内容或名称。

## 测试

本目录执行：

```powershell
npm test
npm run check
npm run test:host
```

npm test 编译并执行 14 项纯解析、Provider 边界和文件装饰测试。test:host 使用已安装 code 命令，隔离第三方扩展，串行执行真实 fileDecorationHost、outlineHost、editingHost；删除旧聚合报告并等待新报告，60 秒超时或失败返回非零。可能出现短暂测试窗口，但无需操作 GUI。每次创建独立的 .test-host-profiles/<随机值> 配置目录，避免与演示窗口冲突；报告路径仍共享，不要同时运行多个测试任务。结果位于 reports/，不能仅以 code 启动器 exit 0 判断通过。

根目录 npm test 可运行原 CLI 45 项回归。本次最终验收从 npm ci 开始重新执行并全部通过；生产功能代码保持不变。真实 GUI 的五张原始 JPEG 见 ../doc/vscode/screenshots/，与自动测试报告分开留存。

## 类职责和生命周期

| 类 | 职责 |
|---|---|
| Extension | VSCode activate 的组合根，注册命令和两个 Provider；统一逆序释放 Disposable |
| SvgFileDecorationProvider | stat 文件、返回 []、propagate=false；管理变更事件/监听器/取消与释放 |
| SvgDocumentSymbolProvider | 当前 TextDocument 文本快照、取消与版本校验、协调解析和适配；异常返回空数组 |
| SvgOutlineParser | saxes XML 事件解析，维护嵌套栈和 UTF-16 范围，不依赖 VSCode |
| SvgOutlineNode | 封装标签、原始 ID、完整/选择范围和子节点，提供节点行为 |
| DocumentSymbolAdapter | 通过 positionAt 把源码偏移转换为 Range 和嵌套 DocumentSymbol |

每个生产类独占同名文件。Parser/Node 不依赖 VSCode 或 CLI；Provider 依赖 parser/adapter，Extension 装配。源码读取仅使用 TextDocument.getText，未保存内容可即时参与；无 ID 不补全，重复 ID 按源码保留。标签和属性不受 CLI 白名单限制，不提供完整 SVG 语义验证。DTD 不支持；解析/适配失败清空，之后重新请求恢复。

range 覆盖完整元素，selectionRange 覆盖开标签名并位于 range 内。同步解析和适配前后检查取消/文档版本，不发布过时范围；超大文档仍同步处理。文件事件当前采用全量失效，后续可基于性能实测优化。

## 设计模式和复用

VSCode 负责 UI、文档及请求生命周期，扩展注册提供者并返回元数据。FileDecorationProvider 为宿主回调接口，提供的是显示上的附加信息；它不包装原文件对象并转发相同接口，不能直接等同经典 Decorator。DocumentSymbolAdapter 则明确把专用源树/偏移适配为宿主 DocumentSymbol/Range，使用对象组合。

实际复用 saxes 库选择与事件/栈/递归遍历思路，未导入 Phase 1 SvgCodec、XmlElement 或几何模型。CLI 编解码限制六类型/属性、补 ID、要求尺寸且无源码范围，不符合编辑器大纲的保真和定位需求。具体角色及逐模块评估见 A.3 演示材料。


## 最终交付验收

对照 A.1—A.3 的逐项结果、已知限制和本轮修正见 [最终复核](../doc/vscode/final-review.md)。新增架构和调试配置测试检查六个生产类的字段封装、同名文件、依赖方向，以及 F5 的 compile 任务、main/sourceMap、示例目录及文本关联。F5 配置已静态验证，实际宿主加载通过 CLI 验证，未声称用 UI 按 F5 走完调试流程。
