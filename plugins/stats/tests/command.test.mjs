import assert from 'node:assert/strict';
import {test} from 'node:test';
import {StatsCommand} from '../dist/StatsCommand.js';
test('command owns metadata, rejects parameters and uses only query snapshot capability',()=>{
 const command=new StatsCommand(result=>JSON.stringify({leaves:result.leafCount,containers:result.containerCount,types:result.entries()}));
 assert.equal(command.name,'stats');assert.equal(command.syntax,'stats');assert.equal(command.effect,'query');assert.equal(command.requiresDocument,true);
 assert.throws(()=>command.prepare([{value:'extra',quoted:false}]),/^Error: usage: stats$/);
 let queries=0;
 const text=command.prepare([]).execute({document:()=>{queries++;return {tree:()=>[]};}});
 assert.equal(queries,1);assert.equal(text,'{"leaves":0,"containers":0,"types":[]}');
});
