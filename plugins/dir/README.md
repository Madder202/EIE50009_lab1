# @svgframe/plugin-dir

独立TypeScript插件，仅依赖core公开SDK。原文phase_cli_2-研-1.md §2.2/2.3，2026-12-01从桌面原件核对。dir不接收参数，未初始化可执行，help由插件syntax=dir提供。

## Adapter角色

DirectoryReader是Target端口，read(path)返回只读DirectoryEntry序列；Node的readdirSync/Dirent为Adaptee；NodeDirectoryReader是Adapter，转换真实文件系统条目；PreparedDirCommand为Client，只查询context.cwd并调用端口，DirectoryListing排序/格式化。DirPlugin是插件组合处，可构造注入端口替身，默认提供真实Adapter。命令逻辑不导入Node文件API。

cwd来自CLI启动时宿主的只读快照，和read/save的SVG位置无关。不递归，含隐藏项，不列出.和..。目录/文件/特殊项三组依次输出，每组按UTF-16字符串升序稳定排序，不用机器locale。所有标记后恰好两个空格；空目录输出(empty directory)。Reader失败转为error: cannot read directory: <path>，不暴露平台原因，REPL继续运行。

符号链接、目录联接及其他非普通文件/目录统一标为[OTHER]，排在文件后，不跟随目标。真实Windows目录联接测试已通过，模拟特殊项也有独立测试。排序使用新数组，不修改Reader返回序列。

## 安装/测试/体验

项目根npm ci后，独立测试：先npm run build --workspace @svgframe/core，再npm test --workspace @svgframe/plugin-dir。插件测试不依赖host/builtins或stats，用Reader替身覆盖格式/空/失败/排序/隐藏及参数；另用真实临时目录组合Adapter和命令。

完整验证为npm test、npm run check。根配置当前同时启用stats和dir；npm run cli后未init即可输入dir。将dir项enabled设为false，stats不受影响，help无dir并报unknown command。代码演示：构建后node examples/plugins/dir-code.mjs，使用与配置完全相同的DirPlugin和DirectoryReader接口。既有stats-code入口保持不变。

成功/失败查询都不改文档、不发生命周期事件、不改变cwd或undo/redo。正式dirty插件未接入，使用事件/树标签状态探针验证保持；不声称已实现正式dirty状态机。

本轮主线完整测试87项通过：77项CLI/框架、2项metrics、1项框架测试包、4项stats、3项dir独立测试。npm ci与类型检查通过。A/B实际进程在同一内容固定cwd运行；配置、SVG和所有日志都在cwd之外；read/save前后输出相同，原始stdout/stderr逐字节一致。证据doc/phase2/verification/dir；clean是首次次数断言错误的真实记录，verified是修正后最终完整验证。

提交边界和A/B独立Git树记录见doc/phase2/verification/dir/git-evidence.json（根目录相对路径）。未改内核、加载器、stats及既有测试插件；没有新标签或推送。工作区构建/测试脚本与锁文件是新包安装元数据，非隐藏运行逻辑。
