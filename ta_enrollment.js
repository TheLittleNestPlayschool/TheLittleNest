import { getWorkspace, clearWorkspace } from './ta_ui.js';
import { API_BASE_URL } from './ta_config.js';
import { apiRequest, requireTeacherLogin } from './ta_api.js';
import { getTodayDate } from './ta_startup_helpers.js';

const CONTEXT_URL = API_BASE_URL + '/ta_enrollment';
const SAVE_URL = API_BASE_URL + '/ta_enrollment_save';
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const opt = (value, label) => '<option value="' + escape(value) + '">' + escape(label) + '</option>';
const field = (key,label,type='text',required=true,extra='') => '<label class="en-field">' + escape(label) + (required?'':' (optional)') + '<input name="' + key + '" type="' + type + '"' + (required?' required':'') + ' ' + extra + '></label>';
const healthChoice = (key,label) => '<div class="en-field en-health-choice" role="group" aria-labelledby="en-health-'+key+'"><span id="en-health-'+key+'">'+escape(label)+'</span><div class="en-health-options">'+['Yes','No'].map(value=>'<label><input type="radio" name="'+key+'" value="'+value+'" required><span>'+value+'</span></label>').join('')+'</div></div>';
const check = (key,label,required=false) => '<label class="en-check"><input type="checkbox" name="' + key + '"' + (required?' required':'') + '>' + escape(label) + '</label>';
const person = (key,label) => field(key+'_name',label) + field(key+'_relationship','Relationship to child') + field(key+'_phone','Phone','tel');
const optional = (key,label,content) => check(key,label) + '<div class="en-grid" data-optional="' + key + '" hidden>' + content + '</div>';
const section = (title,content) => { const id='en-section-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'); return '<section class="en-section" role="group" aria-labelledby="'+id+'"><h3 class="en-section-heading" id="'+id+'">'+escape(title)+'</h3><div class="en-grid">'+content+'</div></section>'; };
const programLabel = p => p === 'special_needs' ? 'Special Needs' : 'Regular';
function sessionProgram(session, capacity) {
    return String(session?.program_type || capacity?.program_type || '').trim().toLowerCase();
}
function availableSeats(capacity) {
    if (capacity?.free == null || String(capacity.free).trim() === '') return null;
    const count = Number(capacity.free);
    return Number.isFinite(count) ? Math.max(0, count) : null;
}
const dayLabel = session => (session.scheduled_days || []).join(', ') + ' · ' + session.start_time_slot + '–' + session.end_time_slot;
const phone = x => String(x || '').replace(/\D/g,'');
function nextBillingDate(firstDate){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(firstDate))return '';
    const date=new Date(firstDate+'T00:00:00Z');
    if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==firstDate)return '';
    date.setUTCDate(date.getUTCDate()+28);
    return date.toISOString().slice(0,10);
}
function isStandardSession(session){
    return session?.display===true;
}
function configuredFee(branch,program){
    const fee=program==='special_needs'?branch.tuition_fee_special:program==='regular'?branch.tuition_fee:null;
    return fee!==null&&fee!==undefined&&String(fee).trim()!==''&&Number.isFinite(Number(fee))&&Number(fee)>=0?String(fee):'';
}
const styles = `
.teacher-enrollment .en-heading{margin:0;color:#172033;font-size:1.25rem}
.teacher-enrollment .en-note{color:#475569;font-size:.86rem;line-height:1.45;margin:0}
.teacher-enrollment .en-section{min-width:0;margin:0 0 12px;padding:12px;border:1px solid #d7e0e9;border-radius:15px;background:rgba(255,255,255,.75)}
.teacher-enrollment .en-section-heading{margin:0 0 12px;padding:0;color:#164e63;font-size:.98rem;font-weight:800;line-height:1.3;text-align:left}
.teacher-enrollment .en-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.teacher-enrollment .en-field{display:flex;flex-direction:column;gap:5px;color:#334155;font-size:.82rem;font-weight:700;min-width:0}
.teacher-enrollment .en-field input,.teacher-enrollment .en-field select,.teacher-enrollment .en-field textarea{min-width:0;width:100%;box-sizing:border-box;background:#fff;border:1px solid #cbd5e1;border-radius:9px;padding:10px;font:inherit;font-size:16px;color:#0f172a}
.teacher-enrollment .en-field textarea{min-height:74px;resize:vertical}
.teacher-enrollment .en-health-options{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
.teacher-enrollment .en-health-options label{position:relative;min-width:0;cursor:pointer}
.teacher-enrollment .en-health-options input{position:absolute;width:1px;height:1px;opacity:0;padding:0;margin:0}
.teacher-enrollment .en-health-options span{display:flex;align-items:center;justify-content:center;min-height:40px;padding:7px 12px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#0f766e;font-size:16px;font-weight:750;box-sizing:border-box}
.teacher-enrollment .en-health-options input:checked+span{background:#0f766e;border-color:#0f766e;color:#fff}
.teacher-enrollment .en-health-options input:focus-visible+span{outline:2px solid #0f766e;outline-offset:2px}
.teacher-enrollment .en-health-options input:disabled+span{opacity:.65;cursor:not-allowed}
.teacher-enrollment .en-check{display:flex;align-items:flex-start;gap:9px;color:#334155;font-size:.85rem;line-height:1.4}
.teacher-enrollment .en-check input{flex:none;margin:3px 0 0;width:17px;height:17px}
.teacher-enrollment .en-grid[data-optional],.teacher-enrollment .en-full{grid-column:1/-1}
.teacher-enrollment [hidden]{display:none!important}
.teacher-enrollment .en-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}
.teacher-enrollment .en-button{border:1px solid #0f766e;border-radius:10px;padding:11px 16px;background:#0f766e;color:#fff;font:inherit;font-weight:750;cursor:pointer}
.teacher-enrollment .en-button.secondary{background:#fff;color:#0f766e}
.teacher-enrollment .en-button:disabled{opacity:.55;cursor:not-allowed}
.teacher-enrollment .en-review{border:1px solid #99d4cd;background:#f0fdfa;border-radius:13px;padding:15px;margin-top:10px;color:#164e63}
.teacher-enrollment .en-status{font-size:.88rem;color:#475569;white-space:pre-wrap}
.teacher-enrollment .en-error{color:#991b1b}
.teacher-enrollment .en-review p{margin:0 0 10px;font-size:.9rem;line-height:1.45}
.teacher-enrollment .en-review h3{margin:0 0 10px}
.teacher-enrollment .en-other{border:1px solid #d7e0e9;border-radius:10px;padding:10px;margin-bottom:8px}
@media(max-width:520px){.teacher-enrollment .en-grid{grid-template-columns:1fr}.teacher-enrollment .en-button{flex:1}}
`;

export async function renderEnrollmentModule(state) {
    clearWorkspace();
    const workspace = getWorkspace();
    if (!workspace) return;
    const container = document.createElement('section');
    container.className = 'teacher-enrollment';
    container.innerHTML = '<style>' + styles + '</style><h2 class="en-heading">New Enrollment</h2><p role="status" class="teacher-enrollment-message">Loading branch records…</p>';
    workspace.append(container);
    try {
        const data = await apiRequest(CONTEXT_URL);
        if (!container.isConnected) return;
        const expected = Number(state?.teacher?.franchise_id || state?.context?.teacher?.franchise_id || state?.user?.franchise_id);
        if (!data?.franchise?.id || !expected || Number(data.franchise.id) !== expected) throw new Error('Could not confirm your branch. Please sign in again.');
        if (!Array.isArray(data.sessions) || !Array.isArray(data.parents) || !Array.isArray(data.availability)) throw new Error('Enrollment data is not ready. Contact head office.');
        renderForm(container, data, state);
    } catch (error) {
        if (!container.isConnected) return;
        const status = container.querySelector('[role=status]');
        if (status) status.textContent = error.message || 'Unable to load enrollment.';
    }
}

function renderForm(container,data,state) {
    const branch = data.franchise;
    const today = getTodayDate();
    const availability = new Map(data.availability.map(row=>[Number(row.id),row]));
    const sessions = data.sessions.filter(row=>row.is_active);
    const health = [['allergies','Known allergies or dietary restrictions?'],['medical','Medical conditions or medication needs?'],['care','Special care or accommodations?']];
    const people = [['parent','Primary guardian'],['second_parent','Second guardian'],['emergency_1','Emergency contact 1'],['emergency_2','Emergency contact 2']];
    container.innerHTML = '<style>'+styles+'</style><h2 class="en-heading">New Enrollment</h2><p class="en-note">'+escape(branch.branch_name||branch.name)+(state.context?.training_mode===true?' · Training mode':'')+'</p><p class="en-note">Enter the signed registration form. Records are created only after you review and save.</p>' +
      '<form autocomplete="off">' +
      section('Parent or guardian','<label class="en-field en-full">Parent record<select name="parent_id" required>'+opt('','Select parent…')+opt('0','Create new parent')+data.parents.map(p=>opt(p.id,p.full_name)).join('')+'</select></label>'+field('parent_name','Full name')+field('relationship','Relationship to child')+field('phone','Mobile number','tel')+field('email','Email','email',false)+field('parent_language','Preferred language')+field('address','Home address','text',false)+optional('second','Add second parent or guardian',person('second_parent','Full name')+field('second_parent_email','Email','email',false)+field('second_parent_address','Different address','text',false)))+
      section('Student',field('child_name','Full name')+field('preferred_name','Preferred name')+field('date_of_birth','Date of birth','date',true,'max="'+escape(today)+'"')+field('gender','Gender','text',false)+field('primary_language','Primary language')+field('nationality','Nationality','text',false)+optional('different_address','Child lives at another address',field('home_address','Child’s home address')))+
      section('Emergency contacts','<p class="en-note en-full">Use a contact other than the parents.</p>'+person('emergency_1','Full name')+optional('extra_contact','Add second emergency contact',person('emergency_2','Full name')))+
      section('Authorized pickups','<p class="en-note en-full">Select only people authorized on the signed form.</p>'+people.map(([key,label])=>'<div data-pickup="'+key+'">'+check('pickup_'+key,label)+'</div>').join('')+'<div class="en-full" data-other-list></div><button class="en-button secondary en-full" type="button" data-add-pickup>Add another person</button>')+
      section('Health and care',health.map(([key,label])=>'<div class="en-full">'+healthChoice(key,label)+'<label class="en-field" data-health="'+key+'" hidden>Details and care instructions<textarea name="'+key+'_details" required disabled></textarea></label></div>').join(''))+
      section('Program and schedule','<label class="en-field en-full">Program<select name="program" required>'+opt('','Select…')+['regular','special_needs'].map(p=>opt(p,programLabel(p))).join('')+'</select></label><label class="en-field en-full">Session<select name="session_id" required>'+opt('','Choose program first')+'</select></label><p class="en-note en-full" data-schedule-note></p>'+field('start_date','First attendance date','date'))+
      section('Tuition and billing',field('enrolled_date','Enrollment date','date')+field('tuition','Tuition (₱)','number',true,'min="0" step="0.01"')+field('billing_cycle_start','Billing cycle starts','date',true,'readonly')+field('next_bill_date','Next billing date','date',true,'readonly'))+
      section('Signed paper registration',check('signed','The signed enrollment form is on file at the branch.',true)+field('signed_date','Date signed','date',true,'max="'+escape(today)+'"'))+
      '<div class="en-actions"><button class="en-button" type="submit">Review enrollment</button></div><div class="en-status" role="status" data-status></div><div data-review></div></form>';
    const form = container.querySelector('form');
    const el = key => form.elements.namedItem(key);
    const status = form.querySelector('[data-status]');
    const review = form.querySelector('[data-review]');
    const message = (text,error=false)=>{status.textContent=text;status.classList.toggle('en-error',error);};
    let otherIndex=0, request=null, saving=false, uncertain=false;
    el('enrolled_date').value=today;
    function updateBillingDates(){
        const start=el('start_date').value;
        const next=nextBillingDate(start);
        el('billing_cycle_start').value=next?start:'';
        el('next_bill_date').value=next;
    }
    el('start_date').addEventListener('input',updateBillingDates);
    el('start_date').addEventListener('change',updateBillingDates);
    el('parent_id').addEventListener('change',()=>{
        const existing=data.parents.find(p=>String(p.id)===el('parent_id').value);
        el('parent_name').value=existing?.full_name||'';
    });
    function synchronizeOptional() {
        for (const panel of form.querySelectorAll('[data-optional]')) {
            const show=el(panel.dataset.optional).checked;
            panel.hidden=!show;
            for (const control of panel.querySelectorAll('input,select,textarea')) control.disabled=!show;
        }
        for(const [key,toggle] of [['second_parent','second'],['emergency_2','extra_contact']]){
            const visible=el(toggle).checked;
            const holder=form.querySelector('[data-pickup="'+key+'"]');
            holder.hidden=!visible;
            el('pickup_'+key).disabled=!visible;
            if(!visible)el('pickup_'+key).checked=false;
        }
        for (const [key] of health) {
            const panel=form.querySelector('[data-health="'+key+'"]');
            panel.hidden=el(key).value!=='Yes';
            el(key+'_details').disabled=panel.hidden;
        }
    }
    function selectedSession(){return sessions.find(s=>String(s.id)===el('session_id').value);}
    function updateTuition() {
        const s=selectedSession();
        const fee=configuredFee(branch,el('program').value);
        const note=form.querySelector('[data-schedule-note]');
        el('tuition').readOnly=false;
        el('tuition').value='';
        if(!s) {
            note.textContent='';
            if(fee!==''){el('tuition').value=fee;el('tuition').readOnly=true;}
            return;
        }
        const free=availableSeats(availability.get(Number(s.id)));
        note.textContent=free===null?'Capacity unavailable. Contact head office.':free+' available seat'+(free===1?'':'s')+'. Final availability is checked when saving.';
        if(isStandardSession(s)&&fee!==''){
            el('tuition').value=fee;
            el('tuition').readOnly=true;
        }else if(isStandardSession(s)){
            note.textContent+=' Standard tuition is not configured. Contact head office before saving.';
        } else note.textContent+=' Enter the agreed tuition for this partial schedule.';
    }
    function updateSessions() {
        const program=el('program').value;
        const list=program?sessions.filter(s=>sessionProgram(s,availability.get(Number(s.id)))===program):[];
        el('session_id').innerHTML=opt('',!program?'Choose program first':list.length?'Select session…':'No sessions configured for this program')+list.map(s=>{
            const free=availableSeats(availability.get(Number(s.id)));
            return '<option value="'+escape(s.id)+'"'+(free>0?'':' disabled')+'>'+escape(dayLabel(s)+' · '+(free===null?'Capacity unavailable':free>0?free+' open':'Full'))+'</option>';
        }).join('');
        updateTuition();
    }
    el('program').addEventListener('change',updateSessions);
    el('session_id').addEventListener('change',updateTuition);
    form.querySelector('[data-add-pickup]').addEventListener('click',()=>{
        const key='other_'+(++otherIndex);
        const div=document.createElement('div');
        div.className='en-other en-grid';
        div.dataset.otherPickup=key;
        div.innerHTML=person(key,'Authorized person')+'<button type="button" class="en-button secondary" data-remove>Remove</button>';
        div.querySelector('[data-remove]').onclick=()=>{div.remove();clearReview();};
        form.querySelector('[data-other-list]').append(div);
        clearReview();
    });
    form.addEventListener('change',()=>{if(!saving&&!uncertain){synchronizeOptional();clearReview();}});
    form.addEventListener('input',()=>{if(!saving&&!uncertain)clearReview();});
    function clearReview(){if(!saving&&!uncertain){request=null;review.replaceChildren();message('');}}
    function fields(){
        const v=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,String(value).trim()]));
        delete v.parent_id;delete v.session_id;
        for(const key of ['email','address','second_parent_name','second_parent_relationship','second_parent_phone','second_parent_email','second_parent_address','emergency_2_name','emergency_2_relationship','emergency_2_phone','gender','nationality','home_address'])v[key]??='';
        v.home_address||=v.address;
        return v;
    }
    function setDisabled(disabled) {
        for(const item of form.querySelectorAll('input,select,textarea,button')) {
            if(disabled){if(!item.disabled){item.disabled=true;item.dataset.enDisabled='1';}}
            else if(item.dataset.enDisabled){item.disabled=false;delete item.dataset.enDisabled;}
        }
        if(!disabled)synchronizeOptional();
        const back=document.getElementById('teacherHomeBack');
        if(back)back.disabled=disabled&&saving;
    }
    form.addEventListener('submit',event=>{
        event.preventDefault();
        if(saving||uncertain)return;
        updateBillingDates();
        if(!form.reportValidity())return;
        const v=fields(),s=selectedSession();
        const a=s&&availability.get(Number(s.id));
        if(!s||sessionProgram(s,a)!==v.program||!(availableSeats(a)>0))return message('Choose an available session.',true);
        if(phone(v.phone).length<7)return message('Enter a valid parent phone number.',true);
        if(v.date_of_birth>today||v.date_of_birth>v.start_date||!v.start_date||v.billing_cycle_start!==v.start_date||!v.next_bill_date||v.next_bill_date!==nextBillingDate(v.start_date))return message('Check the birth, attendance and billing dates.',true);
        if(!people.some(([key])=>v['pickup_'+key]==='on')&&!form.querySelector('[data-other-pickup]'))return message('Select at least one authorized pickup person.',true);
        if(isStandardSession(s)&&(!el('tuition').readOnly||!v.tuition||v.tuition!==configuredFee(branch,v.program)))return message('Standard tuition must be configured by head office.',true);
        request={request_key:crypto.randomUUID(),franchise_id:Number(branch.id),session_id:Number(s.id),parent_id:Number(el('parent_id').value),journey_id:0,event_id:0,form:v,schedule:[s.start_time_slot,s.end_time_slot,s.scheduled_days.slice().sort().join(','),s.display].join('|')};
        review.innerHTML='<section class="en-review"><h3>Review enrollment</h3><p><strong>Child:</strong> '+escape(v.child_name)+'</p><p><strong>Parent:</strong> '+escape(v.parent_name)+' · '+escape(v.phone)+'</p><p><strong>Branch:</strong> '+escape(branch.branch_name||branch.name)+'</p><p><strong>Schedule:</strong> '+escape(dayLabel(s))+' · '+escape(programLabel(v.program))+'</p><p><strong>Starts:</strong> '+escape(v.start_date)+' · <strong>Tuition:</strong> ₱'+escape(v.tuition)+'</p><p><strong>Billing:</strong> '+escape(v.billing_cycle_start)+' → '+escape(v.next_bill_date)+'</p><div class="en-actions"><button type="button" class="en-button secondary" data-edit>Return to form</button><button type="button" class="en-button" data-save>Save enrollment</button></div><p class="en-status" role="status" data-save-status></p></section>';
        review.querySelector('[data-edit]').onclick=()=>{clearReview();form.scrollIntoView({block:'start'});};
        review.querySelector('[data-save]').onclick=save;
        review.scrollIntoView({block:'nearest'});
    });
    async function save(){
        if(!request||saving)return;
        const submit=review.querySelector('[data-save]'),note=review.querySelector('[data-save-status]');
        saving=true;setDisabled(true);note.textContent='Saving enrollment…';
        try{
            const authToken=localStorage.getItem('authToken');
            if(!authToken){requireTeacherLogin();return;}
            const response=await fetch(SAVE_URL,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+authToken},body:JSON.stringify(request)});
            const result=await response.json().catch(()=>null);
            if(response.status===401){localStorage.removeItem('authToken');requireTeacherLogin();return;}
            if(!response.ok){
                if(response.status===400||response.status===403||response.status===422){
                    saving=false;uncertain=false;setDisabled(false);note.textContent=result?.message||'Check the enrollment details and try again.';return;
                }
                throw new Error('Save not confirmed.');
            }
            if(result?.success!==true||result.request_key!==request.request_key||Number(result.franchise_id)!==Number(branch.id)||!(result.student_id>0&&result.parent_id>0))throw new Error('Save not confirmed.');
            if(!container.isConnected)return;
            saving=false;
            const back=document.getElementById('teacherHomeBack');if(back)back.disabled=false;
            container.innerHTML='<style>'+styles+'</style><section class="en-review" role="status"><h3>Enrollment saved</h3><p>'+escape(request.form.child_name)+' is enrolled at '+escape(branch.branch_name||branch.name)+'.</p><p>Student #'+escape(result.student_id)+' · Parent #'+escape(result.parent_id)+'</p><button class="en-button" type="button" data-done>Return to NestGuide</button></section>';
            container.querySelector('[data-done]').onclick=()=>window.location.reload();
        }catch(error){
            if(!container.isConnected)return;
            saving=false;uncertain=true;
            const back=document.getElementById('teacherHomeBack');if(back)back.disabled=false;
            submit.disabled=false;submit.textContent='Retry same enrollment';
            note.textContent='Save not confirmed. Retry this same enrollment to avoid duplicate records, or ask head office to verify it before starting over.';
        }
    }
    synchronizeOptional();
    updateSessions();
    updateBillingDates();
    if(!sessions.some(s=>['regular','special_needs'].includes(sessionProgram(s,availability.get(Number(s.id))))&&availableSeats(availability.get(Number(s.id)))>0))message('No available enrollment schedules. Contact head office to check capacity and session configuration.',true);
}
