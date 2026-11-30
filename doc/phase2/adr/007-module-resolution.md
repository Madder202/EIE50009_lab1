# ADR-007：模块解析边界与默认装配模式

状态：阶段3实现并由真实Node进程验证。原文要求配置目录相对路径、包名解析、启用顺序和顶层不存在/内部失败的区分；原文未规定默认发现和exports兼容细节。

选择：先使用PluginResolver只解析入口，再读取清单并动态import。只有解析阶段未找到顶层入口才报plugin not found；入口已存在后的求值、静态依赖、构造和activate错误均报failed to activate。不能在一个import catch中把所有ERR_MODULE_NOT_FOUND误归顶层不存在。

仅用createRequire.resolve会按require条件解析包，无法覆盖import-only exports。因此host固定依赖import-meta-resolve@4.2.0，按配置文件URL作父级执行ESM解析；相对目录有exports时用包名自引用，同样支持import条件；没有exports时用Node main/index。绝对文件及fileURL也可用。没有业务包导入、名称表或逐插件分支，第三方依赖不进入core。

Main在显式--config时选择B；否则有代码条目选择A；否则可选发现cwd/plugins.config.json。默认缺失静默，显式缺失或存在但非法报invalid plugin config。两源不混合以免隐式重复。配置全体先校验，禁止未知键；options为任意有限JSON值的隔离冻结副本，缺省{}。这些是设计选择，不冒充作业额外硬性要求。

A/B调用同一个PluginManager.activate，清单从实际package.json读取，对账在同步activate后、stage发布前；只在完全成功后占用插件名。同类重名优先保留原文duplicate诊断；声明顺序忽略，实际注册顺序保留。非法contributes声明报manifest mismatch，无法读取有效清单则按failed to activate，用模块引用作fallback名称。

验证：配置目录与cwd不同、中文和空格、目录exports-only、作用域import-only包、绝对文件/fileURL；内部相对/裸依赖缺失、顶层求值错误、类构造错误、无default/错误default/Promise、四集合失败回滚、后续继续和真实A/B原始字节一致。不是不可信代码沙箱：注册回滚不能撤销模块自行产生的文件或其他外部副作用。
