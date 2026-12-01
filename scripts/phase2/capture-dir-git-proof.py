from pathlib import Path
import subprocess,os,json,uuid
ROOT=Path('.').resolve();base=subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()
def git(*args,env=None):return subprocess.check_output(['git',*args],env=env).decode().strip()
proofs={}
for mode in ['code','config']:
 ref='refs/heads/proof/dir-'+mode
 assert subprocess.run(['git','show-ref','--verify','--quiet',ref]).returncode!=0,'proof ref already exists'
 index=ROOT/'.phase2-work'/('dir-index-'+uuid.uuid4().hex);env=dict(os.environ,GIT_INDEX_FILE=str(index))
 git('read-tree',base,env=env)
 paths=['plugins/dir','package.json','package-lock.json']+(['examples/plugins/dir-code.mjs'] if mode=='code' else ['plugins.config.json'])
 subprocess.run(['git','add','--',*paths],env=env,check=True,stdout=subprocess.DEVNULL)
 tree=git('write-tree',env=env)
 commit=subprocess.check_output(['git','commit-tree',tree,'-p',base,'-m','proof(dir): independent '+mode+' assembly integration']).decode().strip()
 subprocess.run(['git','update-ref',ref,commit,'0'*40],check=True)
 diff=git('diff','--name-status',base,commit)
 protected=['packages/core','packages/host','packages/builtins','plugins/stats','tests/plugins/sample','src']
 for path in protected:
  assert Path(path).exists();assert not git('diff','--name-only',base,commit,'--',path)
 proofs[mode]={'ref':ref,'base':base,'commit':commit,'pathsIncluded':paths,'actualNameStatus':diff,'protectedPathsExistAndUnchanged':protected}
 out=ROOT/'doc/phase2/verification/dir';out.mkdir(parents=True,exist_ok=True);(out/(mode+'.git-diff.txt')).write_text(diff+'\n',encoding='utf-8')
(out/'git-evidence.json').write_text(json.dumps(proofs,indent=2)+'\n',encoding='utf-8')
print(json.dumps({mode:data['commit'] for mode,data in proofs.items()}))
