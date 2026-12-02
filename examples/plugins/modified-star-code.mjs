// @ts-check
import { CodePlugin, Main } from '@svgframe/host';
import StatsPlugin from '@svgframe/plugin-stats';
import DirPlugin from '@svgframe/plugin-dir';
import BoxPlugin from '@svgframe/plugin-shape-box';
import TreeStarPlugin from '@svgframe/plugin-tree-star';

await Main.run(process.argv.slice(2), [
    new CodePlugin(new URL('../../plugins/stats/package.json', import.meta.url), StatsPlugin),
    new CodePlugin(new URL('../../plugins/dir/package.json', import.meta.url), DirPlugin),
    new CodePlugin(new URL('../../plugins/box/package.json', import.meta.url), BoxPlugin),
    new CodePlugin(new URL('../../plugins/tree-star/package.json', import.meta.url), TreeStarPlugin),
]);
