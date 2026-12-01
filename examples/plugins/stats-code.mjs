import StatsPlugin from '@svgframe/plugin-stats';
import { Main, CodePlugin } from '@svgframe/host';
await Main.run(process.argv.slice(2), [new CodePlugin(new URL('../../plugins/stats/package.json', import.meta.url), StatsPlugin)]);
