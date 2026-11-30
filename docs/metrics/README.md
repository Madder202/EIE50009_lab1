# CLI 指标输出目录

阶段 1 仅确定口径，未生成或手填 LOC/圈复杂度数字。工具设计见 [metrics-plan.md](../../doc/phase2/metrics-plan.md)，ADR-005 记录理由。阶段 2 才实现采集脚本并在这里生成机器可重现结果。

基准 final=565584a；目标必须是已提交 revision。core / assembly / plugins 三类覆盖 CLI，vscode-extension 单独统计，测试/依赖/编译产物不混入生产复杂度。
