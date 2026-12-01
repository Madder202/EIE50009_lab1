import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import StatsPlugin from '@svgframe/plugin-stats';
import {Runtime,Repl,PluginManager,CodeAssembly,ConfigAssembly,CodePlugin} from '@svgframe/host';
import {SampleDecorator} from '../fixtures/SampleDecorator.js';
const setup=()=>{const app=new Runtime();return {app,manager:new PluginManager(app.registry),repl:new Repl(app.dispatcher,app.session)};};
const manifest=resolve('plugins/stats/package.json');
test('stats toggles independently, supplies help, requires a document and rejects arguments',async()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const cwd=mkdtempSync(resolve('.phase2-work/stats-'));
 try {
  const enabled=setup();assert.deepEqual(new CodeAssembly(enabled.manager).load([new CodePlugin(manifest,StatsPlugin)]),[]);
  assert.match(enabled.repl.evaluate('help')!,/^  stats$/m);assert.match(enabled.repl.evaluate('stats')!,/^error: no document/);assert.equal(enabled.repl.evaluate('stats extra'),'error: usage: stats');
  enabled.repl.evaluate('init');assert.equal(enabled.repl.evaluate('stats'),'(total 0, containers 0)');assert.match(enabled.repl.evaluate('undo')!,/not allowed/);
  const config=join(cwd,'plugins.config.json');writeFileSync(config,JSON.stringify({plugins:[{module:resolve('plugins/stats'),enabled:false}]}));
  const disabled=setup();assert.deepEqual(await new ConfigAssembly(disabled.manager).load(config),[]);assert.doesNotMatch(disabled.repl.evaluate('help')!,/^  stats$/m);assert.equal(disabled.repl.evaluate('stats'),'error: unknown command: stats');
 }finally{rmSync(cwd,{recursive:true,force:true});}
});
test('stats preserves complete document, lifecycle/dirty observer and both history branches on success and failure',()=>{
 const {app,manager,repl}=setup();new CodeAssembly(manager).load([new CodePlugin(manifest,StatsPlugin)]);
 let events=0;app.registry.stage(ctx=>ctx.decorator(new SampleDecorator('dirty-probe',()=> ' events='+events,()=>{events++;})));
 for(const line of ['init','create g outer','create text t 1 2 "中文" in outer','create g inner in outer','create rect r 1 2 3 4 in inner','create circle c 2 3 4 in inner','create text t2 3 4 "x"','move outer 2 3','undo'])assert.doesNotMatch(repl.evaluate(line)!,/^error:/);
 const before=app.codec.encode(app.session.document()),tree=repl.evaluate('tree'),count=events;
 assert.equal(repl.evaluate('stats'),'text: 2  rect: 1  circle: 1  (total 4, containers 2)');assert.equal(repl.evaluate('stats extra'),'error: usage: stats');assert.equal(events,count);assert.equal(repl.evaluate('tree'),tree);assert.equal(app.codec.encode(app.session.document()),before);
 assert.doesNotMatch(repl.evaluate('redo')!,/^error:/);const after=app.codec.encode(app.session.document());assert.notEqual(after,before);
 repl.evaluate('stats');repl.evaluate('undo');assert.equal(app.codec.encode(app.session.document()),before);repl.evaluate('stats');repl.evaluate('undo');assert.equal(app.session.document().has('t2'),false);
});
test('same stats implementation produces identical actual CLI output via code and config assembly',()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const cwd=mkdtempSync(resolve('.phase2-work/stats-ab-'));
 try{
  const config=join(cwd,'plugins.config.json');writeFileSync(config,JSON.stringify({plugins:[{module:resolve('plugins/stats')}]}));
  const input=Buffer.from('help\nstats\ninit\nstats\ncreate g outer\ncreate text t 1 2 "中文" in outer\ncreate rect r 1 2 3 4 in outer\nstats\nmove outer 1 2\nundo\nstats\nredo\nstats extra\nstats\nsave saved.svg\n');
  const a=spawnSync(process.execPath,[resolve('examples/plugins/stats-code.mjs')],{cwd,input});const svg=readFileSync(join(cwd,'saved.svg'));
  const b=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js'),'--config',config],{cwd,input});
  assert.equal(a.status,0);assert.equal(b.status,0);assert.equal(a.stderr.length,0);assert.deepEqual(a.stdout,b.stdout);assert.deepEqual(a.stderr,b.stderr);assert.deepEqual(svg,readFileSync(join(cwd,'saved.svg')));
  const evidence=resolve('doc/phase2/verification/stats');mkdirSync(evidence,{recursive:true});writeFileSync(join(evidence,'input.txt'),input);writeFileSync(join(evidence,'code.stdout.log'),a.stdout);writeFileSync(join(evidence,'config.stdout.log'),b.stdout);writeFileSync(join(evidence,'code.stderr.log'),a.stderr);writeFileSync(join(evidence,'config.stderr.log'),b.stderr);
 }finally{rmSync(cwd,{recursive:true,force:true});}
});
