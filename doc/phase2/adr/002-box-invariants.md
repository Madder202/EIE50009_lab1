# ADR-002：复合图形不变量与读回降级

状态：阶段1选定；阶段2通用结构/读回契约已由GuardedCluster验证；正式box与版本B待后续。原文 §4 要求派生 ID、保护必要部件、全局唯一、data-kind 与未装插件时降级。

选择插件 BoxShape 继承公开 ContainerShape；kind=box、SVG tag=g。内核在本阶段预留通用 validateStructure、canUngroup、kind 及序列化元数据，不以名字判断 box。clone 保留子类及这些能力。canUngroup=false 时输出 `error: cannot ungroup composite shape: <id>`；普通根级 g 的既有拒绝规则保持。

必要直属子部件必须恰有一个 <id>-rect 矩形和一个 <id>-label 文本；允许再加入其他合法子树包括嵌套 box。选择操作后全树校验而非命令逐个特判：直接删除、移走或重编组必要部件导致 box 校验失败，回滚整条命令；删除整个 box/包含它的祖先可成功。修改必要部件的合法属性允许，不强制保持固定布局；ID 不可变。

创建先检查整棵新增子树与文档的 ID，冲突不发布任何部件。导入全文件预检重复 ID，任何降级都不能绕过。已装 Provider 但模板缺失/类型错误：**拒绝整个 read**，不构造半个 box。相比警告降级，明确拒绝更容易识别损坏文件。

未装 kind Provider 且 tag=g：委托已注册普通 g Provider，打印降级警告；保留 data-kind 为不可通过 set 修改的序列化元数据，行为是普通 g。无插件时不保护模板/不提供 label，后续重新读入且装好插件才可能恢复 box。unknown tag 不降级。常规 Phase 1 文件无 data-kind，输出不变。

需验证：缺 rect/错类型、重复派生 ID、直接/祖先删除、addto/group/ungroup 破坏保护、clone 与历史保留 kind、插件启停读回、嵌套 box 及版本 B 会话。
