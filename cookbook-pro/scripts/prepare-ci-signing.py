import base64,json,os,pathlib,shlex
cfg=json.loads(os.environ['COOKBOOK_SIGNING_CONFIG'])
store=cfg['password']
key=cfg.get('keyPassword',store)
alias=cfg.get('alias','cookbook-pro')
if alias.lower() in ('privatevault','passvault'): raise SystemExit('Do not reuse PassVault signing identity')
if not all(isinstance(x,str) and x and '\n' not in x and '\r' not in x for x in (store,key,alias)): raise SystemExit('Invalid signing configuration')
for x in (store,key): print('::add-mask::'+x)
p=pathlib.Path(os.environ['COOKBOOK_KEYSTORE'])
p.write_bytes(base64.b64decode(cfg['keystore'],validate=True))
p.chmod(0o600)
e=pathlib.Path(os.environ['RUNNER_TEMP'])/'cookbook-signing.env'
e.write_text(''.join('export '+k+'='+shlex.quote(v)+'\n' for k,v in [('COOKBOOK_STORE_PASSWORD',store),('COOKBOOK_KEY_PASSWORD',key),('COOKBOOK_KEY_ALIAS',alias)]))
e.chmod(0o600)
