import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync,readFileSync } from 'node:fs';
import { join,resolve,dirname,relative,basename } from 'node:path';
import ts from 'typescript';
test('production architecture: class files, encapsulation, package boundaries and dispatch audit',()=>{
 const files:string[]=[];
 const walk=(dir:string)=>{for(const item of readdirSync(dir,{withFileTypes:true})){const p=join(dir,item.name);if(item.isDirectory())walk(p);else if(p.endsWith('.ts'))files.push(p);}};
 walk('src');for(const pkg of ['core','builtins','host'])walk('packages/'+pkg+'/src');
 for(const path of files){
  const source=readFileSync(path,'utf8'),ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true);
  const classes=ast.statements.filter(ts.isClassDeclaration);assert.ok(classes.length<=1,path);
  for(const cls of classes){assert.equal(cls.name?.text,basename(path,'.ts'),path);for(const member of cls.members){
   if(ts.isPropertyDeclaration(member))assert.ok(ts.isPrivateIdentifier(member.name)||member.modifiers?.some(m=>m.kind===ts.SyntaxKind.PrivateKeyword||m.kind===ts.SyntaxKind.ProtectedKeyword),'public field: '+path);
   if(ts.isConstructorDeclaration(member))for(const param of member.parameters)if(param.modifiers?.some(m=>[ts.SyntaxKind.PublicKeyword,ts.SyntaxKind.ReadonlyKeyword].includes(m.kind)))assert.ok(param.modifiers.some(m=>m.kind===ts.SyntaxKind.PrivateKeyword||m.kind===ts.SyntaxKind.ProtectedKeyword),'public parameter field: '+path);
  }}
  const pkg=relative(resolve('.'),resolve(path)).replaceAll('\\','/').split('/')[1];
  for(const node of ast.statements){if(ts.isImportDeclaration(node)&&ts.isStringLiteral(node.moduleSpecifier)){
   const spec=node.moduleSpecifier.text;
   if(spec.startsWith('.')) {const boundary=pkg==='bootstrap'?resolve('src'):resolve('packages',pkg!);assert.ok(!relative(boundary,resolve(dirname(path),spec)).startsWith('..'),`${path} crosses boundary -> ${spec}`);}
   else if(pkg==='core')assert.equal(spec,'saxes',`${path} -> ${spec}`);
   else if(pkg==='builtins')assert.equal(spec,'@svgframe/core',`${path} -> ${spec}`);
   else assert.ok(spec.startsWith('node:')||['@svgframe/core','@svgframe/builtins','@svgframe/host','import-meta-resolve'].includes(spec),`${path} -> ${spec}`);
  }}
  assert.doesNotMatch(source,/\bswitch\s*\(/,path);
 }
 for(const pkg of ['core','builtins','host']){const metadata=JSON.parse(readFileSync(`packages/${pkg}/package.json`,'utf8'));assert.deepEqual(Object.keys(metadata.exports),['.']);}
 const doc=readFileSync('doc/README.md','utf8');const embedded=doc.match(/```plantuml\r?\n([\s\S]*?)```/)![1]!.trim();assert.equal(embedded,readFileSync('doc/architecture.puml','utf8').trim());
});
