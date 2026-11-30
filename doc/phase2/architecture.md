# Phase 2 CLI 架构方案（阶段 1，尚未实现）

状态：2026-11-30 设计决策；后续实现必须用测试验证。需求来自第二部分 §1—§6 和统一交付 §7。本轮不新增插件或接口生产源码。TypeScript、OO、字段封装、一类一文件、Command/Composite 延续；VSCode 不纳入 CLI 改动。

## 现状与待重构点

当前 HEAD 为 3d44e0f，final 为 565584a。CommandDispatcher 导入 19 个具体命令，ShapeFactory 导入六个 Definition；SvgDocument.container 依赖具体 Group，SvgCodec 只知道普通标签且不接受 data-kind。TreeRenderer 无扩展标签链，EditorSession 无文档事件。候选文档 + Memento 已具备失败隔离，继续保留；document() 返回副本的封装不能退化。

## 模块边界和迁移目标

| 路径（规划） | 职责 | 可以依赖 |
|---|---|---|
| packages/core/src/public | 插件唯一公开导出入口、四个扩展点、只读视图、上下文和领域抽象 | core/domain 及纯值契约 |
| packages/core/src/domain | Shape/ContainerShape 抽象、Canvas、SvgDocument、样式/数值规则和 Memento；通用结构校验 | core 内部领域抽象 |
| packages/core/src/runtime | 注册表、分发、会话、事务/历史、属性路由、事件通知 | core/public、domain |
| packages/core/src/render、codec | 泛型 tree/显示和 SVG XML 编解码；按注册表恢复类型 | core/public/domain；允许纯 XML 库，不允许 Node 文件 IO |
| packages/builtins/src | 六种具体图形和 ShapeProvider、19 条既有命令及元数据；普通 g 在此提供 | core 的 public 入口 |
| packages/host/src | Main/REPL、Node IO、代码组合根、动态加载器和配置解析 | core 公开装配入口、builtins；仅组合根可静态导入可选插件 |
| plugins/stats、dir、shape-box、tree-star | 独立 package.json、默认导出插件类、contributes、独立测试 | core/public、自身代码及声明的第三方依赖；不得导入 core 内部、host 或其他插件 |
| tests、scripts/phase2、docs/metrics | 测试、Git 证据、指标采集 | 被测接口/工具；不算生产运行逻辑 |

采用根 npm workspaces 链接本地包并保持 npm run cli 入口。公开包名规划 @svgframe/core、@svgframe/builtins、@svgframe/host，插件独立命名。package exports 只公开稳定入口；禁止跨包相对路径钻入内部。现有测试迁移导入但保留行为断言，字节基线不可改。路径是实现目标，不声称当前已经存在。

内核不得出现具体命令/类型/插件枚举；只按注册名查表。普通 group 命令借注册的 g Provider 创建容器；文档仅判断 ContainerShape 能力，不再导入 Group。XML 解析先构建通用源树，再委托 Provider 读回；序列化走 Shape.emit 多态，不按 box 分支。

重构前图：[before.puml](diagrams/before.puml)；重构后图：[after.puml](diagrams/after.puml)。图为源码依赖图，虚线表示宿主加载，尚未渲染图片。

## 四个接口设计草案

以下 TypeScript 为设计契约，尚未落地到源码；上下文类型的字段和权限在后表定义，不作为已编译接口。

```ts
interface ShapeProvider {
  readonly name: string;
  readonly syntax: string; // create 参数帮助也由类型自身提供
  create(request: CreateRequest, context: ShapeBuildContext): Shape;
  read(request: ShapeReadRequest, context: ShapeBuildContext): Shape;
}
interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  readonly effect: 'query' | 'edit' | 'document' | 'history';
  prepare(tokens: readonly Token[]): PreparedCommand; // 解析验证，不改状态
  execute(prepared: PreparedCommand, context: CommandContext): CommandResult;
}
interface TreeDecorator {
  readonly name: string;
  decorate(line: TreeLine, context: ReadContext): string | undefined;
  onDocumentEvent(event: DocumentEvent): void;
}
interface AttributeHandler {
  readonly name: string;
  handles(shape: ShapeReadView, attr: string): boolean;
  apply(targetId: string, attr: string, value: string,
        context: AttributeEditContext): void;
}
```

Command 的 PreparedCommand 为插件封装的已校验参数对象；生产实现以类落地，不把领域行为降为公共数据袋。CommandResult 区分文本/查询、候选编辑、文档 IO、历史请求，由 effect 对应的能力上下文约束。框架统一管理事务，插件不能自行提交会话或改历史；dir/stats 是 query，query context 不暴露修改方法。初期执行同步；动态 import 仅在启动时 await，完成装配后再接 REPL。

| 公开上下文 | 可用能力 | 禁止/约束 |
|---|---|---|
| ReadContext / ShapeReadView | 冻结节点、id、type/kind、SVG tag、isContainer、父级、子顺序、属性/文本、画布；稳定文档顺序遍历 | 不暴露可变节点/Map、会话或文件句柄；type 与 SVG tag 区分，box 的 tag=g |
| ShapeBuildContext | 通过注册表构建子形状、读取必要的源节点；返回未挂接 Shape 子树 | 不修改现有文档；不能直接借用既有节点引用 |
| CommandContext | effect 限定的查询/候选编辑/文档 IO 请求/undo-redo 能力；cwd 的只读快照 | 未初始化时只有 requiresDocument=false 命令可执行；不能 process.chdir 或自行推进历史 |
| AttributeEditContext | 查询候选目标及子部件、调用候选文档的默认属性方法 setDefaultAttribute、多节点编辑 | setDefaultAttribute 仍校验形状白名单；不递归触发属性处理器、不产生嵌套历史，不允许修改 ID |
| PluginActivationContext | 暂存四类注册、只读 options；注册默认通过 PluginManager 激活事务 | 不提供活动文档或任意 IO；activate 不应编辑文档或发布外部副作用 |
| DocumentEvent | 成功 init/read/save/canvas/edit/undo/redo 的冻结前后视图、顺序号、操作类型 | 仅成功操作通知；无修改历史权限；失败操作不发事件 |

内核公开 Shape/ContainerShape、Style/Numbers 等构建所需抽象；插件可自行实现模板叶子类，不依赖 builtins 的内部 Rectangle/TextShape。box 自带实现或通过构建上下文请求默认类型，独立测试可用替身。clone 必须保持实际子类、kind 和结构保护策略，不能将插件对象克隆成普通 g。

## 扩展点清单：调用目标和缺省行为

下列文件/函数为**规划位置**，不是已交付实现；阶段 2 必须用真实代码更新路径，新增正式插件后填写验证提交。

| 接口 | 计划内核调用位置 | 当前/目标实现 | 缺省及契约错误 |
|---|---|---|---|
| ShapeProvider | core/runtime/ShapeRegistry.ts:create/read；core/codec/SvgCodec.ts:decode | 当前无；目标 builtins 六类型、shape-box | 未知类型保持 Phase 1 错误；重复注册拒绝；非法返回/重复子树 ID/结构不完整整条失败 |
| Command | core/runtime/CommandDispatcher.ts:dispatch/help | 当前有旧 Command 非注册扩展；目标 builtins 19、stats、dir | 缺命令报 unknown command；help 从同一有序注册项生成；query 无编辑能力，命令抛错不提交 |
| TreeDecorator | core/render/TreeRenderer.ts:renderLine；core/runtime/DocumentEvents.ts:publish | 当前无；目标 modified-star、box-type-label | 无装饰时逐字节保持原行；返回非字符串/带换行或抛错按 ADR-006 处理 |
| AttributeHandler | core/runtime/AttributeRouter.ts:set（候选事务内） | 当前无；目标 box-attributes | 无命中走原白名单；多命中拒绝；handles/apply 抛错整体失败，不回落默认处理 |

shape.read 的请求包含 tag、可选 kind、完整属性、文本和已解析子树。data-kind 的解析在通用框架中完成，插件无需改 XML 适配器；未知 kind 的 g 由注册的普通 g Provider 读回。普通未知 tag 继续报错。具体异常见 ADR。

## 层级不变量与事件准备

所有编辑在独立候选文档执行，修改后全树校验：ID 唯一、单父级、无环、每个 Shape.validateStructure(readContext) 成功，再生成前后快照、下一历史及不可变事件。一次输入只产生一个历史单元，失败保留文档、读入路径、两栈和 dirty 状态。叶子默认结构校验拒绝子节点，容器默认容许任意合法子树，插件通过多态加约束。

文档删除祖先/整个 box 时，删除的对象不在候选树里，因此可合法删除整棵复合树；仅删/移走必要部件、group 重新收编部件、ungroup 普通外层造成复合不变量破坏时，仍存活的 box 校验失败，整条回滚。box.canUngroup=false 通过泛型能力拒绝，错误文本保留 Phase 1 定义。必要部件直接更改自身合法几何/文字可允许，ID/类型/直属归属不得变。

## dir 的适配器预留

DirectoryReader 接口放在 dir 插件包内（read(path) 返回条目），NodeDirectoryReader 将 Node fs.Dirent 转为端口条目；DirCommand 为 Client。cwd 来自公开查询上下文的进程启动目录快照；不依赖 SVG 路径，不改变进程 cwd。目录、文件各按 UTF-16 字符串升序比较，不用 localeCompare 的机器区域设置顺序；符号链接/特殊项输出 [OTHER]  归入第三组且不跟随目标。测试替身与真实适配器使用同一端口，新增 dir 不需要扩展 core。

## 提交顺序与防返工

先建立上述通用接口和不变量/事件机制，再完成注册事务及动态加载器，后接 stats、dir、box、标签。框架冻结时记录 commit。box 方式 A/B 从同一框架基点分别接入同一插件源码：A 只改一个顶层代码装配文件；B 不改既有运行源码，只改配置。保存两个可达演示分支/提交与精确 C^→C 差异，再整合主线。不得先在内核添加 box 特判再声称插件接入零改动。增加标签同理不能修改 renderer/core。

## 明确的当前限制

仅完成设计与 final 取证，接口/注册表/metrics 采集工具尚未实现；本轮新增的是基线采集辅助脚本。VSCode 的 14 项测试与三套宿主属于此前阶段，未在本轮重跑，不写成本轮新增证据。后续需优先验证公开接口能支撑所有原命令、样式继承和复合子部件保护。
