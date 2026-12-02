# CLI 重构架构：阶段2骨架及阶段3装配

2026-11-30。作业明确要求四扩展点、内核依赖抽象、内置实现可注册、Command/Composite 和封装；包划分、同步能力上下文、冲突及回滚策略是本项目设计决策，见六条 ADR。通用加载器已接入 stats、dir、box 和 modified-star；当前装配入口见 [assembly.md](assembly.md)。阶段 1 的原始取证与 ADR 保留；以下以当前源码为准。

## 模块职责与依赖

| 路径 | 实际职责 | 允许依赖 |
|---|---|---|
| packages/core/src/public | 唯一公开入口 index.ts；四接口、只读值契约、能力上下文导出及宿主装配 API | core 内部抽象及实现的显式公开导出 |
| packages/core/src/domain | Shape、ContainerShape、Canvas、SvgDocument、Memento、索引、不变量、DocumentReadContext | core 内部领域和注入端口，不导入任何具体形状 |
| packages/core/src/runtime | ExtensionRegistry、ShapeRegistry、AttributeRouter、CommandDispatcher、EditorSession、History、DocumentEvents | core/public、领域；无宿主、builtins 或插件导入 |
| packages/core/src/render、codec | 通用属性/树渲染、标签链、XML 源树、注册类型读回、转义序列化 | core；只有 codec 可用 saxes，内核没有 Node IO |
| packages/builtins/src/domain、shapes | 六具体图形；六 Definition 均为 ShapeProvider 类，通用读回由 BuiltinShapeProvider 提供 | @svgframe/core 唯一 exports 入口 |
| packages/builtins/src/commands | 原19个已准备命令类，EditCommand 子类实现候选编辑 | @svgframe/core；参数校验仍封装在具体命令类 |
| packages/builtins/src/BuiltinShapes、BuiltinCommands | 内置注册清单，CommandRegistration 封装 name/syntax/effect/requiresDocument/prepare | core 公开注册契约及本包实现 |
| packages/host/src/Runtime.ts | 唯一组合根，创建注册表、注入创建普通分组/属性路由服务、装配端口与默认实现 | core、builtins 的公开入口 |
| packages/host/src/Main、Repl、NodeDocumentStore | Node 进程输入输出、单行错误边界和原子文件 IO | core 公共装配能力；不在 core 访问文件系统 |
| src/bootstrap/Main.ts | 保持原 CLI 运行入口的薄转发文件 | @svgframe/host |
| tests/fixtures | 四类测试实现、受保护复合类型与 IO 替身 | 测试专用，未装入生产 CLI |

npm workspaces 链接 @svgframe/core、@svgframe/builtins、@svgframe/host；每包 package.json 只导出 `.`，拒绝跨包相对路径和包内部子路径导入。core/builtins 编译不启用 Node 全局类型；依赖方向由 AST 测试检查。vscode-extension 不加入 CLI workspace，不更改其文件或独立安装方式。

CommandRegistry 并非额外重复表：ExtensionRegistry 私有四个 Map，command(name) 为唯一命令分派；同一有序注册集合生成 help。参数规则通过注册项的 prepare 委托到具体命令构造器，避免内核重述19条语法。图形帮助来自 Provider.syntax。普通 group 的创建由注入 DocumentServices.createGroup 提供，SvgDocument 不知道 Group 类或图形注册名。

## 四接口与真实调用清单

接口定义各一文件，完整可编译签名以 `packages/core/src/public` 为准。

```ts
interface ShapeProvider {
  readonly name: string;
  readonly syntax: string;
  create(id: string, args: readonly string[], context: ShapeBuildContext): Shape;
  read(request: ShapeReadRequest, context: ShapeBuildContext): Shape;
}
interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly effect: 'query' | 'edit' | 'document' | 'history';
  readonly requiresDocument: boolean;
  prepare(tokens: readonly CommandToken[]): PreparedCommand;
}
interface PreparedCommand { execute(context: CommandContext): string; }
interface AttributeHandler {
  readonly name: string;
  handles(shape: ShapeView, attr: string): boolean;
  apply(id: string, attr: string, value: string, context: AttributeEditContext): void;
}
interface TreeDecorator {
  readonly name: string;
  decorate(line: TreeLine, document: DocumentSnapshot): string | undefined;
  onDocumentEvent?(event: DocumentEvent): void;
}
```

| 扩展点 | 实际内核调用 | 当前实现 | 缺省/契约失败 |
|---|---|---|---|
| ShapeProvider | runtime/ShapeRegistry.create、read；codec/SvgCodec.decode 调用 read | builtins 的六个 Definition、box 的 BoxProvider；测试 SampleProvider 与 GuardedCluster | 未知类型沿用 Phase 1 错误；拒绝非 Shape、错误ID、自身克隆、类/kind 退化、错误恢复 tag、不合法子树 |
| Command | runtime/CommandDispatcher.dispatch、help → registration.prepare → PreparedCommand.execute | builtins 的 19 条原命令、StatsCommand、DirCommand；测试 SampleCommand | 无匹配 unknown command；参数错误在执行前；非法 prepared/result、越权或多次修改请求拒绝并回滚 |
| AttributeHandler | domain/SvgDocument.setAttribute → 注入服务 → runtime/AttributeRouter.set | box 的 BoxAttributes；测试 SampleHandler | 零命中默认白名单；多命中拒绝；handles 须返回 boolean；apply 须返回 void；故障不回落 |
| TreeDecorator | render/TreeRenderer.decorate；runtime/DocumentEvents.publish | box-type-label、modified-star；测试 SampleDecorator | 零实现输出逐字节保持；后缀按注册顺序；查询抛错/非字符串/换行清空整个查询结果；通知错误隔离并停用该实例 |

ExtensionRegistry.stage 在四个 Map 的副本上暂存，校验接口方法、命令元数据及同类重复名后整体发布；跨类别可同名。抛错、重复、非法契约或返回 Promise 均不发布任何本次注册。保留先前成功项。暂存 RegistrationContext 用后关闭。禁止嵌套注册事务，插件即使捕获某次注册异常，本次事务也不会发布。同步接口误返回Promise时报告契约错误并观察拒绝，避免未处理拒绝使进程退出。这里已由阶段3的PluginManager共用；manifest/contributes对账、options、动态解析、配置恢复和测试插件A/B字节一致均已验证，具体调用与错误表见assembly.md。

## 公开上下文与事务

- ShapeBuildContext 仅能按注册名创建独立子树；ShapeReadRequest 含 tag、可选 kind、分配后的ID、冻结属性/已解析子树、文本。源请求冻结，不提供活动文档。
- ShapeView 递归冻结，含 id/tag/kind/isContainer/attributes/text/children，保留原顺序。DocumentSnapshot 含画布尺寸及有序树。父级可通过 DocumentReadContext.parentId 或文档查询获得；父级不冗余塞进每个节点。
- CommandContext 不提供活动 EditorSession 或历史。document() 返回副本；cwd 是宿主构造时固定的字符串。按 effect 在运行时拒绝越权修改，每条命令最多一次修改请求，用后关闭。query 可以查询或修改自己的副本，不能发布；canvas 无参数始终仅查询。
- edit 通过 context.executeEdit(EditCommand) 提交一次候选请求；多节点改变写在同一 apply(document) 内。AttributeEditContext 只能查询候选、设置默认属性，不能递归路由、改ID或推进历史，用后关闭。
- DocumentReadContext 只含冻结快照查询方法。Shape.validateStructure 接收它，不能获得可变文档。整条候选修改完成后重新索引并校验所有存活节点，保护规则由类型多态提供。

EditorSession.executeEdit 使用候选克隆 + SvgDocument.transaction：暂缓中间复合不变量校验，最后校验整树；通过后记录一个前后 Memento。CommandDispatcher 还通过 runCommand 包住整个 execute：若命令请求编辑后再抛错，或返回非法结果，恢复文档、两栈、默认路径及待发事件。生命周期事件等命令整体成功后才发出。参数准备不提供会话，不能先改文档。

已成功 init/read/save/canvas修改/edit/undo/redo 发送冻结前后快照及递增序号；失败/查询不发事件。观察者提交后抛错不撤销成功操作：输出成功反馈再追加单行 error 诊断，停用该装饰器，继续通知其他实例（ADR-006）。这是成功命令的观察者诊断，不冒充失败命令已回滚。插件与内核同步协作，不是任意 JS 副作用或恶意代码沙箱；插件自行 IO 不在事务保证内。

## Composite、读回与变化点

ContainerShape 承担所有权、递归 move/scale、遍历及克隆；叶子与容器统一继承 Shape。SvgDocument 只按 Canvas/ContainerShape 领域能力判断；无六类型 switch。结构校验覆盖 ID、单父级、环和每个具体类型 validateStructure。不允许拆解的类型覆盖 canUngroup=false。测试 GuardedCluster 要求两个有序 circle 子项：删除/移出/分组/重排必要部件或加入额外子项失败；删除整容器/祖先允许，undo/redo 恢复类型、结构和顺序。

Shape.kind 与 SVG tag 分离；默认 kind=tag，自定义 kind 序列化为 data-kind。SvgCodec 先预留全部显式ID，再按源树顺序分配缺失ID，递归读子树后调用 Provider.read。已安装类型必须满足模板，否则整个读入失败；未知 kind 只有 g 可降级普通容器，警告并保留 kind 元数据，避免再次保存抹除类型信息。未知普通标签继续拒绝。通用框架没有 box 判断。

新增形状只实现 Provider 与 Shape/ContainerShape；新增命令注册元数据和准备类；新增属性处理器不改 set；新增后缀不改 renderer。dirty 的内容保存点比较、祖先传播、两个正式标签及其状态机属于后续插件，本轮只提供足够的只读事件和类型信息。未来 dir 的 DirectoryReader/NodeDirectoryReader 适配器仍位于独立插件包，core 无需新增 Node 端口。

## 与阶段 1 草案的细化

1. 草案 CreateRequest 收敛为独立 id/args；Command 的 execute 由 PreparedCommand 实例承载，避免两个对象重复保存已解析参数。
2. 草案区分 CommandResult 联合类型，实际沿用原有字符串成功反馈和 effect 能力请求；用运行时能力校验和整体事务保证 query 无发布权限。这样保留全部 Phase 1 输出与 Command 类。
3. 结构校验显式接收 DocumentReadContext；不把候选可变 SvgDocument 泄漏给校验器。
4. 只提供同步 stage 注册事务；未来 PluginManager 再加清单、选项及加载诊断。不声称阶段 2 已交付加载器。

以上是实现选择，不是作业另加的硬性规定；六 ADR 的冲突、事务、降级、dirty 语义未改变。

## 验证与限制

原45项行为断言保留，测试导入切换到公共入口/组合根；新增14项 CLI/框架测试，合计59项，加2项 metrics 工具测试。冻结三会话 stdout/stderr/SVG 均原始字节相同。AST 审计覆盖所有生产文件的一类一文件、字段/构造器参数字段封装、包边界、禁止 switch；XML标签/tag与kind恢复分派只在编解码/注册表，领域的 instanceof 仅识别抽象容器/根。

当前采用整树多次克隆及整树校验，优先保障原子性，尚无大文档性能优化。脚本 metrics 计数接口/格式调整会增加 LOC，不能把复杂度增量当作性能或覆盖率证明。真实日志、复现实验和未完成项见 stage2-report.md。动态加载器已在阶段3完成；正式box/stats/dir/标签及正式接入的A/B零内核修改提交证明留待后续。

原文件到新包的逐项路径对应见 [migrations.md](migrations.md)，五处职责拆分显式标注；不把Command旧执行接口与新注册接口混为一谈。

## 阶段3当前装配入口

Main.run → CodeAssembly.load或ConfigAssembly.load；后者经PluginConfig.read、PluginLoader.load、PluginResolver.resolve得到真实清单和default；两者共用PluginManager.activate → ExtensionRegistry.stage，在发布前比较ContributionSet。公开PluginActivationContext只包装四个暂存方法并提供冻结options。核心运行源码未为加载修改，仅增加三份公开协议及导出；去掉Runtime旧activate回调，核心单测直接用registry.stage。

当前四扩展点清单与契约报错、模块解析及A/B例子详见 [装配表](assembly.md)，实际依赖图为 [stage3.puml](diagrams/stage3.puml)。既有stage2图保留为历史，不表示当前缺少loader。注册名仅按框架四类别分派，加载器没有具体业务插件分支。

## stats扩展点清单增补

Command新增实现@svgframe/plugin-stats：StatsPlugin.activate注册StatsCommand，原CommandDispatcher.dispatch/help调用prepare/execute并显示syntax。缺省未启用时unknown command；违反零参数规则报usage: stats；requiresDocument拦截未初始化查询。PreparedStatsCommand只使用公共查询副本，ShapeStatistics/StatsFormatter封装业务；无内核/加载器改变。源码路径plugins/stats/src各同名类文件，包内README含独立测试入口。

## dir扩展清单与Adapter增补

Command新增@svgframe/plugin-dir，DirPlugin.activate注册DirCommand，既有Dispatcher.prepare/execute/help调用；PreparedDirCommand只读取context.cwd并调用DirectoryReader.read。缺省禁用为unknown command；参数非法usage: dir；Reader失败cannot read directory: <path>。NodeDirectoryReader访问Node API，DirectoryListing排序格式化；无内核/加载器改动。端口、类职责、特殊项策略与真实测试见plugins/dir/README.md和主过程记录dir段。

## box 代码装配的扩展点

唯一新增的顶层入口 `examples/plugins/box-code.mjs` 把插件定义及其真实包清单交给 `CodeAssembly`。包只依赖 `@svgframe/core` 公开入口。

| 注册项 | 框架调用与插件职责 |
|---|---|
| `shapes/box` | `ShapeRegistry.create/read` 调用 `BoxProvider`。创建走注册表请求 rect、text。读回按 XML 的实际子树构造 `BoxShape`，其 `validateStructure` 也参与后续文档编辑的候选树校验。 |
| `attributes/box-attributes` | `AttributeRouter.set` 在原有 `set` 命令的事务中调用 `BoxAttributes.handles/apply`。处理器通过 `AttributeEditContext.setDefaultAttribute` 修改对应子件。冲突与回滚见 ADR-001。 |
| `decorators/box-type-label` | `TreeRenderer` 为每行调用 `BoxTypeLabel.decorate`，box 行获后缀 ` (box)`。无此注册时仍由通用树渲染器输出节点。 |

## modified-star 与 box 类型标签

| 调用位置 | 公开契约与实际行为 |
|---|---|
| `plugins/tree-star/src/ModifiedStarPlugin.ts` 的 `activate` | 通过 `PluginActivationContext.decorator` 注册一个名为 `modified-star` 的新实例；清单只声明这一项。包依赖仅有公开 core SDK。 |
| `packages/core/src/runtime/DocumentEvents.ts` 的 `publish` | 成功命令提交后把只读事件交给 `ModifiedStar.onDocumentEvent`。init、read、save 设置保存点，edit、undo、redo、canvas 继续使用原保存点。失败操作不发布事件。 |
| `packages/core/src/render/TreeRenderer.ts` 的 `decorate` | 对根及节点行依成功注册顺序调用装饰器，并拼接返回值。星号装饰器返回 `" *"` 或 `undefined`。按 box、star 注册时，已修改的 box 行结尾是 ` (box) *`。 |
| 无装饰器或装饰器违反契约 | 无后缀时保留原树字节。非法后缀报 `error: invalid tree decoration: <name>`；装饰调用抛错报 `error: tree decorator failed: <name> (<reason>)`；通知抛错报 `error: document observer failed: <name> (<reason>)` 并停用故障装饰器。 |

`DocumentSavepoint` 的节点比较、删除、重排和祖先传播规则见 [ADR-003](adr/003-dirty-tags.md)。
