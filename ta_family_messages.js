import {getWorkspace,clearWorkspace} from './ta_ui.js';
import {apiRequest} from './ta_api.js';

const COMM_API='https://x58r-xped-p4y6.n7e.xano.io/api:o_oYSIFY/';
const activeStatuses=new Set(['scheduled','awaiting_feedback']);
const roleLabels={admin:'Head office',owner:'Franchise owner',teacher:'Teacher',parent:'Parent'};
const outcomeLabels={enrolled:'Enrolled',interested:'Interested / deciding',no_show:'No-show',cancelled:'Cancelled',not_interested:'Not interested'};
const statusLabels={scheduled:'Scheduled',awaiting_feedback:'Feedback needed',submitted:'Outcome submitted',completed:'Completed',cancelled:'Cancelled'};
const id=x=>Number.isInteger(Number(x))&&Number(x)>0?Number(x):0;
const stamp=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
const date=x=>stamp(x)?new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(stamp(x))):'';
const text=x=>String(x??'').trim();
const errorText=e=>e instanceof Error?e.message:'Connection unavailable. Please try again.';
function node(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=String(value);return e;}
function button(label,handler,cls='ngm-button'){const b=node('button',cls,label);b.type='button';b.addEventListener('click',handler);return b;}
function field(label,control){const l=node('label','ngm-field');l.append(node('span','',label),control);return l;}
function notice(value,problem=false){const e=node('p','ngm-note'+(problem?' ngm-error':''),value);e.setAttribute('role',problem?'alert':'status');return e;}
function option(value,label){const o=node('option','',label);o.value=String(value);return o;}
function pendingRows(rows){return rows.filter(r=>activeStatuses.has(r.status));}
function requiredList(data,key){if(!Array.isArray(data?.[key]))throw new Error('Unexpected '+key.replaceAll('_',' ')+' response.');return data[key];}
function request(endpoint,params={},method='GET'){
    const url=new URL(endpoint,COMM_API);
    if(method==='GET')for(const [key,val] of Object.entries(params))url.searchParams.set(key,String(val));
    return apiRequest(url.toString(),method==='GET'?{}:{method,body:params});
}
export async function getMessagingSummary(){
    const result=await request('comm_user_action_request_list');
    const rows=requiredList(result,'action_requests');
    return {pendingCount:pendingRows(rows).length};
}
const styles=`
.ngm{width:100%;max-width:740px;margin:0 auto;display:flex;flex-direction:column;gap:12px;color:#172033;padding-bottom:10px;min-width:0}
.ngm h2,.ngm h3,.ngm p{margin:0}.ngm h2{font-size:1.28rem;color:#164e63}.ngm h3{font-size:1rem;overflow-wrap:anywhere}
.ngm-head,.ngm-row,.ngm-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.ngm-head{justify-content:space-between}.ngm-grow{flex:1;min-width:0}
.ngm-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ngm-tab,.ngm-button{font:inherit;font-size:.88rem;font-weight:700;min-height:42px;padding:9px 13px;color:#0f766e;border:1px solid #b4c6ce;border-radius:12px;background:rgba(255,255,255,.88);cursor:pointer;text-align:center;overflow-wrap:anywhere}
.ngm-tab[aria-pressed=true],.ngm-primary{background:#0f766e;color:white;border-color:#0f766e}.ngm-button:disabled,.ngm-tab:disabled{opacity:.55;cursor:not-allowed}.ngm-button:focus-visible,.ngm-tab:focus-visible,.ngm input:focus-visible,.ngm select:focus-visible,.ngm textarea:focus-visible{outline:2px solid #0f766e;outline-offset:2px}
.ngm-panel,.ngm-card,.ngm-conversation{background:rgba(255,255,255,.78);border:1px solid rgba(188,207,214,.85);border-radius:15px;padding:13px;min-width:0}.ngm-panel,.ngm-card{display:flex;flex-direction:column;gap:10px}.ngm-list{display:flex;flex-direction:column;gap:8px;min-width:0}
.ngm-conversation{display:flex;flex-direction:column;gap:6px;align-items:stretch;text-align:left;font:inherit;color:#172033;width:100%;cursor:pointer}.ngm-conversation:hover{background:#fff}.ngm-conversation strong{overflow-wrap:anywhere}.ngm-conversation .ngm-row{justify-content:space-between;align-items:flex-start}
.ngm-note,.ngm-meta{color:#475569;font-size:.8rem;line-height:1.45;overflow-wrap:anywhere}.ngm-error{color:#9f1239}.ngm-meta{font-size:.76rem}.ngm-chip{display:inline-block;background:#e3f4f1;color:#14675f;padding:4px 8px;border-radius:999px;font-size:.72rem;font-weight:700;white-space:normal}.ngm-overdue{background:#fff0d9;color:#92400e}.ngm-title{font-weight:750;overflow-wrap:anywhere}.ngm-divider{height:1px;background:#d5e3e5;margin:2px 0}
.ngm-field{display:flex;flex-direction:column;gap:5px;font-size:.84rem;font-weight:700;color:#334155;min-width:0}.ngm input,.ngm textarea,.ngm select,.ngm-dialog input,.ngm-dialog textarea,.ngm-dialog select{font:inherit;font-size:16px;padding:10px;border:1px solid #b9cbd1;border-radius:10px;background:#fff;color:#172033;width:100%;min-width:0;box-sizing:border-box}.ngm textarea,.ngm-dialog textarea{resize:vertical;min-height:88px}.ngm input[type=search]{min-height:43px}
.ngm-thread{display:flex;flex-direction:column;gap:9px;min-height:100px;max-height:48vh;overflow-y:auto;padding:4px;overscroll-behavior:contain}.ngm-message{display:flex;flex-direction:column;gap:4px;align-self:flex-start;max-width:88%;min-width:0}.ngm-message.ngm-mine{align-self:flex-end}.ngm-bubble{background:#fff;border:1px solid #d3e1e4;border-radius:14px 14px 14px 4px;white-space:pre-wrap;overflow-wrap:anywhere;padding:10px 12px;font-size:.9rem;line-height:1.45}.ngm-mine .ngm-bubble{background:#d9f2ee;border-color:#a7d8d2;border-radius:14px 14px 4px 14px}.ngm-mine .ngm-meta{text-align:right}
.ngm-detail{display:grid;grid-template-columns:minmax(74px,auto) minmax(0,1fr);gap:4px 12px;font-size:.83rem;line-height:1.4}.ngm-detail dt{color:#64748b}.ngm-detail dd{margin:0;overflow-wrap:anywhere;font-weight:600;color:#334155}.ngm-card .ngm-actions{justify-content:flex-end}
.ngm-dialog{border:1px solid #d5e3e5;border-radius:18px;padding:18px;background:rgba(247,251,250,.98);color:#172033;width:min(470px,calc(100% - 24px));max-height:calc(100dvh - 28px);overflow:auto;margin:auto;box-shadow:0 15px 55px #0f172a35}.ngm-dialog::backdrop{background:#17203366;backdrop-filter:blur(3px)}.ngm-dialog form{display:flex;flex-direction:column;gap:12px}.ngm-dialog h3{margin:0;color:#164e63}.ngm-dialog .ngm-actions{justify-content:flex-end}.ngm-dialog .ngm-field{display:flex;flex-direction:column;gap:5px}.ngm-dialog .ngm-note{margin:0}.ngm-dialog .ngm-button{min-width:90px}
@media(max-width:480px){.ngm{gap:9px}.ngm-panel,.ngm-card,.ngm-conversation{padding:11px}.ngm-tabs{gap:6px}.ngm-button,.ngm-tab{font-size:.82rem;padding:9px}.ngm-thread{max-height:46vh}.ngm-message{max-width:92%}}
`;

export function renderFamilyMessagesModule(state={}){
    const workspace=getWorkspace();if(!workspace)return;clearWorkspace();
    const teacherUserId=id(state.user?.id||state.context?.user?.id||localStorage.getItem('userId'));
    const franchiseId=id(state.teacher?.franchise_id||state.context?.teacher?.franchise_id);
    const root=node('section','ngm');const style=node('style','',styles);root.append(style);const screen=node('div','ngm-list');root.append(screen);workspace.append(root);
    let view='messages',conversations=[],familyIds=new Set(),trials=[],recipients=null,selected=null,messages=[],participants=[],threadError='',threadLoading=false;
    let listLoading=true,trialLoading=true,listError='',trialError='',listSeq=0,threadSeq=0,sendBusy=false,composeBusy=false,trialFilter='pending',search='',composerDraft='',composeError='';
    const readCache=new Set();let recipientLoad=null;
    const alive=()=>root.isConnected;
    const isMine=m=>teacherUserId>0&&m.sender_type==='teacher'&&id(m.sender_id)===teacherUserId;
    const isFamily=c=>familyIds.has(id(c?.id));
    const title=c=>text(c?.subject)||'Conversation #'+id(c?.id);
    const active=c=>c?.status==='active';
    const canSend=()=>active(selected)&&teacherUserId>0&&(isFamily(selected)||participants.some(p=>p.participant_type==='teacher'&&id(p.participant_id)===teacherUserId&&p.is_active===true));
    const groupName=c=>isFamily(c)?'Family':roleLabels[c?.created_by_type]||'Direct message';
    const labelFor=(type,accountId)=>{
        if(type==='teacher'&&id(accountId)===teacherUserId)return 'You';
        const key={admin:'head_office',owner:'owners',parent:'families'}[type];
        const person=key&&recipients?.[key]?.find(p=>id(p.id)===id(accountId));
        return text(person?.name)||text([person?.first_name,person?.last_name].filter(Boolean).join(' '))||((roleLabels[type]||'Participant')+(id(accountId)?' #'+id(accountId):''));
    };
    function header(name,buttons=[]){const h=node('div','ngm-head');h.append(node('h2','ngm-grow',name),...buttons);return h;}
    function nav(){const row=node('div','ngm-tabs');const labels=[['messages','Messages'],['trials','Free Trials & Visits'+(pendingRows(trials).length?' ('+pendingRows(trials).length+')':'')]];for(const [key,label] of labels){const b=button(label,()=>{view=key;render();},'ngm-tab');b.setAttribute('aria-pressed',String(view===key||key==='messages'&&['thread','compose'].includes(view)));row.append(b);}return row;}
    function render(){if(!alive())return;screen.replaceChildren();if(view==='thread'){renderThread();return;}if(view==='compose'){renderCompose();return;}
        screen.append(header('Messaging',[button('Refresh',refreshLists)]),nav());if(view==='trials')renderTrials();else renderInbox();}
    async function refreshLists(){const seq=++listSeq;listLoading=trialLoading=true;listError=trialError='';if(['messages','trials'].includes(view))render();
        const a=request('comm_user_conversation_list').then(data=>{if(!alive()||seq!==listSeq)return;conversations=requiredList(data,'conversation_list').filter(c=>id(c.id));familyIds=new Set(requiredList(data,'family_conversation_ids').map(id));conversations=[...new Map(conversations.map(c=>[id(c.id),c])).values()].sort((a,b)=>stamp(b.last_message_at||b.updated_at)-stamp(a.last_message_at||a.updated_at));}).catch(e=>{if(seq===listSeq)listError=errorText(e);}).finally(()=>{if(seq===listSeq&&alive()){listLoading=false;if(view==='messages')render();}});
        const b=request('comm_user_action_request_list').then(data=>{if(!alive()||seq!==listSeq)return;if(franchiseId&&id(data.franchise_id)!==franchiseId)throw new Error('Notification branch could not be verified.');trials=requiredList(data,'action_requests').filter(r=>id(r.id));}).catch(e=>{if(seq===listSeq)trialError=errorText(e);}).finally(()=>{if(seq===listSeq&&alive()){trialLoading=false;if(['messages','trials'].includes(view))render();}});
        await Promise.allSettled([a,b]);
    }
    function renderInbox(){const controls=node('div','ngm-row'),input=node('input','ngm-grow');input.type='search';input.placeholder='Search conversations';input.setAttribute('aria-label','Search conversations');input.value=search;controls.append(input,button('New message',openCompose,'ngm-button ngm-primary'));screen.append(controls);
        const list=node('div','ngm-list');screen.append(list);
        function draw(){list.replaceChildren();if(listLoading){list.append(notice('Loading conversations…'));return;}if(listError){list.append(notice(listError,true));return;}
            const q=search.toLowerCase().trim();const rows=conversations.filter(c=>[title(c),groupName(c)].join(' ').toLowerCase().includes(q));if(!rows.length){list.append(notice(q?'No matching conversations.':'No conversations yet.'));return;}
            for(const c of rows){const b=button('',()=>openThread(c),'ngm-conversation');const top=node('div','ngm-row');top.append(node('strong','ngm-grow',title(c)),node('span','ngm-meta',date(c.last_message_at||c.updated_at)));const bottom=node('div','ngm-row');bottom.append(node('span','ngm-chip',groupName(c)));if(!active(c))bottom.append(node('span','ngm-meta','Read only'));if(Number.isFinite(Number(c.unread_count))&&Number(c.unread_count)>0)bottom.append(node('span','ngm-chip',Number(c.unread_count)+' unread'));b.append(top,bottom);list.append(b);}}
        input.addEventListener('input',()=>{search=input.value;draw();});draw();}
    async function openThread(c,draft='',initialError=''){
        const seq=++threadSeq;selected=c;view='thread';messages=[];participants=[];threadLoading=true;threadError=initialError;composerDraft=draft;render();
        const results=await Promise.allSettled([request('comm_user_message_list',{conversation_id:id(c.id)}),request('comm_user_participant_list',{conversation_id:id(c.id)}),loadRecipients()]);
        if(!alive()||seq!==threadSeq||view!=='thread')return;threadLoading=false;
        if(results[0].status==='fulfilled'){try{messages=requiredList(results[0].value,'messages').filter(m=>id(m.id)).sort((a,b)=>stamp(a.created_at)-stamp(b.created_at)||id(a.id)-id(b.id));}catch(e){threadError=errorText(e);}}
        else threadError=errorText(results[0].reason);
        if(results[1].status==='fulfilled'){try{participants=requiredList(results[1].value,'participants');}catch(e){threadError=threadError||errorText(e);}}else threadError=threadError||errorText(results[1].reason);
        render();if(results[0].status==='fulfilled')void markRead(seq);
    }
    async function markRead(seq){
        const incoming=messages.filter(m=>!isMine(m)&&!readCache.has(id(m.id))&&m.is_read!==true&&stamp(m.read_at)===0);
        for(let i=0;i<incoming.length;i+=6){if(!alive()||seq!==threadSeq||view!=='thread')return;
            const batch=incoming.slice(i,i+6);const result=await Promise.allSettled(batch.map(m=>request('comm_user_mark_read',{message_id:id(m.id)},'POST')));result.forEach((r,k)=>{if(r.status==='fulfilled')readCache.add(id(batch[k].id));});if(result.some(r=>r.status==='rejected'))return;
        }
        if(selected&&Number(selected.unread_count)>0)selected.unread_count=0;
    }
    function renderThread(){if(!selected)return;const current=selected;screen.append(header(title(current),[button('← Inbox',()=>{threadSeq++;view='messages';render();}),button('Refresh',()=>openThread(current,composerDraft))]));const names=participants.filter(p=>p.is_active!==false).map(p=>p.participant_type==='teacher'&&id(p.participant_id)===teacherUserId?'You':text(p.participant_name||p.display_name||p.name)||labelFor(p.participant_type,p.participant_id));if(names.length)screen.append(node('p','ngm-meta',Array.from(new Set(names)).join(' · ')));
        const panel=node('div','ngm-panel'),log=node('div','ngm-thread');log.setAttribute('role','log');log.setAttribute('aria-label','Conversation messages');panel.append(log);
        if(threadLoading)log.append(notice('Loading messages…'));else if(!messages.length&&!threadError)log.append(notice('No messages yet.'));
        for(const m of messages){const own=isMine(m);const item=node('article','ngm-message'+(own?' ngm-mine':'')),who=own?'You':text(m.sender_name)||labelFor(m.sender_type,m.sender_id);item.append(node('span','ngm-meta',[who,date(m.created_at)].filter(Boolean).join(' · ')),node('div','ngm-bubble',stamp(m.deleted_at)>0?'[Message deleted]':String(m.message_text??'')));log.append(item);}
        const status=notice(threadError,!!threadError);if(!threadError)status.hidden=true;panel.append(status);
        if(!threadLoading&&canSend()){
            const form=node('form','ngm-list'),input=node('textarea');input.rows=3;input.required=true;input.placeholder='Write a message…';input.setAttribute('aria-label','Message');input.value=composerDraft;input.disabled=sendBusy;
            const send=node('button','ngm-button ngm-primary','Send');send.type='submit';send.disabled=sendBusy||!input.value.trim();input.addEventListener('input',()=>{composerDraft=input.value;send.disabled=sendBusy||!input.value.trim();});form.append(input,send);form.addEventListener('submit',async e=>{e.preventDefault();const body=input.value.trim();if(sendBusy||!body||!canSend())return;const seq=threadSeq;sendBusy=true;send.disabled=input.disabled=true;send.textContent='Sending…';status.hidden=true;
                try{const result=await request('comm_user_message_send',{conversation_id:id(current.id),message_text:body},'POST');if(!id(result?.new_message?.id))throw new Error('Message save could not be confirmed. Refresh before retrying.');if(!alive()||seq!==threadSeq)return;composerDraft='';threadError='';await openThread(current);}
                catch(e){if(alive()&&seq===threadSeq){threadError=errorText(e);status.textContent=threadError;status.className='ngm-note ngm-error';status.hidden=false;}}
                finally{sendBusy=false;if(alive()&&view==='thread'){input.disabled=false;send.disabled=!input.value.trim();send.textContent='Send';render();}}
            });panel.append(form);
        }else if(!threadLoading)panel.append(notice('Read only. You can start a new message from the inbox.'));
        screen.append(panel);requestAnimationFrame(()=>{if(log.isConnected)log.scrollTop=log.scrollHeight;});}
    async function loadRecipients(){
        if(recipients)return recipients;
        if(!recipientLoad)recipientLoad=(async()=>{const data=await request('comm_user_recipient_list');if(franchiseId&&id(data.franchise_id)!==franchiseId)throw new Error('Recipient branch could not be verified.');recipients={head_office:requiredList(data,'head_office'),owners:requiredList(data,'owners'),families:requiredList(data,'families')};return recipients;})().finally(()=>{recipientLoad=null;});
        return recipientLoad;
    }
    async function openCompose(){view='compose';composeError='';render();if(recipients)return;
        try{await loadRecipients();}catch(e){composeError=errorText(e);}if(alive()&&view==='compose')render();}
    function renderCompose(){screen.append(header('New message',[button('← Inbox',()=>{if(composeBusy)return;view='messages';render();})]));const panel=node('div','ngm-panel');screen.append(panel);if(!recipients){panel.append(notice(composeError||'Loading recipients…',!!composeError));if(composeError)panel.append(button('Retry',openCompose));return;}
        const form=node('form','ngm-list'),type=node('select'),who=node('select'),subject=node('input'),body=node('textarea'),status=notice('');status.hidden=true;
        const types=[['admin','Head office','head_office'],['owner','Franchise owners','owners'],['parent','Parents','families']];for(const [v,label]of types)type.append(option(v,label));who.required=true;subject.placeholder='Optional';body.required=true;body.rows=4;body.placeholder='Write your message…';
        function people(){const key=types.find(x=>x[0]===type.value)?.[2];return recipients[key]||[];}
        function populate(){who.replaceChildren(option('','Select recipient…'));for(const p of people()){if(!id(p.id))continue;const name=text(p.name)||text([p.first_name,p.last_name].filter(Boolean).join(' '))||roleLabels[type.value]+' #'+id(p.id);who.append(option(id(p.id),name));}who.disabled=composeBusy||who.options.length<2;}
        type.addEventListener('change',populate);populate();const send=node('button','ngm-button ngm-primary','Send message');send.type='submit';send.disabled=composeBusy;
        form.append(field('Send to',type),field('Recipient',who),field('Subject (optional)',subject),field('Message',body),status,send);panel.append(form);
        form.addEventListener('submit',async e=>{e.preventDefault();const recipient=people().find(p=>id(p.id)===id(who.value)),message=body.value.trim();if(composeBusy||!recipient||!message)return;if(!franchiseId){status.hidden=false;status.textContent='Your branch could not be verified. Sign in again.';return;}
            composeBusy=true;for(const c of [type,who,subject,body,send])c.disabled=true;send.textContent='Sending…';let created=null;
            try{const recipientName=who.selectedOptions[0]?.textContent||roleLabels[type.value];const result=await request('comm_user_conversation_create',{franchise_id:franchiseId,conversation_type:'direct',subject:subject.value.trim()||recipientName,recipient_type:type.value,recipient_id:id(recipient.id)},'POST');created=result?.new_conversation;if(!id(created?.id))throw new Error('Conversation creation could not be confirmed. Refresh the inbox before retrying.');
                if(!alive())return;conversations.unshift(created);if(type.value==='parent')familyIds.add(id(created.id));
                const sent=await request('comm_user_message_send',{conversation_id:id(created.id),message_text:message},'POST');if(!id(sent?.new_message?.id))throw new Error('Message save could not be confirmed. Refresh before retrying.');if(alive())await openThread(created);}
            catch(e){if(!alive())return;if(created&&id(created.id)){await openThread(created,message,errorText(e));}else{status.hidden=false;status.textContent=errorText(e);status.className='ngm-note ngm-error';}}
            finally{composeBusy=false;if(alive()&&view==='compose'){for(const c of [type,who,subject,body,send])c.disabled=false;send.textContent='Send message';}}
        });}
    function renderTrials(){const filters=node('div','ngm-tabs');for(const [key,label]of [['pending','Pending'],['history','History']]){const b=button(label,()=>{trialFilter=key;render();},'ngm-tab');b.setAttribute('aria-pressed',String(trialFilter===key));filters.append(b);}screen.append(filters);
        if(trialLoading){screen.append(notice('Loading free trials and visits…'));return;}if(trialError){screen.append(notice(trialError,true));return;}
        const rows=trials.filter(r=>trialFilter==='pending'?activeStatuses.has(r.status):!activeStatuses.has(r.status)).sort((a,b)=>trialFilter==='pending'?(stamp(a.scheduled_at)||Infinity)-(stamp(b.scheduled_at)||Infinity):stamp(b.responded_at||b.scheduled_at)-stamp(a.responded_at||a.scheduled_at));
        if(!rows.length){screen.append(notice(trialFilter==='pending'?'No pending free trials or visits.':'No appointment outcomes yet.'));return;}
        for(const r of rows){const data=r.request_data&&typeof r.request_data==='object'&&!Array.isArray(r.request_data)?r.request_data:{};const card=node('article','ngm-card'),top=node('div','ngm-row'),kind=/^visit(?:_|$)/.test(r.request_type)?'Visit':'Free trial';const isOpen=activeStatuses.has(r.status),overdue=isOpen&&stamp(r.due_at)>0&&stamp(r.due_at)<Date.now();top.append(node('span','ngm-chip',kind),node('span','ngm-chip'+(overdue?' ngm-overdue':''),overdue?'Overdue':statusLabels[r.status]||text(r.status)));card.append(top,node('h3','',text(data.child_name||data.student_name||r.title)||kind+' #'+id(r.id)));
            const detail=node('dl','ngm-detail');const entries=[['Parent',data.parent_name||data.parent_full_name],['Appointment',date(r.scheduled_at)],['Response due',isOpen?date(r.due_at):''],['Notes',data.notes||data.note]];if(r.response_outcome)entries.push(['Outcome',outcomeLabels[r.response_outcome]||text(r.response_outcome)],['Submitted by',labelFor(r.responded_by_user_type,r.responded_by_user_id)],['Submitted',date(r.responded_at)],['Feedback',r.response_notes]);
            for(const [label,value]of entries){if(!text(value)||typeof value==='object')continue;detail.append(node('dt','',label),node('dd','',value));}card.append(detail);
            if(r.status==='submitted')card.append(notice(stamp(r.processed_at)>0?'Ads Journey updated.':text(r.processing_error)?'Submitted. Head office review needed.':'Submitted — awaiting processing.'));
            if(isOpen){const ready=r.status==='awaiting_feedback'||(stamp(r.scheduled_at)>0&&stamp(r.scheduled_at)<=Date.now());const actions=node('div','ngm-actions');if(ready)actions.append(button('Submit outcome',()=>openOutcome(r),'ngm-button ngm-primary'));else actions.append(notice('Feedback opens when the appointment begins.'));card.append(actions);}screen.append(card);
        }}
    function openOutcome(row){const dialog=node('dialog','ngm-dialog'),form=node('form'),outcome=node('select'),notes=node('textarea'),status=notice('');let saving=false;status.hidden=true;outcome.required=true;outcome.append(option('','Select an outcome…'));for(const [key,label]of Object.entries(outcomeLabels))outcome.append(option(key,label));notes.rows=3;notes.placeholder='Additional details (optional)';
        const actions=node('div','ngm-actions'),cancel=button('Cancel',()=>{if(!saving)dialog.close();}),submit=node('button','ngm-button ngm-primary','Submit outcome');submit.type='submit';actions.append(cancel,submit);form.append(node('h3','','Submit appointment outcome'),node('p','ngm-note',text(row.title)||'Appointment #'+id(row.id)),field('Outcome',outcome),field('Notes',notes),status,actions);dialog.append(form);root.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});dialog.showModal();
        form.addEventListener('submit',async e=>{e.preventDefault();if(saving||!Object.hasOwn(outcomeLabels,outcome.value))return;saving=true;for(const c of [cancel,submit,outcome,notes])c.disabled=true;submit.textContent='Submitting…';status.hidden=true;
            try{const result=await request('comm_user_action_request_respond',{action_request_id:id(row.id),response_outcome:outcome.value,response_notes:notes.value.trim(),response_data:{}},'POST');const saved=result?.action_request;if(result?.success!==true||id(saved?.id)!==id(row.id)||saved.status!=='submitted')throw new Error('Submission could not be confirmed. Refresh before retrying.');if(!alive())return;trials=trials.map(r=>id(r.id)===id(saved.id)?saved:r);dialog.close();trialFilter='history';render();void refreshLists();}
            catch(e){if(alive()){status.textContent=errorText(e);status.className='ngm-note ngm-error';status.hidden=false;}}
            finally{saving=false;for(const c of [cancel,submit,outcome,notes])c.disabled=false;submit.textContent='Submit outcome';}
        });}
    render();void refreshLists();
}
