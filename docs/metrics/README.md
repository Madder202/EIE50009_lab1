# CLI 指标输出目录

阶段 1 仅确定口径，未生成或手填 LOC/圈复杂度数字。工具设计见 [metrics-plan.md](../../doc/phase2/metrics-plan.md)，ADR-005 记录理由。阶段 2 才实现采集脚本并在这里生成机器可重现结果。

基准 final=565584a；目标必须是已提交 revision。core / assembly / plugins 三类覆盖 CLI，vscode-extension 单独统计，测试/依赖/编译产物不混入生产复杂度。

## modified-star 阶段

两份报告都以整合提交 `d4865ec9499eab70ebbf0e1e4dc3b76738e96bc6` 为目标。每份报告的 `tracked-files.json` 列出所有受跟踪文件、生产文件职责及其源码哈希，`loc.json` 和 `complexity.json` 给出两个端点的行数与逐函数复杂度，`delta.json` 记录增量。

| 报告 | 比较范围 |
|---|---|
| [累计](modified-star/README.md) | Phase 1 的 `final` 到本阶段整合提交 |
| [本阶段增量](modified-star-increment/README.md) | box 的收尾提交 `75ebdc7` 到本阶段整合提交 |

本次口径将 `examples/plugins/*-code.mjs` 作为可直接启动 CLI 的代码装配入口，计入 assembly。两个端点均应用同一口径。stats、dir、box、modified-star 的生产源码均列入 plugins，配置、测试替身、旧报告和验证日志在清单中标为排除。圈复杂度沿用逐函数 AST 计数，顶层装配调用只计 LOC。工具哈希统一按 LF 换行计算，生产源码哈希取自 Git 原始 blob。

在项目根执行以下命令可重新生成两份报告。对照报告所用的 Node 和 TypeScript 版本记录在各 JSON 的 `provenance` 中。

```sh
node scripts/phase2/metrics.mjs --base final --target d4865ec --out .phase2-work/metrics-check/cumulative
node scripts/phase2/metrics.mjs --base 75ebdc7 --target d4865ec --out .phase2-work/metrics-check/increment
```

本次在另一组输出目录中重新生成两份报告，逐一比较两组各五个文件的原始字节，10 项比较全部相同。
