# CLI 插件式重构：阶段 1

2026-11-30。仅需求、设计和基线取证；尚未重构生产代码。用户随后发送阶段 2 指令又明确要求“先完成第一阶段”，因此本轮不开展接口或插件实现。

- [需求与逐项验收](requirements.md)：27 项待实现/验收清单。
- [架构、接口与上下文](architecture.md)：当前耦合、目标包边界、四扩展点设计及计划调用位置。
- 六条 ADR：[属性冲突/事务](adr/001-attribute-transaction.md)、[box 不变量/降级](adr/002-box-invariants.md)、[dirty/标签顺序](adr/003-dirty-tags.md)、[注册/加载](adr/004-registration-loader.md)、[历史/指标](adr/005-metrics-history.md)、[扩展失败边界](adr/006-extension-failures.md)。
- [final 原始基线](baseline/README.md)：独立导出构建、45 项测试及三份 CLI 会话原始输出。
- [metrics 计划](metrics-plan.md)：仅口径，阶段 2 才实现脚本生成数字；输出目录 docs/metrics。
- 前后 PlantUML：[before](diagrams/before.puml)、[after](diagrams/after.puml)，尚未渲染成图。

第一阶段验收：源码/VSCode 文件/标签不变；基线采集安装、测试、类型检查与三个真实进程回放均成功；manifest 哈希可核验。设计取舍是项目选定方案，不冒充原文硬性要求；接口表中的目标路径目前不存在，后续落地必须更新为真实文件/函数及证据。

过程事实：检查发现静态命令/图形导入、具体 Group 耦合、无插件生命周期及 data-kind 支持；设计保留候选快照并新增通用能力。为避免 dirty 观察者抛错导致“命令失败但已提交”的含混，明确提交前事务错误与提交后观察者隔离两种边界。加载阶段注册只暂存，清单/冲突校验后再发布；不是任意 JS 副作用沙箱。

普通提交结束，不推送、不创建 p2、不移动 final。
