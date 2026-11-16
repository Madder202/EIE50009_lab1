const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');const vscode=require('vscode');
exports.run=async function(){
 const checks=[];const report=path.resolve(__dirname,'../reports/editing-host.json');const id=crypto.randomUUID();
 const file=path.resolve(__dirname,`../examples/unsaved-${id}.SvG`);const uri=vscode.Uri.file(file).with({scheme:'untitled'});
 const doc=await vscode.workspace.openTextDocument(uri);await vscode.window.showTextDocument(doc);
 const query=async document=>(await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider',(document??doc).uri))??[];
 const edit=async(start,end,text)=>{const change=new vscode.WorkspaceEdit();change.replace(doc.uri,new vscode.Range(doc.positionAt(start),doc.positionAt(end)),text);assert.equal(await vscode.workspace.applyEdit(change),true);};
 const replace=async text=>edit(0,doc.getText().length,text);
 const verify=nodes=>{for(const n of nodes){assert.ok(n.range.contains(n.selectionRange));assert.ok(doc.offsetAt(n.range.start)<=doc.offsetAt(n.selectionRange.start));const label=n.name.split('#')[0];assert.equal(doc.getText(n.selectionRange),label);assert.ok(doc.getText(n.range).startsWith('<'+label));assert.ok(doc.getText(n.range).endsWith('>'));verify(n.children??[]);}};
 try{
  const extension=vscode.extensions.getExtension('eie50009-lab.eie50009-svg-tools');await extension.activate();
  const initial='<svg>\r\n<!-- <ignored/> -->\r\n<g\r\n id=\'中文\'>😀<text>文字</text><custom-widget id="old" /></g>\r\n</svg>';
  await replace(initial);let symbols=await query();assert.equal(symbols[0].children[0].name,'g#中文');verify(symbols);
  const group=symbols[0].children[0];assert.equal(group.range.start.line,2);assert.equal(group.selectionRange.start.character,1);assert.equal(group.children[0].selectionRange.start.line,3);assert.equal(group.children[0].selectionRange.start.character,12);
  checks.push('mixed-case SVG selector; CRLF, multiline, single quote, Chinese, emoji, unknown and id-less elements have correct ranges');
  const version=doc.version;const insert=doc.getText().indexOf('</g>');await edit(insert,insert,'<g id="added"><path id="leaf"/></g>');
  symbols=await query();assert.ok(doc.version>version);assert.equal(symbols[0].children[0].children[2].name,'g#added');assert.equal(symbols[0].children[0].children[2].children[0].name,'path#leaf');verify(symbols);
  const leafStart=doc.getText().indexOf('<custom-widget');const leafEnd=doc.getText().indexOf('/>',leafStart)+2;await edit(leafStart,leafEnd,'');
  symbols=await query();assert.deepEqual(symbols[0].children[0].children.map(n=>n.name),['text','g#added']);verify(symbols);
  const old=doc.getText().indexOf('added');await edit(old,old+5,'更新');symbols=await query();assert.equal(symbols[0].children[0].children[1].name,'g#更新');verify(symbols);
  assert.equal(doc.isDirty,true);assert.equal(fs.existsSync(file),false);
  checks.push('incremental insert nested subtree, delete unknown element and rename ID update native symbols without saving');
  for(const broken of ['<svg><g>','<svg><g></svg>','<svg><rect id="a" id="b"/></svg>','<svg><text>&bad;</text></svg>','<svg><!-- unfinished']){
   await replace(broken);assert.deepEqual(await query(),[]);await replace(initial);symbols=await query();assert.equal(symbols[0].children[0].name,'g#中文');verify(symbols);
  }
  checks.push('five incomplete/malformed buffers each clear symbols; each repair recovers in the same live extension host');
  for(let i=0;i<12;i++){await replace(`<svg><g id="v${i}"/></svg>`);assert.equal((await query())[0].children[0].name,`g#v${i}`);}
  checks.push('12 successive buffer versions return current IDs and ranges');
  const ordinary=await vscode.workspace.openTextDocument(vscode.Uri.file(path.resolve(__dirname,`../examples/non-svg-${id}.txt`)).with({scheme:'untitled'}));
  const change=new vscode.WorkspaceEdit();change.insert(ordinary.uri,new vscode.Position(0,0),'<svg><g id="not-selected"/></svg>');await vscode.workspace.applyEdit(change);
  assert.deepEqual(await query(ordinary),[]);assert.equal((await query())[0].children[0].name,'g#v11');
  checks.push('registered selector leaves non-SVG text unmodified and without SVG symbols; SVG queries still work');
  fs.writeFileSync(report,JSON.stringify({passed:true,vscode:vscode.version,checks,visualInspection:false},null,2)+'\n');
 }catch(error){fs.writeFileSync(report,JSON.stringify({passed:false,checks,error:String(error)},null,2)+'\n');throw error;}
};
