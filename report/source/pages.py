import subprocess, json, re, sys
n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo','report.pdf'],capture_output=True,text=True).stdout).group(1))
txt = [subprocess.run(['pdftotext','-f',str(i),'-l',str(i),'-layout','report.pdf','-'],capture_output=True,text=True).stdout for i in range(1,n+1)]
heads = json.loads(subprocess.run(['node','-e',"const C=require('./content.js');console.log(JSON.stringify(C.filter(x=>x.k=='h1'||x.k=='h2').map(x=>x.t)))"],capture_output=True,text=True).stdout)
heads += ['참고 문헌','부록: 저장소의 증거 파일']
first = next(i for i,t in enumerate(txt) if re.search(r'^\s*1\. 서론\s*$', t, re.M) and '목차' not in t)
res = {}
for h in heads:
    for i in range(first, n):
        if any(l.replace(' ','').startswith(h.replace(' ','')[:10]) for l in txt[i].splitlines() if l.strip()):
            res[h] = i-first+1; break
    else: print('MISSING', h)
json.dump(res, open('pages.json','w'), ensure_ascii=False)
print(first, res)
