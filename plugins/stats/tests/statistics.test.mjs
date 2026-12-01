import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShapeStatistics } from '../dist/ShapeStatistics.js';
const leaf=(id,kind)=>Object.freeze({id,kind,tag:kind,isContainer:false,attributes:Object.freeze({}),children:Object.freeze([])});
const group=(id,children,kind='g')=>Object.freeze({id,kind,tag:'g',isContainer:true,attributes:Object.freeze({}),children:Object.freeze(children)});
test('empty document excludes root and has no artificial leaf types',()=>{
 const result=new ShapeStatistics([]);assert.equal(result.leafCount,0);assert.equal(result.containerCount,0);assert.deepEqual(result.entries(),[]);
});
test('depth first first-seen leaf order, repeated types, nested and custom containers',()=>{
 const nodes=Object.freeze([group('outer',[leaf('t','text'),group('composite',[leaf('r','rect'),group('inner',[leaf('c','circle'),leaf('t2','text')])],'fixture-composite')]),leaf('r2','rect'),leaf('custom','custom-leaf'),group('empty',[])]);
 const before=JSON.stringify(nodes);const result=new ShapeStatistics(nodes);
 assert.deepEqual(result.entries(),[['text',2],['rect',2],['circle',1],['custom-leaf',1]]);assert.equal(result.containerCount,4);assert.equal(result.leafCount,6);assert.equal(JSON.stringify(nodes),before);
 assert.ok(Object.isFrozen(result.entries()));assert.ok(Object.isFrozen(result.entries()[0]));
 assert.deepEqual(new ShapeStatistics([]).entries(),[]);
});

import {StatsFormatter} from '../dist/StatsFormatter.js';
import StatsPlugin from '../dist/index.js';
test('exact original output including empty canvas and two-space separators; plugin registers only stats',()=>{
 const formatter=new StatsFormatter();assert.equal(formatter.format(new ShapeStatistics([])),'(total 0, containers 0)');
 assert.equal(formatter.format(new ShapeStatistics([leaf('r','rect'),group('g',[leaf('c','circle'),leaf('r2','rect')])])),'rect: 2  circle: 1  (total 3, containers 1)');
 const registered=[];new StatsPlugin().activate({command:value=>registered.push(value)});assert.equal(registered.length,1);assert.equal(registered[0].name,'stats');
});
