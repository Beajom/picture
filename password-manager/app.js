'use strict';

const $ = id => document.getElementById(id);
const DB_NAME = 'privatevault-local-db';
const DB_VERSION = 1;
const STORE_NAME = 'vault';
const VAULT_ID = 'main';
const KDF_ITERATIONS = 600000;
const FORMAT = 'private-vault';
const AAD_V1 = 'private-vault-v1';
const AAD_V2 = 'private-vault-v2';
const enc = new TextEncoder();
const dec = new TextDecoder();
const categories = ['电商平台','邮箱','金融与支付','社交媒体','办公软件','服务器与网站','供应商','个人生活','其他'];
const categoryIcons = {'电商平台':'▣','邮箱':'✉','金融与支付':'◇','社交媒体':'◎','办公软件':'▤','服务器与网站':'⌘','供应商':'▥','个人生活':'♡','其他':'✦'};
// Keep the original stored category ID for backward compatibility with existing encrypted vaults.
function categoryLabel(category){return category==='供应商'?'政务与税务':category;}
const filters = ['全部账号','收藏'].concat(categories);
let dbPromise = null;
let vaultEpoch=0;
let masterKey = null;
let vaultSalt = null;
let records = [];
let currentEnvelope = null;
let revision = 0;
let activeView = 'home';
let activeFilter = '全部账号';
let editingId = null;
let selectedId = null;
let savedAutoLock = 10;
try { savedAutoLock = Number(localStorage.getItem('pv_auto_lock') || 10); } catch (_) {}
let autoLockMinutes = [1,3,5,10,15,30].includes(savedAutoLock) ? savedAutoLock : 10;
let lockTimer = null;
let lastActivityAt=0;
let pvInBackground=false;
let toastTimer = null;
let clipboardTimer = null;
let busy = false;
let legacyEnvelope = null;
let channel = null;

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}
function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(binary);
}
function fromBase64(value) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 3200);
}
function showGate(existing) {
  $('cloudRestoreAtGate').hidden=existing;
  $('gateScreen').hidden = false;
  $('appScreen').hidden = true;
  $('bottomNav').hidden = true;
  $('lockNow').hidden = true;
  $('gateTitle').textContent = existing ? '欢迎回来' : '创建你的密码保险箱';
  $('gateDesc').textContent = existing ? '输入主密码，解锁本机加密数据。' : '设置一个主密码，把重要账号安全保存在当前设备。';
  $('unlockButton').textContent = existing ? '解锁保险箱' : '创建保险箱';
  $('confirmWrap').hidden = existing;
  $('confirmPassword').required = !existing;
  $('masterPassword').value = '';
  $('confirmPassword').value = '';
  $('masterPassword').minLength = existing ? 1 : 12;
  $('gateError').textContent = '';
  $('masterPassword').focus();
}
function showApp() {
  cloudRender();
  setTimeout(()=>cloudReconnect(),300);
  $('gateScreen').hidden = true;
  $('appScreen').hidden = false;
  $('bottomNav').hidden = false;
  $('lockNow').hidden = false;
  setView('home');
  lastActivityAt=0;
  resetAutoLock();
}
function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, {keyPath:'id'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开本机加密存储'));
  });
  return dbPromise;
}
async function readStoredVault() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(VAULT_ID);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('读取本机数据失败'));
  });
}
async function writeStoredVault(envelope, expectedRevision, checkpoint, expectedEpoch=vaultEpoch) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(VAULT_ID);
    let nextRevision = expectedRevision + 1;
    let conflict = false;
    request.onsuccess = () => {
      const currentRevision = request.result ? request.result.revision : 0;
      if (currentRevision !== expectedRevision || expectedEpoch!==vaultEpoch) {
        conflict = true;
        tx.abort();
        return;
      }
      const sync=checkpoint===undefined?(request.result?.sync||null):checkpoint;
      store.put({id:VAULT_ID, envelope:envelope, revision:nextRevision,sync});
    };
    tx.oncomplete = () => resolve(nextRevision);
    tx.onabort = () => reject(new Error(conflict ? '保险箱已在其他窗口更改，请重新解锁' : '本机保存失败，请重试'));
    tx.onerror = () => reject(tx.error || new Error('本机保存失败'));
  });
}
async function deleteStoredVault() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(VAULT_ID);
    tx.objectStore(STORE_NAME).delete('cloud-session-v1');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('删除失败'));
  });
}
async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {name:'PBKDF2', salt:salt, iterations:KDF_ITERATIONS, hash:'SHA-256'},
    material,
    {name:'AES-GCM', length:256},
    false,
    ['encrypt','decrypt']
  );
}
async function encryptEnvelope(list, key, salt) {
  const iv = randomBytes(12);
  const payload = enc.encode(JSON.stringify({records:list}));
  const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM', iv:iv, additionalData:enc.encode(AAD_V2)}, key, payload);
  return {
    format:FORMAT,
    version:2,
    kdf:'PBKDF2-SHA256',
    iterations:KDF_ITERATIONS,
    salt:toBase64(salt),
    iv:toBase64(iv),
    ciphertext:toBase64(new Uint8Array(ciphertext)),
    updatedAt:new Date().toISOString()
  };
}
function normalizeRecords(value) {
  if (!Array.isArray(value) || value.length > 10000) throw new Error('备份记录格式不正确');
  const ids = new Set();
  return value.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 100 || ids.has(item.id)) throw new Error('记录编号无效');
    ids.add(item.id);
    const limits = {name:160,username:500,password:2048,website:1000,notes:6000,category:50,updated:50};
    const clean = {id:item.id};
    Object.keys(limits).forEach(field => {
      if (typeof item[field] !== 'string' || item[field].length > limits[field]) throw new Error('记录字段格式不正确');
      clean[field] = item[field];
    });
    if (!categories.includes(clean.category)) throw new Error('记录分类不正确');
    clean.favorite = item.favorite === true;
    if (!clean.updated) clean.updated = new Date().toISOString();
    return clean;
  });
}
async function decryptEnvelope(envelope, password) {
  if (!envelope || typeof envelope !== 'object') throw new Error('备份文件格式错误');
  const version = envelope.version;
  if ((version !== 1 && version !== 2) || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== KDF_ITERATIONS) throw new Error('不支持的备份格式或加密参数');
  if (version === 2 && envelope.format !== FORMAT) throw new Error('备份文件格式错误');
  if (typeof envelope.salt !== 'string' || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string') throw new Error('备份文件不完整');
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16 || ciphertext.length > 30000000) throw new Error('备份文件长度无效');
  const key = await deriveKey(password, salt);
  const aad = version === 1 ? AAD_V1 : AAD_V2;
  const plaintext = await crypto.subtle.decrypt({name:'AES-GCM', iv:iv, additionalData:enc.encode(aad)}, key, ciphertext);
  const parsed = JSON.parse(dec.decode(plaintext));
  const normalized = normalizeRecords(parsed.records);
  return {key:key, salt:salt, records:normalized, needsMigration:version === 1};
}
function downloadText(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], {type:type || 'application/json'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function boot() {
  if (!window.crypto || !crypto.subtle || !window.indexedDB) {
    $('gateError').textContent = '当前浏览器不支持安全加密存储，请使用最新版 Chrome、Edge 或 Safari。';
    $('unlockButton').disabled = true;
    return;
  }
  try {
    const stored = await readStoredVault();
    if (!stored && localStorage.getItem('private-vault-v1')) {
      try { legacyEnvelope = JSON.parse(localStorage.getItem('private-vault-v1')); } catch (_) { legacyEnvelope = null; }
    }
    showGate(!!stored || !!legacyEnvelope);
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('privatevault-channel');
      channel.onmessage = event => {
        if (event.data && event.data.type === 'changed' && masterKey) {
          lockVault(false);
          toast('保险箱已在其他窗口更新，请重新解锁');
        }
      };
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(() => {});
    }
  } catch (error) {
    $('gateError').textContent = '初始化失败：' + (error.message || '未知错误');
    $('unlockButton').disabled = true;
  }
}
async function openUnlocked(envelope, opened, storedRevision) {
  currentEnvelope = envelope;
  masterKey = opened.key;
  vaultSalt = opened.salt;
  records = opened.records;
  revision = storedRevision;
  if (opened.needsMigration) {
    const migrated = await encryptEnvelope(records, masterKey, vaultSalt);
    revision = await writeStoredVault(migrated, revision);
    currentEnvelope = migrated;
    if (channel) channel.postMessage({type:'changed'});
  }
  $('unlockForm').reset();
  $('gateError').textContent = '';
  renderAll();
  showApp();
  toast('保险箱已安全解锁');
}
$('unlockForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  $('unlockButton').disabled = true;
  $('gateError').textContent = '';
  try {
    const password = $('masterPassword').value;
    const stored = await readStoredVault();
    if (stored) {
      const opened = await decryptEnvelope(stored.envelope, password);
      await openUnlocked(stored.envelope, opened, stored.revision);
    } else if (legacyEnvelope) {
      const opened = await decryptEnvelope(legacyEnvelope, password);
      const migrated = await encryptEnvelope(opened.records, opened.key, opened.salt);
      revision = await writeStoredVault(migrated, 0);
      currentEnvelope = migrated;
      masterKey = opened.key;
      vaultSalt = opened.salt;
      records = opened.records;
      legacyEnvelope = null;
      localStorage.removeItem('private-vault-v1');
      renderAll();
      showApp();
      toast('旧保险箱数据已迁移到新加密存储');
    } else {
      const confirmPassword = $('confirmPassword').value;
      if (password.length < 12) throw new Error('主密码至少需要 12 位');
      if (password !== confirmPassword) throw new Error('两次输入的主密码不一致');
      const salt = randomBytes(16);
      const key = await deriveKey(password, salt);
      const envelope = await encryptEnvelope([], key, salt);
      revision = await writeStoredVault(envelope, 0);
      currentEnvelope = envelope;
      masterKey = key;
      vaultSalt = salt;
      records = [];
      renderAll();
      showApp();
      toast('保险箱创建成功，请牢记主密码');
    }
  } catch (error) {
    $('gateError').textContent = error && error.name === 'OperationError' ? '主密码错误，或加密数据已损坏。' : (error.message || '解锁失败');
  } finally {
    busy = false;
    $('unlockButton').disabled = false;
  }
});
async function saveRecords(nextRecords) {
  if (!masterKey || busy) throw new Error('请等待当前操作完成');
  busy=true;
  const epoch=vaultEpoch,key=masterKey,expected=revision;
  try{
    const nextEnvelope=await encryptEnvelope(nextRecords,key,vaultSalt);
    if(epoch!==vaultEpoch||key!==masterKey)throw Error('保险箱已锁定');
    const nextRevision=await writeStoredVault(nextEnvelope,expected,undefined,epoch);
    if(epoch!==vaultEpoch||key!==masterKey)return;
    records=nextRecords;revision=nextRevision;currentEnvelope=nextEnvelope;
    if(channel)channel.postMessage({type:'changed'});
    renderAll();resetAutoLock();
  }finally{busy=false;}
  cloudSchedule();
}
function lockVault(showMessage) {
  vaultEpoch++;
  cloudEndSession();
  clearTimeout(lockTimer);
  lastActivityAt=0;
  masterKey = null;
  vaultSalt = null;
  records = [];
  currentEnvelope = null;
  selectedId = null;
  editingId = null;
  pendingEntryCategory=null;categoryMoveId=null;
  closeDialog('entryCategorySheet');
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  $('detailFields').replaceChildren();
  document.querySelectorAll('form').forEach(form=>form.reset());
  $('vaultList').replaceChildren();
  $('favoriteList').replaceChildren();
  $('recentList').replaceChildren();
  $('categoryGrid').replaceChildren();
  $('allCategoryGrid').replaceChildren();
  $('categoryTotal').textContent='0';
  $('categoryFilter').value='';
  activeFilter='全部账号';
  $('searchInput').value = '';
  $('generatedPassword').value = '';
  $('masterPassword').value = '';
  $('confirmPassword').value = '';
  showGate(true);
  if (showMessage) toast('保险箱已锁定');
}
function pvIsBackground(){return pvInBackground||document.hidden;}
function lockExpired(){
  return !!(masterKey&&lastActivityAt&&Date.now()-lastActivityAt>=autoLockMinutes*60000);
}
function scheduleIdleLock(){
  clearTimeout(lockTimer);
  if(!masterKey||!lastActivityAt)return;
  const remaining=autoLockMinutes*60000-(Date.now()-lastActivityAt);
  if(remaining<=0){lockVault(false);return;}
  lockTimer=setTimeout(()=>{if(lockExpired())lockVault(false);else scheduleIdleLock();},remaining);
}
function resetAutoLock(){
  if(!masterKey||pvIsBackground())return;
  lastActivityAt=Date.now();scheduleIdleLock();
}
function onVaultActivity(){
  if(!masterKey||pvIsBackground())return;
  if(lockExpired()){lockVault(false);return;}
  resetAutoLock();
}
window.pvActivityBackground=()=>{
  pvInBackground=true;
  clearTimeout(pvCloudTimer);
  scheduleIdleLock();
};
window.pvActivityForeground=()=>{
  pvInBackground=false;
  if(document.hidden)return;
  if(lockExpired()){lockVault(false);return;}
  scheduleIdleLock();
  if(masterKey){if(pvCloudUser)cloudSchedule(500);else cloudReconnect();}
};
window.pvDeviceLocked=()=>{if(masterKey)lockVault(false);};

function setView(view) {
  activeView = view;
  document.querySelectorAll('[data-screen]').forEach(section => {
    section.hidden = section.dataset.screen !== view;
    section.classList.toggle('active', section.dataset.screen === view);
  });
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.nav === (view==='categories'?'vault':view)));
  renderAll();
  window.scrollTo({top:0, behavior:'smooth'});
}
function safeText(value) {
  return typeof value === 'string' ? value : '';
}
function makeEmpty(title, message) {
  const box = document.createElement('div');
  box.className = 'empty-state';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = message;
  box.append(strong, span);
  return box;
}
function accountRow(record) {
  const row = document.createElement('div');
  row.className = 'account-row';
  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'account-main';
  const icon = document.createElement('span');
  icon.className = 'account-icon';
  icon.textContent = safeText(record.name).slice(0,1).toUpperCase() || '•';
  const copy = document.createElement('span');
  copy.className = 'account-copy';
  const title = document.createElement('strong');
  title.textContent = record.name;
  const subtitle = document.createElement('small');
  subtitle.textContent = record.username || categoryLabel(record.category);
  copy.append(title, subtitle);
  main.append(icon, copy);
  main.addEventListener('click', () => openDetail(record.id));
  const star = document.createElement('button');
  star.type = 'button';
  star.className = 'row-star' + (record.favorite ? ' on' : '');
  star.setAttribute('aria-label', record.favorite ? '取消收藏' : '加入收藏');
  star.textContent = record.favorite ? '★' : '☆';
  star.addEventListener('click', async () => {
    if(busy)return toast('正在处理，请稍后再试');
    try { await saveRecords(records.map(item => item.id === record.id ? {...item, favorite:!item.favorite, updated:new Date().toISOString()} : item)); }
    catch (error) { toast(error.message || '保存失败'); lockVault(false); }
  });
  row.append(main, star);
  return row;
}
function renderList(container, list, emptyTitle, emptyMessage) {
  container.replaceChildren();
  if (!list.length) {
    container.append(makeEmpty(emptyTitle, emptyMessage));
    return;
  }
  list.forEach(record => container.append(accountRow(record)));
}
const categoryDesign={"电商平台":["#e6f0ff","#416ca9","店铺与购物","<path d='M4 8h16l-1 12H5L4 8Z'/><path d='M8 9V6a4 4 0 0 1 8 0v3'/>"],"邮箱":["#e3f2ef","#278174","邮件与通讯","<rect x='3' y='5' width='18' height='14' rx='3'/><path d='m4 7 8 6 8-6'/>"],"金融与支付":["#fff0df","#a96b32","银行与支付","<rect x='3' y='5' width='18' height='14' rx='3'/><path d='M3 10h18M7 15h4'/>"],"社交媒体":["#f1eafd","#8664ad","社交与聊天","<path d='M20 11a8 8 0 0 1-8 8H5l2-4a8 8 0 1 1 13-4Z'/><path d='M8 11h.01M12 11h.01M16 11h.01' stroke-width='3'/>"],"办公软件":["#e8eff5","#4f7891","效率与工作","<rect x='5' y='3' width='14' height='18' rx='2'/><path d='M9 8h6M9 12h6M9 16h4'/>"],"服务器与网站":["#e8edf9","#576ba5","域名与云服务","<rect x='3' y='4' width='18' height='7' rx='2'/><rect x='3' y='13' width='18' height='7' rx='2'/><path d='M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6'/>"],"供应商":["#e9effa","#5873a2","政务、税务与社保","<path d='M3 9 12 3l9 6H3Zm2 11h14M3 22h18M7 10v8M12 10v8M17 10v8'/>"],"个人生活":["#fbe9eb","#ae6371","日常与个人","<path d='M20 8c0-4-5-5-8-1-3-4-8-3-8 1 0 5 8 11 8 11s8-6 8-11Z'/>"],"其他":["#e9eeee","#68817d","其他安全记录","<rect x='4' y='4' width='6' height='6' rx='1.5'/><rect x='14' y='4' width='6' height='6' rx='1.5'/><rect x='4' y='14' width='6' height='6' rx='1.5'/><rect x='14' y='14' width='6' height='6' rx='1.5'/>"]};
let categoryReturn='home';
function renderCategoryCards(id, full){
  const grid=$(id);grid.replaceChildren();
  categories.forEach(category=>{
    const count=records.filter(item=>item.category===category).length;
    const design=categoryDesign[category];
    const button=document.createElement('button');button.type='button';button.className='category-card polished-category';
    const icon=document.createElement('span');icon.className='category-icon tone-'+categories.indexOf(category);
    const template=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+design[3]+'</svg>','image/svg+xml');
    icon.append(document.importNode(template.documentElement,true));
    const text=document.createElement('span');text.className='category-card-copy';
    const title=document.createElement('strong');title.textContent=categoryLabel(category);
    const sub=document.createElement('small');sub.textContent=full?design[2]:count+' 个账号';
    text.append(title,sub);
    button.append(icon,text);
    if(full){const meta=document.createElement('span');meta.className='category-card-count';meta.textContent=String(count);button.append(meta);}
    const arrow=document.createElement('span');arrow.className='category-chevron';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');button.append(arrow);
    button.setAttribute('aria-label',categoryLabel(category)+'，'+count+' 个账号');
    button.addEventListener('click',()=>{activeFilter=category;$('categoryFilter').value=category;$('searchInput').value='';setView('vault');});
    grid.append(button);
  });
}
function renderCategoryPage(){
  $('categoryTotal').textContent=String(records.length);
  $('categorySummary').textContent=categories.length+' 个分类';
  renderCategoryCards('allCategoryGrid',true);
}
function renderHome() {
  $('heroCount').textContent=String(records.length);
  $('statAll').textContent=String(records.length);
  $('statFav').textContent=String(records.filter(item=>item.favorite).length);
  $('statCats').textContent=String(new Set(records.map(item=>item.category)).size);
  renderCategoryCards('categoryGrid',false);
  const recent=records.slice().sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,4);
  renderList($('recentList'),recent,'还没有保存账号','点击「新增账号」，开始建立你的私人密码库。');
}
function populateCategorySelects() {
  $('entryCategory').replaceChildren(...categories.map(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = categoryLabel(category);
    return option;
  }));
  $('categoryFilter').replaceChildren(...['全部分类'].concat(categories).map(category => {
    const option = document.createElement('option');
    option.value = category === '全部分类' ? '' : category;
    option.textContent = categoryLabel(category);
    return option;
  }));
}
function renderVault() {
  const query = $('searchInput').value.trim().toLowerCase();
  const category = $('categoryFilter').value;
  $('categoryFilterLabel').textContent=categoryLabel(category)||'全部分类';
  const list = records.filter(record => {
    const categoryMatch = !category || record.category === category;
    const searchMatch = !query || [record.name,record.username,record.website,record.notes,categoryLabel(record.category)].some(value => value.toLowerCase().includes(query));
    return categoryMatch && searchMatch;
  }).sort((a,b) => b.updated.localeCompare(a.updated));
  $('vaultCount').textContent = list.length + ' 条记录';
  renderList($('vaultList'), list, '没有找到账号', query ? '换一个关键词试试。' : '点击右上角「新增」，添加你的第一个账号。');
}
function renderFavorites() {
  const list = records.filter(item => item.favorite).sort((a,b) => b.updated.localeCompare(a.updated));
  renderList($('favoriteList'), list, '还没有收藏', '在账号右侧点击星标，就能快速收藏常用账号。');
}
function renderAll() {
  if (!masterKey) return;
  renderHome();
  renderCategoryPage();
  renderVault();
  renderFavorites();
  $('autoLockSelect').value = String(autoLockMinutes);
}
function openDialog(id) {
  const dialog = $(id);
  if (dialog && !dialog.open) dialog.showModal();
}
function closeDialog(id) {
  const dialog = $(id);
  if (dialog && dialog.open) dialog.close();
}
let pendingEntryCategory=null;
let categoryMoveId=null;
function entryCategoryGlyph(category){
  const icon=document.createElement('span');
  icon.className='category-icon tone-'+categories.indexOf(category);
  icon.setAttribute('aria-hidden','true');
  const template=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+categoryDesign[category][3]+'</svg>','image/svg+xml');
  icon.append(document.importNode(template.documentElement,true));
  return icon;
}
function syncEntryCategory(){
  const category=categories.includes($('entryCategory').value)?$('entryCategory').value:categories[0];
  $('entryCategory').value=category;
  const icon=entryCategoryGlyph(category);
  $('entryCategoryIcon').className=icon.className;
  $('entryCategoryIcon').replaceChildren(...icon.childNodes);
  $('entryCategoryText').textContent=categoryLabel(category);
  $('entryCategoryDescription').textContent=categoryDesign[category][2];
}
function renderEntryCategoryOptions(){
  const grid=$('entryCategoryOptions');
  grid.replaceChildren();
  categories.forEach(category=>{
    const button=document.createElement('button');
    button.type='button';button.className='category-sheet-option';
    button.dataset.category=category;
    button.setAttribute('aria-pressed',String(category===pendingEntryCategory));
    button.classList.toggle('selected',category===pendingEntryCategory);
    const icon=entryCategoryGlyph(category);
    const label=document.createElement('span');label.className='category-sheet-copy';
    const title=document.createElement('strong');title.textContent=categoryLabel(category);
    const sub=document.createElement('small');sub.textContent=categoryDesign[category][2];
    label.append(title,sub);
    const check=document.createElement('span');check.className='category-sheet-check';check.textContent='✓';check.setAttribute('aria-hidden','true');
    button.append(icon,label,check);
    button.addEventListener('click',()=>{
      pendingEntryCategory=category;
      grid.querySelectorAll('button[data-category]').forEach(item=>{
        const selected=item.dataset.category===category;
        item.classList.toggle('selected',selected);
        item.setAttribute('aria-pressed',String(selected));
      });
    });
    grid.append(button);
  });
}
function openEntryCategorySheet(){
  if(!masterKey||!$('entryDialog').open||$('entryCategorySheet').open)return;
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  categoryMoveId=null;
  $('categorySheetTitle').textContent='选择分类';$('categorySheetDescription').textContent='为账号选择合适的分类，方便日后查找。';$('categorySheetConfirm').textContent='确认分类';
  pendingEntryCategory=$('entryCategory').value||categories[0];
  renderEntryCategoryOptions();
  $('entryCategoryTrigger').setAttribute('aria-expanded','true');
  openDialog('entryCategorySheet');
}
$('entryCategoryTrigger').addEventListener('click',openEntryCategorySheet);
$('categorySheetClose').addEventListener('click',()=>closeDialog('entryCategorySheet'));
$('categorySheetCancel').addEventListener('click',()=>closeDialog('entryCategorySheet'));
$('moveEntryCategory').addEventListener('click',()=>{
  if(busy||!masterKey||!$('detailDialog').open||$('entryCategorySheet').open)return;
  const record=records.find(item=>item.id===selectedId);
  if(!record)return;
  categoryMoveId=record.id;pendingEntryCategory=record.category;
  $('categorySheetTitle').textContent='移动分类';$('categorySheetDescription').textContent='选择目标分类，仅调整分类，不修改账号、密码或备注。';$('categorySheetConfirm').textContent='确认移动';
  renderEntryCategoryOptions();openDialog('entryCategorySheet');
});
$('categorySheetConfirm').addEventListener('click',async()=>{
  if(!masterKey||busy||!categories.includes(pendingEntryCategory))return;
  if(categoryMoveId!==null){
    if(!$('detailDialog').open)return;
    const id=categoryMoveId,target=pendingEntryCategory,record=records.find(item=>item.id===id);
    if(!record)return;
    if(record.category===target){closeDialog('entryCategorySheet');return;}
    const confirmButton=$('categorySheetConfirm');confirmButton.disabled=true;
    const epoch=vaultEpoch;
    try{
      await saveRecords(records.map(item=>item.id===id?{...item,category:target,updated:new Date().toISOString()}:item));
      if(!masterKey||epoch!==vaultEpoch)return;
      closeDialog('entryCategorySheet');closeDialog('detailDialog');selectedId=null;
      toast('已移动至「'+categoryLabel(target)+'」');
      cloudSchedule(100);
    }catch(error){toast(error.message||'移动失败，原数据已保留');lockVault(false);}
    finally{confirmButton.disabled=false;}
    return;
  }
  if(!$('entryDialog').open)return;
  $('entryCategory').value=pendingEntryCategory;syncEntryCategory();closeDialog('entryCategorySheet');
});
$('entryCategorySheet').addEventListener('close',()=>{
  pendingEntryCategory=null;categoryMoveId=null;
  $('entryCategoryTrigger').setAttribute('aria-expanded','false');
  $('entryCategoryOptions').replaceChildren();
  if(masterKey&&$('entryDialog').open)$('entryCategoryTrigger').focus({preventScroll:true});
});
$('entryCategorySheet').addEventListener('click',event=>{
  if(event.target!==$('entryCategorySheet'))return;
  const r=$('entryCategorySheet').getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDialog('entryCategorySheet');
});
function openEditor(record) {
  if(busy)return toast('正在处理，请稍后再试');
  editingId = record ? record.id : null;
  $('entryForm').reset();
  $('entryDialogTitle').textContent = record ? '编辑账号' : '新增账号';
  $('entryName').value = record ? record.name : '';
  $('entryCategory').value = record ? record.category : (categories.includes(activeFilter) ? activeFilter : categories[0]);
  syncEntryCategory();
  $('entryUsername').value = record ? record.username : '';
  $('entryPassword').value = record ? record.password : '';
  $('entryWebsite').value = record ? record.website : '';
  $('entryNotes').value = record ? record.notes : '';
  $('entryFavorite').checked = !!(record && record.favorite);
  $('entryPassword').type = 'password';
  $('toggleEntryPassword').textContent = '显示';
  openDialog('entryDialog');
}
$('entryForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const name = $('entryName').value.trim();
  if (!name) return toast('请填写账号名称');
  if(!categories.includes($('entryCategory').value))return toast('请选择有效分类');
  const id = editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2));
  const record = {
    id:id,
    name:name,
    category:$('entryCategory').value,
    username:$('entryUsername').value,
    password:$('entryPassword').value,
    website:$('entryWebsite').value.trim(),
    notes:$('entryNotes').value,
    favorite:$('entryFavorite').checked,
    updated:new Date().toISOString()
  };
  if (!editingId && records.length >= 10000) return toast('记录数量已达到上限');
  try {
    await saveRecords(records.filter(item => item.id !== id).concat(record));
    closeDialog('entryDialog');
    toast('账号已加密保存');
  } catch (error) {
    toast(error.message || '保存失败');
    lockVault(false);
  }
});
function addField(container, label, value, secret) {
  const field = document.createElement('div');
  field.className = 'detail-field';
  const heading = document.createElement('small');
  heading.textContent = label;
  const row = document.createElement('div');
  row.className = 'detail-value-row';
  const text = document.createElement('span');
  text.className = 'detail-value' + (secret ? ' secret' : '');
  let visible = false;
  text.textContent = secret && value ? '••••••••••••' : (value || '—');
  row.append(text);
  if (secret && value) {
    const reveal = document.createElement('button');
    reveal.type = 'button';
    reveal.className = 'detail-action';
    reveal.textContent = '显示';
    reveal.addEventListener('click', () => {
      visible = !visible;
      text.textContent = visible ? value : '••••••••••••';
      reveal.textContent = visible ? '隐藏' : '显示';
    });
    row.append(reveal);
  }
  if (value) {
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'detail-action';
    copyButton.textContent = '复制';
    copyButton.addEventListener('click', () => copyText(value));
    row.append(copyButton);
  }
  field.append(heading, row);
  container.append(field);
}
function openDetail(id) {
  const record = records.find(item => item.id === id);
  if (!record) return;
  selectedId = id;
  $('detailTitle').textContent = record.name;
  $('detailFields').replaceChildren();
  addField($('detailFields'), '分类', categoryLabel(record.category), false);
  addField($('detailFields'), '账号 / 邮箱', record.username, false);
  addField($('detailFields'), '密码', record.password, true);
  addField($('detailFields'), '登录网址', record.website, false);
  addField($('detailFields'), '安全备注', record.notes, false);
  addField($('detailFields'), '最后修改', record.updated.slice(0,10), false);
  openDialog('detailDialog');
}
async function copyText(value) {
  if (!value) return toast('没有可复制的内容');
  try {
    await navigator.clipboard.writeText(value);
    clearTimeout(clipboardTimer);
    clipboardTimer = setTimeout(async () => {
      try {
        if (navigator.clipboard.readText && await navigator.clipboard.readText() === value) await navigator.clipboard.writeText('');
      } catch (_) {}
    }, 30000);
    toast('已复制；应用会尝试在 30 秒后清除剪贴板');
  } catch (_) {
    toast('浏览器未授予剪贴板权限，请手动复制');
  }
}
$('editEntry').addEventListener('click', () => {
  const record = records.find(item => item.id === selectedId);
  closeDialog('detailDialog');
  if (record) openEditor(record);
});
$('deleteEntry').addEventListener('click', async () => {
  if (busy || !selectedId || !confirm('确定删除这条账号记录吗？')) return;
  try {
    await saveRecords(records.filter(item => item.id !== selectedId));
    selectedId = null;
    closeDialog('detailDialog');
    toast('记录已删除');
  } catch (error) {
    toast(error.message || '删除失败');
    lockVault(false);
  }
});
$('toggleEntryPassword').addEventListener('click', () => {
  const input = $('entryPassword');
  input.type = input.type === 'password' ? 'text' : 'password';
  $('toggleEntryPassword').textContent = input.type === 'password' ? '显示' : '隐藏';
});
function generateSecurePassword(length) {
  let chars = '';
  if ($('useUpper').checked) chars += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if ($('useLower').checked) chars += 'abcdefghijkmnopqrstuvwxyz';
  if ($('useNumbers').checked) chars += '23456789';
  if ($('useSymbols').checked) chars += '!@#$%^&*()-_=+[]{}?';
  if (!chars) throw new Error('至少选择一种字符类型');
  let output = '';
  const limit = 256 - (256 % chars.length);
  while (output.length < length) {
    const bytes = randomBytes(Math.max(32, length));
    for (const byte of bytes) {
      if (byte < limit) output += chars[byte % chars.length];
      if (output.length >= length) break;
    }
  }
  return output;
}
function refreshGenerator() {
  $('lengthValue').textContent = $('passwordLength').value + ' 位';
  try { $('generatedPassword').value = generateSecurePassword(Number($('passwordLength').value)); }
  catch (error) { $('generatedPassword').value = error.message; }
}
$('generatePassword').addEventListener('click', refreshGenerator);
$('passwordLength').addEventListener('input', refreshGenerator);
['useUpper','useLower','useNumbers','useSymbols'].forEach(id => $(id).addEventListener('change', refreshGenerator));
$('copyGenerated').addEventListener('click', () => copyText($('generatedPassword').value));
$('makeEntryPassword').addEventListener('click', () => {
  try {
    $('entryPassword').value = generateSecurePassword(24);
    $('entryPassword').type = 'text';
    $('toggleEntryPassword').textContent = '隐藏';
  } catch (error) { toast(error.message); }
});
function openRestore() {
  if(busy)return toast('正在处理，请稍后再试');
  $('restoreForm').reset();
  $('restoreError').textContent = '';
  openDialog('restoreDialog');
}
$('restoreAtGate').addEventListener('click', openRestore);
$('restoreFromSettings').addEventListener('click', openRestore);
$('restoreForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  $('restoreError').textContent = '';
  const submit = $('restoreForm').querySelector('button[type=submit]');
  submit.disabled = true;
  try {
    const file = $('backupFile').files[0];
    if (!file || file.size > 30000000) throw new Error('请选择有效的备份文件（最大 30 MB）');
    const parsed = JSON.parse(await file.text());
    const opened = await decryptEnvelope(parsed, $('backupPassword').value);
    const existing = await readStoredVault();
    if(existing?.sync)throw Error('已关联云保险箱，暂不支持直接替换，请先导出两端备份并联系处理。');
    if (existing && !confirm('恢复操作会替换当前设备的保险箱。建议先导出当前备份。确定继续吗？')) return;
    const nextEnvelope = await encryptEnvelope(opened.records, opened.key, opened.salt);
    const nextRevision = await writeStoredVault(nextEnvelope, existing ? existing.revision : 0);
    currentEnvelope = nextEnvelope;
    masterKey = opened.key;
    vaultSalt = opened.salt;
    records = opened.records;
    revision = nextRevision;
    closeDialog('restoreDialog');
    showApp();
    toast('加密备份恢复成功');
    if (channel) channel.postMessage({type:'changed'});
  } catch (error) {
    $('restoreError').textContent = error && error.name === 'OperationError' ? '主密码错误或备份文件已损坏。' : (error.message || '恢复失败');
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
$('exportBackup').addEventListener('click', () => {
  if (!masterKey || !currentEnvelope) return;
  downloadText(JSON.stringify(currentEnvelope, null, 2), 'PrivateVault-backup-' + new Date().toISOString().slice(0,10) + '.vault.json', 'application/json');
  toast('已导出加密备份，请妥善保管文件');
});
$('changeMasterButton').addEventListener('click', () => {
  $('changeMasterForm').reset();
  $('changeMasterError').textContent = '';
  openDialog('changeMasterDialog');
});
$('changeMasterForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const submit = $('changeMasterForm').querySelector('button[type=submit]');
  submit.disabled = true;
  $('changeMasterError').textContent = '';
  try {
    const oldPassword = $('oldMasterPassword').value;
    const newPassword = $('newMasterPassword').value;
    if (newPassword.length < 12) throw new Error('新主密码至少需要 12 位');
    if (newPassword !== $('confirmNewMasterPassword').value) throw new Error('两次输入的新主密码不一致');
    if((await readStoredVault())?.sync)throw Error('同步保险箱暂不支持更换主密码，请保留现有主密码。');
    await decryptEnvelope(currentEnvelope, oldPassword);
    const newSalt = randomBytes(16);
    const newKey = await deriveKey(newPassword, newSalt);
    const nextEnvelope = await encryptEnvelope(records, newKey, newSalt);
    const nextRevision = await writeStoredVault(nextEnvelope, revision);
    masterKey = newKey;
    vaultSalt = newSalt;
    currentEnvelope = nextEnvelope;
    revision = nextRevision;
    closeDialog('changeMasterDialog');
    toast('主密码已更新，请重新导出加密备份');
    if (channel) channel.postMessage({type:'changed'});
  } catch (error) {
    $('changeMasterError').textContent = error && error.name === 'OperationError' ? '当前主密码错误。' : (error.message || '修改失败');
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
$('autoLockSelect').addEventListener('change', event => {
  autoLockMinutes = Number(event.target.value);
  localStorage.setItem('pv_auto_lock', String(autoLockMinutes));
  resetAutoLock();
  toast('自动锁定时间已更新');
});
$('lockFromSettings').addEventListener('click', () => lockVault(true));
$('lockNow').addEventListener('click', () => lockVault(true));
$('persistStorage').addEventListener('click', async () => {
  try {
    const granted = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false;
    toast(granted ? '浏览器已允许持久化存储，请仍然保留加密备份' : '浏览器未授予持久化存储，请定期导出备份');
  } catch (_) { toast('当前浏览器不支持持久化存储申请'); }
});
$('deleteVault').addEventListener('click', async () => {
  if(busy)return;
  if((await readStoredVault())?.sync)return toast('已同步保险箱不能直接删除；请先导出加密备份。');
  if (!confirm('确定删除本机保险箱及其中全部账号吗？')) return;
  if (!confirm('最后确认：没有加密备份将无法恢复这些数据。')) return;
  try {
    await deleteStoredVault();
    if (channel) channel.postMessage({type:'changed'});
    localStorage.removeItem('private-vault-v1');
    legacyEnvelope = null;
    lockVault(false);
    showGate(false);
    toast('本机保险箱已删除');
  } catch (error) { toast(error.message || '删除失败'); }
});
document.addEventListener('click', event => {
  const nav = event.target.closest('[data-nav]');
  if (nav && masterKey) {
    if(nav.dataset.nav==='categories') categoryReturn=activeView==='vault'?'vault':'home';
    if(nav.dataset.nav==='vault'&&nav.classList.contains('nav-item')){$('categoryFilter').value='';activeFilter='全部账号';$('searchInput').value='';}
    setView(nav.dataset.nav);
  }
  const action = event.target.closest('[data-action]');
  if (action && action.dataset.action === 'add' && masterKey) openEditor(null);
  if(action&&masterKey&&action.dataset.action==='all-accounts'){$('categoryFilter').value='';activeFilter='全部账号';$('searchInput').value='';setView('vault');}
  if(action&&masterKey&&action.dataset.action==='category-back')setView(categoryReturn);
  const close = event.target.closest('[data-close]');
  if (close) closeDialog(close.dataset.close);
});
function setView(view) {
  activeView = view;
  document.querySelectorAll('[data-screen]').forEach(section => {
    section.hidden = section.dataset.screen !== view;
  });
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.nav === (view==='categories'?'vault':view)));
  renderAll();
  window.scrollTo({top:0,behavior:'smooth'});
}
$('searchInput').addEventListener('input', renderVault);
$('categoryFilter').addEventListener('change', event => { activeFilter = event.target.value || '全部账号'; renderVault(); });
function installInteractions() {
  ['pointerdown','keydown','touchstart'].forEach(type => document.addEventListener(type, onVaultActivity, {passive:true,capture:true}));
  document.addEventListener('visibilitychange', () => {if(document.hidden)window.pvActivityBackground();else window.pvActivityForeground();});
  window.addEventListener('pagehide', () => { if (masterKey) lockVault(false); });

}
if ('BroadcastChannel' in window) {
  try {
    channel = new BroadcastChannel('privatevault-channel');
    channel.onmessage = event => {
      if (event.data && event.data.type === 'changed' && masterKey) {
        lockVault(false);
        toast('保险箱已在其他窗口更新，请重新解锁');
      }
    };
  } catch (_) { channel = null; }
}
function renderBootError(message) {
  $('gateError').textContent = message;
  $('unlockButton').disabled = true;
}
async function start() {
  try {
    populateCategorySelects();
    refreshGenerator();
    installInteractions();
    const stored = await readStoredVault();
    if (!stored && localStorage.getItem('private-vault-v1')) {
      try { legacyEnvelope = JSON.parse(localStorage.getItem('private-vault-v1')); } catch (_) { legacyEnvelope = null; }
    }
    showGate(!!stored || !!legacyEnvelope);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(() => {});
    }
  } catch (error) {
    renderBootError('初始化失败：' + (error.message || '无法读取本机存储'));
  }
}

// V3 isolated test client. Cloud tokens are memory-only; never store master password.
const PV_CONFIG=Object.freeze({url:"https://bsowbjoufjdsvmwxgyim.supabase.co",key:"sb_publishable_zN3tPJ4t7clNruACIkVK-g_UR_AMIPf"});
const PV_CORE=window.PassVaultSyncCore;
const PV_CLOUD_ORIGIN_OK=!!window.VaultNative||location.origin==='https://passvault-cloud-sync.chongyu0502.workers.dev';
let pvRemember=false,pvReconnecting=false,pvMergeAllowed=false;
let pvCloud=null,pvCloudUser=null,pvCloudGeneration=0,pvCloudTimer=null,pvCloudRemote=null,pvCloudStatus='未登录云同步，本机仍可离线使用',pvCloudRestore=false;

// Cloud session is encrypted with the local vault key, distinct AAD.
// No cloud password or master password is persisted. No session is synced.
const PV_SESSION_ID='cloud-session-v1',PV_SESSION_AAD=enc.encode('passvault-device-session-v1');
async function readCloudSessionRow(){
  const db=await openDatabase();return new Promise((resolve,reject)=>{
    const req=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME).get(PV_SESSION_ID);
    req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
  });
}
async function storeCloudSession(session,epoch=vaultEpoch){
  const data=session?.exportSession();
  if(!pvRemember||!data||!masterKey)return;
  const key=masterKey,iv=randomBytes(12),salt=toBase64(vaultSalt);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:PV_SESSION_AAD},key,enc.encode(JSON.stringify(data)));
  if(epoch!==vaultEpoch||key!==masterKey)return;
  const db=await openDatabase();return new Promise((resolve,reject)=>{
    if(epoch!==vaultEpoch||key!==masterKey){resolve();return;}
    const tx=db.transaction(STORE_NAME,'readwrite');
    tx.objectStore(STORE_NAME).put({id:PV_SESSION_ID,salt,iv:toBase64(iv),ciphertext:toBase64(new Uint8Array(ct))});
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('会话保存失败'));tx.onerror=()=>reject(tx.error);
  });
}
async function deleteCloudSession(){
  const db=await openDatabase();return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).delete(PV_SESSION_ID);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
async function withCloudSessionLock(fn){
  if(navigator.locks&&navigator.locks.request)return navigator.locks.request('passvault-cloud-session-v1',fn);
  return fn();
}
async function cloudReconnect(){
  if(!masterKey||pvCloudUser||pvReconnecting||busy||pvIsBackground()||!PV_CLOUD_ORIGIN_OK)return;
  const epoch=vaultEpoch,gen=pvCloudGeneration,key=masterKey;
  pvReconnecting=true;
  const alive=()=>epoch===vaultEpoch&&gen===pvCloudGeneration&&key===masterKey&&!pvIsBackground();
  try{
    await withCloudSessionLock(async()=>{
      if(!alive()||pvCloudUser)return;
      const row=await readCloudSessionRow();if(!row||row.salt!==toBase64(vaultSalt)||!alive())return;
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(row.iv),additionalData:PV_SESSION_AAD},key,fromBase64(row.ciphertext));
      const data=JSON.parse(dec.decode(plain));if(!alive())return;
      const session=window.PassVaultSyncTransport.createTransport(PV_CONFIG,pvCloudRequest);
      const auth=await session.resume(data);if(!alive()){session.signOut();return;}
      const stored=await readStoredVault();
      if(!alive()||(stored?.sync&&stored.sync.userId!==auth.userId)){session.signOut();return;}
      pvCloud=session;pvCloudUser=auth.userId;pvRemember=true;
      await storeCloudSession(session,epoch);if(alive())cloudStatus('已自动连接 · 正在同步');
    });
  }catch(err){if(alive())cloudStatus('自动连接未完成，请联网或重新登录云账户。');}
  finally{pvReconnecting=false;if(pvCloudUser&&masterKey)cloudSchedule(500);}
}

const cloudPending=new Map();
window.pvCloudResponse=(id,status,body)=>{
  const cb=cloudPending.get(id);if(!cb)return;
  cloudPending.delete(id);clearTimeout(cb.timer);cb.resolve({status,ok:status>=200&&status<300,json:async()=>JSON.parse(body)});
};
async function pvCloudRequest(address,options){
  if(!PV_CLOUD_ORIGIN_OK)throw Error('请使用 PassVault 独立网站或正式 APP');
  const u=new URL(address);
  if(u.origin!==PV_CONFIG.url)throw Error('Invalid sync host');
  if(window.VaultNative){
    const id=toBase64(randomBytes(18));return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{cloudPending.delete(id);reject(Error('Network timeout'));},18000);
      cloudPending.set(id,{resolve,reject,timer});
      try{VaultNative.cloudRequest(id,u.pathname+u.search,options.method,options.headers.Authorization||'',options.body||'');}
      catch(e){clearTimeout(timer);cloudPending.delete(id);reject(Error('Network unavailable'));}
    });
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{const r=await fetch(address,{...options,signal:controller.signal});const body=await r.text();if(body.length>2200000)throw Error('Response too large');return {status:r.status,ok:r.ok,json:async()=>JSON.parse(body)};}
  finally{clearTimeout(timer);}
}
function cloudRender(){
  $('cloudStatus').textContent=pvCloudStatus;
  $('cloudConnect').hidden=!!pvCloudUser;
  $('cloudNow').hidden=!pvCloudUser;
  $('cloudDisconnect').hidden=!pvCloudUser;
  $('cloudExport').hidden=!pvCloudUser||!pvCloudRemote;
  $('cloudMerge').hidden=!pvCloudUser||!pvCloudRemote||!pvMergeAllowed;
}
function cloudStatus(s){pvCloudStatus=s;cloudRender();}
function cloudEndSession(){
  pvCloudGeneration++;clearTimeout(pvCloudTimer);pvCloudTimer=null;
  if(pvCloud)pvCloud.signOut();pvCloud=null;pvCloudUser=null;pvCloudRemote=null;pvRemember=false;pvMergeAllowed=false;
  for(const [id,cb] of cloudPending){clearTimeout(cb.timer);cb.reject(Error('Session ended'));}cloudPending.clear();
  $('cloudForm').reset();cloudStatus('未登录云同步，本机仍可离线使用');
}
function cloudSchedule(delay=1500){
  clearTimeout(pvCloudTimer);
  if(!masterKey||!pvCloudUser||pvIsBackground())return;
  pvCloudTimer=setTimeout(()=>cloudSync(false),delay);
}
async function cloudOpen(restore){
  if(!PV_CLOUD_ORIGIN_OK)return toast('请使用 PassVault 独立网站或正式 APP');
  if(busy||pvReconnecting)return;
  if(restore&&(await readStoredVault()||legacyEnvelope))return toast('已有本机数据，请先解锁');
  if(!restore&&!masterKey)return;
  pvCloudRestore=restore;
  $('cloudForm').reset();$('cloudError').textContent='';
  $('cloudTitle').textContent=restore?'从云端恢复':'连接云保险箱';
  $('cloudMasterWrap').hidden=!restore;$('cloudMaster').required=restore;$('cloudRegister').hidden=restore;
  openDialog('cloudDialog');
}
$('cloudConnect').addEventListener('click',()=>cloudOpen(false));
$('cloudRestoreAtGate').addEventListener('click',()=>cloudOpen(true));
$('cloudDialog').addEventListener('close',()=>{if(!busy)$('cloudForm').reset();});
$('cloudDisconnect').addEventListener('click',async()=>{cloudEndSession();try{await deleteCloudSession();cloudStatus('已退出云同步，本机数据保留');}catch(_){cloudStatus('清除本机登录状态失败，请重试');}});
$('cloudNow').addEventListener('click',()=>cloudSync(true));
$('cloudExport').addEventListener('click',()=>{
  if(!masterKey||!pvCloudRemote||!pvCloudUser)return;
  downloadText(JSON.stringify(pvCloudRemote.envelope,null,2),'PassVault-cloud-backup.vault.json','application/json');
});

// First-link merge is explicit; never replace either vault automatically.
// Store the pre-merge encrypted snapshots and new checkpoint in the same IDB transaction.
async function commitMergedVault(next,expected,checkpoint,epoch,backup,sessionRow){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE_NAME,'readwrite'),store=tx.objectStore(STORE_NAME),req=store.get(VAULT_ID);
    req.onsuccess=()=>{
      if(!req.result||req.result.revision!==expected||epoch!==vaultEpoch||pvIsBackground()){tx.abort();return;}
      store.put({id:'merge-backup-'+backup.id,local:backup.local,remote:backup.remote,at:backup.at});
      store.put({id:'merge-backup-latest',backupId:'merge-backup-'+backup.id});
      store.put({id:VAULT_ID,envelope:next,revision:expected+1,sync:checkpoint});
      if(sessionRow)store.put(sessionRow);else store.delete(PV_SESSION_ID);
    };
    tx.oncomplete=()=>resolve(expected+1);tx.onabort=()=>reject(Error('本机状态已改变或存储不足，合并未保存'));tx.onerror=()=>reject(tx.error||Error('合并保存失败'));
  });
}
async function readMergeBackup(){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const store=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME);
    const pointer=store.get('merge-backup-latest');
    pointer.onsuccess=()=>{
      if(!pointer.result){resolve(null);return;}
      const req=store.get(pointer.result.backupId);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
    };
    pointer.onerror=()=>reject(pointer.error);
  });
}
$('mergeBackupExport').addEventListener('click',async()=>{
  if(!masterKey)return;
  try{
    const backup=await readMergeBackup();if(!backup)return toast('尚无合并前的本机备份');
    if(!masterKey)return;
    downloadText(JSON.stringify(backup.local,null,2),'PassVault-before-merge.vault.json','application/json');
  }catch(_){toast('无法读取备份');}
});
$('cloudMerge').addEventListener('click',()=>{
  if(busy||!masterKey||!pvCloud||!pvCloudRemote||!pvMergeAllowed)return;
  clearTimeout(pvCloudTimer);
  $('cloudMergeForm').reset();$('cloudMergeError').textContent='';openDialog('cloudMergeDialog');
});
$('cloudMergeDialog').addEventListener('close',()=>{$('cloudMergeForm').reset();if(!busy&&pvMergeAllowed&&pvCloudUser&&masterKey)cloudSchedule(30000);});
$('cloudMergeForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  if(busy||!masterKey||!pvCloud||!pvCloudUser||!pvMergeAllowed||!pvCloudRemote)return;
  const password=$('cloudMergeMaster').value;$('cloudMergeMaster').value='';
  const key=masterKey,epoch=vaultEpoch,gen=pvCloudGeneration,local=currentEnvelope,expected=revision,session=pvCloud,user=pvCloudUser;
  const alive=()=>epoch===vaultEpoch&&gen===pvCloudGeneration&&key===masterKey&&expected===revision&&local===currentEnvelope&&!pvIsBackground()&&$('cloudMergeDialog').open;
  const submit=$('cloudMergeForm').querySelector('button[type=submit]');
  busy=true;submit.disabled=true;clearTimeout(pvCloudTimer);$('cloudMergeError').textContent='正在验证两端保险箱…';
  let committed=false;
  try{
    const stored=await readStoredVault();
    if(!alive()||!stored||stored.revision!==expected||stored.sync&&stored.sync.userId!==user)throw Error('本机状态已改变，请重新解锁');
    await withCloudSessionLock(async()=>{if(!alive())return;const changed=await session.refreshIfNeeded();if(changed&&alive())await storeCloudSession(session,epoch);});
    if(!alive())return;
    const remote=await session.read(PV_CORE);
    if(!alive()||!remote)throw Error('云端保险箱已改变，请重新同步');
    const plan=PV_CORE.plan(local,remote,stored.sync?{revision:stored.sync.revision,envelope:stored.sync.envelope}:null);
    if(!['initial_conflict','conflict','key_change_requires_resolution'].includes(plan.action))throw Error('同步状态已改变，请关闭窗口并重新同步');
    const opened=await decryptEnvelope(remote.envelope,password);
    if(!alive())return;
    const merged=PV_CORE.mergeRecords(records,opened.records,()=>crypto.randomUUID());
    const combined=normalizeRecords(merged.records);
    const next=await encryptEnvelope(combined,opened.key,opened.salt);
    if(!PV_CORE.validEnvelope(next))throw Error('合并后的保险箱超出同步容量，原数据未修改');
    if(!alive())return;
    let sessionRow=null;
    const sessionData=pvRemember?session.exportSession():null;
    if(sessionData){
      const iv=randomBytes(12);
      const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:PV_SESSION_AAD},opened.key,enc.encode(JSON.stringify(sessionData)));
      sessionRow={id:PV_SESSION_ID,salt:next.salt,iv:toBase64(iv),ciphertext:toBase64(new Uint8Array(ct))};
    }
    if(!alive())return;
    const r=await commitMergedVault(next,expected,{userId:user,revision:remote.revision,envelope:remote.envelope},epoch,{id:crypto.randomUUID(),local,remote:remote.envelope,at:new Date().toISOString()},sessionRow);
    committed=true;
    if(epoch!==vaultEpoch||gen!==pvCloudGeneration||key!==masterKey){if(masterKey)lockVault(false);return;}
    masterKey=opened.key;vaultSalt=opened.salt;currentEnvelope=next;records=combined;revision=r;pvMergeAllowed=false;
    if(window.VaultNative&&local.salt!==next.salt){try{VaultNative.disableBiometric();if(typeof pvRefreshBiometric==='function')pvRefreshBiometric(true);}catch(_){}}
    if(channel)channel.postMessage({type:'changed'});
    $('cloudMergeForm').reset();closeDialog('cloudMergeDialog');renderAll();resetAutoLock();
    cloudStatus('已合并 '+combined.length+' 个账号，本机备份已保存，正在上传合并结果…');
  }catch(err){
    if(epoch===vaultEpoch&&gen===pvCloudGeneration)$('cloudMergeError').textContent=err.name==='OperationError'?'电脑端保险箱主密码错误，两端数据未修改。':String(err.message||'合并失败，两端数据保留');
  }finally{
    busy=false;submit.disabled=false;
    if(!committed&&pvCloudUser&&masterKey)cloudSchedule(30000);
  }
  if(committed&&masterKey&&pvCloudUser)await cloudSync(false);
});

$('cloudRegister').addEventListener('click',async()=>{
  if(busy||!masterKey||!currentEnvelope||pvCloudRestore)return;
  if(!$('cloudForm').reportValidity())return;
  const email=$('cloudEmail').value.trim(),pass=$('cloudPassword').value,epoch=vaultEpoch;
  if(pass.length<12){$('cloudError').textContent='云端账户密码至少12位';return;}
  
  $('cloudPassword').value='';$('cloudError').textContent='正在注册…';busy=true;
  try{
    let same=false;
    try{await decryptEnvelope(currentEnvelope,pass);same=true;}catch(_){}
    if(same)throw Error('云端账户密码不能与保险箱主密码相同');
    if(epoch!==vaultEpoch||!masterKey||document.hidden||!$('cloudDialog').open)return;
    const s=window.PassVaultSyncTransport.createTransport(PV_CONFIG,pvCloudRequest);
    await s.signUp(email,pass);
    s.signOut();
    if(epoch===vaultEpoch&&$('cloudDialog').open)$('cloudError').textContent='注册请求已提交。请查收验证邮件；验证完成后重新填写云端密码并登录。';
  }catch(e){if(epoch===vaultEpoch)$('cloudError').textContent='注册未完成：'+String(e.message||'请检查邮箱和网络');}
  finally{busy=false;}
});
$('cloudForm').addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;
  const restore=pvCloudRestore,remember=$('cloudRemember').checked,epoch=vaultEpoch,gen=++pvCloudGeneration;
  const cloudPassword=$('cloudPassword').value,master=restore?$('cloudMaster').value:null,email=$('cloudEmail').value.trim();
  $('cloudPassword').value='';$('cloudMaster').value='';$('cloudError').textContent='';
  if(cloudPassword.length<12){$('cloudError').textContent='云端账户密码至少12位';return;}
  busy=true;const submit=$('cloudForm').querySelector('button[type=submit]');submit.disabled=true;
  try{
    if(restore){
      if(cloudPassword===master)throw Error('云端账户密码不能与主密码相同');
      if(await readStoredVault()||legacyEnvelope)throw Error('本机已有数据，禁止直接覆盖');
    }else{
      if(!masterKey||!currentEnvelope)throw Error('保险箱已锁定');
      let same=false;
      try{await decryptEnvelope(currentEnvelope,cloudPassword);same=true;}catch(_){}
      if(same)throw Error('云端账户密码不能与主密码相同');
    }
    if(gen!==pvCloudGeneration||epoch!==vaultEpoch||!$('cloudDialog').open||document.hidden)throw Error('登录已取消');
    const session=window.PassVaultSyncTransport.createTransport(PV_CONFIG,pvCloudRequest);
    const auth=await session.signIn(email,cloudPassword);
    if(gen!==pvCloudGeneration||epoch!==vaultEpoch||!$('cloudDialog').open||document.hidden){session.signOut();throw Error('登录已取消');}
    const stored=await readStoredVault();
    if(stored?.sync&&stored.sync.userId!==auth.userId)throw Error('本机已绑定其他云账户，禁止覆盖');
    if(restore){
      const row=await session.read(PV_CORE);if(!row)throw Error('云端尚无保险箱，请先在原设备上传');
      const opened=await decryptEnvelope(row.envelope,master);
      if(gen!==pvCloudGeneration||epoch!==vaultEpoch||!$('cloudDialog').open||document.hidden||await readStoredVault())throw Error('本机状态已改变，恢复已停止');
      const r=await writeStoredVault(row.envelope,0,{userId:auth.userId,revision:row.revision,envelope:row.envelope},epoch);
      if(gen!==pvCloudGeneration||epoch!==vaultEpoch)return;
      pvCloud=session;pvCloudUser=auth.userId;
      await openUnlocked(row.envelope,opened,r);
    }else{pvCloud=session;pvCloudUser=auth.userId;}
    if(gen!==pvCloudGeneration||epoch!==vaultEpoch||!masterKey)return;
    pvRemember=remember;
    if(remember){try{await storeCloudSession(session,epoch);}catch(_){pvRemember=false;}}
    else await deleteCloudSession();
    $('cloudForm').reset();closeDialog('cloudDialog');cloudStatus('已连接，准备同步');
  }catch(err){if(gen===pvCloudGeneration){cloudEndSession();$('cloudError').textContent=err.name==='OperationError'?'主密码错误或密文无法验证':String(err.message||'连接失败');}}
  finally{busy=false;submit.disabled=false;}
  if(pvCloudUser)cloudSync(true);
});
async function cloudSync(manual){
  if(!masterKey||!pvCloud||!pvCloudUser||pvIsBackground())return;
  if(busy||document.querySelector('dialog[open]')){if(manual)toast('请先关闭编辑窗口');cloudSchedule(10000);return;}
  const gen=pvCloudGeneration,epoch=vaultEpoch,local=currentEnvelope,localRevision=revision,key=masterKey,user=pvCloudUser,session=pvCloud;
  const alive=()=>gen===pvCloudGeneration&&epoch===vaultEpoch&&masterKey===key&&revision===localRevision&&currentEnvelope===local&&!pvIsBackground();
  busy=true;cloudStatus('正在检查云端版本…');
  try{
    const stored=await readStoredVault();
    if(!alive()||!stored||stored.revision!==localRevision)throw Error('本机版本已改变，请重新解锁');
    const cp=stored.sync||null;
    if(cp&&cp.userId!==user)throw Error('云端账户与本机绑定不一致');
    await withCloudSessionLock(async()=>{
      if(!alive())return;
      const refreshed=await session.refreshIfNeeded();
      if(refreshed&&alive())await storeCloudSession(session,epoch);
    });
    if(!alive())return;
    const remote=await session.read(PV_CORE);
    if(!alive())return;
    pvCloudRemote=remote;pvMergeAllowed=false;
    let plan=PV_CORE.plan(local,remote,cp?{revision:cp.revision,envelope:cp.envelope}:null);
    if(plan.action==='confirm_initial_upload'){
      if(!manual){cloudStatus('首次连接，请点击立即同步并确认上传');return;}
      if(!confirm('云端没有保险箱。是否将本机保险箱加密上传？不会上传明文。')){cloudStatus('首次同步未确认');return;}
      plan={action:'push',expectedRevision:0};
    }
    let next=local,nextRecords=null,base=remote;
    if(plan.action==='push'){
      if(!alive())return;
      base=await session.push(PV_CORE,local,plan.expectedRevision);
      if(!alive())return;
      if(base.conflict){cloudStatus('其他设备已更新，本机数据保留，请再次同步');return;}
    }else if(plan.action==='pull'){
      if(remote.envelope.salt!==local.salt)throw Error('云端主密码已变化，停止自动同步');
      const iv=fromBase64(remote.envelope.iv),ct=fromBase64(remote.envelope.ciphertext);
      if(iv.length!==12||ct.length<16)throw Error('云端密文格式异常');
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(AAD_V2)},key,ct);
      nextRecords=normalizeRecords(JSON.parse(dec.decode(plain)).records);
      next=remote.envelope;
    }else if(plan.action==='noop'){cloudStatus('已同步 · '+new Date().toLocaleTimeString());return;}
    else if(plan.action!=='checkpoint'){
      pvMergeAllowed=['initial_conflict','conflict','key_change_requires_resolution'].includes(plan.action)&&!!remote;
      cloudStatus(pvMergeAllowed?'两端保险箱不同，已保护双方数据。请点击「合并本机与云端保险箱」，验证电脑端主密码。':'同步暂停：云端版本异常。两份数据均保留，请导出本机及云端密文备份。');return;
    }
    if(!alive()||!base)return;
    if(cp&&cp.revision===base.revision&&PV_CORE.canonical(cp.envelope)===PV_CORE.canonical(base.envelope)&&next===local){cloudStatus('已同步 · '+new Date().toLocaleTimeString());return;}
    const r=await writeStoredVault(next,localRevision,{userId:user,revision:base.revision,envelope:base.envelope},epoch);
    if(!alive())return;
    revision=r;currentEnvelope=next;pvCloudRemote=base;if(nextRecords!==null)records=nextRecords;
    if(channel)channel.postMessage({type:'changed'});
    renderAll();cloudStatus('已同步 · '+new Date().toLocaleTimeString());
  }catch(err){if(gen===pvCloudGeneration){const msg=String(err.message||'同步失败');if(err.status===401||err.status===403||/sign-in required|登录会话已失效/i.test(msg)){cloudEndSession();cloudStatus('云端会话已失效，请重新登录');}else cloudStatus('同步未完成，本机数据已保留：'+msg);}}
  finally{busy=false;if(pvCloudUser&&masterKey)cloudSchedule(30000);}
}
window.addEventListener('online',()=>{if(pvCloudUser)cloudSchedule();else cloudReconnect();});

start();
