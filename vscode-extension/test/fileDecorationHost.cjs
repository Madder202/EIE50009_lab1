const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vscode = require('vscode');
const { SvgFileDecorationProvider } = require('../dist/SvgFileDecorationProvider');

exports.run = async function () {
 const resultPath = path.resolve(__dirname, '../reports/file-decoration-host.json');
 const checks = [];
 const directory = path.resolve(__dirname, '../.test-fixtures-' + crypto.randomUUID());
 const root = vscode.Uri.file(directory);
 const uri = name => vscode.Uri.joinPath(root, name);
 const provider = new SvgFileDecorationProvider();
 const token = new vscode.CancellationTokenSource();
 let registration, events, changeCount = 0;
 const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const check = name => checks.push(name);
 try {
  const extension = vscode.extensions.getExtension('eie50009-lab.eie50009-svg-tools');
  assert.ok(extension); await extension.activate(); assert.equal(extension.isActive, true);
  check('development extension activated in actual VSCode host');
  registration = vscode.window.registerFileDecorationProvider(provider);
  events = provider.onDidChangeFileDecorations(() => { changeCount++; });
  await vscode.workspace.fs.createDirectory(root);
  await vscode.workspace.fs.writeFile(uri('example.svg'), Buffer.from('<svg/>'));
  await vscode.workspace.fs.writeFile(uri('plain.txt'), Buffer.from('ordinary'));
  await vscode.workspace.fs.writeFile(uri('upper.SVG'), Buffer.from('<svg/>'));
  await vscode.workspace.fs.createDirectory(uri('directory.svg'));
  const before = hash(uri('example.svg').fsPath);
  const badge = await provider.provideFileDecoration(uri('example.svg'), token.token);
  assert.equal(badge.badge, '[]');assert.equal(badge.propagate, false);
  assert.equal(hash(uri('example.svg').fsPath),before);
  assert.deepEqual(fs.readdirSync(directory).sort(),['directory.svg','example.svg','plain.txt','upper.SVG']);
  check('SVG returns [] without file name/content changes; no parent propagation');
  assert.equal((await provider.provideFileDecoration(uri('upper.SVG'),token.token)).badge,'[]');
  for (const target of [uri('plain.txt'),uri('directory.svg'),root,uri('absent.svg')]) assert.equal(await provider.provideFileDecoration(target,token.token),undefined);
  check('ordinary file, SVG-suffix directory, parent and absent file excluded; uppercase accepted');
  // workspace edit emits the same rename event Explorer actions use, without GUI automation.
  const rename = async (oldUri,newUri) => {
   const beforeEvents=changeCount;const edit=new vscode.WorkspaceEdit();edit.renameFile(oldUri,newUri);
   assert.equal(await vscode.workspace.applyEdit(edit),true);
   for(let i=0;i<40&&changeCount===beforeEvents;i++)await new Promise(resolve=>setTimeout(resolve,50));
   assert.ok(changeCount>beforeEvents,'decoration invalidation event after rename');
  };
  await rename(uri('example.svg'),uri('renamed.txt'));
  assert.equal(await provider.provideFileDecoration(uri('example.svg'),token.token),undefined);
  assert.equal(await provider.provideFileDecoration(uri('renamed.txt'),token.token),undefined);
  await rename(uri('renamed.txt'),uri('renamed.svg'));
  assert.equal((await provider.provideFileDecoration(uri('renamed.svg'),token.token)).badge,'[]');
  assert.equal(hash(uri('renamed.svg').fsPath),before);
  check('actual workspace rename invalidates old/new badges and preserves content');
  const deletion = new vscode.WorkspaceEdit();deletion.deleteFile(uri('renamed.svg'));assert.equal(await vscode.workspace.applyEdit(deletion),true);
  assert.equal(await provider.provideFileDecoration(uri('renamed.svg'),token.token),undefined);
  check('deleted file returns no decoration');
  token.cancel();assert.equal(await provider.provideFileDecoration(uri('upper.SVG'),token.token),undefined);
  provider.dispose();provider.dispose();
  check('cancellation and idempotent disposal complete without errors');
  fs.mkdirSync(path.dirname(resultPath),{recursive:true});
  fs.writeFileSync(resultPath,JSON.stringify({passed:true,vscode:vscode.version,checks,visualInspection:false},null,2)+'\n');
 } catch(error) {
  fs.mkdirSync(path.dirname(resultPath),{recursive:true});
  fs.writeFileSync(resultPath,JSON.stringify({passed:false,checks,error:String(error)},null,2)+'\n');throw error;
 } finally {
  events?.dispose();registration?.dispose();provider.dispose();token.dispose();
  await vscode.workspace.fs.delete(root,{recursive:true,useTrash:false});
 }
};
