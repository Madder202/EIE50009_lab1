import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {DirCommand,DirectoryEntry,NodeDirectoryReader} from '../dist/index.js';
class FakeReader {
 #entries;#failure;#calls=[];
 constructor(entries=[],failure=false){this.#entries=entries;this.#failure=failure;}
 read(path){this.#calls.push(path);if(this.#failure)throw new Error('private OS detail');return this.#entries;}
 calls(){return [...this.#calls];}
}
const entry=(name,kind)=>new DirectoryEntry(name,kind);
test('reader double covers exact markers, hidden/direct items, deterministic ordering, filtering and no input mutation',()=>{
 const entries=Object.freeze([entry('z','file'),entry('b','directory'),entry('.hidden','file'),entry('a','directory'),entry('link','other'),entry('A','file'),entry('.','directory'),entry('..','directory')]);
 const fake=new FakeReader(entries),command=new DirCommand(fake);assert.equal(command.requiresDocument,false);assert.equal(command.effect,'query');assert.equal(command.syntax,'dir');
 assert.throws(()=>command.prepare([{value:'x',quoted:false}]),/^Error: usage: dir$/);assert.deepEqual(fake.calls(),[]);
 const expected='[DIR]  a\n[DIR]  b\n[FILE]  .hidden\n[FILE]  A\n[FILE]  z\n[OTHER]  link';
 for(let i=0;i<3;i++)assert.equal(command.prepare([]).execute({cwd:'fixed path'}),expected);
 assert.deepEqual(fake.calls(),['fixed path','fixed path','fixed path']);assert.equal(entries[0].name,'z');
 assert.equal(new DirCommand(new FakeReader()).prepare([]).execute({cwd:'empty'}),'(empty directory)');
 assert.throws(()=>new DirCommand(new FakeReader([],true)).prepare([]).execute({cwd:'bad'}),/^Error: cannot read directory: bad$/);
});
test('actual filesystem adapter combines with command for direct children, hidden names, empty directory and read failure',()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const root=mkdtempSync(resolve('.phase2-work/dir-unit-'));
 try{mkdirSync(join(root,'folder'));writeFileSync(join(root,'folder','nested'),'hidden-by-no-recursion');writeFileSync(join(root,'.hidden'),'x');writeFileSync(join(root,'file'),'x');
 const command=new DirCommand(new NodeDirectoryReader());assert.equal(command.prepare([]).execute({cwd:root}),'[DIR]  folder\n[FILE]  .hidden\n[FILE]  file');
 assert.equal(command.prepare([]).execute({cwd:join(root,'folder')}),'[FILE]  nested');
 mkdirSync(join(root,'empty'));assert.equal(command.prepare([]).execute({cwd:join(root,'empty')}),'(empty directory)');
 assert.throws(()=>command.prepare([]).execute({cwd:join(root,'missing')}),new Error('cannot read directory: '+join(root,'missing')));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('actual directory junction is classified OTHER and never followed',()=>{
 mkdirSync(resolve('.phase2-work'),{recursive:true});const root=mkdtempSync(resolve('.phase2-work/dir-link-'));
 try{mkdirSync(join(root,'target'));writeFileSync(join(root,'target','inside'),'x');symlinkSync(join(root,'target'),join(root,'link'),'junction');
 const text=new DirCommand(new NodeDirectoryReader()).prepare([]).execute({cwd:root});assert.equal(text,'[DIR]  target\n[OTHER]  link');
 }finally{rmSync(root,{recursive:true,force:true});}
});
