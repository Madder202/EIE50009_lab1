from pathlib import Path
import subprocess,os,json,io,zipfile,uuid,concurrent.futures
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'doc/phase2/verification/dir/proof-tests';OUT.mkdir(parents=True,exist_ok=True)
def run(mode):
 ref='proof/dir-'+mode;commit=subprocess.check_output(['git','rev-parse',ref],cwd=ROOT).decode().strip();work=ROOT/'.phase2-work'/('dir-proof-'+uuid.uuid4().hex);work.mkdir()
 archive=subprocess.check_output(['git','archive','--format=zip',commit],cwd=ROOT)
 with zipfile.ZipFile(io.BytesIO(archive)) as z:
  assert all((work/name).resolve().is_relative_to(work.resolve()) for name in z.namelist());z.extractall(work)
 steps=[]
 for label,cmd in [('install','npm ci --no-audit --no-fund'),('tests','npm test')]:
  result=subprocess.run(['powershell','-NoProfile','-Command',cmd+'; exit $LASTEXITCODE'],cwd=work,capture_output=True,env=dict(os.environ,NO_COLOR='1',FORCE_COLOR='0'))
  (OUT/(mode+'.'+label+'.stdout.log')).write_bytes(result.stdout);(OUT/(mode+'.'+label+'.stderr.log')).write_bytes(result.stderr)
  steps.append({'command':cmd,'exitCode':result.returncode});print(mode,label,result.returncode,flush=True)
  if result.returncode:break
 return mode,{'commit':commit,'source':'isolated git archive inside project','steps':steps}
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:results=dict(pool.map(run,['code','config']))
(OUT/'manifest.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
assert all(step['exitCode']==0 for item in results.values() for step in item['steps'])
