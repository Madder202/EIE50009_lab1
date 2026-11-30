import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),out=resolve(root,process.argv[2]??'doc/phase2/verification/stage3/assembly');
if(!out.startsWith(root+'\\')&&!out.startsWith(root+'/'))throw new Error('output must remain inside project');
mkdirSync(out,{recursive:true});mkdirSync(resolve(root,'.phase2-work'),{recursive:true});
const cwd=mkdtempSync(resolve(root,'.phase2-work/assembly-'));
const input=Buffer.from(['fixture-echo "中文会话"','init 320 240','create g group','create fixture-dot point 1.5 in group','set point double-x 4','tree','undo','tree','redo','save result.svg','read result.svg','tree','help',''].join('\n'));
const config=Buffer.from(JSON.stringify({plugins:[{module:'../../tests/plugins/sample',options:{prefix:'已加载:',suffix:' [fixture]'}}]},null,2)+'\n');
writeFileSync(join(cwd,'plugins.config.json'),config);
writeFileSync(join(out,'assembly-input.txt'),input);writeFileSync(join(out,'assembly-config.json'),config);
const runs={};
for(const [label,entry,args] of [['A','tests/plugins/code-entry.mjs',[]],['B','dist/src/bootstrap/Main.js',['--config',join(cwd,'plugins.config.json')]]]){
 const result=spawnSync(process.execPath,[resolve(root,entry),...args],{cwd,input,env:{...process.env,NO_COLOR:'1',FORCE_COLOR:'0'}});
 if(result.status!==0||result.stderr.length)throw new Error('assembly '+label+' failed: '+result.stderr.toString());
 const svg=readFileSync(join(cwd,'result.svg'));runs[label]={stdout:result.stdout,stderr:result.stderr,svg};
 for(const [type,bytes]of Object.entries(runs[label]))writeFileSync(join(out,`assembly-${label}.${type==='svg'?'svg':type+'.log'}`),bytes);
}
for(const type of ['stdout','stderr','svg'])if(!runs.A[type].equals(runs.B[type]))throw new Error(type+' differs');
const names=['assembly-input.txt','assembly-config.json',...['A','B'].flatMap(label=>['stdout.log','stderr.log','svg'].map(type=>`assembly-${label}.${type}`))];
const metadata={source:'two actual Node CLI processes; same cwd, input, plugin package, options and registration order',equal:['stdout','stderr','svg'],normalization:'none; raw Buffer comparison',files:Object.fromEntries(names.map(name=>{const bytes=readFileSync(join(out,name));return [name,{bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}];}))};
writeFileSync(join(out,'manifest.json'),JSON.stringify(metadata,null,2)+'\n');
console.log('A/B raw stdout, stderr and SVG bytes identical; evidence saved to '+out);
