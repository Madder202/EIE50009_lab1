# ADR-004：注册事务、清单校验与双装配

状态：阶段3已落实A/B共用事务、manifest/options、配置和加载故障验证；正式业务接入Git差异证明待后续。原文 §6 的四类错误及重复注册/回滚是硬性要求，不能用加载成功替代清单核验。

A/B 共用 PluginManager.activate(manifest, pluginInstance, options)。context 的注册只写私有暂存区，不直接暴露 live registry；activate 同步完成后比较四类名称集合，校验实例契约及重复名，再一次性发布。激活结束后的 context 失效，禁止延迟注册。出现任何错误丢弃整个当前暂存区，保留以前已成功插件并继续后续插件。不同类别可同名，同一类别不行；插件名另须唯一用于归属和诊断。

manifest 必须来自插件 package.json；缺省四类集合为空，去重/排序后比较，声明重复项判非法清单，报 manifest mismatch。重复实际注册优先报 `error: duplicate registration: <category>/<name>`。activate 抛错为 `error: plugin failed to activate: <name> (<reason>)`，清单不等为 `error: plugin manifest mismatch: <name> (declared: …, registered: …)`。

加载器在 host，先完整校验配置结构，再按数组顺序处理。显式配置缺失、语法/结构错误报 `error: invalid plugin config`，继续默认内置能力；无--config且无代码条目时可选发现cwd/plugins.config.json，默认缺失静默。enabled=false 不解析模块也不读清单。options 为冻结 JSON 值传入激活，未给则空对象；非法 options 随配置整体拒绝。

相对路径从配置目录解析，包名按配置目录的 Node 模块规则解析。先只解析目标入口是否存在：目标入口找不到报 plugin not found；入口已存在后求值或依赖失败报 failed to activate，不误判顶层不存在。缺默认导出报 plugin has no default export；默认导出必须是符合协议的插件实例或可构造插件类。源加载错误中的换行归一化为单行诊断。

加载器不硬编码具体插件、名称映射或分支。代码组合根可静态导入插件类，但仍经过同一事务，不能裸调用 activate 绕过。默认六类型/19 命令由 builtins 装配先注册；可选插件全失败时仍能启动。

限制：不是不可信代码沙箱。注册回滚不能撤销模块求值产生的任意外部副作用；契约禁止 activate 外部副作用，错误插件停用。需完整测试加载/激活/清单/重复及跨类别部分注册后回滚，A/B 字节一致，并留真实接入差异。

阶段3实际入口/诊断和取证见 [assembly.md](../assembly.md)，解析/默认模式细节见ADR-007。A/B都使用真实package.json；移除Runtime原裸activate构造回调，保留registry.stage作为内置组合和核心单测能力。
