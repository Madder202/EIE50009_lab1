import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    AttributeRouter, EditorSession, ExtensionRegistry, Shape, ShapeRegistry, SvgCodec, TreeRenderer,
} from '@svgframe/core';
import BoxPlugin from '../dist/index.js';

// The plugin requests its children by public provider name. These small leaf
// doubles let the tests exercise that boundary without loading another package.
class TestLeaf extends Shape {
    #tag;
    #dimensions;
    #text;

    constructor(id, tag, dimensions, text) {
        super(id);
        this.#tag = tag;
        this.#dimensions = { ...dimensions };
        this.#text = text;
    }
    get tag() { return this.#tag; }
    geometry() { return { ...this.#dimensions }; }
    content() { return this.#text; }
    setOwnAttribute(name, value) {
        if (this.tag !== 'text' || name !== 'text') return false;
        this.#text = value;
        return true;
    }
    move(dx, dy) {
        this.#dimensions.x = String(Number(this.#dimensions.x) + dx);
        this.#dimensions.y = String(Number(this.#dimensions.y) + dy);
    }
    scale(factor) {
        for (const name of Object.keys(this.#dimensions)) {
            this.#dimensions[name] = String(Number(this.#dimensions[name]) * factor);
        }
    }
    clone() {
        const copy = new TestLeaf(this.id, this.tag, this.#dimensions, this.#text);
        this.copyStyleTo(copy);
        return copy;
    }
}

function leafProvider(tag, dimensions) {
    return {
        name: tag, syntax: tag,
        create(id, args) {
            const geometry = Object.fromEntries(dimensions.map((name, i) => [name, args[i]]));
            const leaf = new TestLeaf(id, tag, geometry, tag === 'text' ? args[2] : undefined);
            if (tag === 'rect' && args[4] !== undefined) leaf.setAttribute('fill', args[4]);
            return leaf;
        },
        read({ id, attributes, text }) {
            const geometry = Object.fromEntries(dimensions.map(name => [name, attributes[name]]));
            const leaf = new TestLeaf(id, tag, geometry, tag === 'text' ? text : undefined);
            if (attributes.fill !== undefined) leaf.setAttribute('fill', attributes.fill);
            return leaf;
        },
    };
}

function fixture() {
    const extensions = new ExtensionRegistry();
    extensions.stage(context => {
        context.shape(leafProvider('rect', ['x', 'y', 'width', 'height']));
        context.shape(leafProvider('text', ['x', 'y']));
        new BoxPlugin().activate(context);
    });
    const shapes = new ShapeRegistry(extensions);
    const router = new AttributeRouter(extensions);
    const services = { setAttribute: (doc, id, name, value) => router.set(doc, id, name, value) };
    const codec = new SvgCodec(shapes, services);
    const files = new Map();
    const session = new EditorSession({ read: path => files.get(path) }, codec, services);
    session.initialize(800, 600);
    const edit = (summary, action) => session.executeEdit({
        apply(draft) {
            action(draft);
            return summary;
        },
    });
    const addBox = (id, parent) => edit('create ' + id, doc => {
        doc.add(shapes.create('box', id, ['120', '100', '160', '60', '开始']), parent);
    });
    const set = (id, name, value) => edit('set ' + name, doc => doc.setAttribute(id, name, value));
    const tree = () => session.document().tree();
    return { extensions, shapes, codec, files, session, edit, addBox, set, tree };
}

test('the registered template creates real container views, delegates both leaves, and decorates only boxes', () => {
    const { addBox, edit, extensions, session } = fixture();
    addBox('outer');
    addBox('inner', 'outer');
    const outer = session.document().describe('outer');
    assert.equal(outer.tag, 'g');
    assert.equal(outer.kind, 'box');
    assert.equal(outer.isContainer, true);
    assert.deepEqual(outer.children.map(child => child.id), ['outer-rect', 'outer-label', 'inner']);
    assert.deepEqual(outer.children[0].attributes, { x: '120', y: '100', width: '160', height: '60', fill: '#4a90d9' });
    assert.deepEqual(outer.children[1].attributes, { x: '140', y: '135' });
    assert.equal(outer.children[1].text, '开始');
    const lines = new TreeRenderer(extensions).render(session.document()).split('\n');
    assert.deepEqual(lines.filter(line => line.includes('(box)')), ['└── g#outer (box)', '    └── g#inner (box)']);

    edit('move', doc => doc.move('outer', 3, -2));
    edit('scale', doc => doc.scale('outer', 2));
    for (const id of ['outer', 'inner']) {
        const rect = session.document().describe(id + '-rect');
        assert.deepEqual(rect.attributes, { x: '246', y: '196', width: '320', height: '120', fill: '#4a90d9' });
        assert.deepEqual(session.document().describe(id + '-label').attributes, { x: '286', y: '266' });
    }
});

test('box arguments admit zero and fractional dimensions and reject invalid input or a nonfinite label position', () => {
    const { edit, session, shapes, tree } = fixture();
    const create = args => edit('create edge', doc => doc.add(shapes.create('box', 'edge', args)));
    const badInputs = [
        [['1', '2', '3', '4'], 'invalid parameters for box'],
        [['1', '2', '3', '4', 'title', 'extra'], 'invalid parameters for box'],
        [['0', '0', '-1', '1', 'title'], 'dimension must be non-negative'],
        [['0', '0', '1', '-1', 'title'], 'dimension must be non-negative'],
        [['NaN', '0', '1', '1', 'title'], 'invalid number: NaN'],
        [['0', '1e309', '1', '1', 'title'], 'number must be finite'],
        [[String(Number.MAX_VALUE), '0', String(Number.MAX_VALUE), '1', 'title'], 'number must be finite'],
    ];
    for (const [args, message] of badInputs) {
        assert.throws(() => create(args), new Error(message));
        assert.deepEqual(tree(), []);
    }
    assert.throws(() => session.undo(), /undo not allowed after io command/);
    create(['-2', '3', '0', '0', '']);
    const point = session.document().describe('edge-label');
    assert.deepEqual(point.attributes, { x: '-2', y: '3' });
    assert.equal(point.text, '');
    session.undo();
    create(['-0.25', '1.5', '4.5', '6', ' 含 空格 ']);
    const label = session.document().describe('edge-label');
    assert.deepEqual(label.attributes, { x: '0.3125', y: '5' });
    assert.equal(label.text, ' 含 空格 ');
});

test('fill and label affect independent children and each yields exactly one reversible edit', () => {
    const { addBox, session, set, tree } = fixture();
    addBox('n');
    const original = tree();
    set('n', 'fill', '#f5a623');
    const filled = tree();
    assert.equal(filled[0].children[0].attributes.fill, '#f5a623');
    assert.deepEqual(filled[0].attributes, original[0].attributes);
    assert.deepEqual(filled[0].children[1], original[0].children[1]);
    set('n', 'label', '处理数据 v2');
    const labelled = tree();
    assert.equal(labelled[0].children[1].text, '处理数据 v2');
    assert.deepEqual(labelled[0].children[0], filled[0].children[0]);
    assert.equal(session.undo(), 'undone: set label');
    assert.deepEqual(tree(), filled);
    assert.equal(session.undo(), 'undone: set fill');
    assert.deepEqual(tree(), original);
    assert.equal(session.redo(), 'redone: set fill');
    assert.deepEqual(tree(), filled);
    assert.equal(session.redo(), 'redone: set label');
    assert.deepEqual(tree(), labelled);

    assert.throws(() => set('n-rect', 'label', 'invalid'), /unknown attribute: label/);
    set('n-rect', 'fill', 'red');
    assert.equal(tree()[0].children[0].attributes.fill, 'red');
});

test('conflicts and a throwing handler at a live redo point preserve both history stacks', () => {
    const { addBox, extensions, session, set, tree } = fixture();
    addBox('n');
    const initial = tree();
    set('n', 'label', 'before conflict');
    const changed = tree();
    session.undo();

    let conflictingCalls = 0;
    extensions.stage(context => {
        context.attribute({
            name: 'other-fill',
            handles: (view, attr) => view.kind === 'box' && attr === 'fill',
            apply() { conflictingCalls++; },
        });
        context.attribute({
            name: 'failing-edit',
            handles: (view, attr) => view.kind === 'box' && attr === 'fail',
            apply(id, _attr, value, draft) {
                draft.setDefaultAttribute(id + '-rect', 'fill', value);
                assert.equal(draft.describe(id + '-rect').attributes.fill, value);
                throw new Error('injected after changing rect');
            },
        });
    });
    assert.throws(() => set('n', 'fill', 'pink'), new Error('ambiguous attribute handler: n/fill'));
    assert.equal(conflictingCalls, 0);
    assert.deepEqual(tree(), initial);
    assert.throws(() => set('n', 'fail', 'pink'), new Error('injected after changing rect'));
    assert.deepEqual(tree(), initial);
    assert.equal(session.redo(), 'redone: set label');
    assert.deepEqual(tree(), changed);
    session.undo();
    assert.equal(session.undo(), 'undone: create n');
    assert.deepEqual(tree(), []);
    assert.throws(() => session.undo(), /nothing to undo/);
});

test('collisions with either derived ID reject the entire candidate subtree', () => {
    for (const id of ['n-rect', 'n-label']) {
        const { shapes, session, addBox, edit, tree } = fixture();
        edit('sentinel', doc => doc.add(shapes.create('text', id, ['1', '2', 'keep'])));
        const before = tree();
        assert.throws(() => addBox('n'), new Error('id already exists: ' + id));
        assert.deepEqual(tree(), before);
        assert.equal(session.undo(), 'undone: sentinel');
        assert.deepEqual(tree(), []);
    }
});

test('both mandatory direct children are protected, while deleting the enclosing subtree is reversible', () => {
    const { addBox, edit, session, tree } = fixture();
    addBox('outer');
    addBox('inner', 'outer');
    const before = tree();
    for (const [id, tag] of [['inner-rect', 'rect'], ['inner-label', 'text']]) {
        const missingPart = new Error(`box inner requires direct ${tag} child: ${id}`);
        assert.throws(() => edit('delete part', doc => doc.delete(id)), missingPart);
        assert.throws(() => edit('reparent part', doc => doc.addTo('outer', id)), missingPart);
    }
    assert.throws(() => edit('ungroup', doc => doc.ungroup('inner')), new Error('cannot ungroup composite shape: inner'));
    assert.deepEqual(tree(), before);
    edit('delete outer', doc => doc.delete('outer'));
    assert.deepEqual(tree(), []);
    assert.equal(session.undo(), 'undone: delete outer');
    assert.deepEqual(tree(), before);
    assert.equal(session.undo(), 'undone: create inner');
    assert.deepEqual(tree()[0].children.map(child => child.id), ['outer-rect', 'outer-label']);
});

test('reading serialized boxes restores their behavior; malformed direct parts and duplicate IDs reject the whole read', () => {
    const { addBox, codec, files, session, set, tree } = fixture();
    addBox('n');
    set('n', 'label', 'A & B <中文>');
    const expected = tree();
    const xml = codec.encode(session.document());
    assert.match(xml, /<g id="n" data-kind="box"/);
    files.set('good.svg', xml);
    session.read('good.svg');
    assert.deepEqual(tree(), expected);
    set('n', 'label', 'after read');
    const edited = tree();
    session.undo();

    const wrap = children => '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60">' +
        '<g id="n" data-kind="box">' + children + '</g></svg>';
    const rect = '<rect id="n-rect" x="0" y="0" width="1" height="1"/>';
    const label = '<text id="n-label" x="0" y="0">label</text>';
    const corruptions = [
        [rect, 'box n requires direct text child: n-label'],
        [label, 'box n requires direct rect child: n-rect'],
        [label + '<text id="n-rect" x="0" y="0"/>', 'box n requires direct rect child: n-rect'],
        [rect + rect + label, 'id already exists: n-rect'],
    ];
    for (const [children, reason] of corruptions) {
        files.set('bad.svg', wrap(children));
        assert.throws(() => session.read('bad.svg'), new Error('invalid SVG: ' + reason));
        assert.deepEqual(tree(), expected);
    }
    assert.equal(session.redo(), 'redone: set label');
    assert.deepEqual(tree(), edited);
});
