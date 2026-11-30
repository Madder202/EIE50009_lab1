import FixturePlugin from './sample/index.mjs';
import {Main,CodePlugin} from '@svgframe/host';
await Main.run([], [new CodePlugin(new URL('./sample/package.json',import.meta.url),FixturePlugin,{prefix:'已加载:',suffix:' [fixture]'})]);
