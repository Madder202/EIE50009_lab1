# A.1/A.2 功能验收（2026-11-16）

范围：扩展 API 与真实 VSCode Extension Development Host。本文件先记录 API 验收；后续经用户明确授权完成真实 GUI 演示，五张截图及定位前提见 [A.3 演示](README.md)。

## 结果

| 要求 | 实际验证 | 结果 |
|---|---|---|
| A.1 文件标记 | 真实 fs.stat、原生注册 API、SVG/大写后缀/非 SVG/目录/缺失项；内容哈希和名称不变 | 通过 |
| A.1 事件与生命周期 | WorkspaceEdit 重命名/删除后查询装饰；事件通知、取消及幂等释放；模拟权限错误和迟到响应 | 通过 |
| 1 未保存编辑 | 原生 vscode.executeDocumentSymbolProvider 读取 untitled SVG，确认文件不存在且缓冲区 dirty | 通过 |
| 2 增删与 ID | 逐步插入带 path 的嵌套 g，删除未知标签，再替换 ID；每步查询并比较树 | 通过 |
| 3 错误 XML | 未闭合标签、错配闭标签、重复属性、非法实体、未闭合注释五组分别清空 | 通过 |
| 4 修复恢复 | 每组错误之后修复并在同一活动宿主查询成功；无需重启扩展 | 通过 |
| 5 源码定位 | 无 ID text、自定义标签、多行 g、单双引号、中文/emoji、CRLF；递归断言 range 包含 selectionRange，选中内容恰为标签名 | 通过 |
| 6 取消与版本 | 真实 token 预取消；模拟解析期间/范围转换期间取消或版本改变；12 个连续版本查询最新 ID | 通过 |
| 7 非 SVG 隔离 | 通过真实注册选择器查询包含 SVG 文本的 .txt，返回无 SVG 符号且文本不改；SVG 查询仍有效 | 通过 |
| 原 CLI 回归 | 根目录 npm test，原 45 项测试全部通过 | 通过 |

扩展 npm test 共 12 项：文件标记 4、解析 4、Provider 边界 4，均通过。真实宿主三个套件 fileDecorationHost、outlineHost、editingHost 全部通过。compile/check 通过。证据位于 ../../vscode-extension/reports/ 下 host-suite.json、file-decoration-host.json、outline-host.json 和 editing-host.json。

## 修正与边界

Provider 之前仅在适配前校验取消/版本；本轮补上适配后校验，确保返回前的一致性。新增故障注入测试实际触发解析期间和范围转换期间的版本变化/取消，并验证结果被丢弃，解析/适配抛错不会逃逸，下一次请求恢复。当前解析和转换是同步执行，真实用户编辑通常不会在同一次同步调用内部交错；故障注入是防御边界证据，不冒称后台并发取消已经实测。

不需要新增自定义更新事件：原生 DocumentSymbolProvider 由 VSCode 在编辑后重新请求，代码每次只使用当前 TextDocument。宿主测试显式执行原生文档符号命令以检验每次编辑的结果，不能据此声称已目视验证 Outline UI 的自动刷新延迟或鼠标点击。

测试宿主对文件装饰无公开查询聚合 API，因此文件标记通过真实注册及提供者回调验证，未断言 Explorer 的像素显示。没有为获得截图使用模拟图片。

## 重现

在 vscode-extension 目录运行：

```powershell
npm ci
npm test
npm run check
npm run test:host
```

test:host 使用已安装 code 命令，隔离第三方扩展，编译后删除旧聚合报告并启动真实测试宿主；最多等待 60 秒，必须读取新报告 passed=true 才成功，失败或超时退出非零。VSCode 会创建测试窗口，测试过程无需操作 GUI。不要同时启动多个使用相同隔离目录的宿主测试。

根目录运行 npm test 检查 CLI。CLI 源码、构建配置和 final 标签均未修改；本轮仅普通本地提交，不推送。


A.3 补充结果：真实开发宿主 Explorer 标记、点击定位第 3 行、未保存更新、不完整 XML 清空和修复恢复均已目视检查并保存原始 JPEG。截图不替代上述自动化边界测试。


## 最终复核补充

最终验收从干净 npm ci 开始，扩展增加 2 项架构/F5 配置检查后共 14 项通过，三个真实宿主套件和 CLI 45 项回归通过。原有 12 项测试描述属于前一轮状态。test:host 修复为每次独立配置目录，避免演示窗口占用旧配置导致超时；该问题与复跑结果见 [最终复核](final-review.md)。A.3 截图及分析已完成，远程交付以最终 main 引用为准，不创建 p2。
