
import{setActiveWorkspace}from'./ta_ui.js';
import{getState}from'./ta_state.js';
import{apiRequest,requireTeacherLogin}from'./ta_api.js';
import{API_URLS}from'./ta_config.js';
import{getTodayDate}from'./ta_startup_helpers.js';
import{renderAttendanceModule}from'./ta_attendance.js';
import{renderMediaModule}from'./ta_media.js';
import{getMediaSession,clearSelectedMediaSession,clearSavedMedia,clearMediaSaveProgress,setAvailableSessions}from'./ta_media_session.js';
import{renderMomentsModule}from'./ta_moments.js';
import{renderReceiptUploadModule}from'./ta_receipt_upload.js';
import{renderTeacherResourcesModule}from'./ta_teacher_resources.js';
import{renderTeacherInformationModule}from'./ta_teacher_information.js';
import{renderEnrollmentModule}from'./ta_enrollment.js?v=20261230-heading-alignment';
import{renderFamilyMessagesModule,getMessagingSummary}from'./ta_family_messages.js?v=20261230-communications';

const tasks=[
{id:'attendance',icon:'📋',title:'Attendance',subtitle:'Record class experiences and attendance.',renderer:renderAttendanceModule},
{id:'media',icon:'📷',title:'Capture Media',subtitle:'Photos, videos, and artwork.',renderer:renderMediaModule},
{id:'moments',icon:'✨',title:'Moments',subtitle:'Save a moment about a child.',renderer:renderMomentsModule},
{id:'receipt_upload',icon:'🧾',title:'Receipt Upload',subtitle:'Capture and save a receipt.',renderer:renderReceiptUploadModule},
{id:'enrollment',icon:'📝',title:'Enrollment',subtitle:'Enroll a new student.',renderer:renderEnrollmentModule},
{id:'messages',icon:'💬',title:'Messaging',subtitle:'Messages, free trials and visits.',renderer:renderFamilyMessagesModule},
{id:'teacher_resources',icon:'📂',title:'Teacher Resources',subtitle:'Sessions, worksheets, and forms.',renderer:renderTeacherResourcesModule},
{id:'teacher_information',icon:'👩‍🏫',title:'Teacher Information',subtitle:'View teacher information.',renderer:renderTeacherInformationModule}
];

export function renderTeacherHome(){
const stage=document.getElementById('teacherStage');
if(!stage)return;
// The home menu must remain scrollable as task cards are added.
stage.style.overflowY='auto';
stage.scrollTop=0;
setActiveWorkspace('teacherStage');
stage.innerHTML=`
<section class="teacher-home">
<div style="display:flex;justify-content:flex-end"><button type="button" class="teacher-home-back" id="teacherHomeLogout" style="margin:0 0 6px;font-size:.85rem">Log out</button></div>
<div class="teacher-home-intro">
<h1>What would you like to do?</h1>
<p>Choose a task below.</p>
</div>
<div class="teacher-home-grid">
${getState().context?.training_mode===true?buildTaskButton({id:'training_time',icon:'🕒',title:'Set Current Date &amp; Time',subtitle:'Training Mode · '+getTodayDate()+' · '+getState().context.current_time}):''}
${tasks.map(buildTaskButton).join('')}
</div>
</section>`;
stage.querySelector('#teacherHomeLogout').addEventListener('click',()=>{
localStorage.removeItem('authToken');
requireTeacherLogin();
});
stage.querySelectorAll('[data-teacher-task]:not([disabled])').forEach(button=>{
button.addEventListener('click',()=>openTask(button.dataset.teacherTask));
});
const messagingStatus=stage.querySelector('[data-messaging-status]');
if(messagingStatus)getMessagingSummary().then(({pendingCount})=>{
if(!messagingStatus.isConnected)return;
messagingStatus.textContent=pendingCount+' pending trial/visit'+(pendingCount===1?'':'s');
messagingStatus.hidden=pendingCount===0;
}).catch(()=>{/* Leave the badge hidden when the count cannot be verified. */});
}

function buildTaskButton(task){
const status=task.id==='attendance'?getAttendanceStatus():'';
const comingSoon=task.comingSoon===true;
return`
<button type="button" class="teacher-home-task${comingSoon?' is-coming-soon':''}" data-teacher-task="${task.id}" ${comingSoon?'disabled aria-disabled="true"':''}>
${comingSoon?'<span class="teacher-home-coming-soon">Coming Soon</span>':''}
<span class="teacher-home-task-icon">${task.icon}</span>
<span class="teacher-home-task-title">${task.title}</span>
<span class="teacher-home-task-subtitle">${task.subtitle}</span>
${status?`<span class="teacher-home-task-status">${status}</span>`:''}
${task.id==='messages'?'<span class="teacher-home-task-status" data-messaging-status hidden></span>':''}
</button>`;
}

async function openTask(taskId){
if(taskId==='training_time'){renderTrainingTime();return;}
const task=tasks.find(item=>item.id===taskId);
const stage=document.getElementById('teacherStage');
if(!task||!stage||task.comingSoon)return;
// The legacy stage stylesheet clips overflow. Enrollment and messaging need scroll.
if(taskId==='enrollment'||taskId==='messages')stage.style.overflowY='auto';
else stage.style.removeProperty('overflow-y');
stage.scrollTop=0;
stage.innerHTML=`
<section class="teacher-home-module">
<button type="button" class="teacher-home-back" id="teacherHomeBack">← Back</button>
<div id="teacherHomeWorkspace"></div>
</section>`;
document.getElementById('teacherHomeBack')?.addEventListener('click',async()=>{
if(taskId==='media'&&!(await leaveMediaTask()))return;
renderTeacherHome();
});
setActiveWorkspace('teacherHomeWorkspace');
try{
await Promise.resolve(task.renderer(getState()));
}catch(error){
console.error('Teacher task failed:',error);
const workspace=document.getElementById('teacherHomeWorkspace');
if(workspace)workspace.textContent=error instanceof Error?error.message:'Unable to open task.';
}
}

async function leaveMediaTask(){
const session=getMediaSession();
// Do not navigate while an upload or asynchronous class load is still running.
if(session.isSaving||session.saveProgress.visible){
await showMediaExitPopup({title:'Saving media',message:'Please wait until the media save finishes.'});
return false;
}
if(session.isLoadingSessions||session.isLoadingTask){
await showMediaExitPopup({title:'Loading class information',message:'Please wait until the class information finishes loading.'});
return false;
}
if(session.items.length&&!session.items.every(item=>item.saveStatus==='saved')){
if(!await showMediaExitPopup({title:'Leave Capture Media?',message:'Unsaved media selections will be discarded. Your original files will not be deleted.',confirmLabel:'Leave'}))return false;
}
clearSavedMedia();
clearSelectedMediaSession();
clearMediaSaveProgress();
setAvailableSessions([]);
session.sessionLoadError=null;
session.saveError=null;
return true;
}

// Reuse the media editor's glass panel and teal/white action buttons.
function showMediaExitPopup({title,message,confirmLabel}){
return new Promise(resolve=>{
const dialog=document.createElement('dialog');
dialog.className='teacher-media-overlay';
dialog.setAttribute('aria-labelledby','media-exit-title');
dialog.setAttribute('aria-describedby','media-exit-message');
dialog.style.cssText='margin:0;width:auto;height:auto;max-width:none;max-height:none;border:0;box-sizing:border-box;color:inherit';
const panel=document.createElement('section');
panel.className='teacher-media-editor-panel';
panel.style.cssText='width:min(440px,100%);box-sizing:border-box;padding:18px;gap:14px';
const heading=document.createElement('div');
heading.className='teacher-media-editor-heading';
const titleElement=document.createElement('strong');
titleElement.id='media-exit-title';
titleElement.style.fontSize='1rem';
titleElement.textContent=title;
heading.appendChild(titleElement);
const description=document.createElement('p');
description.id='media-exit-message';
description.style.cssText='margin:0;font-size:.9rem;line-height:1.5;color:#334155';
description.textContent=message;
const actions=document.createElement('div');
actions.className='teacher-media-editor-actions';
function action(label,className,value){
const button=document.createElement('button');
button.type='button';
button.className=className;
button.style.fontSize='.85rem';
button.textContent=label;
button.addEventListener('click',()=>dialog.close(value));
actions.appendChild(button);
return button;
}
const first=confirmLabel?action('Cancel','teacher-media-editor-cancel','cancel'):action('OK','teacher-media-editor-done','cancel');
first.autofocus=true;
if(confirmLabel)action(confirmLabel,'teacher-media-editor-done','leave');
panel.append(heading,description,actions);
dialog.appendChild(panel);
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close('cancel');});
dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close('cancel');});
dialog.addEventListener('close',()=>{
const shouldLeave=dialog.returnValue==='leave';
dialog.remove();
resolve(shouldLeave);
},{once:true});
document.body.appendChild(dialog);
dialog.showModal();
});
}

function getAttendanceStatus(){
const state=getState();
const completions=Array.isArray(state.sessionAttendanceCompletions)?state.sessionAttendanceCompletions:[];
const relevant=state.relevantSession;
if(!relevant?.id)return'';
const today=state.context?.training_mode===true?getTodayDate():new Date().toISOString().slice(0,10);
const complete=completions.some(record=>String(record?.session_id)===String(relevant.id)&&record?.attendance_date===today);
return complete?'Completed':'';
}

function renderTrainingTime(){
const context=getState().context;
const stage=document.getElementById('teacherStage');
if(!stage||context?.training_mode!==true)return;
const current=/^([01]\d|2[0-3]):[0-5]\d$/.test(context.current_time)?context.current_time:'';
const currentDate=getTodayDate();
stage.innerHTML=`<section class="teacher-home-module">
<button type="button" class="teacher-home-back" id="teacherHomeBack">← Back</button>
<form class="teacher-home-task" id="trainingTimeForm" style="cursor:default;max-width:360px;margin:0 auto;gap:14px;padding:24px">
<span class="teacher-home-task-icon">🕒</span>
<span class="teacher-home-task-title">Set Current Date &amp; Time</span>
<span class="teacher-home-task-subtitle">Training Mode · ${currentDate} · ${current}</span>
<label for="trainingDateInput">Simulated date</label>
<input type="date" id="trainingDateInput" value="${currentDate}" required style="font:inherit;padding:10px;border:1px solid #cbd5e1;border-radius:12px;background:white;color:#334155">
<label for="trainingTimeInput">Simulated time</label>
<input type="time" id="trainingTimeInput" value="${current}" required style="font:inherit;padding:10px;border:1px solid #cbd5e1;border-radius:12px;background:white;color:#334155">
<button type="submit" class="teacher-home-back" style="margin:0">Apply Date &amp; Time</button>
<span id="trainingTimeStatus" class="teacher-home-task-subtitle" role="status">NestGuide will reload using this date and time.</span>
</form></section>`;
document.getElementById('teacherHomeBack').addEventListener('click',renderTeacherHome);
const form=document.getElementById('trainingTimeForm');
form.addEventListener('submit',async event=>{
event.preventDefault();
const date=document.getElementById('trainingDateInput').value;
const time=document.getElementById('trainingTimeInput').value;
const timestamp=Date.parse(date+'T'+time+':00+08:00');
const status=document.getElementById('trainingTimeStatus');
const submit=form.querySelector('button[type="submit"]');
if(!date||!time||!Number.isFinite(timestamp)){status.textContent='Enter a valid date and time.';return;}
submit.disabled=true;
status.textContent='Setting training date and time…';
try{
await apiRequest(API_URLS.setTrainingTime,{method:'POST',body:{training_datetime:timestamp}});
window.location.reload();
}catch(error){status.textContent=error.message||'Unable to set training date and time.';submit.disabled=false;}
});
}
