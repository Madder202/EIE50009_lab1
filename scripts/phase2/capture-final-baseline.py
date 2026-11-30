"""Capture immutable final evidence; no production modules are changed.
Run once: python scripts/phase2/capture-final-baseline.py
Existing manifest refuses overwrite. All temporary files stay in .phase2-work.
"""
from pathlib import Path
import hashlib, io, json, os, shutil, subprocess, sys, uuid, zipfile
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'doc/phase2/baseline/final'
if (OUT / 'manifest.json').exists():
    raise SystemExit('Baseline already frozen; refusing to replace it.')
def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)
revision = git('rev-parse', 'final^{}').decode().strip()
work = ROOT / '.phase2-work' / ('final-' + uuid.uuid4().hex)
work.mkdir(parents=True)
archive = git('archive', '--format=zip', revision)
with zipfile.ZipFile(io.BytesIO(archive)) as z:
    for name in z.namelist():
        if not (work / name).resolve().is_relative_to(work.resolve()):
            raise RuntimeError('Unsafe archive path')
    z.extractall(work)
OUT.mkdir(parents=True, exist_ok=True)
env = dict(os.environ, NO_COLOR='1', FORCE_COLOR='0')
steps = []
for label, command in [('install', 'npm ci --no-audit --no-fund'), ('tests', 'npm test'), ('typecheck', 'npm run check')]:
    result = subprocess.run(['powershell', '-NoProfile', '-Command', command + '; exit $LASTEXITCODE'], cwd=work, env=env, capture_output=True)
    (OUT / (label + '.stdout.log')).write_bytes(result.stdout)
    (OUT / (label + '.stderr.log')).write_bytes(result.stderr)
    steps.append({'name': label, 'command': command, 'exitCode': result.returncode})
    if result.returncode:
        raise SystemExit('Baseline step failed: ' + label)
node = shutil.which('node')
assert node
runs = []
for name, source in [('section6', work / 'examples/acceptance/section6.txt'), ('section6_1a', work / 'examples/acceptance/section6_1a.txt'), ('all-commands', ROOT / 'doc/transcript/all-commands.txt')]:
    directory = work / ('replay-' + name)
    directory.mkdir()
    shutil.copyfile(work / 'examples/acceptance/other.svg', directory / 'other.svg')
    raw_input = source.read_bytes()
    (OUT / (name + '.input.txt')).write_bytes(raw_input)
    result = subprocess.run([node, str(work / 'dist/src/bootstrap/Main.js')], cwd=directory, input=raw_input, env=env, capture_output=True)
    (OUT / (name + '.stdout.log')).write_bytes(result.stdout)
    (OUT / (name + '.stderr.log')).write_bytes(result.stderr)
    assert result.returncode == 0 and not result.stderr, name
    for svg in directory.glob('*.svg'):
        (OUT / (name + '.' + svg.name)).write_bytes(svg.read_bytes())
    runs.append({'name': name, 'command': 'node <final-build>/dist/src/bootstrap/Main.js', 'cwd': 'isolated replay directory with other.svg', 'exitCode': result.returncode})
files = {p.name: {'bytes': p.stat().st_size, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(OUT.iterdir()) if p.is_file()}
metadata = {'date': '2026-11-30', 'ref': 'final', 'commit': revision, 'source': 'git archive of resolved commit, independent npm ci/build/test', 'node': subprocess.check_output([node, '--version']).decode().strip(), 'steps': steps, 'runs': runs, 'cliOutput': 'raw stdout/stderr bytes; no trimming, prompt removal or newline normalization', 'files': files}
(OUT / 'manifest.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Frozen final baseline:', revision)
print('Test stdout and three raw CLI transcripts preserved in', OUT.relative_to(ROOT))
