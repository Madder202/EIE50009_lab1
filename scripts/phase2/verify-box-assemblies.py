"""Rebuild the two sibling box commits and compare three real CLI sessions.
Run from anywhere: python scripts/phase2/verify-box-assemblies.py <new-output-dir>
Relative output paths are resolved from the project root. Requires Git, npm and Node.
"""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
BASE = '959e3edffcd5bebe52b00231369d784a6706e7d2'
COMMITS = {'code': '7c0c7ba7ecf33db54c49a03c0b9a660305fe39b8',
           'config': '8e562073d10315d0fe50861501711b5466b25d2d'}
PLUGINS = ['@svgframe/plugin-stats', '@svgframe/plugin-dir', '@svgframe/plugin-shape-box']
PACKAGES = ['@svgframe/' + name for name in ('core', 'builtins', 'host')] + PLUGINS
BASELINE = 'doc/phase2/baseline/final/section6.'
BOX_LOG = 'doc/phase2/verification/box-code/'
ENV = dict(os.environ, NO_COLOR='1', FORCE_COLOR='0', npm_config_update_notifier='false')

# Used only in a separate startup with empty stdin. All transcript runs use plain node.
PROBE = """
import { PluginManager } from '@svgframe/host';
import { realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const resolved = Object.fromEntries(JSON.parse(process.env.BOX_CHECK_PACKAGES).map(name =>
    [name, realpathSync(fileURLToPath(import.meta.resolve(name)))]));
const activations = [];
const activate = PluginManager.prototype.activate;
PluginManager.prototype.activate = function(manifest, definition, options = {}, reference) {
    const result = activate.call(this, manifest, definition, options, reference);
    activations.push({name: manifest.name, options, error: result ?? null});
    return result;
};
process.on('exit', () => writeFileSync(process.env.BOX_CHECK_TRACE,
    JSON.stringify({resolved, activations}, null, 2) + '\\n'));
"""
STATS_DIR = b"""dir
init 800 600
stats
create box one 0 0 160 60 "first"
create circle end 200 30 8
create box two 20 30 160 60 "second" in one
tree
stats
dir
"""


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def original(path):
    return git('show', COMMITS['code'] + ':' + path)


def build(mode, checkout, logs):
    commit = COMMITS[mode]
    require(git('rev-parse', commit + '^').decode().strip() == BASE, 'unexpected parent: ' + mode)
    archive = git('archive', '--format=zip', commit)
    with ZipFile(BytesIO(archive)) as source:
        source.extractall(checkout)
    logs.mkdir(parents=True)
    npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
    steps = {}
    for label, args in [('install', ['ci', '--no-audit', '--no-fund']), ('build', ['run', 'build'])]:
        print(mode, label, flush=True)
        result = subprocess.run([npm, *args], cwd=checkout, env=ENV, capture_output=True)
        (logs / (label + '.stdout.log')).write_bytes(result.stdout)
        (logs / (label + '.stderr.log')).write_bytes(result.stderr)
        result.check_returncode()
        steps[label] = {'argv': ['npm', *args], 'exitCode': result.returncode}
    return {'commit': commit, 'tree': git('rev-parse', commit + '^{tree}').decode().strip(),
            'archiveRoot': str(checkout), 'steps': steps}


def cli(mode, checkout):
    if mode == 'code':
        return ['node', str(checkout / 'examples/plugins/box-code.mjs')]
    return ['node', str(checkout / 'dist/src/bootstrap/Main.js'), '--config',
            str(checkout / 'plugins.config.json')]


def check_activation(mode, checkout, cwd, logs):
    probe = checkout / 'verify-box-activation.mjs'
    probe.write_text(PROBE, encoding='utf-8')
    trace = logs / 'activation.json'
    env = dict(ENV, BOX_CHECK_PACKAGES=json.dumps(PACKAGES), BOX_CHECK_TRACE=str(trace))
    command = cli(mode, checkout)
    subprocess.run(['node', '--import', probe.as_uri(), *command[1:]], input=b'', cwd=cwd,
                   env=env, capture_output=True, check=True)
    actual = json.loads(trace.read_bytes())
    expected = [{'name': name, 'options': {}, 'error': None} for name in PLUGINS]
    require(actual['activations'] == expected, 'unexpected plugin activation sequence: ' + mode)
    require(all(Path(actual['resolved'][name]).is_relative_to(checkout) for name in PACKAGES),
            'package resolved outside its own checkout: ' + mode)
    probe.unlink()
    return command


def digest(data):
    return sha256(data).hexdigest()


def snapshot(cwd):
    return {path.relative_to(cwd).as_posix(): digest(path.read_bytes()) if path.is_file() else 'directory'
            for path in sorted(cwd.rglob('*'))}


def replay(name, cwd, evidence, commands, input_bytes, seeds, svg=None):
    cwd.mkdir()
    evidence.mkdir()
    (evidence / 'input.txt').write_bytes(input_bytes)
    for file, contents in seeds.items():
        for folder in (cwd, evidence / 'initial'):
            path = folder / file
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(contents)
    initial = snapshot(cwd)
    recorded = {}
    for mode, command in commands.items():
        require(snapshot(cwd) == initial, 'unequal starting files for ' + name)
        result = subprocess.run(command, cwd=cwd, input=input_bytes, capture_output=True, env=ENV)
        data = {'stdout.log': result.stdout, 'stderr.log': result.stderr}
        for file, raw in data.items():
            (evidence / (mode + '.' + file)).write_bytes(raw)
        result.check_returncode()
        require(not result.stderr, name + ': unexpected stderr from ' + mode)
        if svg:
            saved = cwd / svg
            data[svg] = saved.read_bytes()
            (evidence / (mode + '.' + svg)).write_bytes(data[svg])
            saved.unlink()  # Reset the one allowed output before the other process opens this cwd.
        require(snapshot(cwd) == initial, name + ': unexpected working-directory mutation')
        recorded[mode] = data
    require(recorded['code'] == recorded['config'], name + ': A/B bytes differ')
    raw = recorded['code']
    if name == 'stats-dir':
        listing = b'svg> [DIR]  docs\n[FILE]  .hidden\n[FILE]  z.txt\n'
        require(raw['stdout.log'].count(listing) == 2 and b'error:' not in raw['stdout.log']
                and b'svg> (total 0, containers 0)\n' in raw['stdout.log']
                and b'svg> rect: 2  text: 2  circle: 1  (total 5, containers 2)\n' in raw['stdout.log']
                and raw['stdout.log'].count(b' (box)\n') == 2, 'unexpected stats/dir or box output')
    else:
        prefix = BASELINE if name == 'section6' else BOX_LOG
        for file, actual in raw.items():
            require(actual == original(prefix + file), name + ': differs from prior accepted ' + file)
    return {'cwd': str(cwd), 'initialContents': initial, 'inputSha256': digest(input_bytes),
            'equalBytes': {file: {'size': len(data), 'sha256': digest(data)} for file, data in raw.items()}}


def verify(out):
    require(out.is_relative_to(ROOT) and not out.exists(), 'choose a new output directory inside this project')
    out.mkdir(parents=True)
    scratch = ROOT / '.phase2-work'
    scratch.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix='box-ab-', dir=scratch) as temporary:
        work = Path(temporary)
        sources = {mode: work / mode for mode in COMMITS}
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = {mode: pool.submit(build, mode, source, out / 'build' / mode)
                       for mode, source in sources.items()}
            builds = {mode: future.result() for mode, future in futures.items()}
        commands = {mode: check_activation(mode, source, work, out / 'build' / mode)
                    for mode, source in sources.items()}
        config = sources['config'] / 'plugins.config.json'
        shutil.copyfile(config, out / 'plugins.config.json')
        sessions = {}
        for name, input_bytes, seeds, svg in [
            ('section6', original(BASELINE + 'input.txt'), {'other.svg': original(BASELINE + 'other.svg')}, 'demo.svg'),
            ('section6_1b', original('doc/transcript/section6_1b.txt'), {}, 'flowchart-box.svg'),
            ('stats-dir', STATS_DIR, {'docs/nested.txt': b'nested\n', '.hidden': b'hidden\n', 'z.txt': b'file\n'}, None),
        ]:
            sessions[name] = replay(name, work / name, out / name, commands, input_bytes, seeds, svg)
            print(name, 'identical', flush=True)
        manifest = {'base': BASE, 'builds': builds, 'argv': commands, 'sessions': sessions,
                    'node': subprocess.check_output(['node', '--version'], text=True).strip()}
        (out / 'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    verify((ROOT / sys.argv[1]).resolve())
