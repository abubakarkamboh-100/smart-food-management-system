"""Fetch an educational sample, without redistributing source images."""
import subprocess,json,random,concurrent.futures,pathlib,sys
repo="sbartleman/fresh-and-rotten-fruit"
data=json.loads(subprocess.check_output(["curl","-fsSL","https://huggingface.co/api/datasets/"+repo]))
root=pathlib.Path(sys.argv[1])
def fetch(path):
    out=root/path
    out.parent.mkdir(exist_ok=True,parents=True)
    if not out.exists():
        subprocess.run(["curl","-fsSL","--retry","2","--max-time","40","https://huggingface.co/datasets/"+repo+"/resolve/"+data['sha']+"/"+path,"-o",str(out)],check=True)
paths=[]
for split,n in [('Train',60),('Test',25)]:
    for label in ['freshbanana','rottenbanana']:
        pool=sorted(i['rfilename'] for i in data['siblings'] if i['rfilename'].startswith(f'dataset2/{split}/{label}/'))
        paths+=random.Random(39).sample(pool,n)
list(concurrent.futures.ThreadPoolExecutor(6).map(fetch,paths))
