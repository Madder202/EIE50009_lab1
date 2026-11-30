"""Run CLI clean install, tests and typecheck; capture real raw logs inside repo.
Usage: python scripts/phase2/verify-stage2.py <new-output-directory>
Refuses to overwrite prior evidence. This does not install/retest VSCode.
"""
from pathlib import Path
import hashlib, json, os, subprocess, sys
ROOT=Path(__file__).resolve().parents[2]
if len(sys.argv)!=2:raise SystemExit('output directory required')
OUT=(ROOT/sys.argv[1]).resolve()
if not OUT.is_relative_to(ROOT):raise SystemExit('output must stay inside project')
if OUT.exists():raise SystemExit('output already exists; choose a new directory')
OUT.mkdir(parents=True)
env=dict(os.environ,NO_COLOR='1',FORCE_COLOR='0')
inputs={}
for folder in ['src','packages','tests','scripts/phase2']:
    for path in sorted((ROOT/folder).rglob('*')):
        if path.is_file() and not any(part in ['dist','node_modules','__pycache__'] for part in path.parts):inputs[path.relative_to(ROOT).as_posix()]=hashlib.sha256(path.read_bytes()).hexdigest()
for name in ['package.json','package-lock.json','tsconfig.json','plugins.config.json','.gitattributes']:
    path=ROOT/name
    if path.exists():inputs[name]=hashlib.sha256(path.read_bytes()).hexdigest()
steps=[]
for label,command in [('install','npm ci --no-audit --no-fund'),('tests','npm test'),('typecheck','npm run check')]:
    result=subprocess.run(['powershell','-NoProfile','-Command',command+'; exit $LASTEXITCODE'],cwd=ROOT,env=env,capture_output=True)
    for stream in ['stdout','stderr']:(OUT/(label+'.'+stream+'.log')).write_bytes(getattr(result,stream))
    steps.append({'name':label,'command':command,'exitCode':result.returncode})
    print(label,':',result.returncode,flush=True)
    if result.returncode:break
metadata={'base':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),'note':'working-tree verification before implementation commit','steps':steps,'inputs':inputs,'files':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(OUT.iterdir())}}
(OUT/'manifest.json').write_text(json.dumps(metadata,indent=2)+'\n',encoding='utf-8')
if any(step['exitCode'] for step in steps):raise SystemExit(1)
