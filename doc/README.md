> 当前 CLI 结构已在 Phase 2 拆分为 core/builtins/host；本文前面的 Phase 1 源码路径与原图保留作阶段历史。最新实际接口、依赖和验证见文末阶段2记录及 [CLI架构](phase2/architecture.md)。VSCode部分保持完整。

# Lab1 Phase 1 项目文档

本项目实现 TypeScript 面向对象的 CLI SVG 编辑器。当前完成领域模型、基础 CLI 和编辑历史（create/move/scale/set/delete/undo/redo）；结构编辑、SVG 文件 IO 与 canvas 命令均已接入；已完成本阶段功能综合验收，最终交付按本次检查后的 main 提交与 final 标签进行。所有工程产物位于 EIE50009_lab1 内，需求和验收矩阵见 [requirements.md](requirements.md)。

## 架构方案

### 模块职责与目录

下列模块已按阶段落地；测试实际分为 domain 和 integration，应用层场景归入 integration，未另建 tests/application。每个类独占同名 .ts 文件；接口也单独放置，入口仅负责装配。

| 目录 | 主要类/接口 | 职责 |
|---|---|---|
| src/domain/model | SvgDocument、Shape、ContainerShape、Group、Canvas、Rectangle、Circle、Ellipse、Line、TextShape、Style、DocumentMemento | 封装几何、样式、有序树、唯一 ID 和结构不变量；多态行为和内存快照 |
| src/domain/factory | ShapeFactory、ShapeDefinition 及六个具体 Definition | 唯一图形类型映射；CLI 参数和 SVG 属性均经同一类型定义构建对象 |
| src/domain/ports | ShapeSink | 类型无关的输出接口，接收元素名、属性、文本和开始/结束事件 |
| src/application | EditorSession、CommandDispatcher、History、HistoryEntry | 当前文档/读入路径、命令编排、事务和历史管理 |
| src/application/commands | Command、EditCommand、CreateCommand、MoveCommand 等各命令类 | 各命令参数校验、调用领域行为、生成成功摘要；查询、文档命令各自成类 |
| src/application/ports | DocumentStore、DocumentCodec | 文件读取/写入与文档编解码抽象，便于替换和故障测试 |
| src/presentation | CommandLineParser、TreeRenderer、ShowRenderer、ErrorFormatter | 词法解析、树/属性输出和统一错误显示，不修改模型 |
| src/infrastructure | NodeDocumentStore、SvgCodec、XmlShapeSink | Node 文件 IO 与 XML 解析/输出，落实应用层端口；不实现图形运算 |
| src/bootstrap | Main | 构建并注入具体依赖、接入标准输入输出，提供 npm run cli |
| tests | domain、integration 分组 | 不变量、事务/历史、命令回放和文件往返测试 |
| examples | 会话脚本及 SVG | 保存可回放案例及浏览器预览成果 |
| doc | README.md、requirements.md、architecture.puml | 架构、过程与验收证据 |

### 依赖方向

箭头表示源码依赖，不表示运行时数据流。图的独立源文件为 [architecture.puml](architecture.puml)。

```plantuml
@startuml
skinparam packageStyle rectangle
package "bootstrap" as B
package "presentation" as P
package "application (commands + ports)" as A
package "infrastructure" as I
package "domain.factory" as F
package "domain.model + domain.ports" as D
B --> P
B --> A
B --> I
P --> A
P --> D
I --> A
I --> F
I --> D
A --> F
A --> D
F --> D
@enduml
```

- domain.model/ports 仅依赖语言标准能力和同层对象，不引用 application、Node、CLI、XML 库或 factory。
- domain.factory 依赖 domain.model/ports，负责构造，不执行 IO。模型 clone 必须走多态，不能倒向 factory。
- application 依赖 domain 和自身 ports；不能导入 infrastructure、presentation 或 Node 文件 API。CommandDispatcher 接收已解析 token，返回结果，不能调用 REPL。
- presentation 可依赖 application 的调用接口和 domain 的只读行为，不直接写模型；ErrorFormatter 负责添加 error:，领域错误不打印。
- infrastructure 实现 application ports，可依赖 domain/factory；XML 外部库只能出现在此层，不向内泄漏 DOM 节点。
- bootstrap 可依赖上述模块完成依赖注入，不承载编辑算法。测试可依赖被测模块。
- 禁止循环依赖和反向引用。实现阶段用 import 抽查/静态检查验证；违反规则需修复或记录架构修订，不能仅修改图掩盖问题。

### 封装与 Composite 落地

Shape 是抽象类，封装不可改名的 ID 和 Style，定义 move、scale、setAttribute、clone、emit、describe 等多态行为。具体图形自行校验和更新私有几何字段。公共样式校验复用 Style；类型特有属性由具体类负责，不由外部 switch(tag) 决定。

ContainerShape 维护私有有序子列表；Group 和内部 Canvas 是容器，Canvas 不作为可寻址图形。Group 的 move/scale 递归调用子节点同名方法，叶子处理自身坐标；不生成额外 transform。Group.setAttribute 只设置自身样式，子孙显式样式不被覆盖。几何缩放不缩放描边或字号。

SvgDocument 作为树的所有者，维护私有 ID 索引和父级索引，对外暴露按 ID 的编辑方法；结构修改集中由它协调，防止循环、重复 ID 和一节点多父级。节点集合只能返回只读投影或副本，不能暴露可变数组/Map/Style；查询输出不可泄漏可变节点供 CLI 操作。无需在 Shape 上暴露可写 parent 字段，父级信息由文档索引给出。

删除不应让叶子自己操作历史或全局索引：DeleteCommand 调用文档按 ID 删除子树，对叶子/容器使用同一入口；所有结构编辑也统一通过文档。这样满足 Composite 操作语义，同时保留树不变量的唯一维护者。

### Command、工厂与两处分派

Command 定义执行入口，具体命令封装参数和行为。EditCommand 定义对候选文档的 apply；CreateCommand、DeleteCommand、MoveCommand、ScaleCommand、SetCommand、GroupCommand、UngroupCommand、AddToCommand、FrontCommand、BackCommand 分别落地。文档类 Init/Read/Save/Canvas 和查询 Tree/Show/Help 也分别成类。CanvasCommand 根据参数区分查询和尺寸修改；UndoCommand/RedoCommand 调用 History。

CommandDispatcher 是唯一命令名到具体命令构造器的映射，既用于分发也提供 help 元信息。ShapeFactory 是唯一图形类型名到 ShapeDefinition 的映射；各 Definition 同时提供 create 参数构建和 SVG 属性构建能力，返回有行为的 Shape。SvgCodec 对每个图形元素调用此工厂，不再建立 XML 标签分派表。处理 svg 文档根是文件结构校验，不是第三套图形类型工厂。

Shape.emit(ShapeSink) 以多态输出类型、属性、文本和子树；XmlShapeSink 只负责通用 XML 转义与标签书写。describe 返回只读的属性展示值，TreeRenderer 按结构绘制树枝，不根据类型名分支。clone 由每种图形多态实现，避免快照恢复另造标签 switch。纯传输 token、结果、属性视图可以是 readonly 值；它们不替代有行为的领域对象。

**待重构项 R01/R02：**按作业要求，将 CommandDispatcher 命令映射和 ShapeFactory 类型映射标记为后续注册机制的重构点。本阶段采用封闭映射，不实现插件扫描、动态加载、ShapeProvider、box 或注册平台。属性白名单检查是属性校验，不是图形类型分派。

### 撤销重做方案比较与选择

| 方案 | 优点 | 代价/风险 | 结论 |
|---|---|---|---|
| 命令保存逆操作和最小差量 | 单条历史通常较小 | group/delete 必须保存多处父级和顺序；反向 scale 会累积浮点误差；失败回滚复杂 | 适合后续大文档优化 |
| Command + 完整 Memento | 精确恢复值、结构和顺序；统一失败隔离；redo 不重复 IO | 每次编辑复制整棵树，时间和空间 O(N)，H 条历史约 O(HN) | 本阶段采用 |
| 不可变树/结构共享 | 可降低复制成本 | 增加持久化数据结构与对象封装复杂度，不符合当前任务规模 | 暂不采用 |

选择 Command + Memento，不能只用快照替代命令对象。DocumentMemento 私有持有克隆树及画布信息，不对外暴露内部引用；恢复时产生独立领域对象，重新建立 ID/父级索引。HistoryEntry 封装命令说明和前后快照。History 私有维护 undo/redo 栈及屏障。

编辑事务顺序：

1. 解析并完成基本校验，复制当前文档为候选文档。
2. EditCommand 在候选文档执行；即使递归移动到一半溢出也只污染候选副本。
3. 验证整树不变量，准备前后 Memento、成功摘要和下一历史状态。
4. 在不再含 IO 或业务校验的提交段同步发布候选文档与历史状态，清空 redo、解除屏障，再输出摘要。
5. 任一步准备失败则丢弃候选，不动当前文档、索引、路径和历史。命令不能缓存长期有效的节点引用，只保存 ID/参数。

undo/redo 先准备从快照恢复的新文档和更新后的栈，再一起发布；不执行逆算术，也不重新 apply 命令。成功的无效果编辑仍建历史单元。查询、空行、注释和失败不改变栈。每条输入串行完成；当前使用同步文件 IO，避免 read/save 与后续编辑交错。

成功 init/read/save/canvas 修改均清空两栈并建立屏障；undo/redo 在屏障下统一报规定错误，下一成功编辑重新建立历史。canvas 查询不建立屏障。

read 在候选中完成 XML 校验、全量显式 ID 扫描、缺 ID 分配及建树；成功发布后才显示警告。save 先序列化，再由 DocumentStore 使用目标同目录临时文件和替换策略写入，失败不变更会话历史；不通过先删原文件再写的方式冒险。Windows 文件替换和失败时临时文件清理已通过 IO 集成测试。默认路径仅由成功 read 设定，init 清除，另存不改。

## 已确认的语义

用户于 2026-10-29 明确同意上一轮建议。以下为项目决策，不冒充作业原文；完整背景见 requirements.md 的 D01—D15。

| 编号 | 确认规则 |
|---|---|
| D01 | group 至少两个不同目标，拒绝祖先后代同选；同父级在最早选中位置插入，跨父级在最近公共祖先的最早相关分支前插入，子项按操作前深度优先顺序。允许与未选节点的遮挡关系改变。 |
| D02 | 成功文档操作清空历史并设置屏障；下一成功编辑解除，不能回到屏障前。 |
| D03 | 仅保证六类型和受支持属性往返；不支持的 transform、单位、非匹配 viewBox、未知元素/属性明确拒绝。不实现背景 transform 示例、font-size/text-anchor 导入扩展。这是已接受的范围限制。 |
| D04 | g 的 set 修改自身公共样式，以 SVG 继承生效，不强制覆盖子孙。 |
| D05 | 无文档时允许 help、init、read，其余命令要求已有文档。 |
| D06 | 默认保存路径始终为最近成功 read 的路径，另存不重新绑定；init 后无默认路径，必须显式保存。 |
| D07 | front 放在同级列表末尾，back 放在开头，对应视觉最上/最下层。 |
| D08 | 先扫描显式 ID 并拒绝重复，再按文档顺序分配最小可用标签序号；成功后打印警告；svg 根不参加图形寻址。 |
| D09 | init 支持 0/1/2 参数，单参数高为 600；canvas 为 0 或 2 参数；有限数值，画布尺寸正数，几何尺寸/描边宽非负，位置可负，溢出失败。 |
| D10 | 空行及去除前导空白后的整行注释忽略；无行内注释；双引号支持路径、空文本及引号/反斜杠转义，普通路径反斜杠保留；未闭合引号失败。 |
| D11 | addto 禁止自身/后代循环，同父级移到末尾；成功无效果编辑也进入历史。 |
| D12 | 递归修改叶子几何，scale 基于全局原点，不修改 stroke-width 或字号，不叠加 transform。 |
| D13 | 先语法再文档/目标再操作校验；屏障错误先于空栈，空栈报 error: nothing to undo/redo；固定错误遵循原文，显示对齐不要求逐空格一致。 |
| D14 | 输出标准 SVG namespace、尺寸和匹配 viewBox；元素计数含 g/叶子、不含 svg；规范化负零、保留可往返数字及中文、正确 XML 转义。 |
| D15 | EOF 正常退出，支持标准输入回放和 npm run cli，不扩展 exit。 |

D03 的具体设计边界：根支持 xmlns、width、height 及可选 viewBox（若存在须等于 0 0 width height）；图形支持 id、公共样式及自身几何属性，text 的内容作为文本节点。XML 声明、注释、排版空白可接受；不支持 DTD、嵌套 svg、混合 text 子元素及其他元素/属性。未指定样式保持缺省；缺省几何按相应 SVG 零值处理，根尺寸要求显式正数。读取不受支持的结构应明确给出原因，不能静默略过。此段为本轮架构细化，后续若需扩展须同步验收范围。

D01 示例：根为 A[a,x]、B[b,y]，group G b a 后为 G[a,b]、A[x]、B[y]；撤销精确恢复原树。不因输入参数逆序改变 a/b 顺序。

## 变化点假设

| 可能变化 | 当前安排 | 刻意不做 |
|---|---|---|
| 新命令 | 独立 Command 类，在唯一命令映射装配 | 不建立动态命令插件系统 |
| 新图形类型 | Shape 多态和统一 ShapeDefinition；输出/clone 无类型分支 | 不实现 box、插件加载和插件内部子树保护 |
| 新交互入口 | application 不依赖 REPL，命令可被其他入口调用 | 不实现 GUI、网络或 agent API |
| SVG 支持扩大 | SvgCodec 与领域分离，可扩展导入策略并修订校验 | 不保留无法解释的原始 XML 来假装完整支持 |
| 文件存储变化 | DocumentStore 接口与 Node 实现分离 | 不引入云存储或数据库 |
| 大文档历史性能 | History/HistoryEntry 封装快照策略，后续可换差量或结构共享 | 当前不限制/截断历史，不先实现复杂增量算法 |
| 显示风格/错误格式 | presentation 集中处理，领域不打印 | 不做主题和国际化框架 |

## 过程记录

### 2026-10-29：需求分析

检查发现只有已初始化 Git，没有代码或提交。整理明确要求与 15 项建议、23 项验收项，记录 box/插件不在范围内。没有执行功能测试，也没有虚构纠错对话。

### 2026-10-29：语义确认与架构设计

用户接受上一轮建议并要求设计架构、检查后提交。沿用现有 Git，选定 Command + Memento 和候选文档事务；比较逆操作与结构共享后，以精确恢复及原子性优先。识别 XML 导入、序列化和快照克隆容易出现额外类型分派，分别用统一工厂、多态 emit 和 clone 规避。记录 D03 的受限导入范围及其不能覆盖背景示例的影响。新增独立 PlantUML 源文件，并将需求清单的建议状态更新为已确认。

### 2026-10-29：领域模型实现与验证

沿用架构，建立 TypeScript 严格编译和 Node 内置测试工程。实现 Shape/ContainerShape 层次、六种内置图形、Canvas、SvgDocument、Style、Numbers、DocumentMemento，以及只读 ShapeView 和 ShapeSink 输出端口。所有类独占同名文件，字段使用 ECMAScript 私有字段；没有图形 tag 分派。

统一操作证据：同一 Shape 数组对六种类型执行 move、scale、setAttribute、clone；嵌套 Group 递归移动/缩放后仍可按 ID 编辑内部叶子。几何校验和变换在具体图形内，树所有权/索引在 SvgDocument 内；命令层不会承担图形算法。

自查补强：容器原有防环检查之外增加私有 WeakMap 所有权约束，拒绝同一对象挂到两个父级。输入节点进入文档时克隆，查询返回冻结投影，内部 visitOwned/insertOwned/removeOwned 只用于领域协作，应用层不能获得文档内部节点。结构变更后重新建立父级与 ID 索引，避免容器替换子节点后索引指向旧对象。

本阶段 SvgDocument 的修改方法采用候选副本，失败直接丢弃；ContainerShape 对递归变换也采用候选子树，保证直接操作容器时发生溢出仍保持原状态。这使深层嵌套变换存在重复复制，最坏可能达到 O(N×深度)，并非所有操作都只有 O(N)。当前优先保证正确性，后续应用事务可基于实测优化复制，不提前引入复杂持久化树。

验证结果：npm test 完成 TypeScript 编译及 11 项领域测试，全部通过。覆盖画布尺寸、六类型多态、嵌套容器、大小写 ID/子树重复 ID、移动归属和索引、循环/多父级、删除释放 ID、失败溢出原子性、样式继承、快照独立性、只读查询和多态输出事件。ShapeSink 测试仅验证事件，不代表 SVG 文件 IO 已完成。

目录一致性：本阶段建立 src/domain/model、src/domain/ports 和 tests/domain，均在规划目录内；factory/application/presentation/infrastructure/bootstrap 按阶段尚未创建。提前实现领域级 addTo/delete 和内存 Memento，用于验证父子关系、ID 释放及克隆隔离，不代表 CLI addto/delete 或 undo/redo 命令完成。依赖仅在 domain 内，外部 IO 未进入领域。

验收进度：A05/A06/A07/A10/A14/A20/A21 获得部分领域级证据，相关 CLI/历史/完整功能验收仍待后续执行；不将整个 Phase 1 标记为通过。

### 2026-10-29：CLI 基础命令阶段

实现 CommandLineParser、Repl、EditorSession、CommandDispatcher 以及独立 Init/Create/Tree/Show/Help 命令类，Main 装配 readline 标准输入输出。ShapeFactory 是唯一图形类型分派，六个 Definition 分别校验参数并构造模型。没有将几何业务搬入命令分发器或 REPL。

新增 DocumentDisplay 应用端口，由 presentation 的 TextDocumentDisplay、TreeRenderer、ShowRenderer 实现；命令通过接口获取文本展示，避免 application 反向依赖 presentation。ShapeFormatter 仅遍历领域只读属性，不按图形标签分派。展示采用完整几何属性名（width/height 等），保留原文要求的树层级、关键几何和父级信息，不逐字符仿制示例排版。

解析器保留 token 是否加引号的信息，只有未加引号的尾部 in 才识别为归属子句，文本 "in" 和空文本可正常创建。颜色 #ffffff 不当作注释，支持浮点、中文、双引号与反斜杠转义。错误由 ErrorFormatter 统一添加单行 error: 前缀；失败不替换当前文档。help 可在 init 前执行，并列出当前已实现命令与六种创建参数，明确后续命令尚未实现。

验证：npm test 编译并通过全部 16 项测试（原 11 项领域测试及 5 项集成测试）；npm run check 通过。集成测试覆盖 token 边界、六类型构建、嵌套 in、show/tree、默认尺寸、未知命令/类型、重复 ID、无容器/非容器、错误参数、失败后完整树与画布保持不变，以及真实 Node 子进程 EOF 退出。另用 examples/intro.txt 实际执行 npm run cli，验证中文、颜色、错误恢复和嵌套结构。

架构进度：factory、application、presentation、bootstrap 按规划落地；新增应用接口 CommandToken 和 DocumentDisplay，均为只读传输/抽象，不是贫血领域模型。ShapeDefinition 当前仅实现 CLI 构造；SVG 属性构造留在 read 阶段扩展同一工厂，不新增类型分派。Command 已开始落地；EditCommand 和 History 仍待撤销阶段实现，不宣称 create 已支持撤销。A01/A03/A04/A15 的本轮支持范围已有集成证据，完整 help/历史/IO 验收待后续补齐。


### 2026-10-29：Command 编辑与撤销重做

新增 EditCommand 抽象类，CreateCommand 改为继承该类；MoveCommand、ScaleCommand、SetCommand、DeleteCommand 各自封装输入参数和 apply 行为。命令只通过 SvgDocument 执行业务操作，未新增图形类型分派。UndoCommand/RedoCommand 委托 EditorSession，不作为普通编辑加入历史。

HistoryEntry 私有持有操作前后 DocumentMemento 和成功摘要；History 采用不可变栈状态，record/undo/redo 返回准备好的下一状态。EditorSession 克隆候选文档、执行 apply、构建快照及下一历史，全部成功后同步发布文档和历史。undo/redo 同样先恢复快照、构建下一栈再发布，恢复原始数值而不是执行逆算术。成功 init 创建空历史屏障，失败 init 保留旧文档与两栈；查询、注释及失败命令不改变历史。成功的无效果编辑仍是一个单元并清空 redo。

验证：npm test 编译并通过全部 24 项测试，其中新增 8 项历史集成测试。覆盖六类型递归变换、位置和尺寸同时缩放、连续撤销重做的精确快照、属性白名单与默认属性恢复、描边不缩放、删除嵌套子树后父级/ID/同级顺序恢复、创建撤销、空栈、init 屏障、新编辑清空 redo、无效果编辑，以及失败操作和查询保留 redo。用故障命令在候选文档修改后主动抛错，确认文档与历史完全未发布。

通过 examples/history.txt 实际回放 npm run cli，观察 move/scale、文字修改、子树删除和撤销、无效缩放、redo 分支清空的反馈。撤销/重做输出为 undone:/redone: 加原操作摘要，以标识所恢复的历史单元。原文的 error: 固定错误保持一致。

架构一致性：新增 History、HistoryEntry、HistoryTransition 及各独立命令文件均位于原规划模块。HistoryTransition 是只读事务结果，不替代领域对象；图形逻辑仍留在领域对象。为确保领域单独使用与应用事务都具备失败隔离，目前仍有多层复制，保留前一阶段记录的性能限制。功能验收 A05/A06/A07/A12/A14 已获得当前命令范围证据；结构编辑和 IO 对历史的完整验收在后续阶段继续，未实现功能不宣称通过。


### 2026-10-29：结构编辑与 z-order

实现 GroupCommand、UngroupCommand、AddToCommand、FrontCommand、BackCommand，均继承 EditCommand，通过现有事务和完整快照历史执行；分发只加入既有 CommandDispatcher。SvgDocument 管理结构操作及索引维护，新增领域辅助类 GroupingPlan 封装分组校验、操作前深度优先排序、最近公共祖先和插入位置计算，避免把分组算法堆进命令层或一个巨大函数。

分组先拒绝重复目标、重复新 ID、缺失目标及祖先后代同时入选，至少两个目标；同父级插在最早选中位置，跨父级插在最近公共祖先的最早相关分支前。先记录顺序再迁移，参数逆序不改变结果。ungroup 在原位置提升全部子节点并释放容器 ID，空容器可解散；svg 的直接子容器拒绝解散。addto 将已有节点移到目标末尾，同父级调用也移到末尾；禁止自身/循环。front/back 分别移到同级末尾/开头，不改变父级及内部子树。

这些结构操作保持节点几何和显式属性，不固化继承样式；换父级可能改变继承效果，ungroup 会删除该容器自身的样式。undo 使用快照恢复原容器、属性、父级及顺序，因此能还原之前的继承关系。这与前述 g 样式继承决策一致。

验证：npm test 编译并通过全部 32 项测试，新增 8 项结构集成测试。覆盖同父级非连续目标、参数逆序、跨父级及深层最近公共祖先、保留未选分支、根级混合目标、解散空/嵌套容器、子树移动、同父级 addto、叶子和容器 z-order、输出事件顺序；五种命令逐一执行→undo→redo，比较完整文档快照，并验证一次命令只占一个单元、新编辑清 redo。非法分组、循环包含、根级 ungroup、错误参数保持完整状态和既有 redo。

另用 examples/structure.txt 实际执行 npm run cli，确认跨容器分组、提升位置、连续撤销及预期错误的用户反馈。TypeScript 类型检查、每类独占同名文件、无 switch 类型分派和 application 依赖方向检查通过；未新增 IO 或插件逻辑。A08/A09/A10/A11/A12/A14 已获得当前结构命令范围的证据，最终读写往返和浏览器外观验证仍待 IO 阶段完成。


### 2026-10-29：SVG 文件 IO 与 canvas

实现 DocumentStore/DocumentCodec 应用端口、NodeDocumentStore、SvgCodec、XmlElement、XmlShapeSink 及独立 Read/Save/CanvasCommand。Main 注入具体 IO，application 不导入 Node API 或 XML 库。ShapeDefinition 增加 fromSvg，各具体 Definition 创建相应零值图形后由对象自身 setAttribute 校验导入属性；CLI 与 SVG 共享 ShapeFactory 唯一类型映射。序列化调用现有 Shape.emit，XmlShapeSink 仅处理通用 XML 输出，不按图形标签分派。

XML 使用 saxes 严格解析库（已检查随包 README 和类型定义）；导入先验证根及结构，再预扫描显式 ID，重复即失败，按文档顺序为缺失/空 ID 分配最小可用标签序号。警告先缓存在候选结果中，仅在完整读取成功后输出。允许 XML 声明、注释、普通文本和 CDATA；拒绝 DTD、处理指令、混合文本子元素、未知标签/属性、transform 和不匹配 viewBox。命名空间限定根默认 SVG namespace；不支持前缀或嵌套命名空间声明。样式缺省保持省略，文本和属性实体及换行/回车/制表符正确转义，非法 XML 字符拒绝保存。

文件保存先生成完整 XML、准备下一历史状态，再写目标同目录独占临时文件并 rename 替换；不先删除原文件，失败清理临时文件且不发布会话状态。Windows 实际文件测试覆盖成功覆盖已有文件和替换目录失败，未承诺进程崩溃/断电持久性。读取使用 UTF-8 严格解码；文件访问错误遵循 cannot read/write file，格式或范围错误提供 invalid SVG 原因。

成功 read 发布候选文档、读入路径和新历史屏障；显式 save 不改变读入路径，save 无参数使用最近成功 read 路径，init 清除默认路径。成功 save 及 canvas 修改尺寸设置历史屏障，失败不改变文档、路径或两栈。canvas 无参数只读，不清空 redo。下一次成功编辑重新启用历史，但不能越过屏障。

设计细化：本阶段存储端口使用同步方法，CLI 逐行同步完成 IO，天然避免文件操作与后续命令交错；这是此前异步 IO 串行编排设想的简化，实现文件范围下可接受，未来大文件需求再转换异步端口。本阶段有意不扩展既定 SVG 子集。

验证：npm test 编译并通过 40 项测试，新增 8 项 IO 集成测试，覆盖全六类型往返、嵌套父级/顺序/样式、中文与 emoji/实体/空白转义、自动 ID 避免与后续显式 ID 冲突、重复 ID、格式及范围拒绝、带空格中文路径、另存不绑定路径、init 清除路径、真实读取/替换失败、临时文件清理、失败时 redo 保留、保存编码失败保持原文件、read/save 历史屏障及 canvas 查询/修改差异。临时测试文件建在项目内并自动清理。

实际运行 examples/io.txt：生成 examples/preview.svg，保存后 undo 返回规定错误，读回完整树，再移动节点并无参数保存。已核对语义往返；浏览器像素外观尚未人工验收，不把生成成功当作视觉验收完成。示例文件可直接在浏览器打开供后续检查。

目录/依赖自查：infrastructure、application/ports 及独立命令按规划落地；XmlElement 封装解析期树行为，属于 IO 适配内部，不泄漏到领域。两处分派位置保持不变。A02/A13/A16/A17/A18 获得本轮范围证据；最终完整会话回放、浏览器外观、远程提交与 final 标签仍按后续验收执行。


### 2026-10-29：综合验收与封装修复

重新阅读原文，提取两段指定会话，补充 acceptance/architecture 测试及 23 项验收矩阵。检查中发现会话文档引用泄漏并修复；新增查询副本隔离测试，调整特殊字符测试的准备方式，避免测试本身依赖绕过命令修改会话。新增 resvg 开发依赖用于可重现预览，生产 CLI 不依赖该渲染器。

最终 45 项测试通过，指定案例只出现预期错误；两张 SVG 渲染图已人工检查。生产依赖规则、字段可见性和一类一文件自动检查通过；类型分派人工抽查只在规定两处。未推送或创建 final 标签，不将最终交付状态混同于功能验收通过。

### 2026-10-29：最终交付检查

检查本地和远程均无 final 标签，远程 origin 为 https://github.com/Madder202/EIE50009_lab1.git，检查时 main 位于架构提交 3d3579b；本地保留需求/架构、领域、CLI、历史、结构、IO、验收的完整分阶段提交。没有改写或合并历史。

发现早期目录表、异步 IO 描述与现状不符，已更新；把后续阶段记录从质量保证章节移回过程记录，历史阶段当时的“未实现/待推送”表述保留为事实，不伪装成当时已完成。当前状态以一致性自查和最终 Git 引用为准。验收日志写入统一去除行尾空白，避免每次回放产生纯空白差异。

本次交付在锁文件干净安装后重新验证；命令及结果保存在 acceptance/final-check.log。最终提交包含本轮修订，推送时将 main 与新建附注 final 标签一起发布；实际是否发布成功以远程 refs/heads/main 和 refs/tags/final^{} 的提交哈希一致为准。截止时间未知，不作按时提交承诺。

## 一致性自查

2026-10-29 综合验收：实际模块与原方案一致，领域、工厂、应用及命令、presentation、infrastructure、bootstrap 均已落地。新增的 GroupingPlan、CommandToken、HistoryTransition、DocumentDisplay、XmlElement 等辅助类/接口属于原规划模块，职责和原因已在阶段记录注明。文件 IO 改为同步端口以保证逐行串行处理，属于已记录的实现修订。

依赖检查：tests/integration/architecture.test.ts 通过 TypeScript AST 检查全部生产源码，验证领域不依赖 IO/应用，工厂只依赖领域，应用不导入 presentation/infrastructure，外部依赖仅出现于 infrastructure/bootstrap；结果通过。每个生产类位于同名文件，状态字段为私有/受保护，未发现 switch 分派。没有把测试用的传输值或只读视图当作领域数据袋。

人工抽查：Rectangle/TextShape 封装几何和文本，ContainerShape 通过多态操作子节点；SvgDocument 维护结构索引，GroupingPlan 独立完成分组定位；EditCommand→EditorSession→HistoryEntry/DocumentMemento 完成事务和历史；SvgCodec 通过 ShapeFactory 统一构造，emit/clone 不使用标签分派。按名字分派集中在 CommandDispatcher 和 ShapeFactory，R01/R02 待重构说明保留。容器能力判断 instanceof ContainerShape 不构成按类型名称分派。

发现并修复：EditorSession.document 曾暴露当前可变文档引用，与查询隔离目标不一致。现返回独立副本，调用方无法绕过命令修改当前会话；新增回归测试证明修改副本不会影响文档和历史。代价是额外复制，已接受的当前性能限制仍存在。

## 质量保证手段

综合运行 npm test：45 项测试全部通过，包含 TypeScript 编译、领域、CLI、历史、结构、真实文件 IO、原文案例与架构检查；npm run check 单独检查类型。详细逐项结果见 [验收记录](acceptance/README.md)，涵盖 A01—A22；A23 的推送与标签通过远程 Git 引用核验；提交截止时间未提供，因此不能确认是否早于课程截止时间。

原文第 6 节及 6.1 版本 A 已从输入逐行提取并通过真实 CLI 进程回放，输出日志、demo.svg、flowchart.svg 及 JPEG 预览已保留。语义断言确认位置、尺寸、文字、ID、父级、节点数量和顺序，固定错误与预期一致。使用本地 resvg 渲染器生成图片并看图检查中文、布局和连线；并非浏览器截图。JPEG 的预览字体设置不修改 SVG 本身。

验证并非仅依赖测试数量：逐类型遍历 set 白名单、各编辑执行→撤销→重做完整快照比较、错误后 redo 继续可用、故障注入、真实文件覆盖失败和默认路径保持、SVG 特殊字符往返共同提供证据。编译、静态依赖审查、人工抽查与原文案例作为互补手段。限制及重现命令详见验收记录。


## Phase 2：VSCode 扩展实践（2026-11-16，工程搭建阶段）

本次仅承担 A.1—A.3 的 VSCode 部分，当前完成独立 TypeScript 扩展脚手架、F5 配置、原生 Outline 观察和真实宿主激活验证。详细操作见 [扩展运行说明](../vscode-extension/README.md)，事实记录见 [原生 Outline 观察](vscode/observations.md)。文件标记和 SVG 大纲功能、异常输入测试及最终截图待后续阶段实现，不将工程启动等同于全部验收。

本轮职责规划：Extension 为组合根；文件装饰 Provider 面向 Explorer；Outline Provider 协调解析和适配；纯 XML parser/node 保留源码范围；DocumentSymbolAdapter 转换为 VSCode 接口。生产类逐个同名文件，字段封装；CLI 与扩展独立构建。Phase 1 SvgCodec 的六类型/白名单、补 ID 行为和无源码位置不适合直接复用到大纲，保留 XML 库和遍历经验的复用空间。

实际观察到 TypeScript 类/字段/方法层级、点击 updateTitle 跳到第 7 行、未保存改名更新和撤销恢复。用户随后要求尽量不用 GUI，后续验证转为 CLI 测试宿主，扩展激活与命令注册均通过；未宣称 F5 按键和功能截图已验收。保留既有 807df0a 提交，final 不变；CLI 文件与根构建配置未改动。


### 2026-11-16：VSCode A.1 文件装饰

实现独立 SvgFileDecorationProvider，并在 Extension 注册原生 FileDecorationProvider。文件系统类型检查排除普通非 SVG 文件、目录（含 directory.svg）及不存在文件；[] 不向父目录传播，不更改名称与内容。异步 stat 后重新检查取消/释放状态，异常返回无装饰；创建/删除/重命名触发全量刷新，所有事件、监听器及宿主注册统一释放。

实际验证：扩展 compile/check 通过；4 项模拟 API 测试通过；VSCode 1.146.0 真实 Extension Development Host 测试通过，覆盖激活、注册、文件判断、内容哈希、WorkspaceEdit 重命名/删除、失效通知与释放。详见 [观察记录](vscode/observations.md) 和 [宿主报告](../vscode-extension/reports/file-decoration-host.json)。本轮不使用 GUI 自动化，因此未宣称 Explorer 已完成目视或截图验收；运行说明提供人工演示步骤。CLI 及 final 保持不变，仅创建普通本地提交。

职责分析（当前实现）：VSCode 持有 Explorer 的文件显示及回调时机，扩展只提供 FileDecoration 元数据，并用事件通知失效。这里的“装饰”没有包装文件对象并转发同接口方法，不能直接等同经典 Decorator；文件元信息转为宿主 FileDecoration 契约具有适配作用。大纲源码位置到 DocumentSymbol 的独立适配关系将在 A.2 实现后结合实际代码补全。


### 2026-11-16：VSCode A.2 原生大纲

新增独立的源结构 SvgOutlineNode、saxes 事件解析器 SvgOutlineParser、DocumentSymbolAdapter 及 SvgDocumentSymbolProvider，注册原生 Outline。节点标签名/id 来自当前 TextDocument，保留任意 SVG 元素及属性，不补 ID。range 覆盖整个源元素，selectionRange 覆盖开始标签名，支持未保存编辑、多行、单双引号、注释、自闭合、中文和 UTF-16 位置。异常返回空结果，后续修复自动恢复；不使用 TreeView/Webview。

DocumentSymbolAdapter 将专用源节点和源码偏移适配成 VSCode DocumentSymbol/Range，是对象组合式 Adapter。Provider 协调解析和适配，VSCode 负责层级显示、点击定位及重新请求；组合根负责注册释放。Phase 1 的解析思路/库和递归遍历经验复用，实际不导入 CLI 模型/编解码模块，以免限制合法源元素、补 ID 或丢失位置。详细理由与调用角色见 [扩展说明](../vscode-extension/README.md)。

验证证据见 [Outline 宿主报告](../vscode-extension/reports/outline-host.json) 与 [过程记录](vscode/observations.md)。本轮单元测试共 8 项通过；宿主测试通过原生文档符号命令检验注册、嵌套、范围、未保存变化与异常恢复，并用 selectionRange 验证真实编辑器定位。首次宿主测试暴露测试自身对空聚合结果的错误假设，已按 VSCode 可能返回 undefined 的行为修正断言。尚未进行 GUI 点击或截图验收，后续 A.3 演示补齐。


### 2026-11-16：VSCode A.1/A.2 功能验收

扩展测试 14 项、真实宿主三套场景、原 CLI 45 项回归均通过。真实文档符号查询覆盖未保存增量增删/改 ID、多行与 UTF-16 定位、五种 XML 错误逐个修复、连续版本及非 SVG 隔离；文件标记宿主测试同时复跑。补上 DocumentSymbolProvider 范围适配后的取消/版本复核，并用故障注入验证解析/适配期间异常和状态变化不会逃逸或发布过时结果。新增 test:host 入口，等待新报告而非仅检查启动器成功。

逐项结果和证据在 [A.1/A.2 验收矩阵](vscode/acceptance.md)。本轮遵循不用 GUI 自动化的偏好，未声称像素显示、鼠标点击或 UI 自动刷新延迟已目视检查；A.3 截图仍待后续。CLI 与 final 不变，本轮只创建普通本地提交。


## VSCode A.3：分析与演示材料（2026-11-16）

完整真实截图和逐步复现见 [VSCode A.3 演示](vscode/README.md)，安装/F5/测试/体验步骤见 [扩展 README](../vscode-extension/README.md)。专用示例为 vscode-extension/examples/demo/scene.svg，同目录 plain.txt、folder.svg 用于排除误标记。已保存五张未经图像编辑的真实开发宿主截图：文件标记、点击第 3 行定位、未保存更新、不完整 XML 清空和修复恢复。

**宿主职责与回调：** VSCode 加载 manifest 的 main 并调用 activate，管理 Explorer、TextDocument、Outline 和导航。Extension 注册 FileDecorationProvider 和 DocumentSymbolProvider 并持有 Disposable；VSCode 按可见 URI/文档及编辑变化请求 Provider。文件提供者读取 stat 返回 [] 元数据，变化后发失效事件；大纲提供者读取当前文本、解析并返回嵌套符号。UI 绘制和点击使用 selectionRange 的导航由宿主完成。释放时 Extension 逆序注销并清理 watcher/event。

**Decorator 与文件装饰：** 都可附加表现而不改 SVG 内容，但本提供者没有持有被包装的文件 Component、实现相同文件接口并转发操作。VSCode 将其元数据与 Git 等显示信息组合，不能把名为“装饰”的 API 直接等同经典 Decorator。Provider 将 FileStat/文件规则转为 FileDecoration，具有接口适配作用，宿主负责最终合成。

**Adapter：** DocumentSymbolAdapter 是明确的对象适配器。Client 为 SvgDocumentSymbolProvider，Adaptee 为 SvgOutlineNode 源树及 UTF-16 偏移，Target 为 DocumentSymbol/Range。Provider → Parser → Adapter.convert → TextDocument.positionAt → DocumentSymbol[] → VSCode Outline；完整 range 与开标签 selectionRange 由适配器转换，不在其中混入解析或几何业务。

**实际复用：** 复用 saxes 库、事件解析/栈和树递归思路；扩展独立声明运行依赖。不引用 Phase 1 SvgCodec（六类型/属性限制、自动补 ID、画布要求、无位置），不引用内部 XmlElement（缺范围）或 Shape/SvgDocument（几何与唯一 ID 语义）。新建带源范围的节点和 Adapter，保留无 ID/未知标签原貌，未改 CLI 源码。

**真实过程与修正：** 本轮经用户允许开始 UI 自动化。初次 Outline 点击受默认图片预览关联影响，未进入源码；在专用 demo 工作区设置 *.svg 为 default 文本编辑器后重新点击，确认 Ln 3, Col 6。未改全局设置，运行说明保留此前提。修改样例 ID 后未保存时大纲更新，去掉根闭标签后清空，修复后在同宿主恢复，无需重启。最终保存有效示例；未声称通过 UI 按 F5 完整验证（实际用 CLI 启动同一开发宿主）。早期阶段“尚无 GUI 截图”记录是当时状态，当前以上述 A.3 证据为准。


### 2026-11-16：VSCode A.1—A.3 最终交付

[最终逐项验收](vscode/final-review.md) 已核对需求、六个生产类、示例、截图和过程记录。根工程与扩展均从锁文件干净安装；CLI 45 项、扩展 14 项（含新增架构及 F5 配置检查）、真实宿主三套测试和类型检查通过。五张原始 JPEG 的签名与 SHA-256 保持一致，截图来自此前真实 GUI 演示。

本轮发现并修复演示宿主占用测试配置目录造成的超时，改为每次独立用户配置目录后复测通过。安装/F5/测试/体验说明可复现；未声称 UI 按 F5 流程已实际执行，相关配置与真实入口加载分别验证。最终按用户授权推送普通提交，保留 Phase 1 final，不创建代表整个小组 Phase 2 的 p2。其余 CLI/dsh 工作仍由小组另行完成。


## Phase 2 第二部分：CLI 插件式重构——阶段 1（2026-11-30）

当前仅完成需求、方案、六条 ADR 与 final 基线，尚无插件/接口生产实现。详细入口为 [CLI Phase 2 方案](phase2/README.md)，[27 项验收清单](phase2/requirements.md) 全部实现项标为待完成；[四扩展点清单](phase2/architecture.md) 给出设计接口、计划调用文件/函数、公开上下文、缺省和契约错误，后续必须按实际源码更新，不能把计划路径作为实现交付。

包边界选为 core（公开抽象/领域/事务/注册表/泛型渲染与编解码）、builtins（六类型和19条命令）、host（组合根/加载器/Node IO）、plugins（独立包）。内核不导入具体实现；插件只依赖 core/public 和自身能力。Command 参数及 help 来自注册项；ContainerShape 能力替代具体 Group 判断。保留 Command+Memento，属性处理器在候选事务内执行，多命中拒绝；box 通过通用结构校验保护部件，读回缺插件降级普通 g；dirty 采用内容保存点比较并向祖先传播；注册清单校验和回滚统一代码/配置装配。

决策、取舍和测试计划分别见 ADR-001 至 ADR-006。重构前后依赖图如下（均为设计源，未渲染；原 Phase 1 图保持不变）。

```plantuml
@startuml
package "bootstrap/Main" as H
package "application + commands" as A
package "domain/factory + six definitions" as F
package "domain/model + six concrete shapes" as M
package "presentation" as P
package "infrastructure" as I
H --> A
H --> F
H --> P
H --> I
P --> A
P --> M
A --> F
A --> M
I --> A
I --> F
I --> M
F --> M
note bottom of A : Dispatcher directly imports 19 commands
note bottom of F : Factory directly imports six definitions
@enduml
```

```plantuml
@startuml
package "packages/core/public + domain" as C
package "packages/core/runtime + registries" as R
package "packages/core/render + codec" as V
package "packages/builtins" as B
package "packages/host (composition + loader + Node IO)" as H
package "plugins/* (independent packages)" as P
R --> C
V --> C
B --> C
P --> C
H --> C
H --> R
H --> V
H --> B
H ..> P : instantiate or dynamic import
note bottom of C : No imports from builtins, host or plugins
note bottom of H : Same activation transaction for code/config
@enduml
```

### 本轮实际过程和验证

从 final=565584a 独立 git archive 导出源码，在项目内 .phase2-work 隔离安装 npm ci、npm test、npm run check，均 exit 0，45 项测试通过。第6节、第6.1节版本A及覆盖全部命令的补充会话在独立 cwd 回放，完整原始 stdout/stderr（不去提示符/不 trim）和 SVG/输入哈希冻结在 [基线目录](phase2/baseline/README.md)。基线采集脚本可重现过程，已有 manifest 时拒绝覆盖；.gitattributes 保持证据字节不受换行转换影响。

metrics 口径及脚本设计在 [采集计划](phase2/metrics-plan.md)，尚未实现采集工具或手填数字；计划从 Git 历史按 core/assembly/plugins 分组，VSCode 单列，排除依赖/产物。未来没有 p2 时只比较 final→候选提交，不虚构 p2 结果。

用户在本轮中发送后续重构指令后又明确“先完成第一阶段”，已遵循最新要求，没有开始生产代码重构。VSCode 部分、CLI 源码及 final 均不改，普通本地提交，不推送、不创建 p2。后续按新方案先落实框架与失败边界，再接入正式插件及 A/B 独立差异证明。

## Phase 2 CLI：阶段 2 注册式内核实现（2026-11-30）

本轮按阶段1方案迁移生产代码到三个独立TypeScript workspace。内核仅依赖公开领域抽象和扩展契约，六具体图形及19条命令位于builtins，由host/Runtime组合注册；旧启动路径保留薄转发。命令名、参数prepare和help来自同一有序注册项。领域业务仍在图形、容器、文档及具体Command类中，未集中到分发函数。

四扩展点、公开能力、真实调用位置、契约失败和阶段1草案细化见 [实际架构表](phase2/architecture.md)。事务覆盖整条命令和候选多部件编辑，失败恢复文档、历史、路径及待发事件。结构校验拿只读快照，通用validateStructure/canUngroup/kind支持未来复合类型；无box分支。树行装饰按注册顺序，事件在整体成功后通知，观察者故障按ADR-006停用并附诊断。保留Command、Composite、Memento、字段封装和一类一文件。

实际依赖图：[stage2.puml](phase2/diagrams/stage2.puml)。阶段1的before/after图分别是旧依赖与完整目标，不把尚未实现的loader画成已交付。

```plantuml
@startuml
package "core public contracts" as API
package "core domain\nShape / ContainerShape / SvgDocument" as D
package "core runtime\nregistries / transactions / history / events" as R
package "core codec / render" as V
package "builtins\n6 providers + 19 prepared commands" as B
package "host Runtime / Main / Repl / Node IO" as H
package "legacy Main shim" as S
R --> API
R --> D
D --> API : service / sink contracts
V --> API
V --> D
B --> API : only package public entry
H --> API : exported composition APIs
H --> B : register defaults
S --> H
note bottom of R : No imports from builtins / host / plugins
note bottom of H : Dynamic loader and formal optional plugins remain future work
@enduml
```

### 本阶段一致性自查与质量保证

实际AST审计扫描src转发和三个包全部生产文件，检查类名/文件名、字段及参数字段访问级别、包导入边界、唯一exports入口与switch禁令。core/builtins不启用Node全局类型；XML解析保留saxes。普通容器的创建由注入端口提供，SvgDocument不依赖Group。类型分派只在注册表和SVG根/元数据读回处，树渲染只遍历通用ShapeView。

原45项回归保留断言、迁移导入；新增14项框架/基线/生命周期测试，CLI合计59项，加2项metrics测试。三份冻结会话stdout/stderr及保存SVG全部逐字节一致。clean npm ci、npm test、npm run check的真实日志和复现入口见 [阶段2报告](phase2/stage2-report.md)。没有重复运行VSCode宿主，不把此前截图/测试当作本轮新证据。

实际发现并修正：初次编译发现可选属性的undefined与严格类型不匹配；拆分后移除调度器残留的具体实现导入；补上“编辑成功后命令再抛错”的外层事务与延迟通知；将结构校验的可变文档参数改成只读快照；基线测试显式创建隔离目录，避免干净检出依赖本机临时目录；拒绝返回原对象或退化类的克隆、恢复tag不一致。上述过程由源码、测试及本地日志支持，没有虚构GUI或正式插件观察。

metrics工具从Git已提交树读取源码，职责表显式覆盖旧/新路径，按core/assembly/plugins及独立vscode生成文件清单、LOC、每函数圈复杂度和增量；先代码提交再指标提交，不伪造自引用目标哈希。正式插件、动态加载器、dirty状态机和双装配接入证明留待后续。遵守本轮不推送、不创建标签，final和VSCode文件不改。

首次实际指标已从final到d9d48c9生成：[历史指标报告](../docs/metrics/stage2/README.md)。五个报告文件重复生成逐字节一致；指标修正/报告提交没有改变056ad8f的CLI生产源码。VSCode单列增量来自此前阶段，非本轮修改。

## Phase2 CLI 阶段3：共同插件装配与加载器（2026-11-30）

本轮只完成装配/加载通用能力，未接入正式业务插件。Main选择代码或配置方式，CodeAssembly与ConfigAssembly最终都调用PluginManager.activate：真实package.json → 冻结options → registry.stage暂存 → 同步实例激活 → 四类contributes对账 → 整体发布。任何当前插件失败丢弃其所有暂存，保留之前成功插件并继续；原文四条加载错误及duplicate、invalid config文本均有实际断言。

详细配置、默认发现、路径/ESM包名解析、options契约、具体调用位置和诊断表见 [装配文档](phase2/assembly.md)，ADR-004更新为已验证，新增 [ADR-007](phase2/adr/007-module-resolution.md)。入口先解析后求值，内部依赖的ERR_MODULE_NOT_FOUND不会误报顶层plugin not found。加载器位于host，无业务插件导入、名称映射或分支；只增加core公开Plugin/Context/JSON协议，未修改内核运行逻辑。移除Runtime旧裸activate回调，代码方式不能用该旧入口绕过清单。

实际依赖图：

```plantuml
@startuml
package "core public SDK" as SDK
package "core registry / domain / runtime" as CORE
package "builtins (6 + 19)" as BUILTINS
package "host Main / Runtime" as MAIN
package "host CodeAssembly" as A
package "host ConfigAssembly / PluginConfig" as B
package "host PluginLoader / PluginResolver" as L
package "host PluginManager / PluginManifest / ContributionSet" as M
package "external plugin module" as P
MAIN --> BUILTINS : register defaults
MAIN --> A : code entries
MAIN --> B : config entries
A --> M : actual package.json + definition
B --> L : ordered enabled entries
L ..> P : generic resolved import
L --> M : actual package.json + default
M --> SDK
M --> CORE : same registry.stage
P --> SDK
BUILTINS --> SDK
note bottom of CORE : No dependency on host or concrete plugins
note bottom of M : Compare four sets before publishing; rollback current plugin only
@enduml
```

### 阶段3真实过程与质量保证

独立测试包tests/plugins/sample只用core公开接口，提供四扩展点；原生ESM文件便于测试真实Node加载，每类单文件。standalone注册替身测试不依赖host/builtins，另有TypedPlugin检查代码装配的TS类型。A/B真实进程使用同一实现、顺序、options、输入和cwd，原始stdout/stderr与保存SVG逐字节一致，证据位于 [assembly](phase2/verification/stage3/assembly/manifest.json)，日志放在cwd之外。

实际修正：最初故障fixture换行转义使模块先发生SyntaxError，已修为真正activate/求值抛错并断言单行reason；不再错误要求属性处理器出现在命令help中，改断言其修改结果。解析实现补上相对目录的ESM self-reference，覆盖只有import exports而无main的包，避免仅依赖require解析。Promise default/activate/延迟注册均捕获拒绝，不残留未处理异常。四类别重复与当前四集合回滚、插件名只成功后占用均有测试。

从干净npm ci开始，最终71项CLI/框架、2项metrics工具、1项独立插件测试全部通过，npm run check通过；原45项及三份冻结final原始字节比较继续通过。真实完整日志在 [clean验证](phase2/verification/stage3/clean/manifest.json)。AST结构审计继续检查所有生产类字段/参数字段封装、一类一文件、唯一exports、跨包依赖和switch限制；实际源码人工检查确认通用解析分支只依据路径/模块协议/清单类别，没有具体插件名。

本轮未再操作VSCode或取新截图；此前CLI/VSCode文档和final不变。正式box/stats/dir/dirty标签及其A/B接入提交判据仍待后续。metrics在代码提交后按确定Git版本采集，再单独提交报告，不创建p2，不推送。

2026-12-01阶段3指标采集完成：目标c18aa95，分别生成 [final累计报告](../docs/metrics/stage3/README.md) 和 [本阶段增量](../docs/metrics/stage3-increment/README.md)；各五文件重复生成逐字节一致。指标文档提交不改运行源码。

## stats独立插件接入（2026-12-01）

新增plugins/stats，包名@svgframe/plugin-stats，只依赖core公开SDK。实际调用链：StatsPlugin.activate → context.command(StatsCommand) → 原CommandDispatcher.prepare/execute → PreparedStatsCommand.execute → document().tree() → ShapeStatistics → StatsFormatter。禁用时无stats注册，help自动消失，调用报unknown command；额外参数报usage: stats，未初始化要求文档。内核、加载器、builtins和此前测试插件源码均未改。

重新读取桌面原文§2.1后锁定输出：DFS叶子类型首现排序，两个空格分隔，total仅叶子，容器单列，根不计；空文档(total 0, containers 0)。容器通过isContainer判断，未知/嵌套复合类型的内部叶子继续递归；不对box/g写名字分支。封装字段、一类一文件，业务计数在对象内。

独立包4项测试与新增3项集成测试验证元数据、参数、顺序、空文档、容器内部叶子、启停/help、文档及历史不变。dirty以事件/标签探针验证不变，正式dirty插件仍未交付。干净安装后总计74项CLI/框架、2项指标工具、1项框架fixture、4项stats独立测试全部通过，npm run check通过。真实A/B进程使用同一插件/输入/cwd，原始stdout/stderr和保存SVG逐字节一致，证据见 [stats验证](phase2/verification/stats/)。

根配置启用stats；新增examples/plugins/stats-code.mjs为唯一A演示入口。package.json/lock用于工作区链接及编译测试，plugins.config.json用于B装配，测试/文档为必要验证产物。没有将示例入口伪装为插件内部文件，也不声称单个提交已经完成全部Phase2业务插件的独立分支接入证明。具体体验、模块职责及原文来源见 [插件说明](../plugins/stats/README.md)。本轮不推送、不建标签，final和VSCode保持原样。

实现提交0d751f0的C^→C边界检查已完成：先确认保护目录存在，再核验差异为空；完整路径和新增装配/元数据分类见 [boundary.json](phase2/verification/stats/boundary.json)。

## dir独立插件接入与Adapter（2026-12-01）

新增@svgframe/plugin-dir，命令注册、零参数与help文案来自DirCommand，requiresDocument=false、effect=query。DirectoryReader为Target，Node readdirSync/Dirent为Adaptee，NodeDirectoryReader为Adapter，PreparedDirCommand为Client，DirectoryListing封装排序及输出；DirPlugin负责默认Adapter组合并支持测试替身注入。命令逻辑不直接访问Node文件API。公开端口、Entry、命令、Adapter均位于plugins/dir，各类一文件，字段封装；内核、加载器和stats源码无改动。

启动cwd来自既有只读上下文，不按SVG路径重绑定；含隐藏项、只列直接子项、排除.和..。目录优先、文件其次、特殊项最后，各组UTF-16稳定升序，所有标记后两个空格。空目录(empty directory)，任何Reader错误转成error: cannot read directory: <path>后继续。符号链接/目录联接及其他特殊项显示[OTHER]，不跟随目标，此策略与ADR-007之前的dir设计预留一致。

干净安装最终测试87项通过：77项CLI/框架、2项metrics、1项框架fixture、4项stats、3项dir独立测试，npm run check通过。Reader替身验证参数/混合/隐藏/空/失败/稳定顺序；真实临时目录验证Adapter、非递归和Windows目录联接。成功与失败不修改文档、cwd、undo/redo或事件/树标签状态探针；正式dirty插件仍未接入，不将探针冒充正式dirty状态机。read/save发生在固定cwd以外，前后dir输出相同。

A/B实际进程在同一固定内容目录运行，配置/SVG/日志均在其外，原始stdout/stderr逐字节一致；当前目录前后子项列表保持。首次验证把会话四次dir误断言为五次；修正次数后重新从npm ci完整验证通过。首次失败日志与最终日志分别保留为 [clean](phase2/verification/dir/clean/manifest.json) 和 [verified](phase2/verification/dir/verified/manifest.json)，没有改运行实现来迎合错误断言。

为严格证明接入边界，从同一9973cc4基点建立两个独立普通提交分支：proof/dir-code=eb981859（新增插件/安装元数据和唯一新A入口examples/plugins/dir-code.mjs，不改配置）；proof/dir-config=00f286f5（新增插件/配置/必要元数据，无任何装配运行文件变化）。实际name-status与目录存在检查保存在 [git-evidence.json](phase2/verification/dir/git-evidence.json)，原始差异是code.git-diff.txt/config.git-diff.txt；源码目录先确认存在再检查差异为空，不依赖空路径伪证。两树随后各用独立git archive从干净依赖安装运行npm test，日志位于proof-tests。本轮主线组合A演示和B配置用于体验；两种严格接入判据各由独立分支证明，不把主线累计差异冒充两者。

新增元数据仅workspace构建测试脚本、锁文件及plugins.config.json。既有stats-code入口保持原样，新增一个dir-code演示入口，不改Main。验证脚本scripts/phase2/capture-dir-git-proof.py创建证明引用时拒绝覆盖已有引用，verify-dir-proof.py按其提交独立验证，产物均在项目内。默认npm run cli可直接dir，根配置可单独禁用。详见 [dir包说明](../plugins/dir/README.md)。不推送、不创建标签，final/VSCode保持。

## box 插件与代码装配

为方式 A 和后续方式 B 固定共同父提交 `proof/box-base`（`959e3ed`）。本轮的代码入口静态组合 stats、dir、box，沿用原有清单校验与事务注册。方式 A 的提交保留基点的根配置，只启用 stats、dir。根 package.json 只增加新工作区的构建、测试及代码入口类型检查，锁文件记录新工作区及其 core 依赖。[扩展点与实现职责](phase2/architecture.md#box-代码装配的扩展点)

对嵌套 box 执行 move 和 scale 时，同一棵树中的矩形、标题及额外子节点都会参与变换。直接删除、移走或重新编组必要部件会被拒绝。删除整个 box 或其祖先后，一次 undo 可以恢复子树及其顺序。坏模板会使整次读入失败。未安装时，带有 `data-kind="box"` 的 g 按普通分组读入并产生警告，再次保存仍保留标记。[结构与读回决策](phase2/adr/002-box-invariants.md)

用矩形与文字提供者的测试替身可单独执行 `npm test --workspace @svgframe/plugin-shape-box`。实际宿主另用故障处理器先修改矩形和文字再抛错，比较序列化文档、既有 redo 和 undo。一次 set 的所有写入共同撤销。[属性事务](phase2/adr/001-attribute-transaction.md) · [宿主测试](../tests/integration/box.test.ts)

第 6.1 节版本 B 共 12 条命令。真实进程生成了 800×600 SVG，包含 8 个元素。n2 的移动被撤销，橙色填充保留，最后一次 undo 将标题从“处理数据 v2”恢复到“处理数据”。终端沿用 Phase 1 的通用反馈，例如 `g#n2 updated` 和 `undone`，树行通过装饰器显示 `g#n2 (box)`。回放测试逐字节核对保存的 stdout、stderr 和 SVG。[输入](transcript/section6_1b.txt) · [原始输出](phase2/verification/box-code/stdout.log) · [流程图 SVG](phase2/verification/box-code/flowchart-box.svg)

### 方式 A 的 Git 与测试证据

`proof/box-code` 指向实现提交 `7c0c7ba`，其直接父提交是 `proof/box-base`。在提交后运行 `git diff --name-status proof/box-code^ proof/box-code`。插件自身以外的运行代码只新增一个顶层文件 `examples/plugins/box-code.mjs`。逐一核对原有目录与文件在两个提交中的 Git 对象 ID，覆盖 core、builtins、host、原启动入口、stats、dir、原代码装配示例、框架测试插件、根配置和 VSCode。排除新增插件和新增入口后的受保护路径 diff 为 0 字节。[实际文件差异](phase2/verification/box-code/name-status.txt) · [路径、对象 ID 与复核命令](phase2/verification/box-code/boundary.json)

从实现提交对应的 Git 树导出干净副本后，依次执行依赖安装、box 独立测试、全量测试、类型检查。独立测试 7/7 通过，运行后 builtins、host、stats、dir 都还没有构建产物。全量测试 102/102 通过，含 7 项 box 宿主测试、1 项版本 B 进程回放以及原有的 final 字节回归。`npm run check` 包含对代码装配入口的静态类型检查。[独立测试日志](phase2/verification/box-code/checks/standalone.stdout.log) · [全量日志](phase2/verification/box-code/checks/regression.stdout.log) · [类型检查](phase2/verification/box-code/checks/typecheck.stdout.log)

## box 配置装配与主线整合

| 角色 | Git 提交 | 接入差异 |
|---|---|---|
| 共同基点 `proof/box-base` | `959e3edffcd5bebe52b00231369d784a6706e7d2` | 已有 stats、dir，尚无 box 工作区。 |
| 代码装配 `proof/box-code` | `7c0c7ba7ecf33db54c49a03c0b9a660305fe39b8` | 静态代码入口装入三个插件。根配置保留基点内容。 |
| 配置装配 `proof/box-config` | `8e562073d10315d0fe50861501711b5466b25d2d` | 根配置追加 box。已有启动入口通过原加载器装入。 |
| 主线合并 | `c12a5fbe655d2dc4b61b558260af5d9a1ad89202` | A、B 均为其祖先，相对第一父提交只改变 `plugins.config.json`。 |

**接入边界。** A、B 的直接父提交都是共同基点。B 从基点的 Git 树构建提交，加入 A 的完整 box 工作区，包括包内测试。B 的根 `package.json` 增加 box 编译及测试步骤，锁文件登记工作区链接与 core 依赖。B 中没有 A 的专用启动文件。对基点与 B 逐个解析内核、加载器、启动入口及既有插件等路径的 Git 对象，确认路径存在且对象 ID 相同。排除新增包后的受保护路径差异为 0 字节。[实际文件列表](phase2/verification/box-config/name-status.txt) · [元数据逐行差异](phase2/verification/box-config/metadata.diff) · [检查命令及对象 ID](phase2/verification/box-config/boundary.json)

**双装配回放。** 分别从 A 和 B 的提交导出源码，独立安装和编译。单独的启动探针记录到两侧依次激活 stats、dir、box，每项 options 都是 `{}`，六个工作区包均解析到各自的归档。随后用普通 Node 进程运行各自入口。每组两次运行使用同一物理目录、相同输入字节和相同初始文件。读取产生的 SVG 后还原目录，日志写在目录之外。[A 的激活记录](phase2/verification/box-config/replays/build/code/activation.json) · [B 的激活记录](phase2/verification/box-config/replays/build/config/activation.json)

| 会话 | 两侧相同的 stdout | 其他核对 |
|---|---:|---|
| Phase 1 第 6 节 | 1,275 字节 | 原文预期的错误和读回警告均保留，`demo.svg` 为 410 字节。 |
| 第 6.1 节版本 B | 850 字节 | 与先前验收的会话及 559 字节的流程图 SVG 完全一致。 |
| stats 与 dir | 693 字节 | 两个嵌套 box 的内部叶子计入 total 5、containers 2。前后两次 dir 列表一致，隐藏文件和目录的位置正确。 |

三组 stderr 均为空，直接比较原始字节通过。清单同时记录输入、起始目录、各项 SHA-256 和启动参数。保留 Git 历史的检出可运行 `python scripts/phase2/verify-box-assemblies.py .phase2-work/box-recheck`，输出目录须为新路径。[回放清单](phase2/verification/box-config/replays/manifest.json) · [版本 B 输出 SVG](phase2/verification/box-config/replays/section6_1b/config.flowchart-box.svg)

**合并过程。** 两个接入提交对根构建和测试脚本的修改相同，A 还对其专用入口增加类型检查。Git 在 `package.json` 报告文本冲突，核对三个版本后保留主线的检查命令。A、B 和合并提交的 `plugins/box` 树对象均为 `ce41c7fa1ffe5a344a66ed5a45c2c39f8d37346d`。合并后的根配置只登记一次 box。[合并相对第一父提交的差异](phase2/verification/box-config/merge-name-status.txt)

**干净回归。** B 的提交通过 94/94 项测试，合并提交通过 102/102 项。多出的 8 项来自 A 的宿主测试及版本 B 回放。两份源码快照均通过 `npm run check`。在合并快照的根目录直接启动 CLI，省略 `--config`，实际得到目录列表、`g#p (box)` 和总数为两片叶子、一个容器的统计结果。[B 回归](phase2/verification/box-config/regression/config/manifest.json) · [主线回归](phase2/verification/box-config/regression/merged/manifest.json) · [默认启动输出](phase2/verification/box-config/regression/merged/default.stdout.log)

## modified-star 保存点与树标签

`@svgframe/plugin-tree-star` 只注册一个树装饰器。编辑标题后，文字、所属 box 和画布根行带星，矩形与未变化的兄弟节点仍然干净。保存或读回成功后以当前内容为基线。undo 回到该内容时消星，redo 后按恢复出的内容重新判断。新节点创建后立即带星，删除或移动子节点通过父级的有序子 ID 传播到祖先。独立用例还覆盖修改候选后抛错、读不到文件、XML 无效、写文件失败、空画布、同名 ID 的不同会话，以及内容相同但属性键顺序不同。[算法与决策](phase2/adr/003-dirty-tags.md) · [独立测试](../plugins/tree-star/tests/modified-star.test.mjs)

默认先激活 box，再激活 star，修改后的 box 树行显示 `g#n (box) *`。反向注册则显示 `g#n * (box)`。配置的 `enabled` 作用于整个包。程序化宿主可调用既有的 `registry.disableDecorator(name)` 单独关闭 `modified-star` 或 `box-type-label`，同时保留 box 类型和属性处理器。两种装配均验证启停组合及正反顺序。全关后，宿主测试直接比较一棵树与 `final` 原始记录中的对应字节。[宿主测试](../tests/integration/modified-star.test.ts) · [扩展点清单](phase2/architecture.md#modified-star-与-box-类型标签)

**接入差异。** 方式 A 的 `9a9f5d0` 与方式 B 的 `86c543c` 均直接以 `75ebdc7` 为父提交。A 新增顶层代码入口，B 向根配置追加一个包。两者使用同一份插件目录，对照前先检查保护路径和 Git 对象。内核、树渲染器、事件发布器、加载器和既有插件的差异均为 0 字节。合并 `d4865ec` 时，保留 A 对新代码入口的类型检查；相对 A 只改变了根配置。[边界与完整哈希](phase2/verification/modified-star/boundary.json) · [A 文件差异](phase2/verification/modified-star/code.name-status.txt) · [B 文件差异](phase2/verification/modified-star/config.name-status.txt)

**真实回放。** 分别干净构建两个提交，从同一空目录运行同一份输入。九次 `tree` 跨越创建、保存、编辑、撤销、重做、三次预期失败、删除和读回。A/B 的 stdout 均为 2,559 字节，stderr 为空，保存的 SVG 均为 356 字节，原始内容分别逐字节一致。显式禁用全部可选插件后，三份冻结的 Phase 1 会话再次通过 stdout、stderr、SVG 的字节比较。[回放清单与哈希](phase2/verification/modified-star/replays/manifest.json) · [完整输出](phase2/verification/modified-star/replays/config.stdout.log)

**质量与指标。** 从整合提交的干净归档执行 npm ci 后，先单独运行 tree-star 的 5 项测试，此时 host、builtins 及其他业务插件均无构建产物。全量 `npm test` 的 114 项全部通过，无跳过，`npm run check` 通过。相对 `75ebdc7`，内核与 VSCode 的生产 LOC 和圈复杂度增量均为零；插件新增 4 个生产文件、81 个物理行，圈复杂度总和增加 26。装配新增 1 个入口、13 个物理行。累计和阶段报告分别重复生成，两组共 10 份文件的原始字节相同。[重复生成的 SHA-256](phase2/verification/modified-star/metrics-repeat.json) · [干净验证](phase2/verification/modified-star/clean/manifest.json) · [本阶段增量](../docs/metrics/modified-star-increment/README.md) · [相对 final 的累计指标](../docs/metrics/modified-star/README.md)

## 第二部分候选验收（2026-12-07）

候选提交为 `2d761d69883af2e2250a027940ca6ec8fd83385a`。分别在该提交的 Git 归档中对 CLI 和 vscode-extension 执行 npm ci。CLI 构建、114 项测试及类型检查通过。VSCode 编译、14 项测试与 1.149.0 Extension Development Host 的文件标记、大纲、编辑更新三个套件通过。本轮复用已有 A.3 截图，宿主报告记录的是这次自动化运行。[CLI 日志](phase2/verification/candidate/cli-test.log) · [宿主报告](phase2/verification/candidate/host-suite.json) · [原始截图](vscode/README.md)

### 依赖图与实际扩展点

Phase 1 的图形工厂和命令分派直接引用具体实现。候选版本将这些依赖移至内置注册与顶层装配。箭头由调用方指向所依赖模块。[重构前依赖图](phase2/diagrams/before.puml)

```plantuml
@startuml
[代码装配入口] --> [CodeAssembly]
[配置装配入口] --> [ConfigAssembly]
[ConfigAssembly] --> [PluginLoader]
[PluginLoader] --> [PluginResolver]
[CodeAssembly] --> [PluginManager]
[PluginLoader] --> [PluginManager]
[PluginLoader] ..> [可选插件] : import(resolved.entryUrl)
[代码装配入口] --> [可选插件]
[PluginManager] --> [core] : registry.stage
[Runtime] --> [builtins] : register defaults
[Runtime] --> [core]
[builtins] --> [core] : public SDK
[可选插件] --> [core] : public SDK
@enduml
```

| 扩展点 | 真实实现 | 内核调用位置 |
|---|---|---|
| ShapeProvider | BoxProvider | ShapeRegistry.create/read |
| Command | StatsCommand、DirCommand | CommandDispatcher.dispatch/help |
| AttributeHandler | BoxAttributes | AttributeRouter.set |
| TreeDecorator | ModifiedStar、BoxTypeLabel | TreeRenderer.decorate；DocumentEvents.publish 通知订阅者 |

### 逐项结论

编号对应[原始 27 项清单](phase2/requirements.md)。P01–P26 中适用于 CLI 候选的功能和证据已通过，P27 完成本地提交节点。小组整体远程发布及 p2 标签另行办理。

| 项 | 实际核验 |
|---|---|
| P01–P03 | 四类公开接口均有生产实现。禁用可选插件后保留六图形、19 条命令，三份冻结会话的 stdout、stderr 和 SVG 全部匹配。 |
| P04–P08 | 各包测试分别运行。stats 核对 DFS 首现顺序、空画布及容器计数；dir 的端口替身和真实目录测试覆盖隐藏项、仅直接子项、排序、错误和查询状态保持。 |
| P09–P11 | ADR-001 采用多命中拒绝。测试处理器修改两个部件后抛错，文档和既有 redo 保留；成功写入由一次 undo 整体恢复。 |
| P12–P15 | ADR-002 要求直属派生部件。重复 ID、错误类型、移走或删除必要部件均拒绝；已装插件时坏模板使整次读取失败，未安装时普通 g 降级。 |
| P16–P18 | ADR-003 按成功保存或读取的内容标星。撤销回保存点消星，删改传播至祖先，新建、失败读写、标签独立禁用和两种注册顺序均有断言。 |
| P19–P22 | ADR-004 将清单对账放在暂存发布之前。复跑模块缺失、内部依赖失败、无默认导出、清单不符、激活失败、重复注册、非法配置和继续加载。 |
| P23 | 重新解析 dir、box、modified-star 的六个接入提交及各自父提交。先验证受保护路径的 Git 对象相同，再排除新增插件检查空 diff；每对提交共享父提交和相同插件树。[真实路径与文件差异](phase2/verification/candidate/git.json) |
| P24 | 从候选构建分别运行 modified-star-code 入口与原 CLI 加根配置。每组输入和初始文件相同，使用同一物理目录，移出生成的 SVG 后再跑第二次。三组原始输出均相等，两份 SVG 还与历史案例字节相同。dir 在内容固定的目录运行，日志另存。[字节数与哈希](phase2/verification/candidate/replays.json) |
| P25 | 从 final 到本候选的 Git blob 计算物理行、非空行、文件职责和逐函数圈复杂度。函数基础为 1，分支、循环、catch 和指定逻辑运算递增，嵌套函数独立计数。依赖、生成物、工具、测试均排除，VSCode 单列。[分类与增量](../docs/metrics/candidate/README.md) |
| P26–P27 | 核对装配入口、配置格式、上述四条 ADR、dir Adapter、A.3 证据及阶段提交。当前指标端点为候选提交。 |

人工检查 PluginResolver.resolve 的分支，只按路径、目录、模块导出方式和解析错误类别选择入口。PluginLoader.load 读取真实清单并动态导入解析结果，随后调用与 CodeAssembly 共用的 PluginManager.activate。加载器中未发现具体业务包的静态导入、名称表或按插件名分派。原始 final 基线以只读输入参与测试。完整契约、缺省行为和错误格式见[扩展点清单](phase2/architecture.md)和[加载诊断](phase2/assembly.md)。
