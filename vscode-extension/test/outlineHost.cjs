const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vscode=require('vscode');
const {SvgDocumentSymbolProvider}=require('../dist/SvgDocumentSymbolProvider');
exports.run=async function(){
 const report=path.resolve(__dirname,'../reports/outline-host.json');const checks=[];
 const uri=vscode.Uri.file(path.resolve(__dirname,'../examples/outline-host.svg'));
 const source='<?xml version="1.0"?>\r\n<svg xmlns="http://www.w3.org/2000/svg">\r\n  <!-- <ignored/> -->\r\n  <g\r\n    id=\'场景\'>😀\r\n    <path id="curve" d="M 0 0"/>\r\n    <text>中文</text>\r\n  </g>\r\n</svg>';
 let editor,document;
 try{
  const extension=vscode.extensions.getExtension('eie50009-lab.eie50009-svg-tools');assert.ok(extension);await extension.activate();
  // Unsaved untitled URI retains .svg suffix and is selected by the registered provider.
  document=await vscode.workspace.openTextDocument(uri.with({scheme:'untitled'}));
  editor=await vscode.window.showTextDocument(document);
  const replace=async text=>{
   const edit=new vscode.WorkspaceEdit();edit.replace(document.uri,new vscode.Range(document.positionAt(0),document.positionAt(document.getText().length)),text);
   assert.equal(await vscode.workspace.applyEdit(edit),true);
  };
  await replace(source);assert.equal(document.isDirty,true);assert.equal(fs.existsSync(uri.fsPath),false);
  const query=async()=> (await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider',document.uri)) ?? [];
  const first=await query();assert.equal(first.length,1);const root=first[0],g=root.children[0],leaf=g.children[0];
  assert.equal(root.name,'svg');assert.equal(g.name,'g#场景');assert.deepEqual(g.children.map(n=>n.name),['path#curve','text']);
  assert.equal(document.getText(root.range),document.getText().slice(document.getText().indexOf('<svg')));
  assert.equal(document.getText(g.range),document.getText().slice(document.getText().indexOf('<g\r\n'),document.getText().indexOf('</g>')+4));
  assert.equal(document.getText(leaf.selectionRange),'path');assert.equal(leaf.selectionRange.start.line,5);assert.equal(leaf.selectionRange.start.character,5);
  assert.ok(leaf.range.contains(leaf.selectionRange));
  checks.push('registered native DocumentSymbolProvider returns root, nested g, path#id and id-less text from unsaved buffer');
  // Apply the same selectionRange consumed by native Outline navigation.
  editor.selection=new vscode.Selection(leaf.selectionRange.start,leaf.selectionRange.end);editor.revealRange(leaf.selectionRange);
  assert.equal(editor.selection.start.line,5);assert.equal(document.getText(editor.selection),'path');
  checks.push('full element ranges and tag-name selectionRange verified; editor selection/reveal reaches expected source line');
  await replace(source.replace('curve','更新'));let changed=await query();assert.equal(changed[0].children[0].children[0].name,'path#更新');assert.equal(fs.existsSync(uri.fsPath),false);
  checks.push('document-symbol command reflects unsaved ID edit without disk read');
  await replace('<svg><g>');assert.deepEqual(new SvgDocumentSymbolProvider().provideDocumentSymbols(document,new vscode.CancellationTokenSource().token),[]);assert.deepEqual(await query(),[]);
  await replace(source);assert.equal((await query())[0].children[0].children[0].name,'path#curve');
  checks.push('incomplete XML clears outline and repair restores it in same extension host');
  const cancelled=new vscode.CancellationTokenSource();cancelled.cancel();assert.deepEqual(new SvgDocumentSymbolProvider().provideDocumentSymbols(document,cancelled.token),[]);cancelled.dispose();
  const other=await vscode.workspace.openTextDocument({content:'<svg/>',language:'plaintext'});
  assert.deepEqual(new SvgDocumentSymbolProvider().provideDocumentSymbols(other,new vscode.CancellationTokenSource().token),[]);
  checks.push('cancelled and non-SVG documents yield no symbols');
  fs.mkdirSync(path.dirname(report),{recursive:true});fs.writeFileSync(report,JSON.stringify({passed:true,vscode:vscode.version,checks,visualOutlineClick:false},null,2)+'\n');
 }catch(error){fs.mkdirSync(path.dirname(report),{recursive:true});fs.writeFileSync(report,JSON.stringify({passed:false,checks,error:String(error)},null,2)+'\n');throw error;}
};
