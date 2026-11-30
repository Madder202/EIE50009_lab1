import { MemoryStore } from '../fixtures/MemoryStore.js';
import { BrokenCluster } from '../fixtures/BrokenCluster.js';
import { AliasedCluster } from '../fixtures/AliasedCluster.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Runtime,Repl } from '@svgframe/host';
import { ExtensionRegistry,EditCommand } from '@svgframe/core';
import type { RegistrationContext,AttributeEditContext,CommandContext,SvgDocument,Shape,DocumentEvent } from '@svgframe/core';
import { SampleCommand } from '../fixtures/SampleCommand.js';
import { SampleHandler } from '../fixtures/SampleHandler.js';
import { SampleProvider } from '../fixtures/SampleProvider.js';
import { SampleDecorator } from '../fixtures/SampleDecorator.js';
import { GuardedCluster } from '../fixtures/GuardedCluster.js';
const setup=(activate?:(context:RegistrationContext)=>void)=>{
 const runtime=new Runtime(undefined,'fixed-cwd'),repl=new Repl(runtime.dispatcher,runtime.session);
 if(activate)runtime.registry.stage(activate);
 const run=(line:string)=>{const result=repl.evaluate(line)!;assert.doesNotMatch(result,/^error:/,line);return result;};
 const state=()=>JSON.stringify([runtime.session.document().width,runtime.session.document().height,runtime.session.document().tree()]);
 return {runtime,repl,run,state};
};
const provider=()=>new SampleProvider('fixture-cluster',(id,_args,context)=>{
 const cluster=new GuardedCluster(id);cluster.insertOwned(context.create('circle',id+'-a',['1','2','3']));cluster.insertOwned(context.create('circle',id+'-b',['4','5','6']));return cluster;
},request=>{const cluster=new GuardedCluster(request.id);request.children.forEach(child=>cluster.insertOwned(child));return cluster;});
const source=(inner:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">${inner}</svg>`;
test('registration publishes four sets atomically; duplicate, invalid and delayed registration fail',()=>{
 const registry=new ExtensionRegistry();let retained:RegistrationContext|undefined;
 registry.stage(ctx=>{retained=ctx;ctx.decorator(new SampleDecorator('first',()=>undefined));});
 assert.throws(()=>retained!.decorator(new SampleDecorator('late',()=>undefined)),/closed/);
 assert.throws(()=>registry.stage(ctx=>{ctx.shape(provider());ctx.command(new SampleCommand('sample','query',()=>({execute:()=>''})));ctx.attribute(new SampleHandler('attr',()=>true,()=>{}));ctx.decorator(new SampleDecorator('first',()=>''));}),/duplicate/);
 assert.equal(registry.shape('fixture-cluster'),undefined);assert.equal(registry.commands().length,0);assert.equal(registry.attributes().length,0);assert.equal(registry.decorators().length,1);
 assert.throws(()=>registry.stage(ctx=>ctx.command({name:'bad'} as never)),/metadata/);
 assert.throws(()=>registry.stage(ctx=>ctx.shape({name:'bad',syntax:'bad'} as never)),/contract/);
 assert.throws(()=>registry.stage(ctx=>{ctx.shape(provider());throw new Error('activation fault');}),/activation fault/);
 assert.throws(()=>registry.stage(ctx=>{ctx.shape(provider());return Promise.resolve() as unknown as void;}),/synchronous/);assert.equal(registry.shape('fixture-cluster'),undefined);
 registry.stage(ctx=>ctx.shape(provider()));assert.ok(registry.shape('fixture-cluster'));
});
test('registered commands drive dispatch, parameters, help and effect capabilities; retained contexts close',()=>{
 let retained:CommandContext|undefined;
 const {repl,run,runtime,state}=setup(ctx=>{
  ctx.command(new SampleCommand('echo','query',tokens=>{if(tokens.length!==1)throw new Error('usage: echo value');return {execute:context=>{retained=context;return context.cwd+':'+tokens[0]!.value;}};}));
  ctx.command(new SampleCommand('forbidden','query',()=>({execute:context=>{context.initialize(1,1);return 'bad';}})));
 });
 assert.equal(run('echo "中文"'),'fixed-cwd:中文');assert.match(run('help'),/echo \[sample\]/);assert.match(repl.evaluate('echo')!,/usage: echo/);
 assert.throws(()=>retained!.document(),/closed/);assert.match(repl.evaluate('forbidden')!,/does not permit/);
 run('init');run('create circle c 1 2 3');run('move c 1 1');run('undo');const before=state();
 assert.match(repl.evaluate('forbidden')!,/^error:/);assert.equal(state(),before);run('redo');assert.equal(runtime.session.document().describe('c').attributes.cx,'2');
 for(const name of ['stats','dir'])assert.equal(repl.evaluate(name),'error: unknown command: '+name);
});
test('attribute routing supports multi-part undo, default whitelist, ambiguity and exception rollback',()=>{
 let retained:AttributeEditContext|undefined;
 const {runtime,repl,run,state}=setup(ctx=>{
  ctx.attribute(new SampleHandler('pair',(_shape,attr)=>attr==='pair',(id,_attr,value,context)=>{retained=context;assert.equal(context.describe(id).id,id);context.setDefaultAttribute('a','fill',value);context.setDefaultAttribute('b','fill',value);if(value==='fault')throw new Error('partial failure');}));
 });
 run('init');run('create circle a 1 2 3');run('create circle b 4 5 6');const before=state();
 run('set a pair red');const after=state();assert.equal(runtime.session.document().describe('b').attributes.fill,'red');run('undo');assert.equal(state(),before);run('redo');assert.equal(state(),after);run('undo');
 assert.match(repl.evaluate('set a pair fault')!,/partial failure/);assert.equal(state(),before);run('redo');assert.equal(state(),after);
 assert.throws(()=>retained!.setDefaultAttribute('a','fill','blue'),/closed/);
 run('set a fill blue');assert.match(repl.evaluate('set a label nope')!,/unknown attribute/);
 runtime.registry.stage(ctx=>ctx.attribute(new SampleHandler('conflict',(_shape,attr)=>attr==='pair',()=>{throw new Error('must not execute');})));
 const unchanged=state();assert.match(repl.evaluate('set a pair green')!,/ambiguous/);assert.equal(state(),unchanged);
});
test('attribute predicate sees frozen views and faults never fall back or change redo',()=>{
 const {runtime,repl,run,state}=setup(ctx=>ctx.attribute(new SampleHandler('fault',(shape,attr)=>{assert.ok(Object.isFrozen(shape));assert.ok(Object.isFrozen(shape.attributes));if(attr==='fill')throw new Error('predicate failure');return false;},()=>{throw new Error('unexpected');})));
 run('init');run('create circle a 1 2 3');run('move a 1 2');run('undo');const before=state();
 assert.match(repl.evaluate('set a fill red')!,/predicate failure/);assert.equal(state(),before);run('redo');assert.equal(runtime.session.document().describe('a').attributes.cx,'2');
 runtime.registry.stage(ctx=>ctx.attribute(new SampleHandler('invalid',()=>('yes' as unknown as boolean),()=>{})));
 assert.match(repl.evaluate('set a r 4')!,/invalid attribute handler result/);
});
test('provider create/read, metadata and polymorphic clone protect composite structure generically',()=>{
 const {runtime,repl,run,state}=setup(ctx=>ctx.shape(provider()));run('init');run('create g outer');run('create fixture-cluster n in outer');run('create circle spare 1 2 3 in outer');
 const initial=state();assert.equal(runtime.session.document().describe('n').kind,'fixture-cluster');
 for(const command of ['delete n-a','addto outer n-a','group joined n-a n-b','ungroup n','back n-b','create circle extra 1 2 3 in n']){assert.match(repl.evaluate(command)!,/^error:/,command);assert.equal(state(),initial,command);}
 run('move n 10 20');assert.equal(runtime.session.document().describe('n-a').attributes.cx,'11');run('undo');assert.equal(state(),initial);run('redo');run('undo');
 const xml=runtime.codec.encode(runtime.session.document());assert.match(xml,/data-kind="fixture-cluster"/);assert.deepEqual(runtime.codec.decode(xml).document.tree(),runtime.session.document().tree());
 assert.throws(()=>runtime.codec.decode(source('<g id="n" data-kind="fixture-cluster"><circle id="n-a" r="1"/></g>')),/cluster requires/);
 run('delete n');assert.equal(runtime.session.document().has('n-a'),false);run('undo');assert.equal(state(),initial);run('delete outer');run('undo');assert.equal(state(),initial);
 assert.match(repl.evaluate('create circle n-a 1 2 3')!,/id already exists/);assert.equal(state(),initial);
});
test('unknown composite metadata downgrades to g, preserves marker and reserves automatic IDs',()=>{
 const {runtime}=setup();
 const decoded=runtime.codec.decode(source('<g id="n" data-kind="absent"><circle r="2"/><circle id="circle1" r="3"/></g>'));
 assert.equal(decoded.warnings.length,2);assert.match(decoded.warnings.join('\n'),/downgraded/);assert.equal(decoded.document.describe('n').kind,'absent');
 assert.equal(decoded.document.describe('n').children[0]!.id,'circle2');
 const xml=runtime.codec.encode(decoded.document);assert.match(xml,/data-kind="absent"/);assert.deepEqual(runtime.codec.decode(xml).document.tree(),decoded.document.tree());
 assert.throws(()=>runtime.codec.decode(source('<path id="p"/>')),/unknown shape type/);
 assert.throws(()=>runtime.codec.decode(source('<g id="bad" data-kind="circle"/>')),/invalid restored SVG tag/);
 assert.throws(()=>runtime.codec.decode(source('<g id="n" data-kind="absent"><circle id="x"/><circle id="x"/></g>')),/id already exists/);
});
test('provider contract rejects wrong result, id and clone; no document or history is published',()=>{
 const {runtime,repl,run,state}=setup(ctx=>{
   ctx.shape(new SampleProvider('invalid',()=>({} as Shape),()=>({} as Shape)));
   for(const [type,build] of [['broken', (id:string)=>new BrokenCluster(id)],['alias',(id:string)=>new AliasedCluster(id)]] as const)ctx.shape(new SampleProvider(type,(id,_args,context)=>{const shape=build(id);shape.insertOwned(context.create('circle',id+'-a',['1','2','3']));shape.insertOwned(context.create('circle',id+'-b',['1','2','3']));return shape;},()=>({} as Shape)));
   ctx.shape(new SampleProvider('wrong',(id,_args,context)=>context.create('circle',id+'wrong',['1','2','3']),()=>({} as Shape)));
 });
 run('init');run('create circle c 1 2 3');run('move c 1 1');run('undo');const before=state();
 for(const type of ['invalid','wrong','broken','alias']){assert.match(repl.evaluate('create '+type+' x')!,/invalid shape (provider result|clone)/);assert.equal(state(),before);}
 run('redo');assert.equal(runtime.session.document().describe('c').attributes.cx,'2');
});
test('tree chain decorates root and elements in registration order, defaults unchanged; query faults buffer output',()=>{
 const {runtime,repl,run,state}=setup(ctx=>{
  ctx.decorator(new SampleDecorator('one',(line,doc)=>{assert.ok(Object.isFrozen(line));assert.ok(Object.isFrozen(doc.nodes));return line.root?' [root]':' [one]';}));
  ctx.decorator(new SampleDecorator('two',()=> ' [two]'));
 });
 run('init');run('create g outer');run('create circle c 1 2 3 in outer');
 const tree=run('tree');assert.match(tree,/^svg \(800x600\) \[root\] \[two\]/);assert.match(tree,/circle#c.*\[one\] \[two\]/);
 const before=state();runtime.registry.stage(ctx=>ctx.decorator(new SampleDecorator('fault',line=>{if(line.node?.id==='c')throw new Error('broken');return undefined;})));
 const error=repl.evaluate('tree')!;assert.equal(error,'error: tree decorator failed: fault (broken)');assert.equal(state(),before);
 runtime.registry.disableDecorator('fault');runtime.registry.stage(ctx=>ctx.decorator(new SampleDecorator('newline',()=> '\ninvalid')));assert.match(repl.evaluate('tree')!,/^error: invalid tree decoration/);
});
test('lifecycle sends frozen success events only, canvas query stays quiet and observer faults are isolated',()=>{
 const events:DocumentEvent[]=[];let brokenCalls=0;
 const {repl,run,runtime}=setup(ctx=>{
  ctx.decorator(new SampleDecorator('record',()=>undefined,event=>{assert.ok(Object.isFrozen(event));assert.ok(Object.isFrozen(event.after));events.push(event);}));
  ctx.decorator(new SampleDecorator('broken',()=>undefined,()=>{brokenCalls++;throw new Error('observer fault');}));
 });
 assert.match(run('init'),/error: document observer failed: broken/);assert.equal(events[0]!.before,null);run('canvas');assert.equal(events.length,1);
 run('create circle c 1 2 3');run('move c 2 3');run('undo');run('redo');run('canvas 100 100');
 assert.match(repl.evaluate('scale c 0')!,/^error:/);assert.deepEqual(events.map(e=>e.type),['init','edit','edit','undo','redo','canvas']);assert.deepEqual(events.map(e=>e.sequence),[1,2,3,4,5,6]);assert.equal(brokenCalls,1);assert.equal(runtime.registry.decorators().length,1);
});
test('a command throwing after a successful edit rolls back document, both stacks and deferred events',()=>{
 const events:DocumentEvent[]=[];
 const {runtime,repl,run,state}=setup(ctx=>{
  ctx.decorator(new SampleDecorator('record',()=>undefined,event=>{events.push(event);}));
  ctx.command(new SampleCommand('late-failure','edit',()=>({execute:context=>{context.executeEdit({apply:(document:SvgDocument)=>{document.move('c',50,50);return 'moved';}} as EditCommand);throw new Error('late failure');}}),true));
  ctx.command(new SampleCommand('bad-result','edit',()=>({execute:context=>{context.executeEdit({apply:(document:SvgDocument)=>{document.move('c',20,20);return 'moved';}} as EditCommand);return undefined as unknown as string;}}),true));
 });
 run('init');run('create circle c 1 2 3');run('move c 1 2');run('undo');const before=state(),count=events.length;
 for(const command of ['late-failure','bad-result']){assert.match(repl.evaluate(command)!,/^error:/);assert.equal(state(),before);assert.equal(events.length,count);}
 run('redo');assert.equal(runtime.session.document().describe('c').attributes.cx,'2');run('undo');run('undo');assert.equal(runtime.session.document().size,0);
});

test('read/save lifecycle follows successful IO only and preserves barriers after failed IO',()=>{
 const store=new MemoryStore(),events:DocumentEvent[]=[];
 const runtime=new Runtime(store,'.');runtime.registry.stage(ctx=>ctx.decorator(new SampleDecorator('record',()=>undefined,event=>{events.push(event);})));
 const repl=new Repl(runtime.dispatcher,runtime.session);
 const run=(line:string)=>{const text=repl.evaluate(line)!;assert.doesNotMatch(text,/^error:/);return text;};
 run('init');run('create circle c 1 2 3');run('save file.svg');run('move c 1 2');run('read file.svg');
 assert.deepEqual(events.map(e=>e.type),['init','edit','save','edit','read']);assert.equal(events[2]!.before!.nodes[0]!.attributes.cx,'1');assert.deepEqual(events[2]!.before,events[2]!.after);
 const before=runtime.codec.encode(runtime.session.document());store.failWrites();assert.match(repl.evaluate('save file.svg')!,/write fault/);assert.match(repl.evaluate('read missing.svg')!,/missing file/);assert.equal(events.length,5);assert.equal(runtime.codec.encode(runtime.session.document()),before);assert.match(repl.evaluate('undo')!,/^error:/);
 run('move c 3 4');run('undo');const count=events.length;assert.match(repl.evaluate('save file.svg')!,/write fault/);assert.equal(events.length,count);run('redo');assert.equal(runtime.session.document().describe('c').attributes.cx,'4');
});

test('caught registration errors poison the transaction, nesting is rejected and prior entries survive',()=>{
 const registry=new ExtensionRegistry();registry.stage(ctx=>ctx.shape(provider()));
 assert.throws(()=>registry.stage(ctx=>{ctx.command(new SampleCommand('temporary','query',()=>({execute:()=>''})));try{ctx.shape(provider());}catch{};}),/failed registration/);
 assert.equal(registry.command('temporary'),undefined);assert.ok(registry.shape('fixture-cluster'));
 assert.throws(()=>registry.stage(()=>registry.stage(()=>{})),/nested/);
 registry.stage(ctx=>ctx.command(new SampleCommand('later','query',()=>({execute:()=>''}))));assert.ok(registry.command('later'));
});
test('async contract violations are rejected with rollback and never leak unhandled rejections',async()=>{
 const registry=new ExtensionRegistry();assert.throws(()=>registry.stage(()=>Promise.reject(new Error('async activation')) as unknown as void),/synchronous/);
 const {runtime,repl,run,state}=setup(ctx=>{
   ctx.command(new SampleCommand('async-command','query',()=>({execute:()=>Promise.reject(new Error('async command')) as unknown as string})));
   ctx.attribute(new SampleHandler('async-attr',(_shape,attr)=>attr==='sample',()=>Promise.reject(new Error('async attribute')) as unknown as void));
 });
 run('init');run('create circle c 1 2 3');const before=state();assert.match(repl.evaluate('async-command')!,/invalid command result/);assert.match(repl.evaluate('set c sample x')!,/return void/);assert.equal(state(),before);
 runtime.registry.stage(ctx=>ctx.decorator(new SampleDecorator('async-decoration',()=>Promise.reject(new Error('async suffix')) as unknown as string)));
 assert.match(repl.evaluate('tree')!,/invalid tree decoration/);runtime.registry.disableDecorator('async-decoration');
 runtime.registry.stage(ctx=>ctx.decorator(new SampleDecorator('async-observer',()=>undefined,()=>Promise.reject(new Error('async observer')) as unknown as void)));
 assert.match(run('move c 1 2'),/observer must return void/);assert.equal(runtime.session.document().describe('c').attributes.cx,'2');await new Promise<void>(resolve=>setImmediate(resolve));
});
