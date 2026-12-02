import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

test('code assembly replays section 6.1 B with the recorded streams and SVG bytes', () => {
    const evidence = resolve('doc/phase2/verification/box-code');
    const input = readFileSync('doc/transcript/section6_1b.txt');
    mkdirSync('.phase2-work', { recursive: true });
    const cwd = mkdtempSync(resolve('.phase2-work/box-session-'));
    try {
        const result = spawnSync(process.execPath, [resolve('examples/plugins/box-code.mjs')], { cwd, input });
        assert.ifError(result.error);
        assert.equal(result.status, 0);
        assert.equal(result.stderr.length, 0);
        assert.doesNotMatch(result.stdout.toString('utf8'), /error:|warning:/);
        assert.match(result.stdout.toString('utf8'), /saved to flowchart-box\.svg \(8 elements\)/);
        assert.deepEqual(result.stdout, readFileSync(join(evidence, 'stdout.log')));
        assert.deepEqual(result.stderr, readFileSync(join(evidence, 'stderr.log')));
        assert.deepEqual(readFileSync(join(cwd, 'flowchart-box.svg')), readFileSync(join(evidence, 'flowchart-box.svg')));
    } finally {
        rmSync(cwd, { recursive: true, force: true });
    }
});
