# metrics 采集工具口径（阶段 2 已实现）

目标脚本 scripts/phase2/metrics.mjs，通过本地 TypeScript AST 分析 git show 得到的源码。拟运行：node scripts/phase2/metrics.mjs --base final --target <commit> --out docs/metrics/<commit>。target 先解析 commit；没有 p2 时不打印 final→p2。脚本/版本/完整输入哈希一并写入报告，不从工作树临时文件读生产代码。

## 文件范围、分类与职责

历史侧 git ls-tree -r --name-only <ref> 列出所有 tracked 文件，源码纳入 .ts/.mts/.cts 及 examples/plugins 下以 -code.mjs 结尾的可执行装配入口；排除 .d.ts、tests、scripts、依赖和 dist/coverage/构建缓存。VSCode 的 src 单独报告，不混入 CLI。测试/文档/元数据仍在全文件清单记录类别和排除原因。

Phase 1 分类：src/bootstrap 与 src/infrastructure/NodeDocumentStore 属 assembly（宿主）；src/application/commands 下具体命令（不含 Command、EditCommand）及六个具体图形 Rectangle/Circle/Ellipse/Line/TextShape/Group、factory 六个 Definition 属 plugins（内置实现）；剩余 src 为 core。虽然旧代码路径混合，按职责映射并在报告明确历史分类理由，ShapeFactory/Dispatcher 的硬编码装配债务额外列出，不能靠改分类隐藏。

重构侧：packages/core→core，packages/host→assembly，packages/builtins 与 plugins/*→plugins。新增生产源码无法分类即失败，不静默排除。文件职责从受版本管理的职责清单读取并与 tree 校验：旧阶段从本方案类职责初始化，后续新增文件必须补职责，否则脚本失败。脚本不能凭文件名编造职责。迁移映射记录旧路径→新路径，只用于对应展示，不改变总计。

输出 tracked-files.json（含职责/分类/排除原因）、loc.json、complexity.json、delta.json 和摘要 Markdown。LOC 同时报物理行（非空末行计 1、结尾换行不多算空行）及非空行，注释算 LOC 并公开口径；不手工编辑数字。

## 圈复杂度口径

对每个有 body 的函数/方法/构造器/getter/setter/箭头函数计 1；每个 if、for/for-in/for-of、while、do-while、catch、非 default case、条件表达式、&&/||/?? 逻辑表达式、&&=/||=/??= 分别 +1。else、default、try/finally、可选链不额外加。嵌套函数单独计算，不计入外层；接口/抽象无 body 为 0，不将整个文件虚构为一个函数。按函数、文件、三类分别输出总数和 max，并计算相同口径的增量。这个数不是测试覆盖率，也不能单凭它证明 OCP。

## 工具验收

固定 fixture 验证分支计数、嵌套函数不重复、接口零复杂度、末尾换行 LOC；固定历史 commit 重跑除生成时间外数据一致。目录/文件缺失、无匹配范围或职责未覆盖必须失败。最终 p2 先创建明确候选代码/文档提交，报告据该候选生成后再提交指标；要对实际 p2 重新核算，用可重现脚本比较生产代码哈希（报告本身不计生产指标）并说明报告提交与候选间无运行代码差异，避免自引用哈希伪造。

## 阶段2落地

工具 `scripts/phase2/metrics.mjs`，职责清单 `scripts/phase2/file-responsibilities.json`，fixture 测试 `scripts/phase2/metrics.test.mjs`。先提交实现，再用其提交哈希生成 docs/metrics/stage2，最后独立提交指标与结果，避免自引用哈希。产物包含两个完整提交、脚本/职责清单哈希、全部受跟踪文件类别/排除原因、每个生产文件SHA256/职责/LOC、每函数CC及分组增量；无生成时间，固定输入可逐字节重现。

```powershell
npm run metrics -- --base final --target <已提交的代码哈希> --out docs/metrics/stage2
node --test scripts/phase2/metrics.test.mjs
```

脚本通过 git ls-tree/git show 读取已提交源代码；目标提交中的职责表必须覆盖两端所有生产文件。未知源码路径或缺职责直接失败。VSCode单列，测试/工具/文档/构建配置不计CLI生产LOC。旧 Repl 在Phase1统一口径归core，新版移至host归assembly；薄Main入口保持assembly，旧ShapeFactory/Dispatcher的硬编码装配债务在报告说明。新核心增加注册、事件、事务和契约，格式展开也改变LOC，解释增量时不可隐瞒。

阶段3已沿用同一脚本对c18aa95生成docs/metrics/stage3（final累计）与stage3-increment（72da115起的阶段增量），职责表新增公开激活协议和宿主加载类；测试fixture不计生产插件。重复生成比较记录位于doc/phase2/verification/stage3/metrics-repeat.json。
