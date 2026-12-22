import{API_URLS,APP_CONFIG}from'./ta_config.js';

/* NestGuide usage sessions. The server derives identity from the authenticated account.
   Use a new local queue so old snapshots without an owner are never replayed as another teacher. */
const DB_NAME='tlnp_usage_v3',STORE='sessions',SCHEMA_VERSION=3;
const CHECKPOINT_MS=30000,IDLE_MS=60000,MAX_EVENTS=220,MAX_KEEPALIVE=58000,RECOVERY_AGE_MS=15*60000;
let current=null,timer=null,dbPromise=null,listenersBound=false;
const now=()=>Date.now();
const safeKey=v=>typeof v==='string'&&/^[a-zA-Z0-9_ .:-]{1,64}$/.test(v)?v:undefined;
const numberId=v=>Number.isInteger(Number(v))&&Number(v)>0?Number(v):null;
function auth(){
 try{return {token:localStorage.getItem('authToken'),owner:{user_id:numberId(localStorage.getItem('userId')),teacher_id:numberId(localStorage.getItem('teacher_id')),franchise_id:numberId(localStorage.getItem('franchise_id'))}}}
 catch{return {token:null,owner:{}}}
}
const knownOwner=o=>!!(o?.user_id&&o.teacher_id&&o.franchise_id);
const sameOwner=(a,b)=>knownOwner(a)&&knownOwner(b)&&['user_id','teacher_id','franchise_id'].every(k=>a[k]===b[k]);
const uuid=()=>globalThis.crypto?.randomUUID?.()||[now().toString(36),Math.random().toString(36).slice(2),Math.random().toString(36).slice(2)].join('-');
function device(){
 const ua=navigator.userAgent||'',tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 return {device_type:tablet?'tablet':/Mobi|Android|iPhone|iPod/i.test(ua)?'mobile':'desktop',
 platform:/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)||tablet&&navigator.platform==='MacIntel'?'iOS':/Windows/i.test(ua)?'Windows':/Mac/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'other',
 browser:/Edg|EdgiOS|EdgA/i.test(ua)?'Edge':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'other'};
}
function tick(s,t=now()){
 if(!s||s.finalized)return;
 t=Math.max(t,s.lastTick);
 if(s.visible&&s.focused)s.data.active_duration_ms+=Math.max(0,Math.min(t,s.lastInput+IDLE_MS)-s.lastTick);
 s.lastTick=t;s.data.total_duration_ms=Math.max(0,t-s.data.started_at_);
 s.data.active_duration_ms=Math.min(s.data.active_duration_ms,s.data.total_duration_ms);
}
function append(s,type,details={}){
 const t=Math.max(now(),s.data.last_event_at);tick(s,t);
 s.data.events.push({seq:s.data.events.length+1,type,at_ms:Math.max(0,t-s.data.started_at_),occurred_at:t,...details});
 s.data.event_count=s.data.events.length;s.data.last_event_at=t;
}
function detailsSafe(input={}){
 const out={};
 for(const k of ['module','action','control','target']){const v=safeKey(input[k]);if(v)out[k]=v}
 if(numberId(input.session_id))out.session_id=numberId(input.session_id);
 if(Number.isFinite(input.duration_ms)&&input.duration_ms>=0)out.duration_ms=input.duration_ms;
 const data={};
 for(const k of ['reason','input_type','stage_zone','stage_position','stage_side','stage_distance']){const v=safeKey(input.data?.[k]);if(v)data[k]=v}
 if(typeof input.data?.checked==='boolean')data.checked=input.data.checked;
 if(Number.isInteger(input.data?.selected_index)&&input.data.selected_index>=-1)data.selected_index=input.data.selected_index;
 if(Object.keys(data).length)out.data=data;
 return out;
}
function contextSafe(input={}){
 const out={};
 for(const k of ['teacher_state','today_day_name','current_time']){const v=safeKey(input[k]);if(v)out[k]=v}
 for(const k of ['relevant_session_id','expected_student_count','attendance_record_count','attendance_completion_count','location_student_count'])if(Number.isInteger(input[k])&&input[k]>=0)out[k]=input[k];
 return out;
}
function snapshot(s){
 tick(s);s.data.viewport_width=window.innerWidth||0;s.data.viewport_height=window.innerHeight||0;
 return {...s.data,events:s.data.events.map(e=>({...e,data:e.data?{...e.data}:undefined})),session_context:{...s.data.session_context}};
}
function openDB(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('Storage unavailable'));return}
  const req=indexedDB.open(DB_NAME,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'session_uuid'})};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Storage blocked'));
 }).catch(e=>{dbPromise=null;throw e});
 return dbPromise;
}
async function storeAction(mode,action){
 const db=await openDB();return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),req=action(tx.objectStore(STORE));let result;
  req.onsuccess=()=>{result=req.result};req.onerror=()=>reject(req.error);
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
function persist(s,data){
 if(!knownOwner(s.owner))return Promise.resolve();
 return storeAction('readwrite',os=>os.put({session_uuid:data.session_uuid,owner:s.owner,saved_at:now(),payload:data})).catch(()=>{});
}
function remove(uuid){return storeAction('readwrite',os=>os.delete(uuid)).catch(()=>{})}
async function upload(token,data,keepalive=false){
 if(!token||navigator.onLine===false)return false;
 const body=JSON.stringify(data);
 try{
  const res=await fetch(API_URLS.usageSession,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+token},body,cache:'no-store',keepalive:keepalive&&new Blob([body]).size<=MAX_KEEPALIVE});
  if(!res.ok)return false;
  return (await res.json().catch(()=>null))?.success===true;
 }catch{return false}
}
function drain(s){
 if(s.sending||!s.pending)return;
 const next=s.pending;s.pending=null;s.sending=true;
 void (async()=>{try{
  const ok=await upload(s.token,next.data,next.final);
  if(ok&&next.final){await next.persisted;await remove(next.data.session_uuid)}
 }finally{s.sending=false;drain(s)}})();
}
function checkpoint(s=current,{final=false,unloading=false}={}){
 if(!s)return;
 const data=snapshot(s),persisted=persist(s,data);
 if(unloading){s.pending=null;void upload(s.token,data,true).then(async ok=>{if(ok&&final){await persisted;await remove(data.session_uuid)}});return}
 s.pending={data,final,persisted};drain(s);
}
let recovering=false;
async function retryPending(s){
 if(recovering||!knownOwner(s.owner)||navigator.onLine===false)return;
 recovering=true;
 try{
  const records=await storeAction('readonly',os=>os.getAll());
  for(const item of records||[]){
   if(auth().token!==s.token||!sameOwner(auth().owner,s.owner))break;
   if(!sameOwner(item.owner,s.owner)||item.session_uuid===current?.data.session_uuid||!item.payload)continue;
   let data=item.payload;
   if(data.ended_at__==null){
    if(now()-item.saved_at<RECOVERY_AGE_MS)continue;
    const end=Math.max(data.started_at_,data.last_event_at,data.started_at_+(data.total_duration_ms||0));
    data={...data,ended_at__:end,total_duration_ms:end-data.started_at_,end_reason:'recovered_unclean_exit',is_complete:false};
   }
   if(await upload(s.token,data))await remove(item.session_uuid);
  }
 }catch{/* Storage or network failures cannot interrupt teaching. */}finally{recovering=false}
}
function finish(reason,unloading=false){
 const s=current;if(!s)return false;
 append(s,'session_ended',{data:{reason:safeKey(reason)||'manual'}});
 s.data.ended_at__=s.data.last_event_at;s.data.end_reason=safeKey(reason)||'manual';s.data.is_complete=true;s.finalized=true;
 clearInterval(timer);timer=null;current=null;checkpoint(s,{final:true,unloading});return true;
}
export async function startAnalyticsSession(){
 const a=auth();if(!a.token)return null;
 if(current?.token===a.token)return current.data;
 if(current)finish('account_change');
 const t=now();
 current={token:a.token,owner:a.owner,lastTick:t,lastInput:t,visible:!document.hidden,focused:document.hasFocus(),finalized:false,pending:null,sending:false,
 data:{session_uuid:uuid(),schema_version:SCHEMA_VERSION,started_at_:t,ended_at__:null,last_event_at:t,total_duration_ms:0,active_duration_ms:0,event_count:0,end_reason:'',is_complete:false,
 app_version:APP_CONFIG.appVersion||'',...device(),screen_width:window.screen?.width||0,screen_height:window.screen?.height||0,viewport_width:window.innerWidth||0,viewport_height:window.innerHeight||0,language:navigator.language||'',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||APP_CONFIG.timeZone||'',online_at_start:navigator.onLine,session_context:{},events:[]}};
 bindListeners();append(current,'app_started');checkpoint();
 const s=current;void retryPending(s);
 timer=setInterval(()=>{if(!current)return;if(auth().token!==current.token){finish('account_change');return}checkpoint();void retryPending(current)},CHECKPOINT_MS);
 return current.data;
}
export function setAnalyticsContext(context={}){
 if(current)current.data.session_context={...current.data.session_context,...contextSafe(context)};
}
export function trackAnalyticsEvent(type,details={}){
 if(!current||!safeKey(type)||auth().token!==current.token)return;
 if(current.data.events.length>=MAX_EVENTS-1){
  const context={...current.data.session_context};finish('event_limit');void startAnalyticsSession();setAnalyticsContext(context);
 }
 if(current)append(current,type,detailsSafe(details));
}
export function markAnalyticsReady(){trackAnalyticsEvent('app_ready');checkpoint()}
export async function finishAnalyticsSession(reason='manual'){return finish(reason)}
function activity(){if(!current)return;tick(current);current.lastInput=now()}
function controlInfo(target){
 const t=target?.closest?.('button,a,input,select,textarea,[role="button"],[data-action],.teacher-module-header');if(!t)return null;
 const module=t.closest?.('[data-module-id]')?.dataset?.moduleId;
 const key=t.dataset?.analyticsControl||t.dataset?.action||t.getAttribute?.('name')||t.id||Array.from(t.classList||[]).find(v=>v.startsWith('teacher-'))||'';
 return {module:safeKey(module),control:safeKey(key),action:safeKey(t.dataset?.action)||(t.classList?.contains('teacher-module-header')?'select_module':undefined),target:safeKey(t.tagName?.toLowerCase()),data:{stage_zone:safeKey(t.closest?.('[data-stage-zone]')?.dataset?.stageZone)}};
}
function handleClick(e){activity();const d=controlInfo(e.target);if(d)trackAnalyticsEvent('click',d)}
function handleChange(e){activity();const t=e.target,d=controlInfo(t);if(!d)return;const type=t.tagName==='TEXTAREA'?'textarea':t.tagName==='INPUT'?t.type:t.tagName==='SELECT'?'select':'other';d.data={...d.data,input_type:safeKey(type)};if(type==='checkbox'||type==='radio')d.data.checked=!!t.checked;if(type==='select')d.data.selected_index=t.selectedIndex;trackAnalyticsEvent('input_change',d)}
function bindListeners(){
 if(listenersBound)return;listenersBound=true;
 for(const event of ['pointerdown','keydown','touchstart','scroll'])window.addEventListener(event,activity,{capture:true,passive:true});
 document.addEventListener('click',handleClick,true);document.addEventListener('change',handleChange,true);
 document.addEventListener('visibilitychange',()=>{if(!current)return;tick(current);current.visible=!document.hidden;if(current.visible)current.lastInput=now();trackAnalyticsEvent(current.visible?'app_visible':'app_hidden');checkpoint()});
 window.addEventListener('focus',()=>{if(!current)return;tick(current);current.focused=true;current.lastInput=now();trackAnalyticsEvent('window_focus')});
 window.addEventListener('blur',()=>{if(!current)return;tick(current);current.focused=false;trackAnalyticsEvent('window_blur');checkpoint()});
 window.addEventListener('online',()=>{if(!current)return;trackAnalyticsEvent('online');checkpoint();void retryPending(current)});
 window.addEventListener('offline',()=>{trackAnalyticsEvent('offline');checkpoint()});
 window.addEventListener('error',()=>trackAnalyticsEvent('javascript_error'));
 window.addEventListener('unhandledrejection',()=>trackAnalyticsEvent('unhandled_rejection'));
 window.addEventListener('storage',e=>{if(e.key==='authToken'&&current&&auth().token!==current.token)finish('account_change')});
 window.addEventListener('pagehide',e=>{if(e.persisted){if(current){tick(current);current.visible=false;checkpoint(current,{unloading:true})}}else finish('pagehide',true)});
 window.addEventListener('pageshow',e=>{if(e.persisted&&current){tick(current);current.visible=!document.hidden;current.focused=document.hasFocus();current.lastInput=now();checkpoint()}});
}
