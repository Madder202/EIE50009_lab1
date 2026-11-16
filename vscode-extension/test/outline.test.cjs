const assert=require('node:assert/strict');const {test}=require('node:test');
const {SvgOutlineParser}=require('../dist/SvgOutlineParser');
const parse=source=>new SvgOutlineParser().parse(source);
test('all elements retained with nested containers, absent IDs and non-CLI tags/attributes',()=>{
 const source='<svg><g id="scene"><g><path id="curve" d="M0 0"/><text>中文</text><foreignObject/></g></g></svg>';
 const [root]=parse(source);assert.equal(root.name,'svg');const [g]=root.children();assert.equal(g.name,'g#scene');
 const nodes=g.children()[0].children();assert.deepEqual(nodes.map(n=>n.name),['path#curve','text','foreignObject']);
 assert.equal(nodes[1].name,'text');assert.equal(source.slice(nodes[0].start,nodes[0].end),'<path id="curve" d="M0 0"/>');
});
test('UTF-16 offsets handle comments, CDATA, multiline tags, quotes, CRLF and astral characters',()=>{
 const source='<?xml version="1.0"?>\r\n<!-- <fake/> -->\r\n<svg>😀<g\r\n id=\'层级\' data-note="<escaped" ><text>中</text></g></svg>'.replace('<escaped','&lt;escaped');
 const root=parse(source)[0],g=root.children()[0],text=g.children()[0];
 assert.equal(g.name,'g#层级');assert.equal(g.start,source.indexOf('<g\r\n'));assert.equal(g.end,source.indexOf('</g>')+4);
 assert.equal(source.slice(text.start,text.end),'<text>中</text>');assert.equal(source.slice(g.selectionStart,g.selectionEnd),'g');
 assert.equal(root.end,source.length);assert.ok(g.selectionEnd<=g.end);
 const sample='<svg><!--x--><text><![CDATA[<g/>]]></text><rect\n id="x" /></svg>';
 const tree=parse(sample)[0];assert.equal(tree.children().length,2);assert.equal(tree.children()[0].children().length,0);
 const rect=tree.children()[1];assert.equal(sample.slice(rect.start,rect.end),'<rect\n id="x" />');
});
test('incomplete XML returns no partial outline and repaired XML recovers',()=>{
 for(const source of ['','<svg><g>','<svg><g></svg>','<svg><rect id="a" id="b"/></svg>','<svg>&unknown;</svg>','<!DOCTYPE svg><svg/>','<svg/><svg/>','<root/>'])assert.deepEqual(parse(source),[],source);
 assert.equal(parse('<svg><g/></svg>')[0].children()[0].name,'g');
 assert.deepEqual(new SvgOutlineParser().parse('<svg/>',()=>true),[]);
});
test('node children list is a copy and IDs are preserved without automatic assignment',()=>{
 const root=parse('<svg><rect/><circle id=""/><rect id="r"/><rect id="r"/></svg>')[0];
 const copy=root.children();copy.length=0;assert.equal(root.children().length,4);
 assert.deepEqual(root.children().map(n=>n.name),['rect','circle','rect#r','rect#r']);
});
