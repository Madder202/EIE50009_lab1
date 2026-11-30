# 阶段2：注册式CLI重构实际记录

2026-11-30。范围为本轮通用骨架、内置实现迁移及取证；没有正式box/stats/dir/标签插件，没有配置或动态加载器，没有整个Phase2的p2标签。作业要求和设计选择分别见 requirements.md、architecture.md 和六条ADR。

## 已交付及验收

| 检查 | 实际结果 |
|---|---|
| core/builtins/host 边界 | 三个独立TypeScript workspace；core无builtins/host/plugins导入，builtins只用core公共入口；core/builtins不带Node全局类型 |
| 六图形/19命令 | 迁至builtins，由host/Runtime经同一stage路径注册；prepare与help来自注册元数据；原CLI运行方式保留 |
| 四扩展点 | 接口、四集合注册、默认行为、故障与回滚均有测试；Sample类只在tests/fixtures |
| 属性事务 | 多部件一个undo单元；无命中走原白名单；冲突拒绝；部分修改抛错/非法返回无fallback，文档与redo保持 |
| 复合结构契约 | GuardedCluster验证嵌套、派生ID冲突、必要部件删除/迁移/重排保护、整体删除和历史恢复；校验器只读 |
| SVG读回 | Provider读回、kind/tag分离、未知g kind降级和保留元数据；坏模板/错误tag/重复ID整条失败 |
| 树及生命周期 | 根/节点按序后缀；错误查询不输出半棵树；成功事件含冻结前后视图；失败/画布查询不通知；观察者故障隔离 |
| 命令原子性 | 候选内错误以及execute已编辑后再抛错/返回非法结果均回滚文档、默认路径、两栈及待发事件 |
| 注册原子性 | 四集合整体发布；重复/部分故障/被内部捕获的注册错误均不发布；保留既有成功项；闭合上下文；拒绝嵌套及Promise激活 |
| 同步契约 | 错误返回Promise按契约错误处理，观察Promise拒绝避免未处理异常；不宣称任意异步JS副作用可撤销 |
| Phase1回归 | 原45项断言保留，仅迁移导入/装配；CLI/框架合计59项通过，另外2项metrics工具测试通过 |
| final字节兼容 | section6、section6_1a、all-commands三份stdout/stderr和各保存SVG原始Buffer全部一致；冻结manifest每文件哈希核验 |
| 架构审计 | 所有生产类一类一文件、同名文件、字段/参数字段封装、包边界、唯一exports、无switch；树渲染无六类型分派 |
| 编译/类型检查 | 干净npm ci后npm test及npm run check通过；无需单独安装三个workspace |
| Git/范围 | final解析commit仍565584a3e4bc025920c0ed82414e4cb1a9ab8638，tag对象仍58194e665fcb186a19f8a2ca1e9875fb6db48f34；VSCode及冻结基线无差异；不推送不建标签 |

## 可复现证据

最终代码验证日志在 [verification/stage2-verified](verification/stage2-verified/manifest.json)：install/tests/typecheck分别记录命令、退出码和完整原始stdout/stderr及SHA256。manifest.inputs包含实际被测生产代码、测试、工具和配置的字节哈希，记录基点50b5513和工作树验证性质，不伪造尚未产生的提交哈希。较早两次通过的记录保留在stage2和stage2-final，分别是补充同步契约/最终测试替身修正前的中间验证，不能代替最终目录。

```powershell
npm ci
npm test
npm run check
npm run cli
# 或在一个新的目录保存clean install起的完整日志
python scripts/phase2/verify-stage2.py .phase2-work/my-stage2-check
```

CLI默认无可选插件；help、init/create/tree/show及所有原编辑/读写命令可直接体验。未来的stats/dir目前仍报unknown command。VSCode独立工程、文档、已有截图不更改；本轮没有重复运行宿主，不能将过去结果当作新观察。

## 实际问题与修正

1. 拆分时清理调度器对具体命令、文档对Group及编解码器对旧ShapeFactory的直接依赖，改为注册与注入端口。最初严格类型检查暴露可选属性undefined差异，已按真实请求契约明确类型。
2. 单靠EditCommand.apply事务不足以覆盖扩展execute编辑后再抛错；加runCommand外层回滚和延迟事件，故障注入验证两栈及事件数。
3. 结构校验最初接收可变文档，改为DocumentReadContext快照，保留describe/parentId等查询而不暴露修改。
4. 为干净检出补上基线测试隔离目录创建；克隆检查补上原对象别名与实际类退化；读回检查实际SVG tag。
5. 同步契约测试引入Promise误返回；首次测试替身没有转发观察者返回值，测试抓到未处理拒绝。修正SampleDecorator转发及记录型回调明确返回void后，最终测试59+2通过。未将这个替身问题写成真实正式插件故障。
6. 注册回滚补测内部捕获冲突与嵌套事务，防止静默发布部分注册。Promise契约错误统一观察拒绝，不允许异步扩展改变同步执行语义。

没有GUI操作或正式插件接入观察，本记录只陈述本轮实际代码/命令/测试。整树克隆与校验仍有性能成本；尚无大SVG压力数据。

## Git历史指标

工具、职责清单和两项fixture测试已实现。先提交实现，再按确定代码提交从git ls-tree/git show生成 [首次报告](../../docs/metrics/stage2/README.md)，最后独立提交报告；这样避免报告引用自身提交哈希。分类为core/assembly/plugins，VSCode单列；每文件职责/哈希/LOC、每函数圈复杂度及增量均由脚本生成，数字不手填。首次运行工具按严格规则拒绝了vscode-extension/examples/outline-baseline.ts，确认它是演示fixture而非扩展生产代码；补上显式排除分类及测试后单独提交工具修正，CLI生产源码未再更改。具体目标哈希和重跑一致性在指标提交中补记。最终验证后仅metrics文件清单读取改用NUL分隔以保留特殊文件名，并单独重跑两项工具测试通过；生产代码与验证inputs一致。完整口径见metrics-plan.md；正式插件、双装配、p2指标仍待后续。

## 首次指标完成记录

测量基点final=565584a，代码交付056ad8f，工具分类修正d9d48c9；指标目标完整哈希为d9d48c954d9fabfe1fd00f50724f7b95eee418f1。工具修正提交与代码交付提交的生产源码完全相同。报告五文件在两个项目内目录重复生成后逐字节一致；真实工具测试与重复比较哈希见 [metrics-committed](verification/metrics-committed/manifest.json)。指标提交只加入报告、证据和文档，不改运行源码。

报告中VSCode由final时0文件变为6文件，是final之后、此前阶段已完成的扩展工作，不代表本轮修改。CLI内核新增注册、上下文、事务和通知，格式展开也增加行数；原分发/工厂的装配债务仍在历史core分类内公开说明，不把LOC或复杂度增长隐去，也不以数字宣称OCP或覆盖率。

复现本报告：`npm run metrics -- --base final --target d9d48c9 --out .phase2-work/metrics-reproduce`。最终文档提交后的生产树应仍与该目标相同，Git差异与报告生产哈希可核验。未创建/移动任何标签，未推送远程。

原始日志、冻结基线和生成的metrics报告均通过.gitattributes保留字节；Windows检出不会将报告换行改成CRLF而使重复比较哈希失效。
