const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function fixture() {
 const signals=[]; const disposables=[]; const registrations=[];let stats=0;
 class Disposable { disposed=false;dispose(){this.disposed=true;} }
 class EventEmitter extends Disposable {
  listeners=[];fired=[];
  event=listener=>{this.listeners.push(listener);return new Disposable();};
  fire(value){this.fired.push(value);this.listeners.forEach(fn=>fn(value));}
 }
 const signal=()=>{const callbacks=[];const event=fn=>{callbacks.push(fn);const d=new Disposable();disposables.push(d);return d;};signals.push(()=>callbacks.forEach(fn=>fn()));return event;};
 const watcher={onDidCreate:signal(),onDidDelete:signal(),dispose(){this.disposed=true;}};
 const vscode={languages:{registerDocumentSymbolProvider:()=>new Disposable()},EventEmitter,FileType:{File:1,Directory:2},FileDecoration:class {constructor(badge,tooltip){this.badge=badge;this.tooltip=tooltip;}},
 workspace:{createFileSystemWatcher:()=>watcher,onDidCreateFiles:signal(),onDidDeleteFiles:signal(),onDidRenameFiles:signal(),fs:{stat:async()=>{stats++;return {type:1};}}},
 window:{registerFileDecorationProvider:provider=>{const disposable=new Disposable();registrations.push({provider,disposable});return disposable;},showInformationMessage:()=>Promise.resolve()},
 commands:{registerCommand:()=>new Disposable()}};
 const load=file=>{const exports={};vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../dist',file),'utf8'),{exports,require:name=>name==='vscode'?vscode:name==='saxes'?require('saxes'):load(name.replace('./','')+'.js')});return exports;};
 const Provider=load('SvgFileDecorationProvider.js').SvgFileDecorationProvider;
 return {vscode,signals,disposables,watcher,registrations,load,Provider,stats:()=>stats};
}
const uri=path=>({path});const token={isCancellationRequested:false};
test('badge is file-only, nonpropagating and suffix matching is case insensitive',async()=>{
 const f=fixture();const p=new f.Provider();const d=await p.provideFileDecoration(uri('/x.SVG'),token);
 assert.equal(d.badge,'[]');assert.equal(d.propagate,false);
 assert.equal(await p.provideFileDecoration(uri('/plain.txt'),token),undefined);assert.equal(f.stats(),1);
 for(const type of [0,2,64,66]){f.vscode.workspace.fs.stat=async()=>({type});assert.equal(await p.provideFileDecoration(uri('/directory.svg'),token),undefined);}
 f.vscode.workspace.fs.stat=async()=>({type:65});assert.equal((await p.provideFileDecoration(uri('/link.svg'),token)).badge,'[]');
});
test('missing/denied files, cancellation and late async results never escape as errors',async()=>{
 const f=fixture();const p=new f.Provider();
 f.vscode.workspace.fs.stat=async()=>{throw new Error('denied or missing');};
 assert.equal(await p.provideFileDecoration(uri('/gone.svg'),token),undefined);
 assert.equal(await p.provideFileDecoration(uri('/a.svg'),{isCancellationRequested:true}),undefined);
 let finish;f.vscode.workspace.fs.stat=()=>new Promise(resolve=>{finish=resolve;});
 const pending=p.provideFileDecoration(uri('/a.svg'),token);p.dispose();finish({type:1});assert.equal(await pending,undefined);
 const q=new f.Provider();const cancelled={isCancellationRequested:false};const next=q.provideFileDecoration(uri('/b.svg'),cancelled);cancelled.isCancellationRequested=true;finish({type:1});assert.equal(await next,undefined);
});
test('create/delete/rename invalidate decorations; disposal releases subscriptions and prevents events',()=>{
 const f=fixture();const p=new f.Provider();let events=0;p.onDidChangeFileDecorations(()=>events++);
 f.signals.forEach(signal=>signal());assert.equal(events,5);
 p.dispose();p.dispose();assert.equal(f.watcher.disposed,true);assert.ok(f.disposables.every(d=>d.disposed));
 f.signals.forEach(signal=>signal());assert.equal(events,5);
});
test('composition root registers provider once and releases host registration and provider',()=>{
 const f=fixture();const Extension=f.load('Extension.js').Extension;const context={subscriptions:[]};const extension=new Extension(context);
 assert.equal(f.registrations.length,1);assert.ok(f.registrations[0].provider);assert.equal(context.subscriptions[0],extension);
 extension.dispose();extension.dispose();assert.equal(f.registrations[0].disposable.disposed,true);assert.equal(f.watcher.disposed,true);
});
