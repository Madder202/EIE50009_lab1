> 当前根配置依次启用 stats、dir、box、modified-star。标签语义及验证见 [保存点与树标签](../README.md#modified-star-保存点与树标签)。box 的两个接入提交共享同一父提交，逐项验收见[代码与配置装配记录](../README.md#box-配置装配与主线整合)。

# CLI 插件式重构：阶段 1—3

2026-11-30。阶段1完成设计取证；阶段2已落实core/builtins/host拆分、四扩展点及通用契约。最新结果见 [阶段2报告](stage2-report.md)，实际源码职责见 [架构](architecture.md)。下文阶段1观察保留为历史。

- [需求与逐项验收](requirements.md)：27 项完整清单与阶段2状态。
- [架构、接口与上下文](architecture.md)：当前耦合、目标包边界、四扩展点设计及计划调用位置。
- 六条 ADR：[属性冲突/事务](adr/001-attribute-transaction.md)、[box 不变量/降级](adr/002-box-invariants.md)、[dirty/标签顺序](adr/003-dirty-tags.md)、[注册/加载](adr/004-registration-loader.md)、[历史/指标](adr/005-metrics-history.md)、[扩展失败边界](adr/006-extension-failures.md)。
- [final 原始基线](baseline/README.md)：独立导出构建、45 项测试及三份 CLI 会话原始输出。
- [metrics 计划](metrics-plan.md)：口径及阶段2工具说明；首次输出目录 docs/metrics/stage2。
- 前后 PlantUML：[before](diagrams/before.puml)、[after](diagrams/after.puml)，尚未渲染成图。

第一阶段验收：源码/VSCode 文件/标签不变；基线采集安装、测试、类型检查与三个真实进程回放均成功；manifest 哈希可核验。设计取舍是项目选定方案，不冒充原文硬性要求；该阶段的目标路径当时不存在；现已在架构文档更新真实调用位置。

过程事实：检查发现静态命令/图形导入、具体 Group 耦合、无插件生命周期及 data-kind 支持；设计保留候选快照并新增通用能力。为避免 dirty 观察者抛错导致“命令失败但已提交”的含混，明确提交前事务错误与提交后观察者隔离两种边界。加载阶段注册只暂存，清单/冲突校验后再发布；不是任意 JS 副作用沙箱。

普通提交结束，不推送、不创建 p2、不移动 final。
