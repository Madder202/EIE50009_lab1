import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Runtime,Repl,PluginManager,CodePlugin,CodeAssembly,ConfigAssembly,PluginConfig,FrozenOptions} from '@svgframe/host';
import type {PluginDefinition} from '@svgframe/core';
import {TypedPlugin} from '../fixtures/TypedPlugin.js';
import {PluginWorkspace} from '../fixtures/PluginWorkspace.js';
const mini=pathToFileURL(resolve('tests/plugins/MiniCommand.mjs')).href;
const deco=pathToFileURL(resolve('tests/plugins/MiniDecorator.mjs')).href;
const provider=pathToFileURL(resolve('tests/plugins/sample/FixtureProvider.mjs')).href;
const handler=pathToFileURL(resolve('tests/plugins/sample/FixtureHandler.mjs')).href;
const suffix=pathToFileURL(resolve('tests/plugins/sample/FixtureDecorator.mjs')).href;
const command=(name:string,reply='ok')=>`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand(${JSON.stringify(name)},${JSON.stringify(reply)}));}}`;
const runtime=()=>{const app=new Runtime(undefined,'fixed-cwd');return {app,manager:new PluginManager(app.registry),repl:new Repl(app.dispatcher,app.session)};};
const definition=async(path:string)=>(await import(pathToFileURL(path).href)).default as PluginDefinition;

test('code/config assembly use real manifest and same four-point registration; real processes match bytes',async()=>{
 const space=new PluginWorkspace();try {
  const settings={prefix:'已加载:',suffix:' [fixture]'};
  const config=space.config([{module:relative(space.root,resolve('tests/plugins/sample')).replaceAll('\\','/'),options:settings}]);
  const a=runtime(),b=runtime();
  const fixture=await definition(resolve('tests/plugins/sample/index.mjs'));
  assert.deepEqual(new CodeAssembly(a.manager).load([new CodePlugin(resolve('tests/plugins/sample/package.json'),fixture,settings)]),[]);
  assert.deepEqual(await new ConfigAssembly(b.manager).load(config),[]);
  const input=['fixture-echo 中文','init','create fixture-dot dot 2.5','set dot double-x 4','tree','undo','tree','redo','show dot','help'];
  assert.deepEqual(input.map(line=>a.repl.evaluate(line)),input.map(line=>b.repl.evaluate(line)));
  assert.deepEqual(a.app.session.document().tree(),b.app.session.document().tree());
  const transcript=Buffer.from(input.join('\n')+'\nsave result.svg\n');
  const processA=spawnSync(process.execPath,[resolve('tests/plugins/code-entry.mjs')],{cwd:space.root,input:transcript});
  const savedA=readFileSync(join(space.root,'result.svg'));
  const processB=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js'),'--config',config],{cwd:space.root,input:transcript});
  assert.equal(processA.status,0);assert.equal(processB.status,0);assert.deepEqual(processA.stderr,Buffer.alloc(0));assert.deepEqual(processB.stderr,Buffer.alloc(0));assert.deepEqual(processA.stdout,processB.stdout);assert.deepEqual(savedA,readFileSync(join(space.root,'result.svg')));
  assert.match(processA.stdout.toString(),/已加载:中文/);assert.match(processA.stdout.toString(),/x=8/);
 } finally {space.close();}
});

test('four specified loading errors have exact prefixes; evaluation and internal dependency failures stay activation errors',async()=>{
 const space=new PluginWorkspace();try {
  const absent=space.package('no-default','export const named=1;');
  const mismatch=space.package('wrong-manifest',command('actual'),{commands:['declared']});
  const failed=space.package('throws',`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand('temporary'));throw new Error('boom\\nsecond');}}`,{commands:['temporary']});
  const evaluation=space.package('evaluation',`throw new Error('evaluation\\nbad');export default class {activate(){}}`);
  const dependency=space.package('dependency',`import './not-there.mjs';export default class {activate(){}}`);
  const bareDependency=space.package('bare-dependency',`import 'missing-internal-dependency-eie';export default class {activate(){}}`);
  const after=space.package('after',command('after'),{commands:['after']});
  const {app,manager,repl}=runtime();
  const errors=await new ConfigAssembly(manager).load(space.config([{module:'./missing'},... [absent,mismatch,failed,evaluation,dependency,bareDependency,after].map(p=>({module:p.ref}))]));
  assert.equal(errors.length,7);assert.equal(errors[0],'error: plugin not found: ./missing');assert.equal(errors[1],'error: plugin has no default export: ./no-default');
  assert.equal(errors[2],'error: plugin manifest mismatch: wrong-manifest (declared: {"shapes":[],"commands":["declared"],"decorators":[],"attributes":[]}, registered: {"shapes":[],"commands":["actual"],"decorators":[],"attributes":[]})');
  assert.equal(errors[3],'error: plugin failed to activate: throws (boom second)');assert.equal(errors[4],'error: plugin failed to activate: evaluation (evaluation bad)');
  for(const error of errors.slice(5)){assert.match(error,/^error: plugin failed to activate: (dependency|bare-dependency) /);assert.doesNotMatch(error,/plugin not found:/);assert.doesNotMatch(error,/\n/);}
  for(const name of ['actual','temporary'])assert.equal(app.registry.command(name),undefined);assert.equal(repl.evaluate('after'),'ok');assert.equal(repl.evaluate('init'),'canvas 800x600 created');
 } finally {space.close();}
});

test('duplicate registration rolls back all four categories, preserves prior plugin, and both assemblies continue identically',async()=>{
 const space=new PluginWorkspace();try {
  const first=space.package('first',command('kept','first'),{commands:['kept']});
  const bad=space.package('duplicate',`import {MiniCommand} from ${JSON.stringify(mini)};import {FixtureProvider} from ${JSON.stringify(provider)};import {FixtureHandler} from ${JSON.stringify(handler)};import {FixtureDecorator} from ${JSON.stringify(suffix)};export default class {activate(ctx){ctx.shape(new FixtureProvider());ctx.attribute(new FixtureHandler());ctx.decorator(new FixtureDecorator(''));ctx.command(new MiniCommand('temporary'));ctx.command(new MiniCommand('kept'));}}`,{shapes:['fixture-dot'],attributes:['fixture-double'],decorators:['fixture-suffix'],commands:['temporary','kept']});
  const last=space.package('last',command('last'),{commands:['last']});
  const a=runtime(),b=runtime();const packages=[first,bad,last];
  const entries=[];for(const p of packages)entries.push(new CodePlugin(p.manifest,await definition(p.entry)));
  assert.deepEqual(new CodeAssembly(a.manager).load(entries),['error: duplicate registration: commands/kept']);
  assert.deepEqual(await new ConfigAssembly(b.manager).load(space.config(packages.map(p=>({module:p.ref})))),['error: duplicate registration: commands/kept']);
  for(const item of [a,b]){assert.equal(item.repl.evaluate('kept'),'first');assert.equal(item.repl.evaluate('last'),'ok');assert.equal(item.app.registry.command('temporary'),undefined);assert.equal(item.app.registry.shape('fixture-dot'),undefined);assert.equal(item.app.registry.attributes().length,0);assert.equal(item.app.registry.decorators().length,0);}
 } finally {space.close();}
});

test('declarations compare category/name sets, reject malformed/duplicate lists and caught conflicts without publishing',async()=>{
 const space=new PluginWorkspace();try {
  for(const [i,declared] of [{commands:['b','a']},{commands:['a','a']},{wrong:[]},{commands:'a'},{commands:['bad name']},{shapes:['a']},null].entries()) {
   const pkg=space.package('case'+i,`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand('a'));ctx.command(new MiniCommand('b'));}}`,declared);
   const {app,manager}=runtime();const errors=await new ConfigAssembly(manager).load(space.config([{module:pkg.ref}]));
   if(i===0){assert.deepEqual(errors,[]);assert.ok(app.registry.command('a'));}
   else {assert.match(errors[0]!,/^error: plugin manifest mismatch: case/);assert.equal(app.registry.command('a'),undefined);assert.equal(app.registry.command('b'),undefined);}
  }
  const empty=space.package('empty','export default class {activate(){}}',undefined,{contributes:undefined});
  assert.deepEqual(await new ConfigAssembly(runtime().manager).load(space.config([{module:empty.ref}])),[]);
 } finally {space.close();}
});

test('configuration is fully validated before import; disabled entries never resolve or evaluate',async()=>{
 const space=new PluginWorkspace();try {
  const marker=join(space.root,'evaluated');
  const plugin=space.package('sentinel',`import {writeFileSync} from 'node:fs';writeFileSync(${JSON.stringify(marker)},'bad');export default class {activate(){}}`);
  const {manager,app}=runtime();
  for(const value of [null,[],{}, {plugins:'bad'},{plugins:[{module:plugin.ref},{}]},{plugins:[{module:'x',enabled:0}]},{plugins:[{module:'x',extra:1}]},{plugins:[{module:''}]},{plugins:[{module:'x\ny'}]},{plugins:[],extra:true}]) {
   const path=join(space.root,'invalid.json');writeFileSync(path,JSON.stringify(value));assert.deepEqual(await new ConfigAssembly(manager).load(path),['error: invalid plugin config']);
  }
  const path=join(space.root,'invalid.json');for(const text of ['{','{"plugins":[{"module":"x","options":1e400}]}']){writeFileSync(path,text);assert.deepEqual(await new ConfigAssembly(manager).load(path),['error: invalid plugin config']);}
  assert.equal(existsSync(marker),false);assert.equal(app.registry.commands().length,19);
  assert.deepEqual(await new ConfigAssembly(manager).load(space.config([{module:'./missing',enabled:false},{module:plugin.ref,enabled:false}])),[]);assert.equal(existsSync(marker),false);
  assert.deepEqual(await new ConfigAssembly(manager).load(join(space.root,'absent.json')),['error: invalid plugin config']);assert.deepEqual(await new ConfigAssembly(manager).load(join(space.root,'absent.json'),true),[]);
 } finally {space.close();}
});

test('configuration directory anchors relative paths and ESM import-only package exports; order is configuration order',async()=>{
 const space=new PluginWorkspace();try {
  const first=space.package('中文 directory',`import {MiniDecorator} from ${JSON.stringify(deco)};await new Promise(r=>setTimeout(r,10));export default class {activate(ctx){ctx.decorator(new MiniDecorator('z-first',String(ctx.options.suffix)));}}`,{decorators:['z-first']});
  space.package('settings/node_modules/@fixtures/second',`import {MiniDecorator} from ${JSON.stringify(deco)};export default class {activate(ctx){ctx.decorator(new MiniDecorator('a-second',String(ctx.options.suffix)));}}`,{decorators:['a-second']},{name:'@fixtures/second',exports:{import:'./index.mjs'}});
  const exported=space.package('exports-only',command('exported'),{commands:['exported']},{main:undefined,exports:{import:'./index.mjs'}});
  const config=space.config([{module:'../中文 directory',options:{suffix:' [first]'}},{module:'@fixtures/second',options:{suffix:' [second]'}},{module:'../exports-only'}],'settings/plugins.config.json');
  const {manager,repl}=runtime();assert.deepEqual(await new ConfigAssembly(manager).load(config),[]);repl.evaluate('init');assert.equal(repl.evaluate('tree'),'svg (800x600) [first] [second]');
  assert.equal(repl.evaluate('exported'),'ok');
  for(const reference of [exported.entry,pathToFileURL(exported.entry).href])assert.deepEqual(await new ConfigAssembly(runtime().manager).load(space.config([{module:reference}],'explicit.json')),[]);
  assert.equal(process.cwd(),resolve('.'));assert.ok(first.entry);
 } finally {space.close();}
});

test('options are independent frozen JSON copies and both assemblies accept JSON scalars, arrays and default empty object',async()=>{
 const space=new PluginWorkspace();try {
  const pkg=space.package('options',`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){if(ctx.options&&typeof ctx.options==='object'&&!Object.isFrozen(ctx.options))throw new Error('not frozen');ctx.command(new MiniCommand('settings',()=>JSON.stringify(ctx.options)));}}`,{commands:['settings']});
  for(const value of [null,3,true,'中文',[1,{x:['nested']}],{nested:{items:['old']}}]){
   const a=runtime(),b=runtime();const expected=JSON.stringify(value);
   assert.deepEqual(new CodeAssembly(a.manager).load([new CodePlugin(pkg.manifest,await definition(pkg.entry),value)]),[]);
   assert.deepEqual(await new ConfigAssembly(b.manager).load(space.config([{module:pkg.ref,options:value}])),[]);
   if(value&&typeof value==='object'&&!Array.isArray(value)&&'nested'in value)value.nested.items.push('changed');
   assert.equal(a.repl.evaluate('settings'),expected);assert.equal(b.repl.evaluate('settings'),expected);
  }
  const a=runtime();assert.deepEqual(new CodeAssembly(a.manager).load([new CodePlugin(pkg.manifest,await definition(pkg.entry))]),[]);assert.equal(a.repl.evaluate('settings'),'{}');
  const frozen=FrozenOptions.copy({nested:{items:[1]}}) as {readonly nested:{readonly items:readonly number[]}};assert.ok(Object.isFrozen(frozen.nested.items));
  const cyclic:Record<string,unknown>={};cyclic.self=cyclic;for(const value of [cyclic,undefined,NaN,new Date(),()=>1])assert.throws(()=>FrozenOptions.copy(value),/JSON/);
 } finally {space.close();}
});

test('constructors, invalid defaults, async activation and delayed/caught registration faults cannot publish',async()=>{
 const space=new PluginWorkspace();try {
  const cases=[
   ['constructor',`export default class {constructor(){throw new Error('constructor fault');}activate(){}}`],
   ['invalid-default','export default {};'],
   ['promise-default',"export default Promise.reject(new Error('invalid promise default'));"],
   ['async',`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand('temporary'));return Promise.resolve().then(()=>ctx.command(new MiniCommand('late')));}}`],
   ['caught',`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand('temporary'));try{ctx.command(new MiniCommand('help'));}catch{}}}`],
  ];
  for(const [name,source]of cases){const pkg=space.package(name!,source!,{commands:['temporary']});const {manager,app}=runtime();const errors=await new ConfigAssembly(manager).load(space.config([{module:pkg.ref}]));assert.equal(errors.length,1);if(name==='caught')assert.equal(errors[0],'error: duplicate registration: commands/help');else assert.match(errors[0]!,/^error: plugin failed to activate:/);assert.equal(app.registry.command('temporary'),undefined);assert.equal(app.registry.command('late'),undefined);}
  const instance=space.package('instance',`import {MiniCommand} from ${JSON.stringify(mini)};export default new class {activate(ctx){ctx.command(new MiniCommand('instance'));}};`,{commands:['instance']});
  const {manager,repl}=runtime();assert.deepEqual(await new ConfigAssembly(manager).load(space.config([{module:instance.ref}])),[]);assert.equal(repl.evaluate('instance'),'ok');await new Promise<void>(resolve=>setImmediate(resolve));
 } finally {space.close();}
});

test('real CLI continues after configuration and loader failures; optional default config preserves final mode',()=>{
 const space=new PluginWorkspace();try {
  const input=Buffer.from('init\ncreate circle c 1 2 3\ntree\n');
  const path=space.config([{module:'./missing'}]);
  const child=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js'),'--config',path],{cwd:space.root,input});assert.equal(child.status,0);assert.equal(child.stderr.length,0);assert.match(child.stdout.toString(),/^error: plugin not found: \.\/missing\nsvg-editor/);assert.match(child.stdout.toString(),/circle#c/);
  writeFileSync(path,'{');const invalid=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js')],{cwd:space.root,input});assert.equal(invalid.status,0);assert.match(invalid.stdout.toString(),/^error: invalid plugin config\nsvg-editor/);assert.match(invalid.stdout.toString(),/circle#c/);
 } finally {space.close();}
});

test('typed code plugin uses the same manager and its retained activation context closes',()=>{
 const space=new PluginWorkspace();try {
  const pkg=space.package('typed','export default class {}',{commands:['typed-example']});const plugin=new TypedPlugin();const {app,manager,repl}=runtime();
  assert.deepEqual(new CodeAssembly(manager).load([new CodePlugin(pkg.manifest,plugin)]),[]);assert.equal(repl.evaluate('typed-example'),'typed');
  assert.throws(()=>plugin.registerLate(),/closed/);assert.equal(app.registry.command('late-typed'),undefined);
 }finally{space.close();}
});
test('each duplicate category reports the exact prescribed diagnostic and rolls back earlier current registrations',async()=>{
 const space=new PluginWorkspace();try {
  const fixture=await definition(resolve('tests/plugins/sample/index.mjs'));
  const operations=[['shapes','fixture-dot',`ctx.shape(new FixtureProvider())`],['commands','fixture-echo',`ctx.command(new MiniCommand('fixture-echo'))`],['decorators','fixture-suffix',`ctx.decorator(new FixtureDecorator(''))`],['attributes','fixture-double',`ctx.attribute(new FixtureHandler())`]];
  for(const [category,name,operation]of operations){
   const source=`import {MiniCommand} from ${JSON.stringify(mini)};import {FixtureProvider} from ${JSON.stringify(provider)};import {FixtureHandler} from ${JSON.stringify(handler)};import {FixtureDecorator} from ${JSON.stringify(suffix)};export default class {activate(ctx){ctx.command(new MiniCommand('should-rollback'));${operation};}}`;
   const pkg=space.package('collision-'+category,source,{});const {app,manager,repl}=runtime();
   assert.deepEqual(new CodeAssembly(manager).load([new CodePlugin(resolve('tests/plugins/sample/package.json'),fixture)]),[]);
   assert.deepEqual(await new ConfigAssembly(manager).load(space.config([{module:pkg.ref}])),[`error: duplicate registration: ${category}/${name}`]);assert.equal(app.registry.command('should-rollback'),undefined);assert.equal(repl.evaluate('fixture-echo kept'),'kept');
  }
 }finally{space.close();}
});

test('plugin name ownership is committed only on success; a failed name is reusable and later plugins still load',async()=>{
 const space=new PluginWorkspace();try {
  const failed=space.package('name-failed',`import {MiniCommand} from ${JSON.stringify(mini)};export default class {activate(ctx){ctx.command(new MiniCommand('recovered'));throw new Error('first failed');}}`,{commands:['recovered']},{name:'shared-name'});
  const recovered=space.package('name-recovered',command('recovered'),{commands:['recovered']},{name:'shared-name'});
  const duplicate=space.package('name-duplicate','export default class {activate(){}}',{}, {name:'shared-name'});
  const later=space.package('name-later',command('later'),{commands:['later']});const {manager,repl}=runtime();
  assert.deepEqual(await new ConfigAssembly(manager).load(space.config([failed,recovered,duplicate,later].map(p=>({module:p.ref})))),['error: plugin failed to activate: shared-name (first failed)','error: plugin failed to activate: shared-name (duplicate plugin name)']);
  assert.equal(repl.evaluate('recovered'),'ok');assert.equal(repl.evaluate('later'),'ok');
 }finally{space.close();}
});
