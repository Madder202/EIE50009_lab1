import assert from 'node:assert/strict';
import {test} from 'node:test';
import FixturePlugin from './index.mjs';
test('fixture plugin is independently testable with public core and a registration double',()=>{
 const registrations={shapes:[],commands:[],attributes:[],decorators:[]};
 new FixturePlugin().activate({options:{prefix:'hello:',suffix:' [sample]'},shape:v=>registrations.shapes.push(v),command:v=>registrations.commands.push(v),attribute:v=>registrations.attributes.push(v),decorator:v=>registrations.decorators.push(v)});
 assert.deepEqual(Object.fromEntries(Object.entries(registrations).map(([k,v])=>[k,v.map(x=>x.name)])),{shapes:['fixture-dot'],commands:['fixture-echo'],attributes:['fixture-double'],decorators:['fixture-suffix']});
 const dot=registrations.shapes[0].create('a',['1']);dot.move(2,0);dot.scale(3);assert.equal(dot.describe().attributes.x,'9');assert.equal(dot.clone().describe().attributes.x,'9');
 assert.equal(registrations.commands[0].prepare([{value:'中文',quoted:false}]).execute(),'hello:中文');
 assert.equal(registrations.decorators[0].decorate(),' [sample]');
 const writes=[];registrations.attributes[0].apply('a','double-x','3',{setDefaultAttribute:(...args)=>{writes.push(args);}});assert.deepEqual(writes,[['a','x','6']]);
});
