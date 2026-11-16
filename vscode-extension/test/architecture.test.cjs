const assert=require('node:assert/strict');const {test}=require('node:test');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');
const root=path.resolve(__dirname,'..');
test('production classes keep private state, matching files and planned dependency direction',()=>{
 const allowed={Extension:['vscode','./SvgDocumentSymbolProvider','./SvgFileDecorationProvider'],SvgFileDecorationProvider:['vscode'],SvgDocumentSymbolProvider:['vscode','./SvgOutlineParser','./DocumentSymbolAdapter'],SvgOutlineParser:['saxes','./SvgOutlineNode'],SvgOutlineNode:[],DocumentSymbolAdapter:['vscode','./SvgOutlineNode']};
 const files=fs.readdirSync(path.join(root,'src')).filter(n=>n.endsWith('.ts'));assert.equal(files.length,6);
 for(const file of files){const name=path.basename(file,'.ts');const source=ts.createSourceFile(file,fs.readFileSync(path.join(root,'src',file),'utf8'),ts.ScriptTarget.Latest,true);const classes=source.statements.filter(ts.isClassDeclaration);assert.equal(classes.length,1,file);assert.equal(classes[0].name.text,name);
  for(const field of classes[0].members.filter(ts.isPropertyDeclaration)){
   const privateField=ts.isPrivateIdentifier(field.name)||field.modifiers?.some(m=>m.kind===ts.SyntaxKind.PrivateKeyword||m.kind===ts.SyntaxKind.ProtectedKeyword);
   // Public immutable event endpoint is the required VSCode provider contract.
   const eventEndpoint=name==='SvgFileDecorationProvider'&&field.name.getText(source)==='onDidChangeFileDecorations'&&field.modifiers?.some(m=>m.kind===ts.SyntaxKind.ReadonlyKeyword);
   assert.ok(privateField||eventEndpoint,`${file} exposes mutable field`);
  }
  for(const node of source.statements.filter(ts.isImportDeclaration)){const spec=node.moduleSpecifier.text;assert.ok(allowed[name].includes(spec),`${file}: ${spec}`);}
 }
});
test('F5 configuration resolves compile task, main/source maps and dedicated text-editor demo',()=>{
 const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
 const manifest=read('package.json'),launch=read('.vscode/launch.json').configurations[0],tasks=read('.vscode/tasks.json').tasks;
 assert.equal(launch.type,'extensionHost');assert.equal(launch.request,'launch');assert.ok(launch.args.includes('--extensionDevelopmentPath=${workspaceFolder}'));
 const task=tasks.find(t=>t.label===launch.preLaunchTask);assert.equal(task.script,'compile');assert.ok(manifest.scripts.compile);assert.ok(fs.existsSync(path.join(root,manifest.main)));
 assert.ok(fs.existsSync(path.join(root,manifest.main+'.map')));assert.equal(read('tsconfig.json').compilerOptions.sourceMap,true);
 const demo=launch.args.find(a=>a==='${workspaceFolder}/examples/demo');assert.ok(demo);assert.ok(fs.existsSync(path.join(root,'examples/demo/scene.svg')));
 assert.equal(read('examples/demo/.vscode/settings.json')['workbench.editorAssociations']['*.svg'],'default');assert.ok(launch.outFiles.includes('${workspaceFolder}/dist/**/*.js'));
 assert.ok(manifest.dependencies.saxes);assert.ok(!fs.readFileSync(path.join(root,'.vscodeignore'),'utf8').includes('node_modules/**'));
});
