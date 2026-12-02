import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { CodeAssembly, CodePlugin, ConfigAssembly, PluginManager, Repl, Runtime } from '@svgframe/host';
import BoxPlugin from '@svgframe/plugin-shape-box';
import StarPlugin from '@svgframe/plugin-tree-star';
import { MemoryStore } from '../fixtures/MemoryStore.js';

type Addon = 'box' | 'star';
const packages = {
    box: { name: '@svgframe/plugin-shape-box', manifest: 'plugins/box/package.json', plugin: BoxPlugin },
    star: { name: '@svgframe/plugin-tree-star', manifest: 'plugins/tree-star/package.json', plugin: StarPlugin },
} as const;

async function start(mode: 'code' | 'config', order: readonly Addon[] = ['box', 'star']) {
    const store = new MemoryStore();
    const runtime = new Runtime(store);
    const manager = new PluginManager(runtime.registry);
    if (mode === 'code') {
        const entries = order.map(key => new CodePlugin(resolve(packages[key].manifest), packages[key].plugin));
        assert.deepEqual(new CodeAssembly(manager).load(entries), []);
    } else {
        mkdirSync('.phase2-work', { recursive: true });
        const directory = mkdtempSync(resolve('.phase2-work/star-config-'));
        try {
            const file = join(directory, 'plugins.config.json');
            const plugins = order.map(key => ({ module: packages[key].name, enabled: true }));
            for (const key of ['box', 'star'] as const) {
                if (!order.includes(key)) plugins.push({ module: packages[key].name, enabled: false });
            }
            writeFileSync(file, JSON.stringify({ plugins }));
            assert.deepEqual(await new ConfigAssembly(manager).load(file), []);
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    }
    const repl = new Repl(runtime.dispatcher, runtime.session);
    function run(command: string) {
        const result = repl.evaluate(command);
        assert.ok(result !== undefined, command);
        assert.doesNotMatch(result, /^error:/m, command + '\n' + result);
        return result;
    }
    function marks(...ids: string[]) {
        const lines = run('tree').split('\n').filter(line => line.endsWith(' *'));
        assert.deepEqual(lines.map(line => line.startsWith('svg (') ? 'svg' : line.match(/#(\S+)/)![1]), ids);
    }
    return { run, marks, repl, store, runtime };
}

test('successful save, save-as, read and init establish clean baselines for subsequent edits', async () => {
    const { run, marks } = await start('code');
    run('init 80 60');
    marks();
    run('create g outer');
    run('create box p 1 2 16 6 "原文" in outer');
    run('create circle sibling 1 2 3');
    marks('svg', 'outer', 'p', 'p-rect', 'p-label', 'sibling');
    run('save first.svg');
    marks();
    run('set p label "改后"');
    marks('svg', 'outer', 'p', 'p-label');
    assert.match(run('tree p'), /^g#p \(box\) \*\n/);
    run('undo');
    marks();
    run('redo');
    marks('svg', 'outer', 'p', 'p-label');
    run('save second.svg');
    marks();
    run('set p label "原文"');
    marks('svg', 'outer', 'p', 'p-label');
    run('set p label "改后"');
    marks();
    run('read first.svg');
    assert.match(run('tree p-label'), /"原文"$/);
    marks();
    run('set p label "改后"');
    marks('svg', 'outer', 'p', 'p-label');
    run('init 33 44');
    assert.equal(run('tree'), 'svg (33x44)');
});

test('changes to membership, order or canvas size mark only the affected rows and ancestors', async () => {
    const { run, marks } = await start('config', ['star']);
    run('init 80 60');
    run('create g outer');
    run('create g left in outer');
    run('create g right in outer');
    run('create circle a 1 2 3 in left');
    run('create circle b 4 5 6 in left');
    run('save scene.svg');
    marks();
    run('front a');
    marks('svg', 'outer', 'left');
    run('undo');
    marks();
    run('addto right a');
    marks('svg', 'outer', 'left', 'right');
    run('undo');
    marks();
    run('delete b');
    assert.doesNotMatch(run('tree'), /circle#b/);
    marks('svg', 'outer', 'left');
    run('undo');
    marks();
    run('canvas 81 60');
    marks('svg');
    run('canvas');
    marks('svg');
    run('canvas 80 60');
    marks();
});

test('failed edit, missing/invalid input and failed save preserve a dirty document and its redo branch', async () => {
    const { run, marks, repl, store } = await start('code');
    run('init');
    run('create box p 1 2 16 6 "A"');
    run('save saved.svg');
    run('set p label "B"');
    run('set p fill red');
    const afterBoth = run('tree');
    run('undo');
    marks('svg', 'p', 'p-label');
    const beforeFailure = run('tree');
    store.write('bad.svg', '<svg>');
    store.failWrites();
    for (const [command, diagnostic] of [
        ['delete p-label', /^error: box p requires direct text child: p-label$/],
        ['read missing.svg', /^error: missing file$/],
        ['read bad.svg', /^error: invalid SVG:/],
        ['save saved.svg', /^error: write fault$/],
    ] as const) {
        assert.match(repl.evaluate(command)!, diagnostic);
        assert.equal(run('tree'), beforeFailure);
    }
    run('redo');
    assert.equal(run('tree'), afterBoth);
    run('undo');
    run('undo');
    marks();
});

test('both assembly paths honor plugin activation order and each subset of enabled plugins', async () => {
    const cases: ReadonlyArray<readonly [readonly Addon[], string]> = [
        [['box', 'star'], 'g#n (box) *'],
        [['star', 'box'], 'g#n * (box)'],
        [['box'], 'g#n (box)'],
        [['star'], 'g#n *'],
        [[], 'g#n'],
    ];
    for (const [order, expectedRow] of cases) {
        const output: Buffer[] = [];
        const withBox = order.includes('box');
        for (const mode of ['code', 'config'] as const) {
            const { run, repl } = await start(mode, order);
            run('init');
            if (withBox) {
                run('create box n 1 2 16 6 "A"');
            } else {
                assert.match(repl.evaluate('create box n 1 2 16 6 "A"')!, /^error: unknown shape type: box/);
                run('create g n');
            }
            assert.equal(run('tree n').split('\n')[0], expectedRow);
            output.push(Buffer.from(run('tree'), 'utf8'));
        }
        assert.deepEqual(output[0], output[1]);
    }
});

test('disabling just a decorator keeps the box provider and label handler available', async () => {
    for (const [disabled, expected] of [
        ['box-type-label', 'g#p *'],
        ['modified-star', 'g#p (box)'],
    ] as const) {
        const { run, runtime } = await start('code');
        runtime.registry.disableDecorator(disabled);
        run('init');
        run('create box p 1 2 16 6 "A"');
        run('save shape.svg');
        run('set p label "B"');
        assert.equal(run('tree p').split('\n')[0], expected);
        assert.equal(runtime.session.document().describe('p-label').text, 'B');
    }
});

test('with both decorators disabled, tree matches the frozen final section 6 tree bytes', async () => {
    const { run, runtime } = await start('config');
    runtime.registry.disableDecorator('box-type-label');
    runtime.registry.disableDecorator('modified-star');
    const prefix = 'doc/phase2/baseline/final/section6.';
    const commands = readFileSync(prefix + 'input.txt', 'utf8').split(/\r?\n/);
    const firstTree = commands.indexOf('tree');
    assert.ok(firstTree > 0);
    commands.slice(0, firstTree).forEach(run);
    const transcript = readFileSync(prefix + 'stdout.log');
    const prompt = Buffer.from('svg> ');
    const treeStart = transcript.indexOf('svg> svg (');
    assert.ok(treeStart >= 0);
    const end = transcript.indexOf('\nsvg> ', treeStart);
    assert.ok(end > treeStart);
    assert.deepEqual(Buffer.from(run('tree')), transcript.subarray(treeStart + prompt.length, end));
});
