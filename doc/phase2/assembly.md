# 阶段3：代码装配与配置装配（已实现）

2026-11-30。原文§6要求两种方式共用注册/清单校验/回滚；四条加载诊断和重复注册文本、配置顺序、禁用跳过、options、配置目录相对解析是明确要求。下面的默认发现、严格schema、JSON冻结、诊断集合顺序等是设计决策，见ADR-004/007。阶段 3 使用测试插件验收加载器。正式业务插件的接入记录见[双装配验收](../README.md#box-配置装配与主线整合)。

## 运行与两个入口

在项目根 `npm ci`、`npm run build` 后：

```powershell
npm run cli
npm run cli -- --config plugins.config.json
```

阶段 3 提交的根配置是 `{"plugins":[]}`。现在项目根的 `plugins.config.json` 依次启用 stats、dir、box、modified-star。没有参数且代码条目为空时，寻找启动cwd下的plugins.config.json；缺失不报错，存在但非法报错后启动默认内置CLI。显式--config路径缺失也报配置非法。相对--config从cwd定位，插件相对路径再从该配置文件目录定位。没有改变进程cwd，read/save也不改变它。

代码方式使用 `Main.run([], [new CodePlugin(packageJsonFile, PluginClassOrInstance, options)])`；CodePlugin引用实际package.json文件，CodeAssembly.load读取清单，不能直接裸调用activate绕过事务。完整实际入口在tests/plugins/code-entry.mjs，静态导入同一测试插件类。Main在无参数且提供代码条目时选A；显式--config总选B；不隐式混合两套集合。这样未来A接入只需一个顶层装配文件，B只需新增插件及配置；本轮还未做正式业务接入提交的C^→C差异证明。

### 体验测试插件

这些是测试实现，没有默认装入CLI。可以运行已有代码装配入口：

```powershell
node tests/plugins/code-entry.mjs
```

出现svg>后输入：

```text
fixture-echo "中文"
init
create fixture-dot point 2
set point double-x 4
tree
undo
tree
```

它注册一个测试图形、命令、属性处理器和后缀，不属于box/stats/dir或两个正式标签。配置方式可在项目内另建配置文件；当配置文件位于项目根时内容为：

```json
{
  "plugins": [
    {
      "module": "./tests/plugins/sample",
      "options": {"prefix": "已加载:", "suffix": " [fixture]"}
    },
    {"module": "@example/uninstalled-plugin", "enabled": false}
  ]
}
```

随后 `npm run cli -- --config <该配置文件路径>`。前面的模块路径示例以项目根配置为前提，放到其他目录须相应调整。原始A/B会话及真实输出已保存于verification/stage3/assembly，而非生成图或模拟控制台。

## 格式、解析与默认值

- 顶层只能含plugins数组；条目只能含module、可选enabled、可选options。未知键/错误类型/空模块/前后空白或换行/非有限JSON数字均使整份配置无效。全配置先校验，不会先激活前几项再发现后面格式坏了。
- enabled缺省true；false项完全不解析入口、不读package.json、不求值、不构造实例、不激活。仍须满足配置条目的基础格式。
- options允许JSON标量、数组、对象或null，缺省{}。先复制再递归冻结，插件只从PluginActivationContext.options读取；不会冻结或修改代码装配调用方的原对象。代码方式拒绝循环、undefined、函数、NaN等非JSON值。
- 模块可以是文件、目录、file URL或包名。相对路径基于配置目录；目录有exports时借该包name做Node ESM自引用解析，支持import-only条件；无exports时采用Node main/index解析。包名基于配置文件位置按ESM模块规则解析，支持exports和作用域包。入口文件向上查找最近package.json作为插件清单。依赖import-meta-resolve@4.2.0只在host，锁文件固定版本；不手写业务包名称映射。
- 已解析入口只允许file模块。先解析与确认入口文件，再动态import求值。求值或其依赖失败一律是激活失败，不能因为其错误代码也叫ERR_MODULE_NOT_FOUND而误报顶层不存在。

## 共用激活顺序与职责

```text
代码: CodeAssembly.load -> 真实package.json + 类/实例
配置: ConfigAssembly.load -> PluginConfig.read -> PluginLoader.load
                                  -> PluginResolver.resolve -> import(entryUrl)
共同: PluginManager.activate
      -> PluginManifest -> FrozenOptions
      -> ExtensionRegistry.stage
      -> 实例化 -> activate(PluginActivationContext)
      -> 比较ContributionSet四集合 -> 发布或丢弃
```

| 类/接口 | 实际文件及调用位置 | 职责/故障边界 |
|---|---|---|
| Plugin / PluginActivationContext / JsonValue | core/public 三文件、index.ts公开 | 仅声明激活协议、四个注册方法及只读options；不是第五个扩展点 |
| Main / Runtime | host/src/Main.run、Runtime.constructor | Main选择装配/输出诊断后接REPL；Runtime只装默认能力；移除了旧裸activate构造回调 |
| CodePlugin / CodeAssembly | host/src/CodePlugin.ts、CodeAssembly.load | 封装代码条目，读真实清单；逐条进同一个manager，错误继续下一项 |
| PluginConfig / ConfigAssembly | host/src/PluginConfig.read、ConfigAssembly.load | 完整schema校验/默认值、顺序await、禁用跳过；非法配置整体不加载 |
| PluginResolver / ResolvedPlugin | host/src/PluginResolver.resolve | 配置目录路径/ESM包解析，不求值；封装入口URL与清单位置 |
| PluginLoader | host/src/PluginLoader.load | 读取元数据、动态求值、默认导出检查，转交共同manager |
| PluginManifest / ContributionSet | host/src/PluginManifest.declared、ContributionSet.declared/equals/label | 四类缺省空集，类型/重名声明校验，类别和名称集合比较 |
| PluginManager | host/src/PluginManager.activate、instance | A/B唯一激活与对账路径，逐插件注册事务及插件名归属；只成功后保留名称 |
| FrozenOptions | host/src/FrozenOptions.copy/visit | JSON隔离复制和深冻结 |
| ExtensionRegistry | core/runtime/ExtensionRegistry.stage（未改） | 四Map副本暂存；全部完成才替换；失败丢弃本插件，保留之前成功项；上下文关闭 |

各接口仍各有实际调用：ShapeProvider由ShapeRegistry.create/read调用；Command由CommandDispatcher.prepare/execute/help调用；TreeDecorator由TreeRenderer.decorate和DocumentEvents.publish调用；AttributeHandler由AttributeRouter.set调用。激活上下文的四个方法只做计名及委托core的暂存注册，没有增加另一套活动注册表。业务分派和内核不导入具体插件。

## 清单、回滚与稳定诊断

package.json.name必须是稳定非空无空白字符串；contributes只允许shapes/commands/decorators/attributes，每类缺省[]。列表元素为非空无空白字符串；重复声明和未知类别是非法清单。比较按类别、名称集合，忽略声明顺序；诊断按shapes、commands、decorators、attributes固定顺序，名字按UTF-16排序生成JSON文本。实际注册顺序不排序，help/装饰链保持原激活顺序。

实例构造和同步activate都发生在registry.stage内；activate须返回void。成功后才对账四类集合并发布，清单失败丢弃全部暂存。每次只处理当前插件，不撤销前面的成功插件，也不中止后续。内部捕获注册异常仍污染本次事务；同类实际重名优先给原文duplicate诊断。激活结束后上下文的注册方法关闭，不能延迟注册。Promise误返回被拒绝且观察其拒绝，避免未处理异常；不能把任意JS异步副作用当作可回滚的内容。

| 情况 | 实际输出 |
|---|---|
| 顶层入口未解析到 | `error: plugin not found: <module>` |
| 命名导出存在但无default | `error: plugin has no default export: <module>` |
| 声明集合不符/非法声明 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| 构造、activate、已存在模块求值/依赖失败 | `error: plugin failed to activate: <name> (<reason>)` |
| 实际同类重名 | `error: duplicate registration: <category>/<name>` |
| 配置语法/结构/读入失败 | `error: invalid plugin config` |

reason中的换行压为一个空格，插件包没有可用name时用模块引用/清单文件引用作诊断名称。声明本身非法时declared为`<invalid contributes>`，registered仍显示已暂存集合。default存在却不是插件类/实例属于激活失败；不误报没有default。不同类别可同名；已成功插件包名不能重复，空贡献重复名按failed to activate (... duplicate plugin name)处理。失败的插件名不占用，之后可重试成功。上述细化是设计决策，原文只规定表中错误格式。

## 验证与范围

最终从干净npm ci开始，71项CLI/框架测试、2项metrics测试和1项测试插件独立测试全部通过，npm run check通过。12项loader集成测试覆盖四条错误、四类重复、整插件四集合回滚、之前/之后成功插件、非法配置原子性、禁用不求值、顺序、相对目录/绝对文件/fileURL/ESM包名/import-only exports、options隔离及类/实例/Promise/延迟上下文。TypedPlugin验证代码方式的TS类型契约。原45项Phase1断言及三份final字节基线继续通过。

样例插件使用原生ESM便于直接验证Node模块加载，只依赖core公开入口，一类一文件；其standalone.test不依赖host或builtins。故障包在项目内隔离目录动态生成；测试后删除，不污染宿主解析缓存和后续测试。

真实日志：verification/stage3/clean/；真实A/B原始输出：verification/stage3/assembly/。证据捕获脚本scripts/phase2/capture-assembly-evidence.mjs；再次捕获可以传新的项目内输出目录。没有重新运行VSCode宿主，不修改final标签，不推送、不建p2。正式业务插件、dirty状态机及原文完整版本B/stats/dir会话留待后续；不把测试fixture冒充正式交付。

首次阶段3指标将在代码提交后从final及阶段2最后提交72da115采集；报告单独提交，避免自引用哈希。所有指标仍由Git历史脚本生成，VSCode单列。

assembly-config.json保留相对原隔离cwd的真实执行配置；捕获脚本会重建该目录与配置，证据文件本身的保存目录不是当时的路径解析基准。

## 指标采集版本（2026-12-01）

实现提交为c18aa950233a52c7e10fbc51970c703273ffda16。已从确定Git树生成 [final累计比较](../../docs/metrics/stage3/README.md) 和 [72da115到本阶段的增量](../../docs/metrics/stage3-increment/README.md)。职责清单覆盖全部新增SDK/宿主类，数字不手填；后续报告提交不再修改运行代码。该阶段内核仅增加3个协议文件及导出，内核复杂度不变；插件和VSCode生产范围无变化。具体数字以脚本生成表为准。

复现：

```powershell
npm run metrics -- --base final --target c18aa95 --out .phase2-work/stage3-metrics-repeat
npm run metrics -- --base 72da115 --target c18aa95 --out .phase2-work/stage3-increment-repeat
```

两组报告各五文件已分别重跑，原始字节与提交报告一致；比较哈希保存在verification/stage3/metrics-repeat.json。报告保持-text，Windows检出不会改写换行。正式业务接入的p2指标与标签仍未创建。
