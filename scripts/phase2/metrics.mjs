import { execFileSync } from 'node:child_process';
import { readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=data=>createHash('sha256').update(data).digest('hex');
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:64*1024*1024});
export function lineCounts(source) {
 const lines=source.split(/\r\n|\n|\r/);if(lines.at(-1)==='')lines.pop();
 return {physical:lines.length,nonempty:lines.filter(line=>line.trim()).length};
}
export function functions(source,path='fixture.ts') {
 const ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true),result=[];
 const isFunction=node=>ts.isFunctionLike(node)&&node.body!==undefined;
 const logical=new Set([ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken,ts.SyntaxKind.AmpersandAmpersandEqualsToken,ts.SyntaxKind.BarBarEqualsToken,ts.SyntaxKind.QuestionQuestionEqualsToken]);
 const branch=node=>ts.isIfStatement(node)||ts.isForStatement(node)||ts.isForInStatement(node)||ts.isForOfStatement(node)||ts.isWhileStatement(node)||ts.isDoStatement(node)||ts.isCatchClause(node)||ts.isCaseClause(node)||ts.isConditionalExpression(node)||(ts.isBinaryExpression(node)&&logical.has(node.operatorToken.kind));
 const visit=node=>{
   if(isFunction(node)) {
     let complexity=1;
     const count=child=>{if(isFunction(child))return;if(branch(child))complexity++;ts.forEachChild(child,count);};
     // Includes parameter initializers, but never a nested function's body.
     ts.forEachChild(node,count);
     const position=ast.getLineAndCharacterOfPosition(node.getStart(ast));
     result.push({name:node.name?.getText(ast)??(ts.isConstructorDeclaration(node)?'constructor':'<anonymous>'),line:position.line+1,column:position.character+1,complexity});
   }
   ts.forEachChild(node,visit);
 };
 visit(ast);return result;
}
export function classify(path) {
 if(/^docs?\//.test(path))return {category:'excluded',reason:'documentation, evidence or prior metrics'};
 if(path.startsWith('vscode-extension/examples/'))return {category:'excluded',reason:'VSCode demonstration fixture, not extension production'};
 if(/\.d\.(ts|mts|cts)$/.test(path))return {category:'excluded',reason:'declaration only'};
 if(/(^|\/)(tests?|scripts|node_modules|dist|coverage|\.vscode-test)\//.test(path))return {category:'excluded',reason:'test, tooling, dependency or generated file'};
 if(/^examples\/plugins\/[^/]+-code\.mjs$/.test(path))return {category:'assembly',reason:'executable ESM plugin composition root'};
 if(/^vscode-extension\/src\/.*\.(ts|mts|cts)$/.test(path))return {category:'vscode',reason:'VSCode production, separate from CLI'};
 if(!/\.(ts|mts|cts)$/.test(path))return {category:'excluded',reason:'documentation, metadata, evidence or other non-TypeScript'};
 if(path.startsWith('packages/core/src/'))return {category:'core',reason:'generic CLI kernel'};
 if(path.startsWith('packages/host/src/'))return {category:'assembly',reason:'host and composition'};
 if(path.startsWith('packages/builtins/src/')||/^plugins\/[^/]+\/src\//.test(path))return {category:'plugins',reason:'registered implementation'};
 if(path.startsWith('src/')) {
  if(path.startsWith('src/bootstrap/')||path==='src/infrastructure/NodeDocumentStore.ts')return {category:'assembly',reason:'Phase 1 host/composition'};
  if(/^src\/application\/commands\//.test(path)&&!/(^|\/)(Command|EditCommand)\.ts$/.test(path))return {category:'plugins',reason:'Phase 1 concrete command'};
  if(/^src\/domain\/model\/(Rectangle|Circle|Ellipse|Line|TextShape|Group)\.ts$/.test(path)||/^src\/domain\/factory\/(Rectangle|Circle|Ellipse|Line|Text|Group)Definition\.ts$/.test(path))return {category:'plugins',reason:'Phase 1 concrete shape/provider'};
  return {category:'core',reason:'Phase 1 generic kernel; Dispatcher/Factory still contain hardcoded assembly debt'};
 }
 throw new Error('unclassified TypeScript production path: '+path);
}
function snapshot(commit,responsibilities) {
 const paths=git('ls-tree','-r','-z','--name-only',commit).toString('utf8').split('\0').filter(Boolean);
 const tracked=[],complexity=[],loc=Object.fromEntries(['core','assembly','plugins','vscode'].map(category=>[category,{files:0,physical:0,nonempty:0,functions:0,complexity:0,max:0}]));
 for(const path of paths) {
  const classification=classify(path),entry={path,...classification};tracked.push(entry);
  if(classification.category==='excluded')continue;
  if(!responsibilities[path])throw new Error('missing reviewed responsibility: '+path);
  const buffer=git('show',commit+':'+path),source=buffer.toString('utf8'),counts=lineCounts(source),details=functions(source,path);
  Object.assign(entry,{responsibility:responsibilities[path],sha256:hash(buffer),bytes:buffer.length,...counts});
  const total=loc[classification.category];total.files++;total.physical+=counts.physical;total.nonempty+=counts.nonempty;total.functions+=details.length;
  const cc=details.reduce((sum,fn)=>sum+fn.complexity,0),max=Math.max(0,...details.map(fn=>fn.complexity));total.complexity+=cc;total.max=Math.max(total.max,max);
  complexity.push({path,category:classification.category,total:cc,max,functions:details});
 }
 if(!loc.core.files||!loc.plugins.files)throw new Error('no matching CLI production range');
 return {commit,tracked,loc,complexity,productionHash:hash(JSON.stringify(tracked.filter(f=>f.sha256).map(f=>[f.path,f.sha256])))};
}
export function generate(base,target,out) {
 // Only committed trees; dirty working files cannot change measured sources.
 const baseCommit=git('rev-parse','--verify',base+'^{commit}').toString().trim(),targetCommit=git('rev-parse','--verify',target+'^{commit}').toString().trim();
 const mappingBytes=git('show',targetCommit+':scripts/phase2/file-responsibilities.json');
 const responsibilities=JSON.parse(mappingBytes.toString('utf8'));
 const before=snapshot(baseCommit,responsibilities),after=snapshot(targetCommit,responsibilities);
 const delta={};for(const category of Object.keys(after.loc)){delta[category]={};for(const key of Object.keys(after.loc[category]))delta[category][key]=after.loc[category][key]-before.loc[category][key];}
 const toolSource=readFileSync(fileURLToPath(import.meta.url),'utf8').replaceAll('\r\n','\n');
 const provenance={base:baseCommit,target:targetCommit,toolSha256:hash(toolSource),toolHashLineEndings:'LF',responsibilitiesSha256:hash(mappingBytes),node:process.version,typescript:ts.version,source:'git ls-tree/git show of resolved commits only',beforeHash:before.productionHash,afterHash:after.productionHash};
 mkdirSync(out,{recursive:true});
 const write=(name,data)=>writeFileSync(resolve(out,name),JSON.stringify(data,null,2)+'\n','utf8');
 write('tracked-files.json',{provenance,before:before.tracked,after:after.tracked});write('loc.json',{provenance,before:before.loc,after:after.loc});write('complexity.json',{provenance,before:before.complexity,after:after.complexity});write('delta.json',{provenance,delta});
 const rows=[];for(const category of Object.keys(after.loc))for(const [label,values] of [['before',before.loc[category]],['after',after.loc[category]],['delta',delta[category]]])rows.push(`| ${category} | ${label} | ${values.files} | ${values.physical} | ${values.nonempty} | ${values.functions} | ${values.complexity} | ${values.max} |`);
 const markdown=[`# Git-history metrics: ${baseCommit.slice(0,7)} → ${targetCommit.slice(0,7)}`,'',`Base: ${baseCommit}; target: ${targetCommit}. No p2 tag is claimed.`,'','| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |','|---|---|---:|---:|---:|---:|---:|---:|',...rows,'','Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).','',`Tool SHA256: ${provenance.toolSha256}`,'',`Responsibility map SHA256: ${provenance.responsibilitiesSha256}`,'',`Production hashes: ${before.productionHash} → ${after.productionHash}`,'','Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.',''].join('\n');
 writeFileSync(resolve(out,'README.md'),markdown,'utf8');return {provenance,delta};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 try {
  const args=process.argv.slice(2),opts={};for(let i=0;i<args.length;i+=2){if(!['--base','--target','--out'].includes(args[i])||!args[i+1])throw new Error('usage: metrics.mjs --base <commit> --target <commit> --out <directory>');opts[args[i]]=args[i+1];}
  if(!opts['--base']||!opts['--target']||!opts['--out'])throw new Error('all options required');
  const out=resolve(opts['--out']);if(!out.startsWith(root+'/')&&!out.startsWith(root+'\\'))throw new Error('output must remain inside EIE50009_lab1');
  console.log(JSON.stringify(generate(opts['--base'],opts['--target'],out),null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
