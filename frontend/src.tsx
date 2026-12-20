import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard, Plane, CalendarClock, ClipboardCheck, FlaskConical, FileText, Settings, ChevronRight, Upload, ShieldCheck, AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, UserRound, ScanLine, Package, TrendingUp} from 'lucide-react';
import './style.css';
import FleetPage from './FleetPage';
import MaintenancePlans from './MaintenancePlans';
import PartsManagement from './PartsManagement';
import ImpactSavings from './ImpactSavings';
import FlightDeskAgent from './FlightDeskAgent';
import {apiUrl} from './api';

type Item = Record<string, any>;
const roleLabel=(role:string)=>role==='admin'?'Shop Incharge':role==='technician'?'Technician':role==='qa'?'QA inspector':role;
const tabs=[['Dashboard',LayoutDashboard],['Aircraft',Plane],['Maintenance plans',CalendarClock],['Inspections',ClipboardCheck],['AI Analysis',FlaskConical],['Reports',FileText],['Parts Management',Package],['Impact & ROI',TrendingUp],['Users & Settings',Settings]] as const;
export function App(){
 const [users,setUsers]=useState<Item[]>([]),[token,setToken]=useState(localStorage.getItem('token')||''),[actor,setActor]=useState<Item|null>(null),[tab,setTab]=useState('Dashboard');
 const [aircraft,setAircraft]=useState<Item[]>([]),[schedules,setSchedules]=useState<Item[]>([]),[jobs,setJobs]=useState<Item[]>([]),[parts,setParts]=useState<Item[]>([]),[analyses,setAnalyses]=useState<Item[]>([]),[dashboard,setDashboard]=useState<Item>({}),[selected,setSelected]=useState<Item|null>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 async function call(path:string,options:RequestInit={}){const response=await fetch(apiUrl(path),{...options,headers:{'x-token':token,...(options.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(options.headers||{})}});if(!response.ok){let error=await response.json().catch(()=>({detail:response.statusText}));throw new Error(typeof error.detail==='string'?error.detail:JSON.stringify(error.detail))}return response.json()}
 async function refresh(){try{const restricted=['technician','qa'].includes(actor?.role||'');const [a,s,j,d,p]=await Promise.all([restricted?Promise.resolve([]):call('/aircraft'),restricted?Promise.resolve([]):call('/schedules'),call('/jobs'),call('/dashboard'),actor?.role==='qa'?Promise.resolve([]):call('/parts')]);setAircraft(a);setSchedules(s);setJobs(j);setParts(p);setDashboard(d);if(selected){setSelected(await call('/jobs/'+selected.id))}}catch(e){setNotice(String(e))}}
 useEffect(()=>{if(!token)return;call('/me').then(setActor).catch(()=>{localStorage.removeItem('token');setToken('');setActor(null)})},[token]);
 useEffect(()=>{if(actor){refresh();if(actor.role==='admin')call('/users').then(setUsers).catch(()=>{});else if(actor.role==='qa')call('/technicians').then(setUsers).catch(error=>setNotice(String(error)))}},[actor?.id]);
 useEffect(()=>{if(actor&&tab==='AI Analysis')call('/analyses').then(setAnalyses).catch(error=>setNotice(String(error)))},[actor?.id,tab]);
 async function action(fn:()=>Promise<any>,onError?:(error:unknown)=>void){setBusy(true);try{const result=await fn();setNotice(typeof result==='string'?result:'Saved successfully');await refresh()}catch(e){if(onError)onError(e);else setNotice(String(e))}finally{setBusy(false)}}
 async function openJob(id:number){setSelected(await call('/jobs/'+id));setTab('Inspections')}
 function formSubmit(e:React.FormEvent<HTMLFormElement>,fn:(v:Item)=>Promise<any>){e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form).entries());action(async()=>{await fn(data);form.reset()})}
 const badge=(status:string)=>{const label=status==='Submitted to Administrator'?'Returned to Shop Incharge':status;return <span className={'badge '+(status==='Approved'?'green':status==='Due'||status==='Rejected'?'red':status==='Assigned to technician'?'blue':'amber')}>{label}</span>};
 const visibleTabs=['technician','qa'].includes(actor?.role||'')?tabs.filter(([name])=>['Dashboard','Inspections','AI Analysis','Reports','Parts Management'].includes(name)):tabs;
 if(!actor)return <LoginForm notice={notice} onSignedIn={(session)=>{
   localStorage.setItem('token',session.token);
   setToken(session.token);
   setActor(session.user);
   setTab('Dashboard');
   setSelected(null);
   setNotice('');
 }}/>;
 return <div className="shell"><aside className="sidebar"><div className="brand"><div className="brandmark">F</div><div><strong>Flight Desk</strong><small>AIRCRAFT INSPECTION</small></div></div><div className="workspace">DEMONSTRATION WORKSPACE</div><nav>{visibleTabs.map(([name,Icon])=><button key={name} className={tab===name?'active':''} onClick={()=>{setTab(name);setSelected(null)}}><Icon size={18}/>{name}</button>)}</nav><div className="sidebottom"><div className="demo">DEMO DATA<br/><span>Not approved for maintenance use</span></div></div></aside><main><header><div className="breadcrumb">Workspace <ChevronRight size={14}/> {tab}</div><div className="headerRight"><span className="live">● Local demo</span><details className="profile"><summary className="avatar" aria-label="Open profile">{actor.name.split(' ').map((part:string)=>part[0]).join('')}</summary><div className="profilePanel"><strong>{actor.name}</strong><small>{roleLabel(actor.role)}</small><button onClick={()=>{localStorage.removeItem('token');setToken('');setActor(null)}}>Sign out</button></div></details></div></header><section className="content">{notice&&<div className="notice" onClick={()=>setNotice('')}>{notice} ×</div>}
 {tab==='Dashboard'&&<><div className="heading"><div><div className="eyebrow">OPERATIONS OVERVIEW</div><h1>Inspection dashboard</h1><p>{actor.role==='admin'?'Scheduled work and quality review across your fleet.':actor.role==='qa'?'Inspections awaiting your review and decisions you have completed.':'Inspections assigned to you and their current status.'}</p></div><button className="primary" onClick={()=>setTab('Inspections')}>View inspections <ChevronRight size={16}/></button></div><div className="stats">{['technician','qa'].includes(actor.role)?<><Metric label={actor.role==='qa'?'QA queue':'Assigned / in progress'} value={actor.role==='qa'?dashboard.awaiting_qa||0:dashboard.in_progress||0} icon={<ClipboardCheck/>}/><Metric label={actor.role==='qa'?'Reviewed by you':'Awaiting QA'} value={actor.role==='qa'?dashboard.qa_reviewed||0:dashboard.awaiting_qa||0} icon={<ShieldCheck/>}/><Metric label={actor.role==='qa'?'Approved by you':'Completed'} value={actor.role==='qa'?jobs.filter(j=>j.status==='Approved').length:dashboard.completed||0} icon={<FileText/>}/><Metric label="Flagged observations" value={dashboard.flagged_findings||0} icon={<AlertCircle/>}/></>:<><Metric label="Aircraft" value={dashboard.aircraft||0} icon={<Plane/>}/><Metric label="Due soon" value={dashboard.due_soon||0} icon={<CalendarClock/>}/><Metric label="Overdue" value={dashboard.overdue||0} icon={<AlertCircle/>}/><Metric label="In progress" value={dashboard.in_progress||0} icon={<ClipboardCheck/>}/><Metric label="Defects flagged" value={dashboard.flagged_findings||0} icon={<AlertCircle/>}/><Metric label="Awaiting QA" value={jobs.filter(j=>j.status==='Submitted for QA').length} icon={<ShieldCheck/>}/><Metric label="Completed" value={jobs.filter(j=>j.status==='Approved').length} icon={<FileText/>}/></>}</div><div className={['technician','qa'].includes(actor.role)?'card':'grid2'}><div className="card"><h2>{actor.role==='qa'?'Your QA inspections':actor.role==='technician'?'Your assigned inspections':'Recent inspections'}</h2><JobTable jobs={jobs.slice(0,6)} open={openJob} badge={badge}/></div>{!['technician','qa'].includes(actor.role)&&<div className="card"><h2>Maintenance outlook</h2>{(dashboard.upcoming||[]).map((x:Item,i:number)=><div className="row" key={i}><div><b>{x.aircraft}</b><small>{x.schedule}</small></div><span>{x.status+' · '+(x.hours_remaining===null?(x.days_remaining===null?'Calendar based':x.days_remaining+' days remaining'):x.hours_remaining+' h remaining')}</span></div>)}</div>}</div></>}
 {tab==='Aircraft'&&<FleetPage aircraft={aircraft} schedules={schedules} actor={actor} call={call} action={action}/>}
 {tab==='Maintenance plans'&&<MaintenancePlans schedules={schedules} call={call} action={action} isAdmin={actor?.role==='admin'}/>}
 {tab==='Inspections'&&<><div className="heading"><div><div className="eyebrow">WORK ORDERS</div><h1>{selected?'Inspection #'+selected.id:'Inspections'}</h1><p>{selected?selected.aircraft.registration+' · '+selected.schedule.name:actor.role==='qa'?'Review inspections awaiting QA or decisions you have completed.':actor.role==='technician'?'Work assigned to you.':'Open scheduled work and record evidence.'}</p></div>{selected&&<button onClick={()=>setSelected(null)}>All inspections</button>}</div>{!selected?<div className="card"><JobTable jobs={jobs} open={openJob} badge={badge}/></div>:<><div className="card summary"><div><small>STATUS</small>{badge(selected.status)}</div><div><small>FLIGHT HOURS</small><b>{selected.hours_at_open} h</b></div><div><small>TASK LIST</small><b>Revision {selected.checklist.version}</b></div><div><small>DUE</small><b>{selected.due_hours?selected.due_hours+' h':selected.due_date}</b></div></div>{selected.reviews?.length>0&&<div className="card qaHistory"><h2>QA decision history</h2><div className="qaHistoryList">{selected.reviews.map((review:Item,index:number)=><article className="qaHistoryItem" key={index}><div className="qaHistoryHeading"><b>{review.decision}</b><span>{review.reviewer_name||'QA reviewer'} · {formatDate(review.created_at)}</span></div>{review.comments&&<div className="qaHistoryComment"><strong>QA comments</strong><p>{review.comments}</p></div>}</article>)}</div></div>}{selected.verification?.missing.length>0&&['Due','Assigned to technician','In Progress','Needs Reinspection'].includes(selected.status)&&<div className="card"><h2>Still needed before QA</h2><ul>{selected.verification.missing.map((item:string)=><li key={item}>{item}</li>)}</ul></div>}{actor?.role==='admin'&&<AssignmentPanel key={selected.id+'-'+selected.status+'-'+selected.qa_id} job={selected} users={users} call={call} action={action}/>}{selected.checklist.tasks.map((t:Item)=><Task key={t.key} task={t} job={selected} actor={actor} call={call} action={action} openJob={openJob}/>)}<div className="card"><h2>Verification and QA</h2><p>{selected.status==='Submitted to Administrator'?'Technician work is complete. Assign a QA reviewer above.':selected.status==='Submitted for QA'?'Evidence complete. Report sent to '+(selected.qa_name||'the assigned QA reviewer')+'.':'Review the AI findings and any physical evidence. Send the report to QA when ready.'}</p>{['Due','Assigned to technician','In Progress','Needs Reinspection'].includes(selected.status)&&<ul>{selected.verification?.missing.map((item:string)=><li key={item}>{item}</li>)}</ul>}{actor?.role==='technician'&&selected.status==='In Progress'&&selected.verification?.ready&&<div className="qaSubmitActions"><a href="#inspection-report">Review report preview below</a><button className="primary" disabled={busy} onClick={()=>action(()=>call('/jobs/'+selected.id+'/submit',{method:'POST'}))}>{selected.reviews?.some((review:Item)=>review.decision==='Needs Reinspection')?'Send reinspection to QA':'Return inspection to Shop Incharge'}</button></div>}{actor?.role==='qa'&&selected.status==='Submitted for QA'&&<QADecisionPanel job={selected} technicians={users} call={call} action={action}/>}<ReportControls key={selected.id+selected.status} job={selected} token={token}/></div></>}</>}
 {tab==='AI Analysis'&&<><div className="heading"><div><div className="eyebrow">VISUAL OBSERVATIONS</div><h1>AI analysis</h1><p>Observations from the inspections assigned to you or in your QA queue.</p></div></div>{analyses.length===0?<div className="card">No inspection photographs are available in your work queue.</div>:analyses.map(e=><div className="card analysisCard" key={e.id}><SecureImage path={'/api/evidence/'+e.id+'/file'} token={token}/><div><div className="eyebrow">{e.registration} · Inspection #{e.job_id} · {e.task_name}</div>{e.task_description&&<p>{e.task_description}</p>}{e.technician_comment&&<p><b>Technician comment:</b> {e.technician_comment}</p>}{e.technician_check&&<p><b>Technician check:</b> {e.technician_check}</p>}<h2>{e.analysis.visual_assessment}</h2><p>Image quality: {e.analysis.image_quality}</p><p>{e.analysis.limitations}</p><p>Model: {e.analysis.provider} · {e.analysis.model_version}</p>{e.analysis.possible_defects?.map((finding:Item,index:number)=><div className="findingCard" key={index}><b>{finding.defect||'Possible finding'}</b><p>{finding.description}</p><strong>{finding.guidance_type==='demo'?'DEMO reference suggestion — not for maintenance':'Document-based suggested next step'}</strong><p>{finding.recommended_action||'No matching corrective action was found in the supplied report. Consult the applicable approved AMM and authorized maintenance personnel.'}</p><small>{finding.recommendation_source||'No matching source found in the supplied report.'}</small></div>)}<button onClick={()=>openJob(e.job_id)}>Open inspection</button></div></div>)}</>}
 {tab==='Reports'&&<><div className="heading"><div><div className="eyebrow">INSPECTION RECORDS</div><h1>Reports</h1><p>Download inspection reports directly from this list.</p></div></div><ReportList jobs={jobs} badge={badge} token={token}/></>}
 {tab==='Impact & ROI'&&<ImpactSavings/>}
 {tab==='Parts Management'&&<PartsManagement parts={parts} users={users} actor={actor} call={call} action={action}/>}
 {tab==='Users & Settings'&&<><div className="heading"><div><div className="eyebrow">ACCESS CONTROL</div><h1>Users & settings</h1><p>Shop Incharge-managed roles and accounts.</p></div></div>{actor?.role==='admin'?<><form className="card inlineform" onSubmit={e=>formSubmit(e,async v=>{await call('/users',{method:'POST',body:JSON.stringify(v)});setUsers(await call('/users'))})}><h2>Create account</h2><input name="name" placeholder="Full name" required/><select name="role"><option value="technician">Technician</option><option value="qa">QA inspector</option><option value="admin">Shop Incharge</option></select><input name="password" type="password" minLength={10} placeholder="Initial password" required/><button className="primary">Create user</button></form><div className="card">{users.map(u=><div className="row" key={u.id}><b>{u.name}</b><span>{roleLabel(u.role)}</span></div>)}</div></>:<div className="card">Your role is {actor?.role}.</div>}</>}
 </section><FlightDeskAgent actor={actor} call={call} onActionComplete={refresh}/></main></div>
}
function formatDate(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?value:date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}
function Metric({label,value,icon}:{label:string,value:any,icon?:React.ReactNode}){return <div className="metric"><div className="metricTop"><span>{label}</span>{icon}</div><strong>{typeof value==='object'?value.f1_macro===undefined?'Not evaluated':'F1 '+value.f1_macro:String(value)}</strong></div>}
function SecureImage({path,token}:{path:string,token:string}){
 const [source,setSource]=useState('');
 useEffect(()=>{let current=true;let objectUrl='';fetch(apiUrl(path),{headers:{'x-token':token}}).then(response=>{if(!response.ok)throw new Error('Image unavailable');return response.blob()}).then(blob=>{objectUrl=URL.createObjectURL(blob);if(current)setSource(objectUrl)}).catch(()=>{});return()=>{current=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[path,token]);
 return <img src={source} alt="Inspection evidence"/>;
}
function JobTable({jobs,open,badge}:{jobs:Item[],open:(id:number)=>void,badge:(x:string)=>React.ReactNode}){return <table><thead><tr><th>INSPECTION</th><th>AIRCRAFT</th><th>SCHEDULE</th><th>STATUS</th><th>TECHNICIAN</th><th>QA REVIEWER</th><th></th></tr></thead><tbody>{jobs.map(j=><tr key={j.id}><td><b>INS-{String(j.id).padStart(4,'0')}</b></td><td>{j.registration}</td><td>{j.schedule}</td><td>{badge(j.status)}</td><td>{j.technician_name||'Unassigned'}</td><td>{j.qa_name||'Unassigned'}</td><td><button className="textbutton" onClick={()=>open(j.id)}>Open →</button></td></tr>)}</tbody></table>}

function AssignmentPanel({job,users,call,action}:{job:Item,users:Item[],call:(path:string,options?:RequestInit)=>Promise<any>,action:(fn:()=>Promise<any>)=>Promise<void>|void}){
 const editable=['Due','Assigned to technician','In Progress','Needs Reinspection'].includes(job.status);
 const [editing,setEditing]=useState(!job.technician_id);
 const canAssignQA=['Submitted to Administrator','Submitted for QA'].includes(job.status);
 const [editingQA,setEditingQA]=useState(canAssignQA&&!job.qa_id);
 useEffect(()=>setEditing(!job.technician_id),[job.id,job.technician_id]);
 return <div className="card assignmentPanel">
   <div><h2>Technician assignment</h2><p>{job.technician_name?`Assigned to ${job.technician_name}`:'No technician assigned yet.'}</p></div>
   {editable&&job.technician_id&&!editing&&<button type="button" onClick={()=>setEditing(true)}>Change technician</button>}
   {editable&&editing&&<form className="assignmentForm" onSubmit={event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());action(()=>call('/jobs/'+job.id+'/assign',{method:'POST',body:JSON.stringify({technician_id:Number(values.technician_id)})}))}}>
     <select name="technician_id" defaultValue={job.technician_id||''} required><option value="">Select technician</option>{users.filter(user=>user.role==='technician').map(user=><option key={user.id} value={user.id}>{user.name}</option>)}</select>
     <button className="primary">{job.technician_id?'Save assignment':'Assign technician'}</button>
   </form>}
   {canAssignQA&&<><div><h2>QA assignment</h2><p>{job.qa_name?`Assigned to ${job.qa_name}`:'Returned for QA assignment by the Shop Incharge.'}</p></div>{job.qa_id&&!editingQA&&<button type="button" onClick={()=>setEditingQA(true)}>Change QA reviewer</button>}{editingQA&&<form className="assignmentForm" onSubmit={event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());action(()=>call('/jobs/'+job.id+'/assign-qa',{method:'POST',body:JSON.stringify({qa_id:Number(values.qa_id)})}))}}><select name="qa_id" defaultValue={job.qa_id||''} required><option value="">Select QA reviewer</option>{users.filter(user=>user.role==='qa').map(user=><option key={user.id} value={user.id}>{user.name}</option>)}</select><button className="primary">{job.qa_id?'Save QA assignment':'Assign to QA'}</button></form>}</>}
 </div>;
}
function QADecisionPanel({job,technicians,call,action}:{job:Item,technicians:Item[],call:(path:string,options?:RequestInit)=>Promise<any>,action:(fn:()=>Promise<any>)=>Promise<void>|void}){
 const [comments,setComments]=useState('');
 const [reinspectionComments,setReinspectionComments]=useState('');
 const [technicianId,setTechnicianId]=useState(String(job.technician_id||''));
 const [dialogOpen,setDialogOpen]=useState(false);
 useEffect(()=>{setTechnicianId(String(job.technician_id||''));setComments('');setReinspectionComments('');setDialogOpen(false)},[job.id]);
 const decide=(decision:string)=>action(()=>call('/jobs/'+job.id+'/review',{method:'POST',body:JSON.stringify({decision,comments})}));
 const returnForReinspection=()=>action(async()=>{
   await call('/jobs/'+job.id+'/review',{method:'POST',body:JSON.stringify({decision:'Needs Reinspection',technician_id:Number(technicianId),comments:reinspectionComments})});
   setDialogOpen(false);
 });
 return <div className="qa"><h3>AI observations</h3>{job.evidence.map((e:Item)=>{const task=job.checklist.tasks.find((item:Item)=>item.key===e.task_key);return <div className="row" key={e.id}><span>{task?.component||task?.description||e.task_key}: {e.analysis.visual_assessment}</span>{!e.reviewed&&<button onClick={()=>action(()=>call('/evidence/'+e.id+'/reviewed',{method:'POST'}))}>Mark reviewed</button>}</div>})}<textarea aria-label="QA comments" placeholder="QA comments" value={comments} onChange={event=>setComments(event.target.value)}/><div className="chips"><button onClick={()=>decide('Approved')}>Approved</button><button onClick={()=>setDialogOpen(true)}>Needs Reinspection</button><button onClick={()=>decide('Rejected')}>Rejected</button></div>{dialogOpen&&<div className="confirmBackdrop"><section className="confirmDialog" role="dialog" aria-modal="true" aria-labelledby="reinspection-title"><h2 id="reinspection-title">Return for reinspection</h2><p>Choose who will make the requested corrections. The current technician is selected by default.</p><label htmlFor="reinspection-technician">Technician</label><select id="reinspection-technician" value={technicianId} onChange={event=>setTechnicianId(event.target.value)} required><option value="">Select technician</option>{technicians.filter(user=>user.role==='technician').map(user=><option key={user.id} value={user.id}>{user.name}</option>)}</select><label htmlFor="reinspection-comments">What needs to be corrected?</label><textarea id="reinspection-comments" placeholder="Describe the missing or corrective work for the technician" value={reinspectionComments} onChange={event=>setReinspectionComments(event.target.value)} required/><div className="dialogActions"><button type="button" onClick={()=>setDialogOpen(false)}>Cancel</button><button className="primary" type="button" disabled={!technicianId||!reinspectionComments.trim()} onClick={returnForReinspection}>Assign technician and return</button></div></section></div>}</div>;
}
function Task({task,job,actor,call,action,openJob}:{task:Item,job:Item,actor:Item|undefined,call:(p:string,o?:RequestInit)=>Promise<any>,action:(f:()=>Promise<any>)=>Promise<void>,openJob:(id:number)=>Promise<void>}){const [replacementResult,setReplacementResult]=useState('');const canEdit=actor?.role==='technician'&&job.technician_id===actor.id&&['Due','Assigned to technician','In Progress','Needs Reinspection'].includes(job.status);const result=job.results.find((r:Item)=>r.task_key===task.key);const physical=task.human_required??true;const needsPhysical=physical||(!task.photo_required&&!task.measurement_required);return <div className="card task"><div className="taskhead"><div><div className="eyebrow">{task.component}</div><h2>{task.description}</h2><small>{task.reference}</small></div><div className="requirements">{task.photo_required&&<span>Photo required</span>}{task.measurement_required&&<span>Measurement required</span>}</div></div><div className="evidence">{job.evidence.filter((e:Item)=>e.task_key===task.key).map((e:Item)=><div className={'evidenceItem'+(e.analysis.possible_defects?.length?' hasFindings':'')} key={e.id}><div className="evidencePreview">
<SecureImage path={'/api/evidence/'+e.id+'/file'} token={localStorage.getItem('token')||''}/>
{canEdit&&<button type="button" className="photoRemove" aria-label={'Remove image '+e.id} title="Remove photo" onClick={()=>{if(window.confirm('Remove this photo from the inspection?')) action(async()=>{await call('/jobs/'+job.id+'/evidence/'+e.id,{method:'DELETE'});setReplacementResult('')})}}>×</button>}
</div><small>AI observation · {e.analysis.visual_assessment}</small>
{e.analysis.visual_assessment==='Unable to determine'&&<small>{e.analysis.limitations}</small>}
{canEdit&&<>
<PhotoUpload replacement upload={async form=>{
 const [photo]=await call('/jobs/'+job.id+'/evidence/'+task.key+'?replace_id='+e.id,{method:'POST',body:form});
 const analysis=JSON.parse(photo.analysis_json);
 setReplacementResult('Replacement analyzed. '+analysis.visual_assessment+'.');
 await openJob(job.id);
}}/>
</>}
{e.analysis.possible_defects?.length>0&&<div className="findingList">{e.analysis.possible_defects.map((finding:Item,index:number)=><div className="findingCard" key={index}><b>{finding.defect||'Possible finding'}</b>{finding.description&&<p>{finding.description}</p>}<strong>{finding.guidance_type==='demo'?'DEMO reference suggestion — not for maintenance':'Document-based suggested next step'}</strong><p>{finding.recommended_action||'No matching corrective action was found in the supplied report. Consult the applicable approved AMM and authorized maintenance personnel.'}</p><small>{finding.recommendation_source||'No matching source found in the supplied report.'}</small></div>)}</div>}</div>)}</div>{replacementResult&&<p role="status">{replacementResult}</p>}{result&&<div className="physicalEvidence">
{result.outcome&&<p>Physical check: {result.outcome}</p>}
{result.measurement_value&&<p>Measurement: {result.measurement_value} {result.measurement_unit} · Instrument {result.instrument_id} · {result.calibration_status}</p>}
{result.comments&&<div className="technicianComment"><strong>Technician comment</strong><p>{result.comments}</p></div>}
</div>}{canEdit&&<><form className="taskform" onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget).entries());action(()=>call('/jobs/'+job.id+'/results/'+task.key,{method:'POST',body:JSON.stringify(v)}))}}>{needsPhysical&&<select aria-label="Physical check result" name="outcome" defaultValue={result?.outcome||''} required><option value="">Select result</option>{['Pass','Fail','Not Applicable','Requires Further Inspection'].map(x=><option key={x}>{x}</option>)}</select>}<textarea className="taskComments" name="comments" placeholder="Technician comments for this checklist item (required)" defaultValue={result?.comments||''} required aria-label="Technician comments, required"/>{task.measurement_required&&<><input name="measurement_value" placeholder="Value" defaultValue={result?.measurement_value||''}/><input name="measurement_unit" placeholder="Unit" defaultValue={result?.measurement_unit||''}/><input name="instrument_id" placeholder="Instrument ID" defaultValue={result?.instrument_id||''}/><input name="calibration_status" placeholder="Calibration status" defaultValue={result?.calibration_status||''}/></>}<button className="primary">{needsPhysical||task.measurement_required?'Save checklist item':'Save comments'}</button></form>{task.photo_required&&<PhotoUpload upload={async form=>{
  const photos:Item[]=await call('/jobs/'+job.id+'/evidence/'+task.key,{method:'POST',body:form});
  await openJob(job.id);
 return photos.map(photo=>JSON.parse(photo.analysis_json).visual_assessment).join(' · ');
}}/>}</>}</div>}
function ReportList({jobs,badge,token}:{jobs:Item[];badge:(value:string)=>React.ReactNode;token:string}){return <div className="card"><table><thead><tr><th>INSPECTION</th><th>AIRCRAFT</th><th>SCHEDULE</th><th>STATUS</th><th>TECHNICIAN</th><th>QA REVIEWER</th><th>REPORT</th></tr></thead><tbody>{jobs.map(job=><tr key={job.id}><td><b>INS-{String(job.id).padStart(4,'0')}</b></td><td>{job.registration}</td><td>{job.schedule}</td><td>{badge(job.status)}</td><td>{job.technician_name||'Unassigned'}</td><td>{job.qa_name||'Unassigned'}</td><td><ReportControls job={job} token={token} downloadOnly/></td></tr>)}</tbody></table></div>}

function ReportControls({job,token,downloadOnly=false}:{job:Item;token:string;downloadOnly?:boolean}){
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const final=job.status==='Approved'||job.status==='Rejected';
 const label=final?'Final report':['Due','Assigned to technician','In Progress'].includes(job.status)?'Draft PDF':job.status==='Needs Reinspection'?'QA reinspection report':'Submitted report';

 async function retrieve(open:boolean){
   const tab=open?window.open('about:blank','_blank'):null;
   setError('');
   setLoading(true);
   try {
    const response=await fetch(apiUrl('/jobs/'+job.id+'/report'),{headers:{'x-token':token}});
     if(!response.ok||!response.headers.get('content-type')?.includes('application/pdf')){
       const body=await response.json().catch(()=>null);
       throw new Error(typeof body?.detail==='string'?body.detail:'Unable to open the inspection PDF. Try again.');
     }
     const url=URL.createObjectURL(await response.blob());
     if(tab&&!tab.closed){
       tab.opener=null;
       tab.location.href=url;
     } else {
       const download=document.createElement('a');
       download.href=url;
       download.download='inspection-'+job.id+'-'+job.status.toLowerCase().replace(/ /g,'-')+'.pdf';
       document.body.appendChild(download);
       download.click();
       download.remove();
     }
     setTimeout(()=>URL.revokeObjectURL(url),60000);
   } catch(failure){
     tab?.close();
     setError(failure instanceof Error?failure.message:'Unable to retrieve the PDF.');
   } finally {
     setLoading(false);
   }
 }
 return <div id={downloadOnly?undefined:'inspection-report'} className="reportlink">
   {!downloadOnly&&<button type="button" disabled={loading} onClick={()=>retrieve(true)}>Open {label.toLowerCase()}</button>}{!downloadOnly&&' '}
   <button type="button" disabled={loading} onClick={()=>retrieve(false)}>{downloadOnly?'Download report':'Download PDF'}</button>
   {loading&&<p role="status">Preparing the report…</p>}
   {error&&<p role="alert">{error}</p>}
 </div>;
}

function PhotoUpload({upload,replacement=false}:{upload:(form:FormData)=>Promise<string|void>;replacement?:boolean}){
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const [pending,setPending]=useState(false);

 async function selectPhotos(event:React.ChangeEvent<HTMLInputElement>){
   const files=Array.from(event.currentTarget.files??[]);
   event.currentTarget.value='';
   if(!files.length)return;
   setPending(true);
   setError('');
   setMessage('Uploading and analyzing '+files.length+' photo(s)…');
   const form=new FormData();
   files.forEach(file=>form.append('files',file));
   try {
     const summary=await upload(form);
     setMessage(summary?'Photos saved. '+summary:files.length+' photo(s) saved. Review their observations above.');
   } catch(failure) {
     setMessage('');
     setError(failure instanceof Error?failure.message:'Upload failed. Try again.');
   } finally {
     setPending(false);
   }
 }
 return <div>
   <label className="upload"><Upload size={18}/> {pending?'Analyzing photos…':replacement?'Replace photo':'Upload component photos'}
     <input aria-label={replacement?"Replace photo":"Upload component photos"} type="file" accept="image/png,image/jpeg,image/webp" multiple={!replacement} disabled={pending} onChange={selectPhotos}/>
   </label>
   {!replacement&&<p>Choose one or more JPG, PNG, or WebP files for this component. Up to 10 MB each.</p>}
   {message&&<p role="status">{message}</p>}
   {error&&<p role="alert" className="notice">{error}</p>}
 </div>;
}

const demoAccounts = [
 {role:'Shop Incharge', name:'Alex Morgan', password:'AdminDemo2026!'},
 {role:'Technician', name:'Sam Rivera', password:'TechDemo2026!'},
 {role:'QA inspector', name:'Jordan Lee', password:'QaDemo2026!'},
 ];

function LoginForm({notice,onSignedIn}:{notice:string;onSignedIn:(session:{token:string;user:Item})=>void}){
 const [role,setRole]=useState('');
 const [name,setName]=useState('');
 const [password,setPassword]=useState('');
 const [error,setError]=useState('');
 const [pending,setPending]=useState(false);
 const [showPassword,setShowPassword]=useState(false);

 async function signIn(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();
   setPending(true);
   setError('');
   try {
    const response=await fetch(apiUrl('/login'),{
       method:'POST',
       headers:{'Content-Type':'application/json'},
       body:JSON.stringify({name,password}),
     });
     if(response.status>=500) throw new Error('Could not reach the sign-in service. Check that the backend is running on port 8000.');
     const session=await response.json();
     if(!response.ok) throw new Error(typeof session.detail==='string'?session.detail:'Sign-in failed.');
     onSignedIn(session);
   } catch (failure) {
     setError(failure instanceof TypeError
       ? 'Could not reach the sign-in service. Check that the backend is running on port 8000.'
       : failure instanceof Error ? failure.message : 'Sign-in failed.');
   } finally {
     setPending(false);
   }
 }

 return <div className="loginPage"><div className="loginShell">
   <section className="loginStory" aria-label="Flight Desk inspection workflow">
     <div className="loginBrand"><div className="brandmark">F</div><div><strong>Flight Desk</strong><small>AIRCRAFT INSPECTION WORKSPACE</small></div></div>
     <div className="loginStoryMain">
       <div className="loginTag"><span/> INSPECTION OPERATIONS</div>
       <h1>From first photo<br/><em>to QA sign-off.</em></h1>
       <p>Bring aircraft evidence, AI observations, technician notes and quality review together in one clear workflow.</p>
     </div>
     <div className="workflowPreview">
       <div className="workflowTop"><span>INSPECTION FLOW</span><span className="workflowState"><i/> READY</span></div>
       <div className="workflowSteps">
         <div className="workflowStep"><span>01</span><div><b>Capture</b><small>Upload component photos</small></div></div>
         <div className="workflowConnector"/>
         <div className="workflowStep"><span>02</span><div><b>Review</b><small>AI drafts visual findings</small></div></div>
         <div className="workflowConnector"/>
         <div className="workflowStep"><span>03</span><div><b>Approve</b><small>QA makes the final decision</small></div></div>
       </div>
       <div className="workflowFoot"><ShieldCheck size={17}/> Human review stays in the loop</div>
     </div>
     <div className="loginStoryFooter">FLIGHT DESK <span>·</span> INSPECTION WORKSPACE</div>
   </section>
   <main className="loginPane"><form className="loginForm" onSubmit={signIn}>
     <div className="loginFormHead"><span className="loginEyebrow"><ScanLine size={14}/> SECURE WORKSPACE</span><h2>Welcome back</h2><p>Sign in to continue your inspection work.</p></div>
     {(error||notice)&&<div className="loginAlert" role="alert">{error||notice}</div>}
     <div className="demoSelectBlock"><label htmlFor="demo-role">Quick demo sign-in <span>OPTIONAL</span></label><select id="demo-role" value={role} disabled={pending} onChange={event=>{
       const selected=demoAccounts.find(account=>account.role===event.target.value);
       setRole(event.target.value);
       setName(selected?.name??'');
       setPassword(selected?.password??'');
       setError('');
     }}>
       <option value="">Choose a demo role or enter your account</option>
       {demoAccounts.map(account=><option key={account.role}>{account.role}</option>)}
     </select><small>Selecting a role fills the demo account details below.</small></div>
     <div className="loginField"><label htmlFor="login-name">Account name</label><div className="loginInputWrap"><UserRound size={17}/><input id="login-name" name="name" placeholder="Enter your account name" autoComplete="username" value={name} onChange={event=>{setName(event.target.value);setRole('');setError('')}} required disabled={pending}/></div></div>
     <div className="loginField"><label htmlFor="login-password">Password</label><div className="loginInputWrap"><LockKeyhole size={17}/><input id="login-password" name="password" type={showPassword?'text':'password'} placeholder="Enter your password" autoComplete="current-password" value={password} onChange={event=>{setPassword(event.target.value);setRole('');setError('')}} required disabled={pending}/><button className="passwordToggle" type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(value=>!value)}><>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</></button></div></div>
     <button className="loginSubmit" disabled={pending}>{pending?'Signing in…':<>Sign in <ArrowRight size={17}/></>}</button>
     <div className="loginTrust"><span><ShieldCheck size={15}/></span><div><b>Fictional demonstration environment</b><small>Use a demo role above or sign in with your account.</small></div></div>
     <div className="loginHelp">Access managed by your Flight Desk Shop Incharge</div>
   </form></main>
 </div></div>;
}
const rootElement = document.getElementById('root');
if(rootElement) createRoot(rootElement).render(<App/>);
