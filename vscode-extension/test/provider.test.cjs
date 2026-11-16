const assert=require('node:assert/strict');const {test}=require('node:test');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function fixture(){
 const token={isCancellationRequested:false};const doc={uri:{path:'/sample.svg'},version:1,getText:()=>'<svg/>',positionAt:n=>n};
 let parse=()=>[],convert=()=>['symbols'];let reads=0;
 class Parser{parse(...args){reads++;return parse(...args);}}
 class Adapter{convert(...args){return convert(...args);}}
 const exports={};vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../dist/SvgDocumentSymbolProvider.js'),'utf8'),{exports,require:name=>name==='./SvgOutlineParser'?{SvgOutlineParser:Parser}:name==='./DocumentSymbolAdapter'?{DocumentSymbolAdapter:Adapter}:{}});
 return {provider:new exports.SvgDocumentSymbolProvider(),doc,token,setParse:fn=>{parse=fn;},setConvert:fn=>{convert=fn;},reads:()=>reads};
}
const empty=value=>assert.equal(value.length,0);
test('provider never parses non-SVG/cancelled requests and reads only current buffer',()=>{
 const f=fixture();f.doc.uri.path='/other.txt';empty(f.provider.provideDocumentSymbols(f.doc,f.token));assert.equal(f.reads(),0);
 f.doc.uri.path='/UPPER.SVG';f.token.isCancellationRequested=true;empty(f.provider.provideDocumentSymbols(f.doc,f.token));assert.equal(f.reads(),0);
 f.token.isCancellationRequested=false;let source;f.doc.getText=()=>'<svg id="unsaved"/>';
 f.setParse(text=>{source=text;return [];});f.provider.provideDocumentSymbols(f.doc,f.token);assert.equal(source,'<svg id="unsaved"/>');
});
test('version changes or cancellation during parsing discard results before adapting',()=>{
 for(const cancel of [false,true]){const f=fixture();let conversions=0;f.setParse(()=>{if(cancel)f.token.isCancellationRequested=true;else f.doc.version++;return [];});f.setConvert(()=>{conversions++;return ['stale'];});empty(f.provider.provideDocumentSymbols(f.doc,f.token));assert.equal(conversions,0);}
});
test('version changes or cancellation during range conversion discard all symbols',()=>{
 for(const cancel of [false,true]){const f=fixture();f.setConvert(()=>{if(cancel)f.token.isCancellationRequested=true;else f.doc.version++;return ['stale'];});empty(f.provider.provideDocumentSymbols(f.doc,f.token));}
});
test('parser and adapter failure cannot escape provider; next request recovers',()=>{
 const f=fixture();f.setParse(()=>{throw new Error('parser failure');});empty(f.provider.provideDocumentSymbols(f.doc,f.token));
 f.setParse(()=>[]);f.setConvert(()=>{throw new Error('range failure');});empty(f.provider.provideDocumentSymbols(f.doc,f.token));
 f.setConvert(()=>['recovered']);assert.equal(f.provider.provideDocumentSymbols(f.doc,f.token)[0],'recovered');
});
