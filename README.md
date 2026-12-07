# EIE50009 Lab1
项目地址：https://github.com/Madder202/EIE50009_lab1

TypeScript 面向对象 CLI SVG 编辑器。内置六种图形和 19 条命令。仓库根配置另外启用 stats、dir、box 和 modified-star，可统计图形、列出目录、创建带标题的矩形框，并在树上标出相对保存点有变化的节点。

## 启动

需要 Node.js 24 和 npm。在本项目目录运行：

```powershell
npm ci
npm run cli
```

已有依赖时直接 npm run cli 即可。启动会自动编译，出现 `svg>` 后逐行输入：

```text
init 800 600
create g scene
create rect panel 20.5 30 160 60 #ffffff in scene
create text title 35 65 "你好 SVG 编辑器" in scene
tree
show title
help
```

命令中的颜色不需要引号；包含空格的文本使用双引号。仅整行开头（可带前导空白）的 # 表示注释。退出可按 Ctrl+C；Windows 终端也可用 Ctrl+Z 后回车发送 EOF。

## 脚本回放与验证

[examples/intro.txt](examples/intro.txt) 提供完整体验脚本，包含故意重复 ID 的错误和随后状态检查。在 PowerShell 中回放：

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Get-Content examples/intro.txt -Encoding utf8 | npm run cli
```

```text
npm test
npm run check
```

npm test 编译并运行领域和 CLI 集成测试。dist/ 和 node_modules/ 不提交。
CLI 输出结构树与属性；现在可保存 SVG 并用浏览器查看画布。架构与过程记录见 [doc/README.md](doc/README.md)。

## 编辑与撤销体验

启动 npm run cli 后可继续输入：

```text
move scene 30 10
scale scene 2
tree
undo
tree
redo
set title text "修改后的标题"
delete scene
tree
undo
tree
```

scale 同时缩放位置与尺寸，stroke-width 不变。一次编辑对应一次撤销，create 也可撤销；查询不入栈。undo 后成功的新编辑清空 redo，失败命令保留历史。成功 init 清空历史并设置屏障，直到下一条成功编辑解除；屏障期间 undo/redo 报错。

[examples/history.txt](examples/history.txt) 是独立完整的编辑回放脚本，可像 intro.txt 一样通过 PowerShell 管道运行。该脚本包含预期失败的 scale 0 和清空历史分支后的 redo。

## 结构编辑

- group G b a：按原文档顺序收编，而不是按输入顺序；跨父级放到最近公共祖先下。
- ungroup G：将子节点提升到 G 原先的位置；svg 直接子容器禁止解散。
- addto target item：把 item 放到 target 的最后；禁止自身或祖先移入后代。
- front item / back item：只改变同级顺序，分别放到末尾（视觉上层）/开头（视觉下层）。

每条结构编辑均支持一次 undo/redo 完整恢复。分组和移动归属保持几何与显式属性，继承样式随父级变化；解散容器不把容器样式复制到子图形。
[examples/structure.txt](examples/structure.txt) 包含独立完整案例、撤销重做及预期错误。

## SVG 保存、读回与预览

在 svg> 中输入：

```text
canvas
canvas 800 600
save examples/my-drawing.svg
read examples/my-drawing.svg
move scene 10 20
save
```

move 的目标应替换为你的实际 ID。将生成的 SVG 拖入 Edge/Chrome 查看；再次保存后刷新浏览器。可直接查看仓库内的 [examples/preview.svg](examples/preview.svg)，其生成脚本为 [examples/io.txt](examples/io.txt)。

save 无参数使用最近成功 read 的路径；init 后必须提供路径，显式 save 不重新绑定默认路径。路径含空格时使用双引号。成功 init/read/save/canvas 修改尺寸后 undo/redo 被禁止，下一次成功编辑才解除；canvas 无参数查询不影响历史。

read 对缺失或空 ID 自动分配标签名加序号，先预留所有显式 ID 避免冲突；成功后打印警告。支持六种内置元素、嵌套 g、公共样式、几何属性和 text 文本；根需要标准 SVG namespace、正数 width/height，viewBox 可缺省或与画布一致。transform、font-size、text-anchor、未知元素/属性、非匹配 viewBox、DTD 等超出当前确认范围，明确报错，不能读取任意 SVG 编辑器导出的文件。文件以 UTF-8 读写。

## 综合验收成果

已完成 45 项测试与原文案例回放，详见 [逐项验收记录](doc/acceptance/README.md)。

- [第 6 节 demo.svg](examples/acceptance/demo.svg) / [PNG 预览](doc/acceptance/demo.png)
- [第 6.1 节版本 A flowchart.svg](examples/acceptance/flowchart.svg) / [PNG 预览](doc/acceptance/flowchart.png)

测试会重新生成案例日志与预览；字体差异可能导致不同系统的 PNG 不完全相同。SVG 可直接在浏览器打开。

## CLI 注册式架构（Phase 2 阶段 2）

在项目根运行 `npm ci`、`npm test`、`npm run cli`。workspaces 会链接并依次编译 core、builtins、host；不需要分别安装三个包。VSCode 扩展仍按其独立 README 安装和启动。

阶段 2 骨架只注册六种图形和 19 条原命令。体验命令及SVG预览步骤继续适用。实现职责、公开接口、事务及后续范围见 [架构](doc/phase2/architecture.md)，真实测试与首次历史指标见 [阶段2记录](doc/phase2/stage2-report.md)。

复验：`python scripts/phase2/verify-stage2.py .phase2-work/my-stage2-check`；该脚本从 `npm ci` 开始，保存原始测试和类型检查日志，已有输出目录会拒绝覆盖。`npm test` 包括原45项回归、扩展契约和逐字节基线比较，以及metrics工具测试。

## CLI 插件装配（阶段3）

`npm run cli`默认读cwd下可选的plugins.config.json，根配置按 stats、dir、box、modified-star 的顺序加载；也可`npm run cli -- --config <文件>`。无配置仍是六图形/19命令。代码和配置装配共用清单核验及回滚；详细格式、代码入口和测试插件体验见 [装配说明](doc/phase2/assembly.md)。

验证仍为`npm test`和`npm run check`，包含独立测试插件。代码装配演示可运行`node tests/plugins/code-entry.mjs`（先构建）；该演示只加载fixture，不含正式业务插件。再次保存A/B真实输出：`node scripts/phase2/capture-assembly-evidence.mjs .phase2-work/my-assembly-evidence`。

## stats已接入

`npm run cli`后输入`init`、`stats`即可体验；根plugins.config.json可单独禁用。代码装配体验：`node examples/plugins/stats-code.mjs`（先构建）。精确输出、独立测试与模块职责见 [stats插件](plugins/stats/README.md)。

## dir已接入

`npm run cli`后可以直接输入`dir`，无需init。可在根配置中对单个插件设置 `enabled: false`。代码装配演示：构建后`node examples/plugins/dir-code.mjs`。端口/Adapter、排序、特殊项及独立测试见 [dir说明](plugins/dir/README.md)。

## 运行 box 的两种装配

在仓库根运行 `npm ci` 安装依赖。方式 B 直接运行 `npm run cli`，它会编译并读取根目录的 `plugins.config.json`。方式 A 使用下面的独立代码入口。该代码入口复现仅加载 stats、dir、box 的接入会话。根配置还启用 modified-star。

```sh
npm run build
node examples/plugins/box-code.mjs
```

在 `svg>` 中输入以下命令，一次 `undo` 会恢复原标题，矩形保留橙色。

```text
init 800 600
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
set n1 label "处理数据"
undo
tree n1
save my-box.svg
```

浏览器可以直接打开保存的 SVG。也可查看 [两节点流程图 SVG](doc/phase2/verification/box-code/flowchart-box.svg)、[版本 B 命令](doc/transcript/section6_1b.txt) 和 [实际终端输出](doc/phase2/verification/box-code/stdout.log)。

## 体验保存点与树标签

在仓库根运行 `npm run cli`，或构建后运行代码装配入口 `node examples/plugins/modified-star-code.mjs`。在一个新目录中保存示例，或为 `save` 指定自己的文件名。

```text
init
create box n 10 10 120 48 "初稿"
save star-demo.svg
set n label "定稿"
tree
undo
tree
redo
tree
```

修改标题后，`text#n-label`、`g#n (box)` 和画布根行带星。一次 undo 回到保存内容，这三行都消星；redo 后星号恢复。若要保留 box 类型标签并关闭星号，在根配置的 `@svgframe/plugin-tree-star` 条目设置 `"enabled": false` 后重启。完整输入含三个故意失败的命令，用来观察失败前后的树。[会话输入](doc/transcript/modified-star.txt) · [实际输出](doc/phase2/verification/modified-star/replays/config.stdout.log)

## CLI 插件式重构交付入口

候选版本为 `2d761d6`。从仓库根执行 `npm ci` 和 `npm run cli` 可体验配置装配。代码装配使用 `npm run build` 后的 `node examples/plugins/modified-star-code.mjs`。在提示符中依次执行 `init`、`create box n 10 10 120 48 "开始"`、`tree`、`stats`、`dir`，可以看到两个树标签、子部件统计和当前目录列表。

独立验证四个包时，先构建公共 SDK，再分别运行各包测试。

```sh
npm ci
npm run build --workspace @svgframe/core
npm test --workspace @svgframe/plugin-stats
npm test --workspace @svgframe/plugin-dir
npm test --workspace @svgframe/plugin-shape-box
npm test --workspace @svgframe/plugin-tree-star
```

[逐项验收](doc/README.md#第二部分候选验收2026-12-07) · [双装配回放](doc/phase2/verification/candidate/replays.json) · [演示分支与提交差异](doc/phase2/verification/candidate/git.json) · [final 到候选提交的指标](docs/metrics/candidate/README.md)。复算命令为 `npm run metrics -- --base final --target 2d761d6 --out .phase2-work/recheck-metrics`。deepseek harness 由小组在独立仓库交付。
