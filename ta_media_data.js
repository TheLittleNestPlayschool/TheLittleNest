
const MEDIA_SESSION_API=
'https://x58r-xped-p4y6.n7e.xano.io/api:EpDLPKN0/ta_get_session';

import{API_URLS}from'./ta_config.js';

const MEDIA_TASK_API=
'https://x58r-xped-p4y6.n7e.xano.io/api:EpDLPKN0/ta_get_media_task';

const MEDIA_PREPARE_UPLOAD_API=
'https://x58r-xped-p4y6.n7e.xano.io/api:EpDLPKN0/ta_prepare_media_upload';

const MEDIA_SAVE_API=
'https://x58r-xped-p4y6.n7e.xano.io/api:EpDLPKN0/ta_save_media';

export async function loadMediaSessions(
state
){
const response=
await fetch(
MEDIA_SESSION_API,
{
method:'GET',
headers:
buildRequestHeaders(
state
)
}
);

const responseData=
await readResponseData(
response
);

if(!response.ok){
throw new Error(
getApiErrorMessage(
responseData,
'Unable to load sessions.'
)
);
}

return{
sessions:
Array.isArray(
responseData?.sessions
)
?responseData.sessions
:[]
};
}

export async function loadMediaTaskData(
sessionId,
state,
sessionDate=null
){
const url=
new URL(
MEDIA_TASK_API
);

url.searchParams.set(
'session_id',
sessionId
);

const response=
await fetch(
url.toString(),
{
method:'GET',
headers:
buildRequestHeaders(
state
)
}
);

const responseData=
await readResponseData(
response
);

if(!response.ok){
throw new Error(
getApiErrorMessage(
responseData,
'Unable to load media task.'
)
);
}

const task={
user:
responseData?.user||
null,

studentsBySession:
Array.isArray(
responseData?.students_by_session
)
?responseData.students_by_session
:[],

studentsByLocation:
Array.isArray(
responseData?.students_by_location
)
?responseData.students_by_location
:(
Array.isArray(
responseData?.student_by_location
)
?responseData.student_by_location
:[]
)
};

if(!sessionDate)return task;
const attendanceUrl=new URL(API_URLS.getSessionAttendance);
attendanceUrl.searchParams.set('session_id',String(sessionId));
attendanceUrl.searchParams.set('session_date',sessionDate);
const attendanceResponse=await fetch(attendanceUrl.toString(),{
method:'GET',headers:buildRequestHeaders(state)
});
const attendance=await readResponseData(attendanceResponse);
if(!attendanceResponse.ok)throw new Error(getApiErrorMessage(attendance,'Unable to load attendance for this class date.'));
if(!Array.isArray(attendance?.expected_students)||!Array.isArray(attendance?.attendance_records)){
throw new Error('The session roster response is incomplete.');
}
task.studentsBySession=buildDatedRoster(attendance,task.studentsByLocation);
return task;
}

/* Attendance overrides the current enrollment roster when recorded. */
export function buildDatedRoster(attendance,locationStudents=[]){
const expected=attendance.expected_students;
const records=attendance.attendance_records;
const byId=new Map();
for(const student of [...locationStudents,...expected]){
const id=Number(student?.id);
if(id>0)byId.set(id,{...byId.get(id),...student});
}
const ids=records.length
?records.filter(record=>String(record?.attendance_status||record?.status||'').trim().toLowerCase()==='present').map(record=>Number(record.student_id||record.student?.id))
:expected.map(student=>Number(student.id));
return [...new Set(ids.filter(id=>id>0))].map(id=>{
const student=byId.get(id)||records.find(record=>Number(record.student_id||record.student?.id)===id)?.student||{id,name:`Student ${id}`};
// Current activity status must not hide a child who attended a past class.
const {is_active,...rosterStudent}=student;
return {...rosterStudent,id};
}).sort((a,b)=>String(a.name||a.first_name||'').localeCompare(String(b.name||b.first_name||'')));
}

/*  Prepare Media Upload Batch */

export async function prepareMediaUpload(
manifest,
state
){
const mediaItems=
buildPrepareMediaItems(
manifest
);

if(!mediaItems.length){
throw new Error(
'No media items are available to prepare.'
);
}

const response=
await fetch(
MEDIA_PREPARE_UPLOAD_API,
{
method:'POST',

headers:{
...buildRequestHeaders(
state
),
'Content-Type':
'application/json'
},

body:
JSON.stringify({
media_items:
mediaItems
})
}
);

const responseData=
await readResponseData(
response
);

if(!response.ok){
throw new Error(
getApiErrorMessage(
responseData,
'Unable to prepare media upload.'
)
);
}

return{
uploadTargets:
Array.isArray(
responseData?.upload_targets
)
?responseData.upload_targets
:[],

mediaRecords:
Array.isArray(
responseData?.media_records
)
?responseData.media_records
:[]
};
}

/*  Save Media Records Batch */

export async function saveMediaRecords(
mediaRecords,
state
){
if(
!Array.isArray(
mediaRecords
)||
!mediaRecords.length
){
throw new Error(
'No media records are available to save.'
);
}

const response=
await fetch(
MEDIA_SAVE_API,
{
method:'POST',

headers:{
...buildRequestHeaders(
state
),
'Content-Type':
'application/json'
},

body:
JSON.stringify({
media_records:
mediaRecords
})
}
);

const responseData=
await readResponseData(
response
);

if(!response.ok){
throw new Error(
getApiErrorMessage(
responseData,
'Unable to save media records.'
)
);
}

return responseData;
}

/*  Prepare Payload */

function buildPrepareMediaItems(
manifest
){
if(
!Array.isArray(
manifest
)
){
return[];
}

return manifest.map(
item=>{
const mediaGroupId=
item.clientMediaId||
item.id||
'';

return{
session_id:
item.sessionId,

session_date:
item.sessionDate,

student_ids:
Array.isArray(
item.studentIds
)
?item.studentIds
:[],

file_name:
createStoredFileName(
item.file,
mediaGroupId
),

content_type:
item.file?.type||
'',

media_type:
item.mediaType||
'',

media_kind:
item.mediaKind||
'',

media_group_id:
mediaGroupId,

file_size:
Number(
item.file?.size||
0
)
};
}
);
}

/*  Stored File Name */

function createStoredFileName(
file,
mediaGroupId
){
const extension=
getFileExtension(
file?.name
);

const normalizedMediaGroupId=
String(
mediaGroupId||
''
)
.trim()
.replace(
/[^a-zA-Z0-9_-]/g,
'_'
);

const baseName=
`media_${normalizedMediaGroupId}`;

return extension
?`${baseName}.${extension}`
:baseName;
}

function getFileExtension(
fileName
){
const normalizedFileName=
String(
fileName||
''
);

const lastDotIndex=
normalizedFileName.lastIndexOf(
'.'
);

if(
lastDotIndex===-1||
lastDotIndex===
normalizedFileName.length-1
){
return'';
}

return normalizedFileName
.slice(
lastDotIndex+1
)
.toLowerCase();
}

/*  Request Headers */

function buildRequestHeaders(
state
){
const headers={
Accept:
'application/json'
};

const authToken=
getAuthToken(
state
);

if(authToken){
headers.Authorization=
`Bearer ${authToken}`;
}

return headers;
}

function getAuthToken(
state
){
return(
state?.authToken||
state?.auth_token||
state?.context?.authToken||
state?.context?.auth_token||
window.localStorage.getItem(
'authToken'
)||
window.localStorage.getItem(
'auth_token'
)||
''
);
}

/*  Response Helpers */

async function readResponseData(
response
){
const responseText=
await response.text();

if(!responseText){
return null;
}

try{
return JSON.parse(
responseText
);

}catch(error){
return{
message:
responseText
};
}
}

function getApiErrorMessage(
responseData,
fallbackMessage
){
return(
responseData?.message||
responseData?.error||
fallbackMessage
);
}
