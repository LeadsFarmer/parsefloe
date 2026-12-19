import json,subprocess,tempfile,pathlib,queue,threading,zlib,sys
image=sys.argv[1] if len(sys.argv)>1 else 'parsefloe-glama:0.2.1'
fixtures=pathlib.Path(__file__).resolve().parent
version=subprocess.check_output(['docker','run','--rm','--network','none',image,'node','/opt/parsefloe/src/server.js','--version'],text=True).strip()
assert version, 'MCP version missing'
with tempfile.TemporaryDirectory() as d:
    p=pathlib.Path(d);p.chmod(0o755)
    (p/'sample.csv').write_text('name,quantity\nGlamaWidget,42\n');(p/'.hidden.csv').write_text('hidden,1\n');(p/'escape.txt').symlink_to('/etc/passwd');(p/'linked.csv').write_text('linked,1\n');(p/'alias.csv').hardlink_to(p/'linked.csv');(p/'scan.pdf').write_bytes((fixtures/'official-scan.pdf').read_bytes());(p/'native.pdf').write_bytes((fixtures/'official-sample.pdf').read_bytes())
    cmd=['docker','run','--rm','-i','--network','none','--read-only','--tmpfs','/tmp:rw,nosuid,nodev,size=128m','--cap-drop','ALL','--security-opt','no-new-privileges','--mount',f'type=bind,src={d},dst=/documents,readonly',image]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
    q=queue.Queue()
    def reader():
        for l in proc.stdout:q.put(l)
        q.put(None)
    threading.Thread(target=reader,daemon=True).start()
    n=0
    def send(m):
        proc.stdin.write(json.dumps({'jsonrpc':'2.0',**m})+'\n');proc.stdin.flush()
    def req(method,params=None):
        global n
        n+=1;send({'id':n,'method':method,'params':params or {}})
        while True:
            l=q.get(timeout=90);assert l is not None
            m=json.loads(l);assert m['jsonrpc']=='2.0'
            if m.get('id')==n:
                assert 'error' not in m,m
                return m['result']
    def call(name,args,denied=False):
        x=req('tools/call',{'name':name,'arguments':args});assert bool(x.get('isError'))==denied,x
        b=json.loads(x['content'][0]['text'])
        if denied:assert b['error']=='access_denied',b
        return b
    try:
        x=req('initialize',{'protocolVersion':'2024-11-05','capabilities':{},'clientInfo':{'name':'glama-smoke','version':'1'}});assert x['serverInfo']=={'name':'parsefloe-mcp','version':version},x
        send({'method':'notifications/initialized'});ts=req('tools/list')['tools'];assert {t['name'] for t in ts}=={'parse_document','inspect_document','extract_quality','compare_engines','parse_batch','chunk_document'};assert all(t['annotations']['readOnlyHint'] for t in ts);print('PASS initialize and six read-only tools',flush=True)
        csv='/documents/sample.csv';native='/documents/native.pdf';scan='/documents/scan.pdf'
        assert 'GlamaWidget' in call('parse_document',{'path':csv})['text'];print('PASS CSV',flush=True)
        for engine in ['anydoc','docling','liteparse','auto']:
            x=call('parse_document',{'path':native,'engine':engine});assert 'ParseFloe' in x['text'],x;print('PASS PDF '+engine,flush=True)
        assert call('inspect_document',{'path':native})['format']=='pdf'
        assert 'text' not in call('extract_quality',{'path':csv})
        assert call('chunk_document',{'path':csv})['chunks']
        x=call('parse_batch',{'paths':[csv,'/etc/passwd',native]});assert [i['status'] for i in x['results']]==['done','error','done'],x
        x=call('compare_engines',{'path':native});assert sum(i['status']=='done' for i in x['results'])>=4,x;print('PASS all six tools actual execution',flush=True)
        for path in ['/etc/passwd','/opt/parsefloe/package.json','/documents/.hidden.csv','/documents/escape.txt','/documents/alias.csv','sample.csv','/documents/../etc/passwd']:call('parse_document',{'path':path},True)
        print('PASS seven denied paths',flush=True)
        for lang in ['eng','eng+spa']:
            x=call('parse_document',{'path':scan,'engine':'liteparse-ocr','language':lang});assert 'LOCAL TEST' in ' '.join(x['text'].upper().split()),x;assert x['qualityReport']['evidence']['ocrSucceeded']>=1,x;print('PASS raster-only PDF offline OCR '+lang,flush=True)
    finally:
        proc.stdin.close()
        try:proc.wait(timeout=10)
        except subprocess.TimeoutExpired:proc.terminate();proc.wait(timeout=10)
bad=subprocess.run(['docker','run','--rm','--network','none',image,'node','/opt/parsefloe/src/server.js'],capture_output=True,text=True,timeout=30)
assert bad.returncode!=0 and not bad.stdout.strip(),bad
print('PASS default deny without allow-dir',flush=True)
