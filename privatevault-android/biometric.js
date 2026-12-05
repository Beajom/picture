// Android biometric unlock; the master password is never persisted.
let pvBioToken=null;
let pvBioMode=null;
let pvBioSalt=null;
let pvBioRefreshId=0;
let pvAutoAttempted=false;
let pvAutoReady=false;
let pvUpdateChecked=false;
function pvMaybeAuto(){if(!pvAutoReady||pvAutoAttempted||pvBioToken||busy||masterKey||document.hidden||$('gateScreen').hidden||$('bioGate').hidden||!VaultNative.isForeground())return;pvAutoAttempted=true;$('masterPassword').blur();$('bioUnlock').click();}
window.pvForeground=()=>{if(pvAutoReady){pvRefreshBiometric(!$('confirmWrap').hidden?false:true);}};
window.pvBackground=()=>{pvCancelBiometric();pvAutoAttempted=false;};
function pvCancelBiometric(){pvBioToken=null;pvBioMode=null;pvBioSalt=null;const b=$('bioUnlock');if(b)b.disabled=false;const s=$('bioForm');if(s){s.reset();const t=s.querySelector('button[type=submit]');if(t)t.disabled=false;}}
async function pvRefreshBiometric(existing){
  const seq=++pvBioRefreshId;
  try{
    const stored=existing?await readStoredVault():null;
    if(seq!==pvBioRefreshId)return;
    const available=VaultNative.biometricAvailable();
    const enabled=!!(stored&&VaultNative.biometricEnabled(stored.envelope.salt));
    $('bioGate').hidden=!available||!enabled||!existing;
    $('bioState').textContent=!available?'请先在系统设置录入指纹':enabled?'已开启 · 点击关闭':'未开启 · 点击设置';
    if(!masterKey&&existing) {pvAutoReady=true;setTimeout(pvMaybeAuto,250);}
  }catch(_){$('bioGate').hidden=true;}
}
$('bioSetting').addEventListener('click',()=>{
  if(!masterKey||!currentEnvelope||busy||pvBioToken)return;
  if(!VaultNative.biometricAvailable())return toast('请先在手机系统设置中添加安全指纹或生物识别');
  if(VaultNative.biometricEnabled(currentEnvelope.salt)){
    if(confirm('确定关闭指纹解锁？以后可使用主密码重新开启。')){VaultNative.disableBiometric();$('bioState').textContent='未开启 · 点击设置';$('bioGate').hidden=true;toast('指纹解锁已关闭');}
  }else{$('bioForm').reset();$('bioError').textContent='';openDialog('bioDialog');}
});
$('bioDialog').addEventListener('close',()=>{$('bioForm').reset();});
$('bioForm').addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||pvBioToken||!masterKey||!currentEnvelope)return;
  const envelope=currentEnvelope, salt=envelope.salt;
  let raw;
  const token=toBase64(randomBytes(18));
  pvBioToken=token;pvBioMode='enroll';pvBioSalt=salt;
  const submit=$('bioForm').querySelector('button[type=submit]');submit.disabled=true;$('bioError').textContent='';
  try{
    const password=$('bioPassword').value;
    await decryptEnvelope(envelope,password);
    const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
    raw=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:fromBase64(salt),iterations:KDF_ITERATIONS,hash:'SHA-256'},material,256));
    $('bioPassword').value='';
    if(pvBioToken!==token||!masterKey||!currentEnvelope||currentEnvelope.salt!==salt||document.hidden)throw Error('操作已取消');
    VaultNative.enableBiometric(toBase64(raw),salt,token);
  }catch(e){pvCancelBiometric();$('bioError').textContent=e.name==='OperationError'?'主密码错误':(e.message||'无法开启指纹');}
  finally{if(raw)raw.fill(0);}
});
$('bioUnlock').addEventListener('click',async ()=>{
  if(busy||pvBioToken||masterKey)return;
  pvAutoAttempted=true;
  const token=toBase64(randomBytes(18));pvBioToken=token;pvBioMode='unlock';$('bioUnlock').disabled=true;$('gateError').textContent='';
  try{
    const stored=await readStoredVault();
    if(pvBioToken!==token||!stored||!VaultNative.biometricEnabled(stored.envelope.salt)||document.hidden)throw Error('请使用主密码解锁');
    pvBioSalt=stored.envelope.salt;
    VaultNative.unlockBiometric(pvBioSalt,token);
  }catch(e){pvCancelBiometric();$('gateError').textContent=e.message;}
});
window.pvBiometricResult=async(type,value,salt,token)=>{
  if(token!==pvBioToken||salt!==pvBioSalt||document.hidden)return;
  if(type==='enabled'&&pvBioMode==='enroll'){
    pvCancelBiometric();closeDialog('bioDialog');pvRefreshBiometric(true);toast('指纹解锁已开启');return;
  }
  if(type==='error'){
    const mode=pvBioMode;pvCancelBiometric();
    if(mode==='enroll')$('bioError').textContent=value;else $('gateError').textContent=value;
    pvRefreshBiometric(true);return;
  }
  if(type!=='unlock'||pvBioMode!=='unlock'||busy||masterKey)return;
  let raw;
  try{
    const stored=await readStoredVault();
    if(!stored||stored.envelope.salt!==salt||stored.envelope.version!==2)throw Error('保险箱已变化');
    raw=fromBase64(value);if(raw.length!==32)throw Error('无效密钥');
    const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']);
    const o=stored.envelope;
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(o.iv),additionalData:enc.encode(AAD_V2)},key,fromBase64(o.ciphertext));
    const list=normalizeRecords(JSON.parse(dec.decode(plain)).records);
    if(pvBioToken!==token||masterKey||busy||document.hidden)return;
    pvCancelBiometric();
    await openUnlocked(o,{key,salt:fromBase64(salt),records:list,needsMigration:false},stored.revision);
  }catch(e){pvCancelBiometric();VaultNative.disableBiometric();$('gateError').textContent='指纹密钥失效，请使用主密码解锁后重新开启。';pvRefreshBiometric(true);}
  finally{if(raw)raw.fill(0);}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pvAutoReady)setTimeout(pvMaybeAuto,250);});
window.pvUpdateStatus=(message,isBusy)=>{const status=$('updateStatus');if(status)status.textContent=message;const button=$('checkUpdateButton');if(button)button.setAttribute('aria-busy',String(isBusy));};
$('checkUpdateButton').addEventListener('click',()=>{window.pvUpdateStatus('正在检查新版本…',true);VaultNative.checkForUpdate();});
function pvAfterUnlock(){if(!pvUpdateChecked){pvUpdateChecked=true;setTimeout(()=>{if(masterKey&&!document.hidden)VaultNative.autoCheckUpdate();},1200);}}
