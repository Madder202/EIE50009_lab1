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
