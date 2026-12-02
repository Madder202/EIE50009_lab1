import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { CodeAssembly, CodePlugin, PluginManager, Repl, Runtime } from '@svgframe/host';
import BoxPlugin from '@svgframe/plugin-shape-box';
import { MemoryStore } from '../fixtures/MemoryStore.js';
import { SampleHandler } from '../fixtures/SampleHandler.js';

function editor(store = new MemoryStore(), installBox = true) {
    const runtime = new Runtime(store);
    if (installBox) {
        const assembly = new CodeAssembly(new PluginManager(runtime.registry));
        assert.deepEqual(assembly.load([new CodePlugin(resolve('plugins/box/package.json'), BoxPlugin)]), []);
    }
    const repl = new Repl(runtime.dispatcher, runtime.session);
    function run(line: string): string {
        const output = repl.evaluate(line)!;
        assert.doesNotMatch(output, /^error:/m, line + '\n' + output);
        return output;
    }
    const doc = () => runtime.session.document();
    const snapshot = () => runtime.codec.encode(doc());
    function reject(line: string, error: RegExp): void {
        const before = snapshot();
        assert.match(repl.evaluate(line)!, error, line);
        assert.equal(snapshot(), before, line);
    }
    return { run, reject, doc, snapshot, runtime };
}

const createNode = 'create box n 120 100 160 60 "开始"';

test('a box composes with built-in groups and nested boxes through move, scale, delete and undo', () => {
    const { run, doc, snapshot } = editor();
    run('init');
    run('create g outer');
    run(createNode + ' in outer');
    run('create box inner 520 100 160 60 "子节点" in n');
    run('create circle c 3 4 5 in inner');
    const original = snapshot();
    assert.equal(doc().parentId('n'), 'outer');
    assert.deepEqual(doc().describe('n').children.map(child => child.id), ['n-rect', 'n-label', 'inner']);
    assert.deepEqual(doc().describe('inner').children.map(child => child.id), ['inner-rect', 'inner-label', 'c']);
    assert.match(run('tree n'), /^g#n \(box\)$/m);
    const decorated = run('tree').split('\n').filter(line => line.endsWith(' (box)'));
    assert.equal(decorated.length, 2);
    assert.match(decorated[0]!, /g#n \(box\)$/);
    assert.match(decorated[1]!, /g#inner \(box\)$/);
    run('move n 5 -10');
    const moved = snapshot();
    run('scale outer 2');
    const scaled = snapshot();
    for (const [id, x, y] of [['n-rect', '250', '180'], ['n-label', '290', '250'],
                                ['inner-rect', '1050', '180'], ['inner-label', '1090', '250']] as const) {
        assert.equal(doc().describe(id).attributes.x, x, id);
        assert.equal(doc().describe(id).attributes.y, y, id);
    }
    assert.equal(doc().describe('n-rect').attributes.width, '320');
    assert.equal(doc().describe('inner-rect').attributes.height, '120');
    assert.equal(doc().describe('c').attributes.r, '10');
    run('undo'); assert.equal(snapshot(), moved);
    run('undo'); assert.equal(snapshot(), original);
    run('redo'); run('redo'); assert.equal(snapshot(), scaled);

    for (const id of ['n', 'outer']) {
        run('delete ' + id);
        assert.equal(doc().has('n'), false);
        assert.equal(doc().has('c'), false);
        run('undo');
        assert.equal(snapshot(), scaled);
    }
});

test('subtree collision rejects the complete create and keeps both history branches', () => {
    for (const occupied of ['n', 'n-rect', 'n-label']) {
        const { run, reject, doc } = editor();
        run('init'); run('create g parent'); run('create g ' + occupied + ' in parent');
        run('create g later'); run('undo');
        reject(createNode + ' in parent', new RegExp('^error: id already exists: ' + occupied + '$'));
        assert.deepEqual(doc().describe('parent').children.map(child => child.id), [occupied]);
        run('redo'); assert.equal(doc().has('later'), true);
        run('undo'); run('undo'); assert.equal(doc().size, 1);
    }
});

test('required children stay directly under their box across delete, addto, group and ungroup', () => {
    const { run, reject, doc, snapshot } = editor();
    run('init'); run('create g parent'); run(createNode + ' in parent'); run('create g spacer in parent');
    const before = snapshot();
    run('front n');
    const reordered = snapshot();
    assert.notEqual(reordered, before);
    run('undo');
    for (const cmd of ['delete n-rect', 'delete n-label', 'addto parent n-rect', 'addto parent n-label',
                        'group split n-rect n-label']) {
        reject(cmd, /^error: box n requires direct (rect child: n-rect|text child: n-label)$/);
    }
    reject('ungroup n', /^error: cannot ungroup composite shape: n$/);
    assert.equal(snapshot(), before);
    run('redo'); assert.equal(snapshot(), reordered);
    run('group together n spacer');
    assert.equal(doc().parentId('n'), 'together');
    assert.equal(doc().parentId('n-rect'), 'n');
    run('undo'); assert.equal(snapshot(), reordered);
});

test('box fill and label route to their own parts and each set is exactly one undo entry', () => {
    const { run, reject, doc, snapshot } = editor();
    run('init'); run(createNode); run('create box inner 0 0 50 20 "嵌套" in n');
    const initial = snapshot();
    run('set n fill #f5a623');
    assert.equal(doc().describe('n-rect').attributes.fill, '#f5a623');
    assert.equal(doc().describe('n').attributes.fill, undefined);
    assert.equal(doc().describe('inner-rect').attributes.fill, '#4a90d9');
    const filled = snapshot();
    run('set n label "处理 & 下一步"');
    assert.equal(doc().describe('n-label').text, '处理 & 下一步');
    assert.equal(doc().describe('inner-label').text, '嵌套');
    const labelled = snapshot();
    run('undo'); assert.equal(snapshot(), filled);
    run('undo'); assert.equal(snapshot(), initial);
    run('redo'); assert.equal(snapshot(), filled);
    run('redo'); assert.equal(snapshot(), labelled);
    run('set n-rect fill blue');
    assert.equal(doc().describe('n-rect').attributes.fill, 'blue');
    reject('set n-rect label x', /^error: unknown attribute: label$/);
});

test('ambiguous handlers and a handler throwing after real child edits preserve undo and redo', () => {
    const { runtime, run, reject, snapshot } = editor();
    run('init'); run(createNode);
    const before = snapshot();
    run('set n label "可重做"');
    const edited = snapshot();
    run('undo');
    let conflictsApplied = 0;
    let candidateChanged = false;
    runtime.registry.stage(context => {
        context.attribute(new SampleHandler('competing-fill', (view, attr) => view.kind === 'box' && attr === 'fill',
            () => { conflictsApplied++; }));
        context.attribute(new SampleHandler('two-parts', (view, attr) => view.kind === 'box' && attr === 'two-parts',
            (id, _attr, value, draft) => {
                draft.setDefaultAttribute(id + '-rect', 'fill', value);
                draft.setDefaultAttribute(id + '-label', 'text', value);
                candidateChanged = draft.describe(id + '-rect').attributes.fill === value
                    && draft.describe(id + '-label').text === value;
                if (value === 'fault') throw new Error('injected after changing both children');
            }));
    });
    reject('set n fill red', /^error: ambiguous attribute handler: n\/fill$/);
    assert.equal(conflictsApplied, 0);
    reject('set n two-parts fault', /^error: injected after changing both children$/);
    assert.equal(candidateChanged, true);
    run('redo'); assert.equal(snapshot(), edited);
    run('undo'); assert.equal(snapshot(), before);
    run('set n two-parts red');
    const bothChanged = snapshot();
    assert.equal(runtime.session.document().describe('n-rect').attributes.fill, 'red');
    assert.equal(runtime.session.document().describe('n-label').text, 'red');
    run('undo'); assert.equal(snapshot(), before);
    run('redo'); assert.equal(snapshot(), bothChanged);
    run('undo');
    run('undo'); assert.equal(runtime.session.document().size, 0);
});

test('read restores box semantics when installed and preserves SVG and ordinary group behavior when absent', () => {
    const files = new MemoryStore();
    const original = editor(files);
    original.run('init'); original.run('create g parent'); original.run(createNode + ' in parent');
    original.run('create box inner 0 0 40 30 "内部" in n');
    original.run('set n label "标题 & 内容"'); original.run('set n stroke green');
    original.run('save diagram.svg');
    const xml = files.read('diagram.svg');
    assert.equal(xml.match(/data-kind="box"/g)?.length, 2);
    const restored = editor(files);
    assert.doesNotMatch(restored.run('read diagram.svg'), /warning:/);
    assert.equal(restored.snapshot(), xml);
    assert.equal(restored.run('tree'), original.run('tree'));
    restored.run('set n label "读回可编辑"');
    assert.equal(restored.doc().describe('n-label').text, '读回可编辑');
    restored.reject('ungroup n', /^error: cannot ungroup composite shape: n$/);

    const ordinary = editor(files, false);
    assert.equal(ordinary.run('read diagram.svg').match(/warning: unknown shape kind box; downgraded to <g>/g)?.length, 2);
    assert.equal(ordinary.snapshot(), xml);
    assert.doesNotMatch(ordinary.run('tree'), /\(box\)/);
    ordinary.reject('set n label x', /^error: unknown attribute: label$/);
    ordinary.run('ungroup n');
    assert.equal(ordinary.doc().parentId('n-rect'), 'parent');
    ordinary.run('undo'); assert.equal(ordinary.snapshot(), xml);
});

test('malformed box files reject the entire read and leave the current document, path and history usable', () => {
    const files = new MemoryStore();
    const { run, reject, snapshot } = editor(files);
    run('init'); run(createNode); run('save good.svg'); run('read good.svg');
    const before = snapshot();
    run('set n label "重做后恢复"');
    const edited = snapshot();
    run('undo');
    const rect = '<rect id="n-rect" x="1" y="2" width="3" height="4"/>';
    const label = '<text id="n-label" x="1" y="2">文本</text>';
    const invalidFiles = [
        [label, /requires direct rect child: n-rect$/],
        [rect, /requires direct text child: n-label$/],
        [rect + '<circle id="n-label" r="1"/>', /requires direct text child: n-label$/],
        ['<g id="n-rect"/>' + label, /requires direct rect child: n-rect$/],
        ['<g id="wrong-parent">' + rect + '</g>' + label, /requires direct rect child: n-rect$/],
        [rect + label + rect, /id already exists: n-rect$/],
    ] as const;
    for (const [parts, reason] of invalidFiles) {
        files.write('bad.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20">'
            + '<g id="previous-valid-sibling"/><g id="n" data-kind="box">' + parts + '</g></svg>');
        reject('read bad.svg', new RegExp('^error: invalid SVG: .*' + reason.source));
    }
    run('redo'); assert.equal(snapshot(), edited);
    run('undo'); assert.equal(snapshot(), before);
    assert.match(run('save'), /^saved to good\.svg/);
});
