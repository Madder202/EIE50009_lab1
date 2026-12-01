import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import DirPlugin,{DirectoryEntry} from '@svgframe/plugin-dir';
import {Runtime,Repl,PluginManager,CodeAssembly,CodePlugin,ConfigAssembly} from '@svgframe/host';
import {SampleDecorator} from '../fixtures/SampleDecorator.js';
const manifest=resolve('plugins/dir/package.json');
class ControlledReader {
 #failed=false;
 fail():void{this.#failed=true;}
 read(_path:string){if(this.#failed)throw new Error('denied');return [new DirectoryEntry('file','file')];}
}
test('dir works without document, owns help/parameters, and preserves content, observer/dirty probe, cwd and both stacks on success/failure',()=>{
 const reader=new ControlledReader(),app=new Runtime(undefined,'fixed-cwd'),manager=new PluginManager(app.registry),repl=new Repl(app.dispatcher,app.session);
 assert.deepEqual(new CodeAssembly(manager).load([new CodePlugin(manifest,new DirPlugin(reader))]),[]);assert.equal(repl.evaluate('dir'),'[FILE]  file');assert.match(repl.evaluate('help')!,/^  dir$/m);assert.equal(repl.evaluate('dir x'),'error: usage: dir');
 let events=0;app.registry.stage(ctx=>ctx.decorator(new SampleDecorator('dirty-probe',()=>String(events),()=>{events++;})));
 for(const line of ['init','create circle c 1 2 3','move c 2 3','undo'])assert.doesNotMatch(repl.evaluate(line)!,/^error:/);
 const before=app.codec.encode(app.session.document()),tree=repl.evaluate('tree'),count=events,cwd=process.cwd();
 assert.equal(repl.evaluate('dir'),'[FILE]  file');reader.fail();assert.equal(repl.evaluate('dir'),'error: cannot read directory: fixed-cwd');assert.equal(repl.evaluate('dir x'),'error: usage: dir');
 assert.equal(events,count);assert.equal(repl.evaluate('tree'),tree);assert.equal(app.codec.encode(app.session.document()),before);assert.equal(process.cwd(),cwd);
 assert.doesNotMatch(repl.evaluate('redo')!,/^error:/);repl.evaluate('dir');assert.doesNotMatch(repl.evaluate('undo')!,/^error:/);assert.equal(app.codec.encode(app.session.document()),before);repl.evaluate('dir');repl.evaluate('undo');assert.equal(app.session.document().size,0);
 repl.evaluate('init');repl.evaluate('dir');assert.match(repl.evaluate('undo')!,/not allowed/);
});
test('dir and stats can be enabled independently with help reflecting actual registrations',async()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const root=mkdtempSync(resolve('.phase2-work/dir-toggle-'));
 try{for(const enabled of [true,false]){
  const config=join(root,'config.json');writeFileSync(config,JSON.stringify({plugins:[{module:resolve('plugins/stats'),enabled:false},{module:resolve('plugins/dir'),enabled}]}));
  const app=new Runtime(undefined,root),repl=new Repl(app.dispatcher,app.session);assert.deepEqual(await new ConfigAssembly(new PluginManager(app.registry)).load(config),[]);
  assert.equal(repl.evaluate('stats'),'error: unknown command: stats');assert.equal(/^  dir$/m.test(repl.evaluate('help')!),enabled);if(!enabled)assert.equal(repl.evaluate('dir'),'error: unknown command: dir');else assert.equal(repl.evaluate('dir'),'[FILE]  config.json');
 }}finally{rmSync(root,{recursive:true,force:true});}
});
test('actual A/B processes share fixed cwd and identical output; read/save elsewhere never rebind cwd and logs remain outside',()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const root=mkdtempSync(resolve('.phase2-work/dir-ab-')),cwd=join(root,'cwd'),outside=join(root,'outside');mkdirSync(cwd);mkdirSync(outside);
 try{
  mkdirSync(join(cwd,'docs'));writeFileSync(join(cwd,'docs','nested'),'not listed');writeFileSync(join(cwd,'.hidden'),'hidden');writeFileSync(join(cwd,'z.txt'),'z');
  const svg=join(outside,'input.svg'),saved=join(outside,'saved.svg');writeFileSync(svg,'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><circle id="c" cx="1" cy="2" r="3"/></svg>');writeFileSync(saved,'preexisting output');
  const config=join(outside,'config.json');writeFileSync(config,JSON.stringify({plugins:[{module:resolve('plugins/stats')},{module:resolve('plugins/dir')}]}));
  const input=Buffer.from(['dir','help',`read "${svg}"`,'dir','move c 1 2','undo','dir','redo',`save "${saved}"`,'dir','dir bad','stats',''].join('\n'));
  const before=readdirSync(cwd);const a=spawnSync(process.execPath,[resolve('examples/plugins/dir-code.mjs')],{cwd,input});
  const b=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js'),'--config',config],{cwd,input});
  assert.equal(a.status,0);assert.equal(b.status,0);assert.equal(a.stderr.length,0);assert.deepEqual(a.stdout,b.stdout);assert.deepEqual(a.stderr,b.stderr);assert.deepEqual(readdirSync(cwd),before);
  const text=a.stdout.toString();assert.equal((text.match(/\[DIR\]  docs\n\[FILE\]  .hidden\n\[FILE\]  z.txt/g)??[]).length,4);assert.doesNotMatch(text,/nested|config.json/);
  const evidence=resolve('doc/phase2/verification/dir');mkdirSync(evidence,{recursive:true});for(const [name,data]of Object.entries({'input.txt':input,'code.stdout.log':a.stdout,'config.stdout.log':b.stdout,'code.stderr.log':a.stderr,'config.stderr.log':b.stderr}))writeFileSync(join(evidence,name),data);
 }finally{rmSync(root,{recursive:true,force:true});}
});
