
import{requireTeacherLogin}from'./ta_api.js';
import{setRelevantSession}from'./ta_state.js';
import{getRelevantSession}from'./ta_startup_helpers.js';
import{loadTeacherContext,loadTeacherState,loadRelevantSessionAttendance,loadAttendanceCompletions,loadLocationStudents}from'./ta_startup_load.js';
import{renderTeacherHeader}from'./ta_teacher_header.js';
import{renderTeacherHome}from'./ta_teacherapp_home.js?v=20261101-fixed-popup';

import{startAnalyticsSession,setAnalyticsContext,trackAnalyticsEvent,markAnalyticsReady}from'./ta_analytics.js?v=20261222-usage';

const teacherStatus=document.getElementById('teacherStatus');

export async function startTeacherAppSimple(){
if(!requireTeacherLogin())return;
void startAnalyticsSession().catch(()=>{});
try{
teacherStatus.textContent="Loading today's context...";
const context=await loadTeacherContext();
renderTeacherHeader(context);
teacherStatus.textContent='Loading teacher information...';
const teacherState=await loadTeacherState(context);
const relevantSession=getRelevantSession(teacherState);
setRelevantSession(relevantSession);
setAnalyticsContext({teacher_state:teacherState?.teacher_state,relevant_session_id:relevantSession?.id,today_day_name:context?.today_day_name,current_time:context?.current_time});
await loadRelevantSessionAttendance(relevantSession);
teacherStatus.textContent='Checking attendance...';
await loadAttendanceCompletions();
teacherStatus.textContent='Loading students...';
await loadLocationStudents();
teacherStatus.textContent='';
renderTeacherHome();
markAnalyticsReady();
}catch(error){
console.error('Teacher app startup failed:',error);
trackAnalyticsEvent('startup_failed');
teacherStatus.textContent=error instanceof Error?error.message:'Unable to load Teacher App.';
}
}
