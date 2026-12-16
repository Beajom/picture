import {mealPool,recommendMeal,dishKey,mealRole,menuRefs,resolveMenu,mealIngredients,mealPlan} from './meal-planner.mjs';
import {recipeCover} from './cover-catalog.mjs';
import {checkUpdate,initUpdates,isAndroid} from './update.mjs';
import {RECIPES,findRecipe,searchRecipes,stockSuggestions,cuisineName,catalogWithCuisines,moveTemplateCuisine} from './recipes.mjs';
import{VERSION,CATEGORIES,today,uid,esc as e,ingredients,ingredientText,needs,daysLeft,mergeRows,parseRecipeText,portionCount,scaleRecipe,clipboardImages}from'./core.mjs';import*as cloud from'./cloud.mjs';
const app=document.querySelector('#app'),modal=document.querySelector('#modal');let user,rows=[],queue=[],houses=[],members=[],profile={},page='home',house='',date=today(),query='',category='',libraryCuisine='',libraryCategory='',status='未连接',busy=false,started=false,cook=null,timers=[],wake=null,edit=null,toastTimer,epoch=0,realtimeStop=null,voiceRecognition=null,chefQuestion='',chefResult=null,libraryExpanded=false,uploadingImages=false;const portionChoices=new Map();const mealDrafts=new Map();let mealSaving=false;const names={home:'首页',recipe:'菜谱',ai:'AI 厨师',ingredient:'食材',menu:'每日菜单',shopping:'购物清单',journal:'做菜日记',family:'家庭空间',settings:'我的'},icons={home:'⌂',recipe:'▤',ai:'✦',ingredient:'▧',menu:'▦',shopping:'✓',journal:'◫',family:'♧',settings:'⚙'},titles={recipe:'菜谱',ingredient:'食材',menu:'菜单',shopping:'购物项目',journal:'做菜记录',category:'分类',equipment:'厨具',settings:'设置'};const btn=(label,action,val='',cls='')=>`<button type="button" class="${cls}" data-action="${action}" data-val="${e(val)}">${e(label)}</button>`;const field=(label,html)=>`<label class="field"><span>${e(label)}</span>${html}</label>`;const input=(name,value='',type='text',extra='')=>`<input name="${name}" type="${type}" value="${e(value)}" ${extra}>`;const area=(name,value='',n=3)=>`<textarea name="${name}" rows="${n}">${e(value)}</textarea>`;const sel=(name,values,v)=>`<select name="${name}">${values.map(x=>`<option ${x===v?'selected':''}>${e(x)}</option>`).join('')}</select>`;const list=k=>rows.filter(r=>r.kind===k&&!r.deleted_at&&(house?r.household_id===house:!r.household_id));const libraryPrefs=()=>list('settings').find(x=>x.title==='菜谱库偏好');const hiddenTemplateIds=()=>new Set((libraryPrefs()?.data?.hiddenTemplateIds||[]).filter(x=>typeof x==='string'));const currentCatalog=()=>catalogWithCuisines(RECIPES,libraryPrefs()?.data?.cuisineOverrides||{});const cats=()=>[...new Set([...CATEGORIES,...list('category').map(r=>r.title)])];const cacheKey=()=>`u:${user.id}`;function toast(s){let t=document.querySelector('#toast');t.textContent=s;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),5000)}function fail(x){toast(x?.message||String(x))}function photo(r,eager=false){
 const cover=recipeCover(r);if(!cover)return '';
 return '<img class="pic private-cover'+(eager?' detail-cover':'')+'" data-img="'+e(cover.path)+'" alt="'+e(r.title||'菜品')+'图片" '+(eager?'':'loading="lazy"')+' decoding="async">';
}function hydrate(root=app){root.querySelectorAll('[data-img]').forEach(async i=>{if(i.dataset.hydrating)return;i.dataset.hydrating='1';const failed=()=>{i.hidden=true;i.alt='图片暂不可用'};i.addEventListener('error',failed,{once:true});try{const src=await cloud.signed(i.dataset.img);if(i.isConnected)i.src=src}catch{failed()}})}
function login(){app.innerHTML=`<div class="login"><section><div class="mark">♨</div><h1>CookBook Pro</h1><p class="muted">我的厨房 · 认真吃好每一顿饭</p><form id="login">${field('邮箱',input('email','','email','required autocomplete="email"'))}${field('密码',input('password','','password','required minlength="8" autocomplete="current-password"'))}<div class="actions"><button class="primary" name="mode" value="login">登录</button><button name="mode" value="signup">注册新账号</button></div></form><p class="muted">请使用自己的邮箱注册；如要求验证，请先确认邮件。</p><small>独立 Supabase 云端 · V${VERSION}</small>${isAndroid()?'':'<p><a class="button" href="/install.html">手机安装入口</a></p>'}</section></div>`}
function nav(mobile=false){return `<nav class="${mobile?'bottom':''}">${(mobile?['home','recipe','ai','ingredient','settings']:Object.keys(names)).map(k=>`<button class="${page===k?'active':''}" data-action="go" data-val="${k}"><b>${icons[k]}</b><span>${names[k]}</span></button>`).join('')}</nav>`}
function render(){if(!user){login();return}let body='';if(page==='home')body=home();else if(page==='ai')body=ai();else if(page==='family')body=family();else if(page==='settings')body=settings();else body=records();app.innerHTML=`<div class="shell"><aside><div class="brand"><div class="mark">♨</div><div><b>CookBook Pro</b><small>我的厨房</small></div></div>${nav()}<small>V${VERSION}<br>独立厨房空间</small></aside><main><header><div><small>COOKBOOK PRO</small><h1>${names[page]}</h1></div><div class="actions"><select id="space" aria-label="当前空间"><option value="">私人空间</option>${houses.map(h=>`<option value="${h.id}" ${house===h.id?'selected':''}>${e(h.name)}</option>`).join('')}</select>${btn(queue.length?queue.length+' 待同步':'⟳ 同步','sync')}</div></header><div class="notice">${e(status)}${queue.length?' · '+queue.length+' 项待同步':''}</div>${body}<footer>CookBook Pro · 正式核心版 ${VERSION}</footer></main>${nav(true)}</div>`;hydrate()}
function home(){let recipes=list('recipe'),stock=list('ingredient'),shopping=list('shopping'),journals=list('journal'),menus=list('menu');return `<section class="hero"><small>${today()} · 家庭厨房</small><h2>今天，吃点什么？</h2><p>从家中现有食材出发，安排一顿好饭。</p><div class="actions">${btn('✦ 问问 AI 厨师','go','ai','primary')}${btn('随机选菜','random')}</div></section><div class="stats">${[['recipe','我的菜谱',recipes.length],['ingredient','冰箱食材',stock.length],['shopping','待购买',shopping.filter(x=>!x.data.checked).length],['journal','做菜记录',journals.length]].map(([k,n,v])=>`<button class="stat" data-action="go" data-val="${k}"><small>${n}</small><b>${v}</b></button>`).join('')}</div><div class="cols"><section><h2>今日菜单</h2>${['早餐','午餐','晚餐','加餐'].map(m=>`<div class="line"><b>${m}</b><span>${e(menus.filter(x=>x.data.date===today()&&x.data.meal===m).map(x=>x.title).join('、')||'尚未安排')}</span></div>`).join('')}${btn('推荐午餐和晚餐','go','menu','primary')}</section><section><h2>临期食材</h2>${stock.filter(x=>daysLeft(x.data.expires)<=3).map(x=>`<div class="line">${e(x.title)} <b>${daysLeft(x.data.expires)<0?'已过期':daysLeft(x.data.expires)+' 天'}</b></div>`).join('')||'<p class="muted">暂无临期食材</p>'}${btn('查看冰箱','go','ingredient')}</section></div><section><h2>快速操作</h2><div class="actions">${btn('＋ 添加菜谱','add','recipe','primary')}${btn('＋ 添加食材','add','ingredient')}${btn('每日菜单','go','menu')}${btn('购物清单','go','shopping')}${btn('做菜日记','go','journal')}${cook?btn('继续上次做菜','resume-cook'):''}</div></section><section><h2>收藏菜谱</h2><div class="actions">${recipes.filter(x=>x.data.favorite).map(x=>btn(x.title,'edit',x.id)).join('')||'<span class="muted">暂无收藏</span>'}</div><h2 style="margin-top:20px">最近做过</h2>${journals.slice().sort((a,b)=>b.data.date.localeCompare(a.data.date)).slice(0,5).map(x=>`<div class="line">${e(x.title)}<small>${e(x.data.date)}</small></div>`).join('')||'<span class="muted">还没有做菜记录</span>'}</section>`}
function dailyMealDraft(){
 const key=[user.id,house,date].join('|');
 if(!mealDrafts.has(key)){
  const prior=list('menu').filter(x=>x.data.date===date);
  const existing=m=>prior.find(x=>x.data.meal===m);
  const last=(m)=>list('menu').filter(x=>x.data.meal===m&&x.data.date<=date).sort((a,b)=>b.data.date.localeCompare(a.data.date))[0];
  const state={people:{'午餐':portionCount(existing('午餐')?.data.servings||last('午餐')?.data.servings||2),'晚餐':portionCount(existing('晚餐')?.data.servings||last('晚餐')?.data.servings||2)},round:{'午餐':0,'晚餐':0},choices:{},local:true};
  mealDrafts.set(key,state);
 }
 return mealDrafts.get(key);
}
function availableMeals(){return mealPool(currentCatalog(),list('recipe'),hiddenTemplateIds(),[profile.preferences?.allergies,profile.preferences?.dislikes].filter(Boolean).join('、'))}
function refreshMeal(meal,reroll=false){
 const d=dailyMealDraft(),other=meal==='午餐'?'晚餐':'午餐';
 if(reroll)d.round[meal]++;
 d.choices[meal]=recommendMeal(availableMeals(),{date,meal,people:d.people[meal],round:d.round[meal],local:d.local,avoid:(d.choices[other]||[]).map(dishKey)});
}
function mealPlanSummary(n,dishes){
 const p=mealPlan(n),counts=['荤','素','汤'].map(k=>dishes.filter(r=>mealRole(r)===k).length+k).join(' · ');
 return '<div class="meal-plan-summary"><b>'+p.people+' 人 · '+p.tables+' 桌'+(p.tables>1?'（'+p.tableSizes.join(' + ')+' 人）':'')+' · 每桌 '+dishes.length+' 道</b><small>'+counts+' · 生米约 '+p.riceGrams+' 克（全餐）</small>'+(p.tables>1?'<small>每桌同一套菜单，共准备 '+dishes.length*p.tables+' 份菜。做法显示单桌建议量，购物清单自动汇总 '+p.tables+' 桌。</small>':'<small>按共享菜品估算用量，食量较大可加菜。</small>')+(dishes.length<p.count?'<small>当前少于建议 '+p.count+' 道，建议补菜或增加份量。</small>':'')+'</div>';
}
function openMealDish(r,n){
 const p=mealPlan(n);portionChoices.set(portionKey(r,!!r.personal),p.dishServings);
 showRecipe(r,!!r.personal);
 modal.querySelector('.recipe-dialog-head')?.insertAdjacentHTML('afterend','<div class="meal-plan-summary"><b>'+p.people+' 人聚餐 · '+p.tables+' 桌</b><small>以下是每桌单份菜建议量（原配方约 '+p.dishServings+' 人份，适合多菜共享）。'+(p.tables>1?'共准备 '+p.tables+' 份。':'')+' 请按食量、锅具和食材大小调整。</small></div>');
}
function addMealDish(m){
 const d=dailyMealDraft(),existing=d.choices[m]||[],other=m==='午餐'?'晚餐':'午餐';
 const pool=availableMeals().filter(r=>!existing.some(x=>dishKey(x)===dishKey(r)||x.title===r.title)&&mealRole(r)!=='主食');
 const role=existing.filter(r=>mealRole(r)==='荤').length<=existing.filter(r=>mealRole(r)==='素').length?'荤':'素';
 const preferred=pool.filter(r=>mealRole(r)===role),local=preferred.filter(r=>r.data.cuisine==='恩施土家菜');
 const choices=d.local&&local.length?local:preferred.length?preferred:pool;
 if(!choices.length){toast('没有更多符合条件的菜谱');return}
 const fresh=choices.filter(r=>!(d.choices[other]||[]).some(x=>dishKey(x)===dishKey(r)));
 d.choices[m]=[...existing,(fresh.length?fresh:choices)[0]];render();
}

function mealPanel(){
 const d=dailyMealDraft();
 if(!d.choices['午餐'])refreshMeal('午餐');
 if(!d.choices['晚餐'])refreshMeal('晚餐');
 return '<section class="meal-planner"><div class="bar"><div><h2>今天吃什么</h2><small class="muted">'+e(date)+' · 午餐 / 晚餐推荐</small></div>'+btn('换一组菜单','meal-both','','primary')+'</div><div class="meal-options"><label><input type="checkbox" id="meal-local" '+(d.local?'checked':'')+'> 优先恩施家常菜</label><small class="muted">根据人数搭配荤素和汤，大桌自动分桌；米饭计入新推荐菜单购物清单。推荐不自动保存。</small></div><div class="meal-grid">'+['午餐','晚餐'].map(m=>{
 const dishes=d.choices[m]||[],saved=list('menu').filter(x=>x.data.date===date&&x.data.meal===m);
 return '<div class="meal-card"><div class="bar"><h3>'+m+'</h3><label class="meal-count">人数 <input type="number" min="1" max="30" step="1" inputmode="numeric" data-meal-people="'+m+'" value="'+d.people[m]+'"> 人</label></div>'+mealPlanSummary(d.people[m],dishes)+'<div class="meal-dishes">'+dishes.map((r,i)=>'<div class="meal-dish"><span><small class="meal-role">'+mealRole(r)+'</small><b>'+e(r.title)+'</b></span><div class="actions">'+btn('做法','meal-view',m+'|'+i)+btn('换菜','meal-swap',m+'|'+i)+btn('移除','meal-remove',m+'|'+i)+'</div></div>').join('')+(dishes.length?'':'<p class="muted">暂无符合条件的菜谱，可调整偏好或手动添加菜谱。</p>')+'</div><div class="actions">'+btn('＋ 加一道菜','meal-add',m)+btn('换一组','meal-refresh',m)+btn(saved.length?'更新这餐菜单':'保存这餐菜单','meal-save',m,'primary')+'</div>'+(saved.length?'<small class="muted">已保存：'+e(saved.map(x=>x.title).join('、'))+'</small>':'')+'</div>';
 }).join('')+'</div><p class="muted">用量建议不是营养处方；每餐为多人共享菜品，可按食量减少份量。已按个人资料中的不喜欢食材及过敏关键词筛选，但仍需自行核对实际配料。</p><div class="actions">'+btn('根据当天已保存菜单生成购物清单','generate')+'</div></section>';
}
function mealItemAction(a,v){
 const [m,raw]=v.split('|'),i=Number(raw),d=dailyMealDraft(),r=d.choices[m]?.[i];
 if(!r)return;
 if(a==='meal-view'){openMealDish(r,d.people[m]);return}
 if(a==='meal-remove'){d.choices[m].splice(i,1);render();return}
 const other=m==='午餐'?'晚餐':'午餐';
 const avoid=[...d.choices[m],...(d.choices[other]||[])].map(dishKey);
 const pool=availableMeals().filter(x=>!avoid.includes(dishKey(x))&&mealRole(x)===mealRole(r));
 const local=pool.filter(x=>x.data.cuisine==='恩施土家菜');
 const picks=d.local&&local.length?local:pool;
 if(!picks.length){toast('暂无同类型替换菜品，可以换一组或手动编辑菜单');return}
 d.choices[m][i]=picks[Math.floor(Math.random()*picks.length)];render();
}
async function saveSuggestedMeal(m){
 if(mealSaving)return;
 const d=dailyMealDraft(),dishes=d.choices[m]||[];
 if(!dishes.length)throw Error('请至少选择一道菜');
 const existing=list('menu').filter(x=>x.data.date===date&&x.data.meal===m);
 if(existing.length>1)throw Error('此餐已有多条手动菜单，为避免覆盖，请先在下方整理为一条');
 if(existing.length&&!confirm('更新 '+date+' '+m+' 的已保存菜单？'))return;
 const data={date,meal:m,servings:d.people[m],planVersion:2,includeRice:true,...menuRefs(dishes)},title=m+' · '+dishes.map(r=>r.title).join('、');
 mealSaving=true;
 try{const old=existing[0];await persist(old?{...old,title,data:{...old.data,...data}}:newRow('menu',data,title));toast('已保存'+m+'菜单');render();sync()}
 finally{mealSaving=false}
}

function recipeCard(r,personal){
 const id=r.id,d=r.data||{},view=personal?'own-view':'template-view',name=e(r.title);
 const more=personal?btn(d.favorite?'取消收藏':'收藏','favorite',id)+btn('编辑','edit',id)+btn('复制','copy',id)+btn('删除','delete',id,'danger'):btn('移动菜系','template-move',id)+btn('删除','template-hide',id,'danger');
 const actions=personal?btn('做法',view,id)+btn('做菜','cook',id,'primary'):btn('做法',view,id)+btn('添加','template-add',id,'primary');
 return '<article class="compact-recipe'+(personal?' own-recipe':' library-item')+'">'+photo(r)+'<div class="compact-recipe-head"><button type="button" class="recipe-name" data-action="'+view+'" data-val="'+e(id)+'" title="'+name+'">'+name+'</button><details class="recipe-card-more"><summary aria-label="更多操作：'+name+'" title="更多操作">⋯</summary><div class="recipe-card-menu">'+more+'</div></details></div><small class="recipe-meta">'+e(personal?(d.cuisine||'家常菜')+' · '+(d.category||'家常菜'):(d.category||'家常菜')+' · '+(d.difficulty||'简单'))+(personal&&d.favorite?' · ★':'')+'</small><div class="compact-recipe-actions">'+actions+'</div></article>';
}

function records(){let r=list(page).filter(x=>(!query||JSON.stringify([x.title,x.data]).toLowerCase().includes(query.toLowerCase()))&&(!category||x.data.category===category)&&(page!=='menu'||x.data.date===date));return `<div class="bar toolbar"><input id="search" placeholder="搜索名称、食材或备注" value="${e(query)}">${page==='recipe'?`<select id="category"><option value="">全部分类</option>${cats().map(x=>`<option ${category===x?'selected':''}>${e(x)}</option>`).join('')}</select>`:''}${page==='menu'?`<input id="date" type="date" value="${date}">`:''}${btn('＋ '+titles[page],'add',page,'primary')}</div>${page==='recipe'?`<section class="recipe-import"><details><summary>导入菜谱文字</summary><p class="muted">输入内置菜名，或粘贴完整菜谱生成可编辑草稿。</p><form id="import">${area('text','',3)}<div class="actions">${btn('语音录入菜谱','voice','#import [name=text]')}<button>生成可编辑草稿</button></div></form></details></section>`:''}${page==='menu'?mealPanel():''}${page==='shopping'?`<p class="muted">待采购预算 ¥${list('shopping').filter(x=>!x.data.checked).reduce((a,x)=>a+(x.data.price||0),0).toFixed(2)}</p>`:''}${page==='recipe'?`<h2 class="my-recipe-heading">我的菜谱 · ${r.length} 道</h2>`:page==='menu'?'<h2 class="my-recipe-heading">已保存菜单</h2>':''}<div class="cards ${page==='recipe'?'compact-recipe-grid':''}">${r.map(x=>page==='recipe'?recipeCard(x,true):`<article>${photo(x)}<div class="bar"><h3>${e(x.title)}</h3>${page==='recipe'?btn(x.data.favorite?'★':'☆','favorite',x.id):''}</div><p class="muted">${e(page==='recipe'?`${x.data.cuisine||'家常菜'} · ${x.data.category||'家常菜'}`:page==='ingredient'?`${x.data.quantity} ${x.data.unit} · ${x.data.location||''} · ${x.data.expires||''}`:page==='shopping'?`${x.data.quantity} ${x.data.unit} · ${x.data.stocked?'已入库':x.data.checked?'已购买':'待购买'}`:page==='menu'?`${x.data.meal} · ${x.data.servings}人`:x.data.date+' · '+x.data.rating+'分')}</p><div class="actions">${page==='recipe'?btn('查看做法','own-view',x.id)+btn('开始做菜','cook',x.id,'primary')+btn('复制','copy',x.id):''}${page==='shopping'&&!x.data.stocked?btn(x.data.checked?'取消勾选':'标记购买','check',x.id)+btn('采购入库','purchase',x.id):''}${page==='menu'?btn('查看菜单','meal-saved-view',x.id):''}${btn('编辑','edit',x.id)}${btn('删除','delete',x.id,'danger')}</div></article>`).join('')}</div>${!r.length?`<section class="empty"><h3>暂无${titles[page]}</h3><p class="muted">从第一条记录开始建立自己的厨房。</p>${btn('立即添加','add',page)}</section>`:''}${page==='recipe'?library():''}`}

function library(){
 const priority=['恩施土家菜','川菜','鲁菜','粤菜','苏菜（淮扬）','浙菜','闽菜','湘菜','徽菜','东北菜','中式家常','汤羹','主食面点','早餐','凉菜'];
 const hidden=hiddenTemplateIds(),catalog=currentCatalog();
 const q=String(query||'').toLowerCase();
 const choices=catalog.filter(r=>!hidden.has(r.id)&&(!libraryCuisine||r.data.cuisine===libraryCuisine)&&(!libraryCategory||r.data.category===libraryCategory)&&(!q||JSON.stringify([r.title,r.aliases,r.data.ingredients,r.data.cuisine,r.data.category]).toLowerCase().includes(q)))
  .sort((a,b)=>(priority.indexOf(a.data.cuisine)<0?99:priority.indexOf(a.data.cuisine))-(priority.indexOf(b.data.cuisine)<0?99:priority.indexOf(b.data.cuisine))||a.title.localeCompare(b.title,'zh-CN'));
 const visible=libraryExpanded||query||libraryCuisine||libraryCategory?choices:choices.slice(0,24); const localCount=catalog.filter(r=>r.data.cuisine==='恩施土家菜'&&!hidden.has(r.id)).length;
 const removed=catalog.filter(r=>hidden.has(r.id));
 const cuisines=[...new Set(catalog.filter(r=>!hidden.has(r.id)).map(r=>r.data.cuisine).filter(Boolean))].sort((a,b)=>(priority.indexOf(a)<0?99:priority.indexOf(a))-(priority.indexOf(b)<0?99:priority.indexOf(b)));
 const categories=[...new Set(catalog.filter(r=>!hidden.has(r.id)).map(r=>r.data.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 const groups=[...new Set(visible.map(r=>r.data.cuisine||'家常菜'))];
 return '<section class="recipe-library"><div class="bar"><h2>家庭菜谱库</h2><strong>'+choices.length+' 道可用</strong></div><p class="muted">支持按菜系和类型筛选，也可以移动到其他菜系或自定义菜系、删除和恢复。你的分类仅在当前私人或家庭空间生效。</p><div class="actions" style="margin:12px 0">'+btn('恩施土家菜 · '+localCount+' 道','library-local','','primary')+btn('全部菜谱','library-all')+'</div><div class="library-filters"><select id="library-cuisine" aria-label="按菜系筛选"><option value="">全部菜系</option>'+cuisines.map(x=>'<option value="'+e(x)+'" '+(libraryCuisine===x?'selected':'')+'>'+e(x)+'</option>').join('')+'</select><select id="library-category" aria-label="按菜品类型筛选"><option value="">全部类型</option>'+categories.map(x=>'<option value="'+e(x)+'" '+(libraryCategory===x?'selected':'')+'>'+e(x)+'</option>').join('')+'</select></div>'+groups.map(c=>'<div class="library-group"><div class="bar"><h3>'+e(c)+'</h3><small>'+visible.filter(r=>(r.data.cuisine||'家常菜')===c).length+' 道</small></div><div class="library-grid compact-recipe-grid">'+visible.filter(r=>(r.data.cuisine||'家常菜')===c).map(r=>recipeCard(r,false)).join('')+'</div></div>').join('')+(!visible.length?'<p>没有匹配的菜谱，试试其他菜系或食材名称。</p>':'')+(!query&&!libraryCuisine&&!libraryCategory&&choices.length>24?btn(libraryExpanded?'收起菜谱':'查看全部 '+choices.length+' 道','library-toggle'):'')+(removed.length?'<details class="removed-recipes"><summary>已删除的参考菜谱 · '+removed.length+' 道（可恢复）</summary>'+removed.map(r=>'<div class="line"><span>'+e(r.title)+'</span>'+btn('恢复','template-restore',r.id)+'</div>').join('')+'</details>':'')+'</section>';
}

const portionKey=(r,personal)=>String(house||'private')+':'+(personal?'own:':'builtin:')+r.id;
const selectedPortion=(r,personal)=>portionChoices.get(portionKey(r,personal))||portionCount(r.data.servings);
function recipeAmounts(d){
 return '<h3>食材准备</h3><div class="recipe-amounts">'+((d.ingredients||[]).map(i=>'<div class="line"><span>'+e(i.name)+'</span><b>'+e(i.quantity)+' '+e(i.unit)+'</b></div>').join('')||'<p class="muted">尚未填写食材</p>')+'</div><h3>调料及用量</h3><p class="recipe-note">'+e(d.seasonings||'尚未填写调料')+'</p><h3>制作步骤</h3><ol class="recipe-steps">'+(d.steps||[]).map(step=>'<li>'+e(step)+'</li>').join('')+'</ol>';
}
function recipeDetail(r,personal=false){
 const d=r.data,n=selectedPortion(r,personal),key=portionKey(r,personal);
 return '<div class="recipe-detail" data-portion-key="'+e(key)+'" data-recipe-id="'+e(r.id)+'" data-personal="'+(personal?'1':'0')+'">' +photo(r,true)+'<div class="bar"><h2>'+e(r.title)+'</h2><small>'+e(d.category||'家常菜')+'</small></div><div class="portion-box"><div><strong>今天几个人吃？</strong><small>原配方 '+e(portionCount(d.servings))+' 人份 · 按家庭用量取整</small></div><div class="portion-control"><button type="button" data-portion-step="-1" aria-label="减少人数">−</button><input data-portion-input type="number" inputmode="numeric" min="1" max="30" step="1" value="'+n+'" aria-label="用餐人数"><button type="button" data-portion-step="1" aria-label="增加人数">＋</button><span>人</span></div></div><div data-portion-content>'+recipeAmounts(scaleRecipe(d,n))+'</div><p class="muted">食材用量按常见家庭份量取整，不机械倍增；盐、油和辣度先少放，尝味后再调整。</p><details class="recipe-extra"><summary>技巧及备注</summary><p class="recipe-note">'+e(d.notes||'生熟分开，以实际熟度为准。')+'</p></details><div class="actions recipe-detail-actions">'+(personal?btn('开始做菜','cook',r.id,'primary')+btn('编辑菜谱','edit',r.id):btn('保存为我的菜谱','template-add',r.id,'primary'))+'</div></div>';
}
function updatePortion(root,value){
 const personal=root.dataset.personal==='1',r=personal?list('recipe').find(x=>x.id===root.dataset.recipeId):currentCatalog().find(x=>x.id===root.dataset.recipeId);
 if(!r)return;
 const n=portionCount(value,0);if(!n)return;
 portionChoices.set(portionKey(r,personal),n);root.querySelector('[data-portion-input]').value=n;
 root.querySelector('[data-portion-content]').innerHTML=recipeAmounts(scaleRecipe(r.data,n));
}
function showRecipe(r,personal=false){
 if(!r)throw Error('找不到菜谱');
 modal.classList.add('recipe-sheet');
 modal.innerHTML='<div class="bar recipe-dialog-head"><small>'+ (personal?'我的菜谱':'内置参考菜谱')+'</small>'+btn('关闭','close')+'</div>'+recipeDetail(r,personal);
 if(!modal.open)modal.showModal();modal.scrollTop=0;hydrate(modal);
}
function enshiMenuOutput(servings=2){
 const n=portionCount(servings,2),dishes=recommendMeal(availableMeals(),{date,meal:'聚餐',people:n,round:chefResult?.round||0,local:chefResult?.local!==false});
 return mealPlanSummary(n,dishes)+dishes.map((r,i)=>'<div class="line"><span><b>'+e(r.title)+'</b> · '+mealRole(r)+'</span>'+btn('查看做法','chef-meal-view',i)+'</div>').join('')+'<div class="actions">'+btn('换一组','chef-meal-refresh')+btn('安排到每日菜单','chef-meal-plan','','primary')+'</div><p class="muted">根据食量、年龄和菜品份量灵活增减，人数较多建议分批烹饪。</p>';
}
function chefOutput(){
 if(!chefResult)return '';
 if(chefResult.kind==='recipe'){const r=chefResult.personal?list('recipe').find(x=>x.id===chefResult.id):currentCatalog().find(x=>x.id===chefResult.id);return r?recipeDetail(r,chefResult.personal):'<p>菜谱已移除，请重新查询。</p>'}
 if(chefResult.kind==='stock'){const matches=stockSuggestions(list('ingredient'),list('recipe'),hiddenTemplateIds(),currentCatalog());return '<p>按现有食材名称匹配，未核对数量、单位和过敏禁忌，请自行确认。</p>'+matches.map(x=>'<article><h3>'+e(x.r.title)+'</h3><p>匹配 '+x.matched+'/'+x.total+' 种食材</p>'+btn('查看做法',x.r.personal?'own-view':'template-view',x.r.id)+'</article>').join('')+(!matches.length?'<p>暂无匹配食材，请先录入冰箱库存。</p>':'')}
 if(chefResult.kind==='menu'||chefResult.kind==='enshimenu')return enshiMenuOutput(chefResult.servings||2);
 if(chefResult.kind==='salt')return '<p>汤汁类可加无盐水或高汤；炒菜可加入未调味配菜炒熟，或分出部分酱汁。试味后再调整，不要盲目加糖掩盖咸味。</p>';
 return '<p>本地库暂未收录这道菜。可以点击“新建菜谱”自己添加，或到菜谱页粘贴完整做法生成可编辑草稿。任意菜名自动生成需要另行接入模型，启用前会先确认费用。</p>'+btn('新建菜谱','unknown-recipe','','primary');
}
function askLocal(q){
 chefQuestion=q;
 const hidden=hiddenTemplateIds();
 let r=findRecipe(q,list('recipe'),currentCatalog().filter(x=>!hidden.has(x.id)));
 if(r&&!r.personal&&hidden.has(r.id))r=null;
 const people=String(q).match(/(\d{1,2})\s*(?:个\s*)?(?:人|位)/);
 if(r)chefResult={kind:'recipe',id:r.id,personal:!!r.personal};
 else if(people&&/(准备|安排|招待|一桌|聚餐|菜|饭|菜单)/.test(q))chefResult={kind:'enshimenu',servings:Math.min(30,Math.max(1,Number(people[1])))};
 else if(/恩施|土家/.test(q)&&/(菜|推荐|菜单|吃什么|家常)/.test(q))chefResult={kind:'enshimenu',servings:4};
 else if(/咸了|太咸/.test(q))chefResult={kind:'salt'};
 else if(/冰箱|库存|食材推荐/.test(q))chefResult={kind:'stock'};
 else if(/两人|晚餐|吃什么|推荐/.test(q))chefResult={kind:'menu',servings:2};
 else chefResult={kind:'unknown'};
 render();
}

function ai(){return `<section><h2>✦ AI 厨师</h2><p class="muted">输入菜名，例如家常豆腐，即可查看食材用量、调料和清楚的制作步骤。</p><div class="actions">${['今天不知道吃什么','根据冰箱食材推荐晚餐','安排两人晚餐','菜做咸了怎么办'].map(x=>btn(x,'prompt',x)).join('')}</div><p class="muted">本地菜谱助手 · 已整理 ${RECIPES.length} 道家常菜，新增恩施土家菜，支持按菜系、食材查询和多人菜单建议。当前不调用付费模型；未收录菜名的自动生成暂未开通，启用模型前会先确认费用。</p><form id="ask">${field('菜名或厨房问题',area('question',chefQuestion,3))}<div class="actions">${btn('语音输入','voice','#ask [name=question]')}<button class="primary">查询做法</button></div></form><div class="reply chef-result" id="reply">${chefOutput()}</div></section>`}
function family(){return `<section><h2>家庭空间</h2><form id="create-family" class="actions">${input('name','','text','placeholder="家庭名称" required')}<button>创建家庭</button></form>${houses.map(h=>`<div class="line">${e(h.name)}<small>${h.owner_id===user.id?'所有者':e(members.find(m=>m.household_id===h.id&&m.user_id===user.id)?.role)}</small>${btn('切换','house',h.id)}</div>`).join('')}${houses.find(h=>h.id===house)?.owner_id===user.id?`<div class="actions">${btn('生成编辑者邀请码','invite','editor')}${btn('生成查看者邀请码','invite','viewer')}</div>`:''}<form id="join-family">${field('邀请码',input('token','','text','required'))}<button>加入家庭</button></form>${house?members.filter(m=>m.household_id===house).map(m=>`<div class="line">${e(m.user_id.slice(0,8))}… · ${e(m.role)} ${houses.find(h=>h.id===house)?.owner_id===user.id?btn('变更角色','role',m.user_id)+btn('移除','member-remove',m.user_id,'danger'):''}</div>`).join(''):''}</section>`}
function settings(){return `<section><h2>个人资料</h2><p>${e(user.email)}</p><form id="profile">${field('昵称',input('display_name',profile.display_name||''))}${[['likes','喜欢的菜'],['dislikes','不喜欢的食材'],['allergies','过敏及禁忌'],['spicy','辣度偏好'],['equipment','厨具']].map(([k,l])=>field(l,input(k,profile.preferences?.[k]||''))).join('')}<button class="primary">保存资料</button></form><div class="line">界面主题 ${btn('切换深浅色','theme')}</div><div class="actions">${btn('家庭空间','go','family')}${btn('菜单','go','menu')}${btn('购物清单','go','shopping')}${btn('做菜日记','go','journal')}</div></section><section><h2>分类及厨具</h2>${btn('新增分类','add','category')}${btn('新增厨具','add','equipment')}${rows.filter(x=>!x.deleted_at&&['category','equipment'].includes(x.kind)&&!x.household_id).map(x=>`<div class="line">${e(x.title)}${btn('编辑','edit',x.id)}${btn('删除','delete',x.id)}</div>`).join('')}</section><section><h2>数据与同步</h2><p>${e(status)} · ${queue.length} 条待同步</p><div class="actions">${btn('立即同步','sync')}${btn('导出私人记录及未同步队列','export')}<label class="button">导入 JSON 备份<input hidden id="restore" type="file" accept=".json"></label>${queue.length?btn('放弃未同步队列','discard','','danger'):''}</div><h3 style="margin-top:20px">回收站</h3>${rows.filter(x=>x.deleted_at&&(house?x.household_id===house:!x.household_id)).map(x=>`<div class="line">${e(x.title)}${btn('恢复','undelete',x.id)}</div>`).join('')||'<small>回收站为空</small>'}</section><section><h2>关于 CookBook Pro</h2><p>V${VERSION} · 正式核心版</p><p class="muted">当前为核心正式版。支持私人菜谱、食材库存、菜单、购物清单、做菜日记、家庭共享、离线队列及实时同步。AI 模型默认关闭，不产生模型调用费用；截图/PDF OCR、平台链接导入、原生生物识别及原生 iOS 尚未纳入本版。</p>${btn('检查更新','version')}${isAndroid()?btn('打开安装中心','install-center'):'<a class="button" href="/install.html">安装 APP</a>'}<p class="muted">更新不成功时，可通过安装中心下载同签名安装包覆盖安装，无需卸载。</p><div id="update-status" aria-live="polite"></div>${btn('退出登录','logout','','danger')}</section>`}
const defaults=k=>({recipe:{category:'家常菜',servings:2,prep:10,minutes:20,difficulty:'简单',ingredients:[],steps:[],images:[]},ingredient:{category:'其他食材',quantity:1,unit:'g',location:'冷藏',bought:today(),expires:'',price:0,images:[]},menu:{date,meal:'晚餐',servings:2,budget:0,recipeIds:[]},shopping:{quantity:1,unit:'份',price:0,checked:false,stocked:false},journal:{date:today(),rating:5,minutes:0,cost:0,images:[]}}[k]||{});const newRow=(k,d={},title='')=>({id:uid(),owner_id:user.id,household_id:house||null,kind:k,title,data:{...defaults(k),...d},version:1,deleted_at:null});

function ingredientRow(i={}){
 return '<div class="ingredient-edit-row"><input name="ingredientName" aria-label="食材名称" placeholder="如：豆腐" value="'+e(i.name||'')+'"><input name="ingredientQty" aria-label="数量" type="number" inputmode="decimal" min="0.001" step="any" placeholder="数量" value="'+e(i.quantity??'')+'"><input name="ingredientUnit" aria-label="单位" placeholder="克" value="'+e(i.unit||'')+'"><button type="button" data-action="ingredient-remove" aria-label="删除食材">×</button></div>';
}
function readIngredientRows(form){
 return [...form.querySelectorAll('.ingredient-edit-row')].flatMap(row=>{
  const name=row.querySelector('[name=ingredientName]').value.trim(),q=row.querySelector('[name=ingredientQty]').value.trim(),unit=row.querySelector('[name=ingredientUnit]').value.trim();
  if(!name&&!q&&!unit)return [];
  if(!name||!unit||!q||!Number.isFinite(Number(q))||Number(q)<=0)throw Error('请补全食材名称、正数数量和单位');
  return [{name,quantity:Number(q),unit}];
 });
}
function editor(r){
 edit=structuredClone(r);let d=r.data,k=r.kind;
 modal.classList.toggle('recipe-sheet',k==='recipe');
 let form=field(k==='recipe'?'菜名':'名称',input('title',r.title,'text','required maxlength="300" placeholder="例如：家常豆腐"'));
 if(k==='recipe'){
 const n=portionCount(d.servings);
 form='<div class="recipe-edit-top">'+form+field('原配方人数',input('servings',n,'number','id="editServings" min="1" max="30" step="1" required data-base="'+n+'"'))+field('分类',sel('category',cats(),d.category))+'</div><small class="muted">调整原配方人数时，已有食材和明确调料用量会按比例换算。查看菜谱时也可临时换算，不改变保存的配方。</small>'+
 '<div class="recipe-edit-section"><div class="bar"><h3>食材</h3>'+btn('＋ 添加食材','ingredient-add')+'</div><div class="ingredient-edit-labels"><span>名称</span><span>数量</span><span>单位</span><span></span></div><div id="ingredientRows">'+((d.ingredients||[]).length?d.ingredients.map(ingredientRow).join(''):ingredientRow())+'</div><details class="recipe-extra"><summary>批量粘贴 / 语音录入</summary>'+area('bulkIngredients','',3)+btn('语音录入','voice','#editor [name=bulkIngredients]')+btn('添加到食材表','ingredient-bulk')+'<small>每行：名称 数量 单位，例如 鸡蛋 2 个</small></details></div>'+
 '<div class="recipe-edit-section"><h3>调料及用量</h3>'+area('seasonings',d.seasonings||'',3)+'</div>'+
 '<div class="recipe-edit-section"><div class="bar"><h3>制作步骤</h3>'+btn('语音录入','voice','#editor [name=steps]')+'</div><small class="muted">每行一步，写清火候、调料、时间和出锅状态</small>'+area('steps',(d.steps||[]).join('\n'),5)+'</div>'+
 '<details class="recipe-extra"><summary>更多信息（选填）</summary><div class="recipe-edit-top">'+field('菜系',input('cuisine',d.cuisine))+field('难度',sel('difficulty',['简单','中等','困难'],d.difficulty))+[['prep','准备时间（分钟）'],['minutes','烹饪时间（分钟）'],['rating','个人评分']].map(([name,label])=>field(label,input(name,d[name]??0,'number','min="0" '+(name==='rating'?'max="5"':'')))).join('')+'</div>'+[['tools','厨具'],['tags','标签'],['nutrition','营养估算及来源'],['substitutes','替代食材'],['notes','技巧及备注']].map(([name,label])=>field(label,area(name,d[name],2))).join('')+'</details>';
 }

if(k==='ingredient')form+=field('食材类型',sel('category','蔬菜 水果 肉类 海鲜 鸡蛋 奶制品 冷冻食品 调味料 米面粮油 干货 其他食材'.split(' '),d.category))+field('数量',input('quantity',d.quantity,'number','min="0" step="any" required'))+field('单位',input('unit',d.unit,'text','required'))+field('存放位置',input('location',d.location))+field('购买日期',input('bought',d.bought,'date'))+field('保质期',input('expires',d.expires,'date'))+field('价格',input('price',d.price,'number','min="0" step="any"'))+field('备注',area('notes',d.notes));
if(k==='menu')form+=field('日期',input('date',d.date,'date','required'))+field('餐次',sel('meal',['早餐','午餐','晚餐','加餐'],d.meal))+field('人数',input('servings',d.servings,'number','min="1" required'))+field('预算',input('budget',d.budget,'number','min="0" step="any"'))+field('选择菜谱',list('recipe').map(x=>`<label><input name="recipeIds" type="checkbox" value="${x.id}" ${(d.recipeIds||[]).includes(x.id)?'checked':''}>${e(x.title)}</label>`).join('')||'<small>暂无个人菜谱</small>')+field('已选参考菜谱',(d.templateIds||[]).map(id=>RECIPES.find(t=>t.id===id)).filter(Boolean).map(x=>`<label><input name="templateIds" type="checkbox" value="${e(x.id)}" checked>${e(x.title)}</label>`).join('')||'<small>可从每日推荐添加参考菜谱</small>');
if(k==='shopping')form+=field('数量',input('quantity',d.quantity,'number','min="0.001" step="any" required'))+field('单位',input('unit',d.unit,'text','required'))+field('预计总价',input('price',d.price,'number','min="0" step="any"'));
if(k==='journal')form+=field('日期',input('date',d.date,'date'))+field('评分',input('rating',d.rating,'number','min="0" max="5"'))+field('实际用时（分钟）',input('minutes',d.minutes,'number','min="0"'))+field('成本',input('cost',d.cost,'number','min="0" step="any"'))+field('经验、失败原因及改进',area('notes',d.notes,5));
if(['recipe','ingredient','journal'].includes(k))form+=`<div class="upload upload-dropzone" id="uploadzone" tabindex="0" role="group" aria-label="菜谱图片上传区域"><strong>菜品图片（选填）</strong><p>仅显示你自己上传的图片。将图片拖到这里，或复制图片后按 Ctrl + V 粘贴。</p><label class="upload-picker">选择图片<input id="imagefiles" type="file" accept="image/*" multiple></label><div id="imagecount">${(d.images||[]).length} 张自定义图片</div><div id="coverpreview">${photo(r,true)}</div><small id="uploadstatus" role="status" aria-live="polite">支持 JPG、PNG、WebP 等图片，单张不超过10MB</small>${btn('清空图片关联','clear-images')}</div>`;
modal.innerHTML=`<div class="bar ${k==='recipe'?'recipe-dialog-head':''}"><h2>${r.title?'编辑':'新增'}${titles[k]||'记录'}</h2>${btn('关闭','close')}</div><form id="editor">${form}<div class="${k==='recipe'?'recipe-save-bar':''}"><button class="primary wide">保存${k==='recipe'?'菜谱':''}</button></div></form>`;if(!modal.open)modal.showModal();modal.scrollTop=0;hydrate(modal)}
function cookView(){
 let r=rows.find(x=>x.id===cook?.id);if(!r){toast('菜谱不存在');return}
 modal.classList.remove('recipe-sheet');let d=scaleRecipe(r.data,cook.servings);
 modal.innerHTML=`<div class="bar"><div><small class="muted">简单做菜模式</small><h2>${e(r.title)}</h2></div>${btn('退出','cook-exit')}</div>
 ${photo(r,true)}
 ${field('用餐人数',input('cookServings',cook.servings,'number','id="cookServings" min="1" max="30" step="1" '+(cook.stocked?'disabled':'')))}
 <section class="cook-section"><h3>食材准备</h3>${(d.ingredients||[]).map(x=>`<div class="line"><span>${e(x.name)}</span><b>${e(x.quantity)} ${e(x.unit)}</b></div>`).join('')||'<p class="muted">还没有填写食材。</p>'}</section>
 <section class="cook-section"><h3>调料用量</h3><p class="recipe-note">${e(d.seasonings||'按个人口味准备')}</p></section>
 <section class="cook-section"><h3>制作步骤</h3><ol class="cook-steps">${(d.steps||[]).map((s,i)=>`<li><span class="cook-step-no">${i+1}</span><div>${e(s)}</div></li>`).join('')||'<li>请先补充制作步骤。</li>'}</ol></section>
 <p class="muted">按食材状态判断是否熟透；调味先少放，最后尝味调整。</p>
 <div class="actions cook-actions">${btn('完成并记录日记','finish','','primary')}</div>
 <details class="cook-more"><summary>更多操作</summary>${btn(cook.stocked?'本次已扣减库存':'扣减本次食材库存','cook-stock')}</details>`;
 if(!modal.open)modal.showModal();hydrate(modal);
}
async function saveCook(){if(user)await cloud.setCache(cacheKey()+':cook',{cook})}
async function begin(){let s=cloud.getSession();if(!s){login();return}user=s.user;realtimeStop?.();realtimeStop=cloud.subscribeRealtime(()=>{if(!busy)sync().catch(fail)},message=>{status=message;if(!modal.open&&!document.activeElement?.matches('input,textarea,select'))render()});let my=++epoch;try{rows=await cloud.getCache(cacheKey()+':rows')||[];queue=await cloud.getCache(cacheKey()+':queue')||[];let v=await cloud.getCache(cacheKey()+':cook');cook=v?.cook||null;rows=mergeRows(rows,queue)}catch(x){fail(x)}if(my!==epoch)return;started=true;status='正在连接';render();await sync()}
async function refreshFamily(){houses=await cloud.rest('cb_households?select=*');members=await cloud.rest('cb_members?select=*');let p=await cloud.rest('cb_profiles?user_id=eq.'+user.id);profile=p[0]||{};if(house&&!houses.some(h=>h.id===house))house=''}
async function sync(){if(busy||!user||!started)return;busy=true;let my=epoch,k=cacheKey();status='同步中';try{if(!navigator.onLine)throw Error('离线');while(queue.length){let result=await cloud.send(queue[0]);if(my!==epoch)return;queue=queue.slice(1);await cloud.setCache(k+':queue',queue);rows=mergeRows(rows.filter(x=>x.id!==result.id).concat(result),queue)}let fresh=await cloud.readAll();if(my!==epoch)return;rows=mergeRows(fresh,queue);await cloud.setCache(k+':rows',rows);await refreshFamily();status='已同步'}catch(x){status='未同步：'+x.message}finally{busy=false;if(my===epoch&&!modal.open&&!document.activeElement?.matches('input,textarea,select'))render()}}
async function persist(r){if(busy)throw Error('同步中，请稍后重试');let base=rows.find(x=>x.id===r.id);if(base&&r.version!==base.version)throw Error('记录已在其他设备变更，请关闭后重新编辑');let row={...r,version:base?base.version+1:1};let op={action:base?'update':'insert',base:base?.version,row};let next=[...queue,op];await cloud.setCache(cacheKey()+':queue',next);queue=next;rows=mergeRows(rows,[op]);await cloud.setCache(cacheKey()+':rows',rows);status='已保存本地，待同步'}
async function commit(r){await persist(r);modal.close();render();sync()}
async function gen(){let recipes=list('recipe'),menus=list('menu').filter(x=>x.data.date===date),stock=list('ingredient'),shopping=list('shopping');let missing=needs(menus.flatMap(m=>mealIngredients(m.data,recipes,RECIPES)),stock.filter(x=>daysLeft(x.data.expires)>=0));for(let i of missing){let n=i.quantity-shopping.filter(x=>x.title===i.name&&x.data.unit===i.unit&&!x.data.checked).reduce((s,x)=>s+x.data.quantity,0);if(n>0)await persist(newRow('shopping',{quantity:n,unit:i.unit},i.name))}page='shopping';render();sync()}
async function stockRPC(op,kind,changes){if(busy||queue.length)throw Error('库存事务前请完成同步');return cloud.rpc('cb_apply_stock_changes',{operation_id:op,operation_kind:kind,changes})}
async function purchase(r){if(house)throw Error('家庭多人同时入库的事务保护尚未完成，预览版请在私人空间采购入库');if(r.data.stocked)return;if(!confirm('确认采购入库？'))return;if(busy||queue.length)throw Error('请先完成同步');let s=list('ingredient').find(x=>x.title===r.title&&x.data.unit===r.data.unit);if(!s){s=newRow('ingredient',{quantity:0,unit:r.data.unit},r.title);await persist(s);await sync();if(queue.length)throw Error('新食材未同步')}await stockRPC(r.id,'purchase',[{record_id:s.id,delta:r.data.quantity,unit:r.data.unit}]);await persist({...r,data:{...r.data,checked:true,stocked:true}});await sync();render()}
function download(name,value){let a=document.createElement('a');let u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function uploadFiles(files){
 const target=edit;if(!target||!user)throw Error('请先登录并打开菜谱编辑');
 const selected=Array.from(files||[]).filter(f=>f&&String(f.type||'').startsWith('image/'));
 if(!selected.length)throw Error('没有识别到图片。请复制图片本身，或拖入 JPG、PNG、WebP 图片文件。');
 const oversized=selected.find(f=>f.size>10485760);if(oversized)throw Error('图片不能超过10MB：'+(oversized.name||'剪贴板图片'));
 if(uploadingImages)throw Error('图片正在上传，请稍候');
 uploadingImages=true;let done=0;
 const zone=document.querySelector('#uploadzone'),statusNode=document.querySelector('#uploadstatus');
 const update=message=>{
  if(edit!==target)return;
  const count=document.querySelector('#imagecount');if(count)count.textContent=(target.data.images||[]).length+' 张自定义图片';const preview=document.querySelector('#coverpreview');if(preview){preview.innerHTML=photo(target,true);hydrate(preview)}
  const status=document.querySelector('#uploadstatus');if(status)status.textContent=message;
 };
 update('准备上传 '+selected.length+' 张图片…');
 try{
  for(let i=0;i<selected.length;i++){
   let f=selected[i];
   if(!f.name){const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif'})[f.type]||'jpg';f=new File([f],'clipboard-image-'+Date.now()+'-'+i+'.'+ext,{type:f.type,lastModified:Date.now()})}
   const path=await cloud.upload(f,user.id,target.household_id);
   target.data.images=[...(target.data.images||[]),path];done++;
   update('正在上传 '+done+'/'+selected.length+' 张…');
  }
  update('上传完成 '+done+' 张。点击“保存菜谱”后，图片关联才会保存。');
  toast('图片上传完成：'+done+' 张，请保存菜谱');
 }catch(err){
  update('上传失败：'+(err?.message||String(err))+'。已成功 '+done+' 张。');
  throw err;
 }finally{
  uploadingImages=false;
  if(zone)zone.classList.remove('dragover');
 }
}
function openCuisineMove(id,personal=false){
 const r=personal?list('recipe').find(x=>x.id===id):currentCatalog().find(x=>x.id===id);
 if(!r)throw Error('找不到菜谱');
 const current=r.data.cuisine||'中式家常';
 const original=personal?null:RECIPES.find(x=>x.id===id);
 const names=[...new Set(['恩施土家菜','中式家常',...RECIPES.map(x=>x.data.cuisine),...currentCatalog().map(x=>x.data.cuisine),...list('recipe').map(x=>x.data.cuisine),current].filter(Boolean))];
 modal.classList.remove('recipe-sheet');
 modal.innerHTML='<div class="bar"><h2>移动菜系</h2>'+btn('取消','close')+'</div><p><b>'+e(r.title)+'</b> · 当前：'+e(current)+'</p><form id="move-cuisine"><input type="hidden" name="id" value="'+e(id)+'"><input type="hidden" name="personal" value="'+(personal?'1':'0')+'"><input type="hidden" name="space" value="'+e(house)+'">'+field('移动到',sel('cuisine',names,current))+field('或新建菜系（选填）',input('custom','','text','maxlength="40" placeholder="例如：湖北家常菜"'))+'<p class="muted">只调整分类，不改变食材、步骤和图片。'+(original?' 原始菜系：'+e(original.data.cuisine)+'，可随时选回。':'')+'</p><button class="primary">确认移动</button></form>';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
async function saveCuisineMove(form){
 if(String(form.get('space')||'')!==house)throw Error('当前空间已改变，请重新打开');
 const id=String(form.get('id')||''),personal=form.get('personal')==='1',target=cuisineName(String(form.get('custom')||'').trim()||form.get('cuisine'));
 if(personal){
  const r=list('recipe').find(x=>x.id===id);if(!r)throw Error('菜谱不存在');
  await persist({...r,data:{...r.data,cuisine:target}});
 }else{
  const r=currentCatalog().find(x=>x.id===id);if(!r||hiddenTemplateIds().has(id))throw Error('菜谱不存在或已删除');
  const current=libraryPrefs(),data=moveTemplateCuisine(current?.data,id,target);
  await persist(current?{...current,data}:newRow('settings',data,'菜谱库偏好'));
  libraryCuisine=target;libraryCategory='';query='';libraryExpanded=true;
 }
 mealDrafts.clear();chefResult=null;modal.close();render();toast('已移动到 '+target+'，待同步');sync();
}

async function setTemplateHidden(id,hide){
 const template=RECIPES.find(x=>x.id===id);if(!template)throw Error('找不到这道参考菜谱');
 const current=libraryPrefs();
 const ids=new Set(current?.data?.hiddenTemplateIds||[]);
 if(hide)ids.add(id);else ids.delete(id);
 const data={...(current?.data||{}),hiddenTemplateIds:[...ids]};
 await commit(current?{...current,data}:newRow('settings',data,'菜谱库偏好'));
}
async function action(a,v){let r=rows.find(x=>x.id===v);switch(a){case'meal-both':{const d=dailyMealDraft();d.choices={};refreshMeal('午餐',true);refreshMeal('晚餐',true);render();break}case'meal-refresh':refreshMeal(v,true);render();break;case'meal-add':addMealDish(v);break;case'chef-meal-refresh':chefResult.round=(chefResult.round||0)+1;render();break;case'chef-meal-view':{const n=chefResult.servings||2,items=recommendMeal(availableMeals(),{date,meal:'聚餐',people:n,round:chefResult.round||0,local:chefResult.local!==false});if(items[Number(v)])openMealDish(items[Number(v)],n);break}case'chef-meal-plan':{const n=chefResult.servings||2,d=dailyMealDraft(),m=/晚餐|晚饭/.test(chefQuestion)?'晚餐':'午餐';d.people[m]=n;d.choices[m]=recommendMeal(availableMeals(),{date,meal:'聚餐',people:n,round:chefResult.round||0,local:chefResult.local!==false});page='menu';query='';render();break}case'meal-view':case'meal-swap':case'meal-remove':mealItemAction(a,v);break;case'meal-save':await saveSuggestedMeal(v);break;case'saved-meal-dish':{const [id,i]=v.split('|'),m=list('menu').find(x=>x.id===id);if(!m)return;const x=resolveMenu(m.data,list('recipe'),currentCatalog())[Number(i)];if(x)openMealDish(x,m.data.servings);break}case'meal-saved-view':{if(!r||!list('menu').some(x=>x.id===r.id))return;const dishes=resolveMenu(r.data,list('recipe'),RECIPES);modal.classList.add('recipe-sheet');modal.innerHTML='<div class="bar"><h2>'+e(r.title)+'</h2>'+btn('关闭','close')+'</div><p>'+e(r.data.date)+' · '+e(r.data.servings)+' 人</p>'+(r.data.planVersion===2?mealPlanSummary(r.data.servings,dishes):'')+dishes.map((x,i)=>{if(r.data.planVersion!==2)portionChoices.set(portionKey(x,!!x.personal),portionCount(r.data.servings));return '<div class="line">'+e(x.title)+(r.data.planVersion===2?btn('查看做法','saved-meal-dish',r.id+'|'+i):btn('查看做法',x.personal?'own-view':'template-view',x.id))+'</div>'}).join('');if(!modal.open)modal.showModal();break}case'ingredient-add':document.querySelector('#ingredientRows').insertAdjacentHTML('beforeend',ingredientRow());break;case'ingredient-bulk':{const f=document.querySelector('#editor'),t=f.elements.bulkIngredients;const items=ingredients(t.value);if(!items.length)throw Error('请粘贴食材');f.querySelector('#ingredientRows').insertAdjacentHTML('beforeend',items.map(ingredientRow).join(''));t.value='';break}case'library-local':libraryCuisine='恩施土家菜';libraryCategory='';query='';libraryExpanded=true;render();break;case'library-all':libraryCuisine='';libraryCategory='';query='';libraryExpanded=false;render();break;case'library-toggle':libraryExpanded=!libraryExpanded;render();break;case'template-view':showRecipe(currentCatalog().find(x=>x.id===v));break;case'template-add':{const t=currentCatalog().find(x=>x.id===v);if(!t)throw Error('菜谱不存在');const saved=list('recipe').find(x=>x.data.templateId===v);editor(saved||newRow('recipe',scaleRecipe(t.data,selectedPortion(t,false)),t.title));break}case'template-move':openCuisineMove(v);break;case'template-hide':if(confirm('从当前私人/家庭菜谱库中删除“'+(currentCatalog().find(x=>x.id===v)?.title||'这道菜')+'”？其他空间不受影响，可在“已删除的参考菜谱”中恢复。'))await setTemplateHidden(v,true);break;case'template-restore':await setTemplateHidden(v,false);break;case'own-view':if(r&&!r.deleted_at&&list('recipe').some(x=>x.id===r.id))showRecipe(r,true);break;case'unknown-recipe':editor(newRow('recipe',{},chefQuestion.slice(0,100)));break;case'go':page=v;query='';category='';render();break;case'house':house=v;chefQuestion='';chefResult=null;render();break;case'sync':await sync();render();break;case'add':editor(newRow(v));break;case'edit':if(r)editor(r);break;case'copy':if(r)editor(newRow(r.kind,r.data,r.title+'（副本）'));break;case'close':modal.close();edit=null;break;case'clear-images':edit.data.images=[];edit.data.hideBuiltinCover=true;document.querySelector('#imagecount').textContent='0 张图片';document.querySelector('#coverpreview')?.replaceChildren();break;case'delete':if(r&&confirm('移入回收站？'))await commit({...r,deleted_at:new Date().toISOString()});break;case'undelete':await commit({...r,deleted_at:null});break;case'favorite':await commit({...r,data:{...r.data,favorite:!r.data.favorite}});break;case'check':await commit({...r,data:{...r.data,checked:!r.data.checked}});break;case'generate':await gen();break;case'purchase':await purchase(r);break;case'random':{let a=list('recipe');if(!a.length)throw Error('请先添加菜谱');editor(a[Math.floor(Math.random()*a.length)]);break}case'prompt':{const target=document.querySelector('#ask [name="question"]');if(!target){toast('问题输入框尚未加载，请重新打开 AI 厨师');break}target.value=v;target.focus();target.dispatchEvent(new Event('input',{bubbles:true}));askLocal(v);break}case'voice':{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){toast('当前 APP 内暂不支持语音识别，可使用手机键盘上的麦克风进行语音输入');break}const target=document.querySelector(v);if(!target)throw Error('找不到语音输入框');voiceRecognition?.abort();const rec=new Speech();voiceRecognition=rec;rec.lang='zh-CN';rec.interimResults=false;rec.maxAlternatives=1;rec.onresult=event=>{const spoken=event.results?.[0]?.[0]?.transcript||'';if(spoken){target.value+=(target.value?'\n':'')+spoken;target.dispatchEvent(new Event('input',{bubbles:true}));target.focus()}};rec.onerror=event=>toast('语音识别失败：'+(event.error||'请检查麦克风权限'));rec.onend=()=>{if(voiceRecognition===rec)voiceRecognition=null};toast('请开始说话…');rec.start();break}case'invite':{let t=await cloud.rpc('cb_create_invite',{household:house,member_role:v,valid_hours:24});document.querySelector('[name=token]').value=t;toast('邀请码24小时有效，请复制给家人');break}case'role':{let m=members.find(x=>x.household_id===house&&x.user_id===v);await cloud.rest('cb_members?household_id=eq.'+house+'&user_id=eq.'+v,{method:'PATCH',body:{role:m.role==='editor'?'viewer':'editor'}});await refreshFamily();render();break}case'member-remove':if(confirm('移除该成员？')){await cloud.rest('cb_members?household_id=eq.'+house+'&user_id=eq.'+v,{method:'DELETE'});await refreshFamily();render()}break;case'theme':{let t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('cb-theme',t);break}case'export':download('CookBook-'+today()+'.json',{format:'cookbook-pro',version:VERSION,records:rows.filter(x=>!x.household_id),pending:queue.filter(x=>!x.row.household_id)});break;case'discard':if(!busy&&confirm('放弃所有未同步操作？请先备份。')){queue=[];await cloud.setCache(cacheKey()+':queue',[]);await sync();render()}break;case'version':await checkUpdate({manual:true,notify:toast});break;case'install-center':{if(typeof window.CookBookNative?.openInstallPage==='function')window.CookBookNative.openInstallPage();else toast('请在手机浏览器打开 https://cookbook-pro-cloud.chongyu0502.workers.dev/install.html');break}case'logout':if(!queue.length||confirm('退出后仍保留该账号未同步队列，继续？')){epoch++;realtimeStop?.();realtimeStop=null;await cloud.signOut();user=null;rows=[];queue=[];houses=[];members=[];profile={};chefQuestion='';chefResult=null;portionChoices.clear();mealDrafts.clear();cook=null;timers=[];started=false;page='home';house='';render()}break;case'cook':cook={id:r.id,step:0,servings:selectedPortion(r,true),start:Date.now(),operation:uid()};await saveCook();cookView();break;case'cook-stock':{if(cook.stocked)throw Error('本次已扣减');let rec=rows.find(x=>x.id===cook.id),stock=list('ingredient'),changes=new Map;for(let i of scaleRecipe(rec.data,cook.servings).ingredients){let s=stock.find(x=>x.title===i.name&&x.data.unit===i.unit);if(!s)throw Error('库存中未找到同单位食材：'+i.name);let delta=i.quantity;changes.set(s.id,{record_id:s.id,delta:(changes.get(s.id)?.delta||0)-delta,unit:i.unit})}if(!changes.size)throw Error('没有可扣减食材');if(!confirm('确认扣减全部所需食材？'))return;await stockRPC(cook.operation,'cook',[...changes.values()]);cook.stocked=true;await saveCook();toast('库存事务完成');sync();break}case'resume-cook':if(cook)cookView();break;case'cook-exit':modal.close();await wake?.release().catch(()=>{});break;case'finish':{let rec=rows.find(x=>x.id===cook.id);let j=newRow('journal',{recipeId:rec.id,minutes:Math.round((Date.now()-cook.start)/60000)},rec.title);cook=null;await saveCook();await wake?.release().catch(()=>{});editor(j);break}default:break}}
document.addEventListener('click',async ev=>{const more=ev.target.closest('.recipe-card-more');document.querySelectorAll('.recipe-card-more[open]').forEach(d=>{if(d!==more||ev.target.closest('[data-action]'))d.open=false});let step=ev.target.closest('[data-portion-step]');if(step){ev.preventDefault();const root=step.closest('[data-portion-key]'),n=Number(root.querySelector('[data-portion-input]').value);updatePortion(root,Math.max(1,Math.min(30,(n||2)+Number(step.dataset.portionStep))));return}let b=ev.target.closest('[data-action]');if(!b||b.disabled)return;ev.preventDefault();if(b.dataset.action==='ingredient-remove'){b.closest('.ingredient-edit-row')?.remove();return}b.disabled=true;try{await action(b.dataset.action,b.dataset.val)}catch(x){fail(x)}finally{b.disabled=false}});
document.addEventListener('submit',async ev=>{let f=ev.target;ev.preventDefault();let b=ev.submitter;b&&(b.disabled=true);let d=new FormData(f);try{switch(f.id){case'move-cuisine':await saveCuisineMove(d);break;case'login':{let s=b.value==='signup'?await cloud.signUp(d.get('email'),d.get('password')):await cloud.signIn(d.get('email'),d.get('password'));if(cloud.getSession())await begin();else toast('请检查邮箱验证后登录');break}case'editor':{let data={...edit.data};if(edit.kind==='recipe')data.ingredients=readIngredientRows(f);for(let[k,v]of d){if(['title','recipeIds','templateIds','ingredientName','ingredientQty','ingredientUnit','bulkIngredients'].includes(k))continue;if(k==='ingredients')data[k]=ingredients(v);else if(k==='steps')data[k]=v.split('\n').filter(x=>x.trim());else if(['quantity','price','servings','prep','minutes','rating','budget','cost'].includes(k))data[k]=Number(v);else data[k]=v}if(edit.kind==='recipe'&&!portionCount(data.servings,0))throw Error('人数必须为1至30的整数');if(edit.kind==='menu'){if(!portionCount(data.servings,0))throw Error('人数必须为1至30的整数');data.recipeIds=d.getAll('recipeIds');data.templateIds=d.getAll('templateIds')}await commit({...edit,title:d.get('title').trim(),data});edit=null;break}case'import':{const value=String(d.get('text')||'').trim();const t=findRecipe(value,list('recipe'),currentCatalog().filter(x=>!hiddenTemplateIds().has(x.id)));if(t&&!value.includes('\n')){editor(t.personal?t:newRow('recipe',structuredClone(t.data),t.title));break}const parsed=parseRecipeText(value);const {title,...data}=parsed;editor(newRow('recipe',data,title));break}case'create-family':{let a=await cloud.rest('cb_households',{method:'POST',body:{name:d.get('name')},headers:{Prefer:'return=representation'}});house=a[0].id;await refreshFamily();render();break}case'join-family':house=await cloud.rpc('cb_join_household',{invite_token:d.get('token')});await sync();render();break;case'profile':{let {display_name,...preferences}=Object.fromEntries(d);await cloud.rest('cb_profiles?on_conflict=user_id',{method:'POST',body:{user_id:user.id,display_name,preferences,updated_at:new Date().toISOString()},headers:{Prefer:'resolution=merge-duplicates'}});await refreshFamily();toast('个人资料已保存');break}case'ask':{const q=String(d.get('question')||'').trim();if(!q)throw Error('请输入菜名');askLocal(q);break}}}catch(x){fail(x)}finally{if(b)b.disabled=false}});
document.addEventListener('input',ev=>{if(ev.target.matches('[data-portion-input]'))updatePortion(ev.target.closest('[data-portion-key]'),ev.target.value)});
document.addEventListener('change',async ev=>{let x=ev.target;try{if(x.matches('[data-portion-input]')){const root=x.closest('[data-portion-key]');const n=portionCount(x.value,0);if(!n)x.value=portionChoices.get(root.dataset.portionKey)||2;else updatePortion(root,n);return}if(x.matches('[data-meal-people]')){const m=x.dataset.mealPeople,d=dailyMealDraft(),n=portionCount(x.value,0);if(!n){x.value=d.people[m];throw Error('请输入1至30的整数')}d.people[m]=n;refreshMeal(m);render();return}switch(x.id){case'meal-local':{const d=dailyMealDraft();d.local=x.checked;d.choices={};refreshMeal('午餐');refreshMeal('晚餐');render();break}case'space':house=x.value;chefQuestion='';chefResult=null;render();break;case'category':category=x.value;render();break;case'date':date=x.value;render();break;case'search':query=x.value;render();break;case'cookServings':if(!cook.stocked){cook.servings=portionCount(x.value,cook.servings);await saveCook();cookView()}break;case'library-cuisine':libraryCuisine=x.value;libraryExpanded=false;render();break;case'library-category':libraryCategory=x.value;libraryExpanded=false;render();break;case'editServings':{const from=portionCount(x.dataset.base),to=portionCount(x.value,0);if(!to){x.value=from;throw Error('请输入1至30的整数')}const f=x.form;try{const scaled=scaleRecipe({servings:from,ingredients:readIngredientRows(f),seasonings:f.elements.seasonings.value,steps:f.elements.steps.value.split('\n')},to);f.querySelector('#ingredientRows').innerHTML=scaled.ingredients.map(ingredientRow).join('')||ingredientRow();f.elements.seasonings.value=scaled.seasonings;f.elements.steps.value=scaled.steps.join('\n');x.dataset.base=String(to)}catch(err){x.value=from;throw err}break}case'imagefiles':if(x.files?.length)await uploadFiles(x.files);x.value='';break;case'restore':{let d=JSON.parse(await x.files[0].text());if(d.format!=='cookbook-pro'||!Array.isArray(d.records))throw Error('备份格式无效');let a=d.records.filter(r=>Object.hasOwn(titles,r.kind)&&typeof r.title==='string'&&r.data&&typeof r.data==='object');if(!confirm('导入 '+a.length+' 条记录为新副本？图片和关联不会恢复。'))return;for(let r of a)await persist(newRow(r.kind,{...r.data,images:[],recipeIds:[],recipeId:null},r.title));render();sync();break}}}catch(x){fail(x)}});
modal.addEventListener('dragenter',ev=>{
 if(!edit||!Array.from(ev.dataTransfer?.types||[]).includes('Files'))return;
 ev.preventDefault();document.querySelector('#uploadzone')?.classList.add('dragover');
});
modal.addEventListener('dragover',ev=>{
 if(!edit||!Array.from(ev.dataTransfer?.types||[]).includes('Files'))return;
 ev.preventDefault();if(ev.dataTransfer)ev.dataTransfer.dropEffect='copy';
 document.querySelector('#uploadzone')?.classList.add('dragover');
});
modal.addEventListener('dragleave',ev=>{
 if(!modal.contains(ev.relatedTarget))document.querySelector('#uploadzone')?.classList.remove('dragover');
});
modal.addEventListener('drop',ev=>{
 if(!edit)return;
 const files=Array.from(ev.dataTransfer?.files||[]);
 if(files.length){ev.preventDefault();ev.stopPropagation();uploadFiles(files).catch(fail)}
 document.querySelector('#uploadzone')?.classList.remove('dragover');
});
document.addEventListener('paste',ev=>{
 if(!edit||!modal.open)return;
 const files=clipboardImages(ev.clipboardData);
 if(files.length){ev.preventDefault();ev.stopPropagation();uploadFiles(files).catch(fail)}
});modal.addEventListener('close',()=>{edit=null;modal.classList.remove('recipe-sheet')});window.addEventListener('online',sync);setInterval(sync,20000);document.documentElement.dataset.theme=localStorage.getItem('cb-theme')||'light';begin().catch(fail);initUpdates({notify:toast,canReload:()=>!modal.open&&!busy});
