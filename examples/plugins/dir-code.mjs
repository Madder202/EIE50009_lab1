import StatsPlugin from '@svgframe/plugin-stats';
import DirPlugin from '@svgframe/plugin-dir';
import { Main, CodePlugin } from '@svgframe/host';
await Main.run(process.argv.slice(2), [new CodePlugin(new URL('../../plugins/stats/package.json', import.meta.url), StatsPlugin), new CodePlugin(new URL('../../plugins/dir/package.json', import.meta.url), DirPlugin)]);
