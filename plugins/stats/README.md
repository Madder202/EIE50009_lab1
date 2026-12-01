# @svgframe/plugin-stats

独立TypeScript命令插件，只依赖@svgframe/core公开入口。StatsPlugin经PluginActivationContext.command注册StatsCommand；命令提供name=stats、syntax=stats、零参数规则、effect=query及requiresDocument=true。PreparedStatsCommand只查询文档副本；ShapeStatistics封装DFS计数，StatsFormatter封装原文输出。

原文来源：C:/Users/sakura/Desktop/phase_cli_2-研-1.md §2.1（2026-12-01重新读取）。类型按首次出现顺序、两个空格连接；total只计叶子，容器单独统计，根不计。例如`rect: 3  circle: 1  text: 2  (total 6, containers 2)`；空文档严格为`(total 0, containers 0)`。

按ShapeView.isContainer判断容器，递归遍历其叶子；按kind统计叶子类型，不枚举内置类型或box名称。每次查询创建独立结果，Map不外露，结果条目递归冻结。未来复合类型只需遵守现有领域能力，无需修改stats。本轮用嵌套普通/自定义容器验证，未声称正式box已经接入。

项目根安装依赖后，独立构建/测试（不需要host或builtins运行）：

```powershell
npm run build --workspace @svgframe/core
npm test --workspace @svgframe/plugin-stats
```

完整工程：`npm ci`、`npm test`、`npm run check`。根build已加入此workspace的编译，build依赖顺序为core、builtins、host、stats、集成测试。新增plugins/*工作区、脚本和锁文件都是安装/构建元数据；未改任何现有运行源码。插件没有文件IO或Node运行时依赖。

配置方式：根plugins.config.json当前启用@svgframe/plugin-stats，`npm run cli`即可使用。将该项enabled设为false或从列表移除，再启动CLI，stats从help消失并报unknown command。显式空配置同样只装默认能力，不影响其他插件。

代码方式：先`npm run build`，运行`node examples/plugins/stats-code.mjs`。这是新增的顶层演示装配入口，静态导入同一StatsPlugin并从真实package.json读contributes；共用PluginManager，不改host/Main或加载器。

体验：init → create g scene → create rect r 1 2 3 4 in scene → stats。未初始化时stats报既定no document错误；额外参数报error: usage: stats。help文案来自插件的syntax=stats。查询不发文档事件、不修改内容或历史；正式dirty插件尚未接入，本轮使用生命周期/树标签状态探针验证无影响。
