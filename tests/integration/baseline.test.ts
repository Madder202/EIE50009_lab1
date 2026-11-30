import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
test('three frozen final sessions match raw stdout/stderr and saved SVG bytes without optional plugins',()=>{
 const baseline=resolve('doc/phase2/baseline/final');mkdirSync(resolve('.phase2-work'),{recursive:true});
 const manifest=JSON.parse(readFileSync(join(baseline,'manifest.json'),'utf8')) as {files:Record<string,{bytes:number;sha256:string}>};
 for(const [name,expected] of Object.entries(manifest.files)) {const bytes=readFileSync(join(baseline,name));assert.equal(bytes.length,expected.bytes,name);assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256,name);}
 for(const name of ['section6','section6_1a','all-commands']) {
   const cwd=mkdtempSync(resolve('.phase2-work/replay-'));
   try {
     writeFileSync(join(cwd,'other.svg'),readFileSync(join(baseline,name+'.other.svg')));
     const result=spawnSync(process.execPath,[resolve('dist/src/bootstrap/Main.js')],{cwd,input:readFileSync(join(baseline,name+'.input.txt')),maxBuffer:1024*1024});
     assert.equal(result.status,0,name);assert.deepEqual(result.stdout,readFileSync(join(baseline,name+'.stdout.log')),name+' stdout');assert.deepEqual(result.stderr,readFileSync(join(baseline,name+'.stderr.log')),name+' stderr');
     const file=name==='section6'?'demo.svg':name==='section6_1a'?'flowchart.svg':'saved.svg';assert.deepEqual(readFileSync(join(cwd,file)),readFileSync(join(baseline,name+'.'+file)),name+' SVG');
   }finally{rmSync(cwd,{recursive:true,force:true});}
 }
});
