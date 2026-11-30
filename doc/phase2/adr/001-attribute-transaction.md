# ADR-001：属性路由冲突与编辑事务

状态：阶段1选定；阶段2通用路由/回滚/历史已由SampleHandler验证；正式box语义待插件阶段。原文 §3 要求处理器优先、无命中默认、失败不能回落，且一次 set 为一个 undo 单元。

比较：按注册顺序覆盖简单但隐式；优先级需要额外规则；组合多个处理器容易重复编辑。选择**多命中直接拒绝**，输出 `error: ambiguous attribute handler: <id>/<attr>`，不执行任何 apply。单个处理器可自行修改多个部件。

handles 接受冻结目标视图及属性，不拿可变文档；调用失败/返回非 boolean 报契约错误并放弃候选。apply 只拿候选 AttributeEditContext，setDefaultAttribute 调用领域原白名单方法，不再分派处理器。未命中时默认白名单保持 Phase 1；apply 失败传播原单行错误，不 fallback。

保留 Command + Memento：候选编辑成功并全树校验后才生成下一历史并发布。所有部件修改共用一个候选、一个历史单元，undo/redo 恢复完整快照；失败前后文档/两栈/默认路径/事件均一致。无效果的成功编辑仍按既定规则入栈。

需验证：默认 rect fill 可改而 label 拒绝；box fill/label 单步撤销重做；两个处理器同时命中不执行；处理器改一部件后抛错完整回滚且 redo 保留；只读 handles 不能修改冻结视图。
