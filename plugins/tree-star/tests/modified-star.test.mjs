import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    ContainerShape, DocumentEvents, EditorSession, ExtensionRegistry, ShapeRegistry, SvgCodec,
} from '@svgframe/core';
import ModifiedStarPlugin from '../dist/index.js';

// A minimal container provider lets the real editor publish success/failure events
// without installing any production shapes, commands or other decorators.
class TestGroup extends ContainerShape {
    get tag() { return 'g'; }
    clone() {
        const result = new TestGroup(this.id);
        this.copyChildrenTo(result);
        return result;
    }
}

function editor(plugin = new ModifiedStarPlugin()) {
    const registry = new ExtensionRegistry();
    registry.stage(context => {
        plugin.activate(context);
        context.shape({
            name: 'g',
            syntax: 'g',
            create: id => new TestGroup(id),
            read({ id, children, attributes }) {
                const group = new TestGroup(id);
                for (const [name, value] of Object.entries(attributes)) {
                    if (name !== 'id') group.setAttribute(name, value);
                }
                children.forEach(child => group.insertOwned(child));
                return group;
            },
        });
    });
    const files = new Map();
    const store = {
        read(path) {
            if (!files.has(path)) throw new Error('missing test file');
            return files.get(path);
        },
        write(path, contents) {
            if (path === 'readonly.svg') throw new Error('test write denied');
            files.set(path, contents);
        },
    };
    const events = new DocumentEvents(registry);
    const session = new EditorSession(store, new SvgCodec(new ShapeRegistry(registry)), undefined, events);
    session.initialize(800, 600);
    const edit = apply => session.executeEdit({ apply(doc) { apply(doc); return 'test edit'; } });
    const rows = () => markedRows(registry.decorators()[0], events.snapshot(session.document()));
    return { session, edit, rows, files };
}

function markedRows(decorator, snapshot) {
    const marks = [];
    function check(line, id) {
        const label = decorator.decorate(line, snapshot);
        if (label === undefined) return;
        assert.equal(label, ' *');
        marks.push(id);
    }
    function visit(node) {
        check({ root: false, node }, node.id);
        node.children.forEach(visit);
    }
    check({ root: true }, null);
    snapshot.nodes.forEach(visit);
    return marks;
}

test('create, save, edit, undo to savepoint, redo and save-as follow content', () => {
    const { session, edit, rows } = editor();
    assert.deepEqual(rows(), []);
    edit(doc => {
        doc.add(new TestGroup('outer'));
        doc.add(new TestGroup('inner'), 'outer');
        doc.add(new TestGroup('target'), 'inner');
        doc.add(new TestGroup('sibling'), 'outer');
    });
    assert.deepEqual(rows(), [null, 'outer', 'inner', 'target', 'sibling']);
    session.save('one.svg');
    assert.deepEqual(rows(), []);
    edit(doc => doc.setAttribute('target', 'fill', 'red'));
    assert.deepEqual(rows(), [null, 'outer', 'inner', 'target']);
    session.undo();
    assert.deepEqual(rows(), []);
    session.redo();
    assert.deepEqual(rows(), [null, 'outer', 'inner', 'target']);
    session.save('two.svg');
    assert.deepEqual(rows(), []);
    edit(doc => doc.setAttribute('target', 'fill', 'red'));
    assert.deepEqual(rows(), []);
    session.read('one.svg');
    assert.deepEqual(rows(), []);
    assert.deepEqual(session.document().describe('target').attributes, {});
});

test('delete, reorder, reparent and resize mark only changed subtrees and their ancestors', () => {
    const { session, edit, rows } = editor();
    edit(doc => {
        doc.add(new TestGroup('a'));
        doc.add(new TestGroup('b'));
        doc.add(new TestGroup('first'), 'a');
        doc.add(new TestGroup('second'), 'a');
    });
    session.save('parts.svg');
    for (const [action, expected] of [
        [doc => doc.delete('first'), [null, 'a']],
        [doc => doc.front('first'), [null, 'a']],
        [doc => doc.addTo('b', 'second'), [null, 'a', 'b']],
        [doc => doc.front('a'), [null]],
    ]) {
        edit(action);
        assert.deepEqual(rows(), expected);
        session.undo();
        assert.deepEqual(rows(), []);
    }
    session.canvas(801, 600);
    assert.deepEqual(rows(), [null]);
    session.canvas();
    assert.deepEqual(rows(), [null]);
    session.canvas(800, 600);
    assert.deepEqual(rows(), []);
    edit(doc => doc.delete('a'));
    assert.deepEqual(rows(), [null]);
    session.initialize(320, 200);
    assert.deepEqual(rows(), []);
});

test('failed edit, read and save preserve dirty content, the savepoint and the redo branch', () => {
    const { session, edit, rows, files } = editor();
    edit(doc => doc.add(new TestGroup('node')));
    session.save('saved.svg');
    edit(doc => doc.setAttribute('node', 'fill', 'red'));
    edit(doc => doc.setAttribute('node', 'stroke', 'blue'));
    session.undo();
    const dirty = [null, 'node'];
    assert.deepEqual(rows(), dirty);
    files.set('malformed.svg', '<svg>');
    for (const [action, message] of [
        [() => edit(doc => { doc.delete('node'); throw new Error('after candidate write'); }), /after candidate write/],
        [() => session.read('missing.svg'), /missing test file/],
        [() => session.read('malformed.svg'), /invalid SVG/],
        [() => session.save('readonly.svg'), /test write denied/],
    ]) {
        assert.throws(action, message);
        assert.deepEqual(rows(), dirty);
        assert.deepEqual(session.document().describe('node').attributes, { fill: 'red' });
    }
    session.redo();
    assert.deepEqual(session.document().describe('node').attributes, { fill: 'red', stroke: 'blue' });
    session.undo();
    session.undo();
    assert.deepEqual(rows(), []);
    edit(doc => doc.setAttribute('node', 'fill', 'green'));
    session.read('saved.svg');
    assert.deepEqual(rows(), []);
    assert.deepEqual(session.document().describe('node').attributes, {});
});

test('each activation isolates the savepoint even when the same plugin instance is reused', () => {
    const plugin = new ModifiedStarPlugin();
    const a = editor(plugin);
    const b = editor(plugin);
    for (const e of [a, b]) e.edit(doc => doc.add(new TestGroup('same')));
    a.session.save('a.svg');
    assert.deepEqual(a.rows(), []);
    assert.deepEqual(b.rows(), [null, 'same']);
    b.session.save('b.svg');
    b.edit(doc => doc.delete('same'));
    assert.deepEqual(b.rows(), [null]);
    assert.deepEqual(a.rows(), []);
});

test('local comparison covers tag, kind, text, attributes and container capability independently of key order', () => {
    let decorator;
    new ModifiedStarPlugin().activate({ decorator(value) { decorator = value; } });
    const leaf = {
        id: 'svg', tag: 'note', kind: 'annotation', text: '', isContainer: false,
        attributes: { x: '1', y: '2' }, children: [],
    };
    const snapshot = overrides => ({ width: 10, height: 20, nodes: [{ ...leaf, ...overrides }] });
    const saved = snapshot({});
    decorator.onDocumentEvent({ type: 'read', sequence: 1, before: null, after: saved });
    assert.deepEqual(markedRows(decorator, snapshot({ attributes: { y: '2', x: '1' } })), []);
    for (const changed of [
        { tag: 'another' }, { kind: 'different' }, { text: undefined }, { text: '中文' },
        { isContainer: true }, { attributes: { x: '1', y: '3' } }, { attributes: { x: '1' } },
    ]) {
        assert.deepEqual(markedRows(decorator, snapshot(changed)), [null, 'svg']);
    }
});
