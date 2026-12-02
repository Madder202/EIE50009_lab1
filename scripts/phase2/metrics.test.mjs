import { test } from 'node:test';
import assert from 'node:assert/strict';
import { functions,lineCounts,classify } from './metrics.mjs';
test('metrics: executable plugin composition roots count as assembly; fixtures, tests and reports stay out', () => {
 for (const name of ['stats', 'dir', 'box', 'modified-star']) {
    assert.equal(classify(`examples/plugins/${name}-code.mjs`).category, 'assembly');
 }
 assert.equal(classify('plugins/tree-star/src/index.ts').category, 'plugins');
 for (const path of ['tests/plugins/code-entry.mjs', 'plugins/tree-star/tests/star.test.mjs',
                     'scripts/phase2/metrics.mjs', 'doc/phase2/verification/fixture.ts',
                     'vscode-extension/src/tests/fake.ts', 'plugins/tree-star/dist/index.d.mts']) {
    assert.equal(classify(path).category, 'excluded', path);
 }
 assert.deepEqual(functions('await Main.run([], []);', 'demo-code.mjs'), []);
});
test('metrics: nested functions are separate; all declared branches counted; interface has zero CC',()=>{
 const source=`interface Q { f(x:boolean):void; }
 function outer(a,b,c) {
 if(a) {} for(;;) {} for(const k in a) {} for(const x of a) {} while(a){} do {} while(a);
 try {} catch(e) {} switch(a){case 1: break; default: break;}
 const q=a?b:c; a&&b; a||b; a??b; a&&=b; a||=b; a??=b;
 const nested=()=>{if(c)return 1;return 0;};
 }
 class K { abstractOnly(x:boolean):void; method(){} get value(){return 1;} constructor(){} }`;
 const details=functions(source);assert.equal(details[0].complexity,16);assert.equal(details[1].complexity,2);assert.deepEqual(details.slice(2).map(f=>f.complexity),[1,1,1]);
 assert.equal(functions('interface I { method():void; }').length,0);
});
test('metrics: physical/nonempty LOC, CRLF, trailing newline and reviewed classifications',()=>{
 assert.deepEqual(lineCounts(''),{physical:0,nonempty:0});assert.deepEqual(lineCounts('a\r\n\r\n// comment\r\n'),{physical:3,nonempty:2});assert.deepEqual(lineCounts('a'),{physical:1,nonempty:1});
 assert.equal(classify('src/application/commands/Command.ts').category,'core');assert.equal(classify('src/application/commands/SetCommand.ts').category,'plugins');assert.equal(classify('src/domain/factory/ShapeFactory.ts').category,'core');assert.equal(classify('packages/host/src/Runtime.ts').category,'assembly');assert.equal(classify('vscode-extension/src/extension.ts').category,'vscode');assert.equal(classify('tests/fixtures/X.ts').category,'excluded');assert.equal(classify('vscode-extension/examples/outline-baseline.ts').category,'excluded');assert.throws(()=>classify('new-runtime/X.ts'),/unclassified/);
});
