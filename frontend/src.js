import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LayoutDashboard, Plane, CalendarClock, ClipboardCheck, FlaskConical, FileText, Settings, ChevronRight, Upload, ShieldCheck, AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, UserRound, ScanLine, Package, TrendingUp } from 'lucide-react';
import './style.css';
import FleetPage from './FleetPage';
import MaintenancePlans from './MaintenancePlans';
import PartsManagement from './PartsManagement';
import ImpactSavings from './ImpactSavings';
import FlightDeskAgent from './FlightDeskAgent';
import { apiUrl } from './api';
const roleLabel = (role) => role === 'admin' ? 'Shop Incharge' : role === 'technician' ? 'Technician' : role === 'qa' ? 'QA inspector' : role;
const tabs = [['Dashboard', LayoutDashboard], ['Aircraft', Plane], ['Maintenance plans', CalendarClock], ['Inspections', ClipboardCheck], ['AI Analysis', FlaskConical], ['Reports', FileText], ['Parts Management', Package], ['Impact & ROI', TrendingUp], ['Users & Settings', Settings]];
export function App() {
    const [users, setUsers] = useState([]), [token, setToken] = useState(localStorage.getItem('token') || ''), [actor, setActor] = useState(null), [tab, setTab] = useState('Dashboard');
    const [aircraft, setAircraft] = useState([]), [schedules, setSchedules] = useState([]), [jobs, setJobs] = useState([]), [parts, setParts] = useState([]), [analyses, setAnalyses] = useState([]), [dashboard, setDashboard] = useState({}), [selected, setSelected] = useState(null), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
    async function call(path, options = {}) { const response = await fetch(apiUrl(path), { ...options, headers: { 'x-token': token, ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) } }); if (!response.ok) {
        let error = await response.json().catch(() => ({ detail: response.statusText }));
        throw new Error(typeof error.detail === 'string' ? error.detail : JSON.stringify(error.detail));
    } return response.json(); }
    async function refresh() { try {
        const restricted = ['technician', 'qa'].includes(actor?.role || '');
        const [a, s, j, d, p] = await Promise.all([restricted ? Promise.resolve([]) : call('/aircraft'), restricted ? Promise.resolve([]) : call('/schedules'), call('/jobs'), call('/dashboard'), actor?.role === 'qa' ? Promise.resolve([]) : call('/parts')]);
        setAircraft(a);
        setSchedules(s);
        setJobs(j);
        setParts(p);
        setDashboard(d);
        if (selected) {
            setSelected(await call('/jobs/' + selected.id));
        }
    }
    catch (e) {
        setNotice(String(e));
    } }
    useEffect(() => { if (!token)
        return; call('/me').then(setActor).catch(() => { localStorage.removeItem('token'); setToken(''); setActor(null); }); }, [token]);
    useEffect(() => { if (actor) {
        refresh();
        if (actor.role === 'admin')
            call('/users').then(setUsers).catch(() => { });
        else if (actor.role === 'qa')
            call('/technicians').then(setUsers).catch(error => setNotice(String(error)));
    } }, [actor?.id]);
    useEffect(() => { if (actor && tab === 'AI Analysis')
        call('/analyses').then(setAnalyses).catch(error => setNotice(String(error))); }, [actor?.id, tab]);
    async function action(fn, onError) { setBusy(true); try {
        const result = await fn();
        setNotice(typeof result === 'string' ? result : 'Saved successfully');
        await refresh();
    }
    catch (e) {
        if (onError)
            onError(e);
        else
            setNotice(String(e));
    }
    finally {
        setBusy(false);
    } }
    async function openJob(id) { setSelected(await call('/jobs/' + id)); setTab('Inspections'); }
    function formSubmit(e, fn) { e.preventDefault(); const form = e.currentTarget; const data = Object.fromEntries(new FormData(form).entries()); action(async () => { await fn(data); form.reset(); }); }
    const badge = (status) => { const label = status === 'Submitted to Administrator' ? 'Returned to Shop Incharge' : status; return _jsx("span", { className: 'badge ' + (status === 'Approved' ? 'green' : status === 'Due' || status === 'Rejected' ? 'red' : status === 'Assigned to technician' ? 'blue' : 'amber'), children: label }); };
    const visibleTabs = ['technician', 'qa'].includes(actor?.role || '') ? tabs.filter(([name]) => ['Dashboard', 'Inspections', 'AI Analysis', 'Reports', 'Parts Management'].includes(name)) : tabs;
    if (!actor)
        return _jsx(LoginForm, { notice: notice, onSignedIn: (session) => {
                localStorage.setItem('token', session.token);
                setToken(session.token);
                setActor(session.user);
                setTab('Dashboard');
                setSelected(null);
                setNotice('');
            } });
    return _jsxs("div", { className: "shell", children: [_jsxs("aside", { className: "sidebar", children: [_jsxs("div", { className: "brand", children: [_jsx("div", { className: "brandmark", children: "F" }), _jsxs("div", { children: [_jsx("strong", { children: "Flight Desk" }), _jsx("small", { children: "AIRCRAFT INSPECTION" })] })] }), _jsx("div", { className: "workspace", children: "DEMONSTRATION WORKSPACE" }), _jsx("nav", { children: visibleTabs.map(([name, Icon]) => _jsxs("button", { className: tab === name ? 'active' : '', onClick: () => { setTab(name); setSelected(null); }, children: [_jsx(Icon, { size: 18 }), name] }, name)) }), _jsx("div", { className: "sidebottom", children: _jsxs("div", { className: "demo", children: ["DEMO DATA", _jsx("br", {}), _jsx("span", { children: "Not approved for maintenance use" })] }) })] }), _jsxs("main", { children: [_jsxs("header", { children: [_jsxs("div", { className: "breadcrumb", children: ["Workspace ", _jsx(ChevronRight, { size: 14 }), " ", tab] }), _jsxs("div", { className: "headerRight", children: [_jsx("span", { className: "live", children: "\u25CF Local demo" }), _jsxs("details", { className: "profile", children: [_jsx("summary", { className: "avatar", "aria-label": "Open profile", children: actor.name.split(' ').map((part) => part[0]).join('') }), _jsxs("div", { className: "profilePanel", children: [_jsx("strong", { children: actor.name }), _jsx("small", { children: roleLabel(actor.role) }), _jsx("button", { onClick: () => { localStorage.removeItem('token'); setToken(''); setActor(null); }, children: "Sign out" })] })] })] })] }), _jsxs("section", { className: "content", children: [notice && _jsxs("div", { className: "notice", onClick: () => setNotice(''), children: [notice, " \u00D7"] }), tab === 'Dashboard' && _jsxs(_Fragment, { children: [_jsxs("div", { className: "heading", children: [_jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "OPERATIONS OVERVIEW" }), _jsx("h1", { children: "Inspection dashboard" }), _jsx("p", { children: actor.role === 'admin' ? 'Scheduled work and quality review across your fleet.' : actor.role === 'qa' ? 'Inspections awaiting your review and decisions you have completed.' : 'Inspections assigned to you and their current status.' })] }), _jsxs("button", { className: "primary", onClick: () => setTab('Inspections'), children: ["View inspections ", _jsx(ChevronRight, { size: 16 })] })] }), _jsx("div", { className: "stats", children: ['technician', 'qa'].includes(actor.role) ? _jsxs(_Fragment, { children: [_jsx(Metric, { label: actor.role === 'qa' ? 'QA queue' : 'Assigned / in progress', value: actor.role === 'qa' ? dashboard.awaiting_qa || 0 : dashboard.in_progress || 0, icon: _jsx(ClipboardCheck, {}) }), _jsx(Metric, { label: actor.role === 'qa' ? 'Reviewed by you' : 'Awaiting QA', value: actor.role === 'qa' ? dashboard.qa_reviewed || 0 : dashboard.awaiting_qa || 0, icon: _jsx(ShieldCheck, {}) }), _jsx(Metric, { label: actor.role === 'qa' ? 'Approved by you' : 'Completed', value: actor.role === 'qa' ? jobs.filter(j => j.status === 'Approved').length : dashboard.completed || 0, icon: _jsx(FileText, {}) }), _jsx(Metric, { label: "Flagged observations", value: dashboard.flagged_findings || 0, icon: _jsx(AlertCircle, {}) })] }) : _jsxs(_Fragment, { children: [_jsx(Metric, { label: "Aircraft", value: dashboard.aircraft || 0, icon: _jsx(Plane, {}) }), _jsx(Metric, { label: "Due soon", value: dashboard.due_soon || 0, icon: _jsx(CalendarClock, {}) }), _jsx(Metric, { label: "Overdue", value: dashboard.overdue || 0, icon: _jsx(AlertCircle, {}) }), _jsx(Metric, { label: "In progress", value: dashboard.in_progress || 0, icon: _jsx(ClipboardCheck, {}) }), _jsx(Metric, { label: "Defects flagged", value: dashboard.flagged_findings || 0, icon: _jsx(AlertCircle, {}) }), _jsx(Metric, { label: "Awaiting QA", value: jobs.filter(j => j.status === 'Submitted for QA').length, icon: _jsx(ShieldCheck, {}) }), _jsx(Metric, { label: "Completed", value: jobs.filter(j => j.status === 'Approved').length, icon: _jsx(FileText, {}) })] }) }), _jsxs("div", { className: ['technician', 'qa'].includes(actor.role) ? 'card' : 'grid2', children: [_jsxs("div", { className: "card", children: [_jsx("h2", { children: actor.role === 'qa' ? 'Your QA inspections' : actor.role === 'technician' ? 'Your assigned inspections' : 'Recent inspections' }), _jsx(JobTable, { jobs: jobs.slice(0, 6), open: openJob, badge: badge })] }), !['technician', 'qa'].includes(actor.role) && _jsxs("div", { className: "card", children: [_jsx("h2", { children: "Maintenance outlook" }), (dashboard.upcoming || []).map((x, i) => _jsxs("div", { className: "row", children: [_jsxs("div", { children: [_jsx("b", { children: x.aircraft }), _jsx("small", { children: x.schedule })] }), _jsx("span", { children: x.status + ' · ' + (x.hours_remaining === null ? (x.days_remaining === null ? 'Calendar based' : x.days_remaining + ' days remaining') : x.hours_remaining + ' h remaining') })] }, i))] })] })] }), tab === 'Aircraft' && _jsx(FleetPage, { aircraft: aircraft, schedules: schedules, actor: actor, call: call, action: action }), tab === 'Maintenance plans' && _jsx(MaintenancePlans, { schedules: schedules, call: call, action: action, isAdmin: actor?.role === 'admin' }), tab === 'Inspections' && _jsxs(_Fragment, { children: [_jsxs("div", { className: "heading", children: [_jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "WORK ORDERS" }), _jsx("h1", { children: selected ? 'Inspection #' + selected.id : 'Inspections' }), _jsx("p", { children: selected ? selected.aircraft.registration + ' · ' + selected.schedule.name : actor.role === 'qa' ? 'Review inspections awaiting QA or decisions you have completed.' : actor.role === 'technician' ? 'Work assigned to you.' : 'Open scheduled work and record evidence.' })] }), selected && _jsx("button", { onClick: () => setSelected(null), children: "All inspections" })] }), !selected ? _jsx("div", { className: "card", children: _jsx(JobTable, { jobs: jobs, open: openJob, badge: badge }) }) : _jsxs(_Fragment, { children: [_jsxs("div", { className: "card summary", children: [_jsxs("div", { children: [_jsx("small", { children: "STATUS" }), badge(selected.status)] }), _jsxs("div", { children: [_jsx("small", { children: "FLIGHT HOURS" }), _jsxs("b", { children: [selected.hours_at_open, " h"] })] }), _jsxs("div", { children: [_jsx("small", { children: "TASK LIST" }), _jsxs("b", { children: ["Revision ", selected.checklist.version] })] }), _jsxs("div", { children: [_jsx("small", { children: "DUE" }), _jsx("b", { children: selected.due_hours ? selected.due_hours + ' h' : selected.due_date })] })] }), selected.reviews?.length > 0 && _jsxs("div", { className: "card qaHistory", children: [_jsx("h2", { children: "QA decision history" }), _jsx("div", { className: "qaHistoryList", children: selected.reviews.map((review, index) => _jsxs("article", { className: "qaHistoryItem", children: [_jsxs("div", { className: "qaHistoryHeading", children: [_jsx("b", { children: review.decision }), _jsxs("span", { children: [review.reviewer_name || 'QA reviewer', " \u00B7 ", formatDate(review.created_at)] })] }), review.comments && _jsxs("div", { className: "qaHistoryComment", children: [_jsx("strong", { children: "QA comments" }), _jsx("p", { children: review.comments })] })] }, index)) })] }), selected.verification?.missing.length > 0 && ['Due', 'Assigned to technician', 'In Progress', 'Needs Reinspection'].includes(selected.status) && _jsxs("div", { className: "card", children: [_jsx("h2", { children: "Still needed before QA" }), _jsx("ul", { children: selected.verification.missing.map((item) => _jsx("li", { children: item }, item)) })] }), actor?.role === 'admin' && _jsx(AssignmentPanel, { job: selected, users: users, call: call, action: action }, selected.id + '-' + selected.status + '-' + selected.qa_id), selected.checklist.tasks.map((t) => _jsx(Task, { task: t, job: selected, actor: actor, call: call, action: action, openJob: openJob }, t.key)), _jsxs("div", { className: "card", children: [_jsx("h2", { children: "Verification and QA" }), _jsx("p", { children: selected.status === 'Submitted to Administrator' ? 'Technician work is complete. Assign a QA reviewer above.' : selected.status === 'Submitted for QA' ? 'Evidence complete. Report sent to ' + (selected.qa_name || 'the assigned QA reviewer') + '.' : 'Review the AI findings and any physical evidence. Send the report to QA when ready.' }), ['Due', 'Assigned to technician', 'In Progress', 'Needs Reinspection'].includes(selected.status) && _jsx("ul", { children: selected.verification?.missing.map((item) => _jsx("li", { children: item }, item)) }), actor?.role === 'technician' && selected.status === 'In Progress' && selected.verification?.ready && _jsxs("div", { className: "qaSubmitActions", children: [_jsx("a", { href: "#inspection-report", children: "Review report preview below" }), _jsx("button", { className: "primary", disabled: busy, onClick: () => action(() => call('/jobs/' + selected.id + '/submit', { method: 'POST' })), children: selected.reviews?.some((review) => review.decision === 'Needs Reinspection') ? 'Send reinspection to QA' : 'Return inspection to Shop Incharge' })] }), actor?.role === 'qa' && selected.status === 'Submitted for QA' && _jsx(QADecisionPanel, { job: selected, technicians: users, call: call, action: action }), _jsx(ReportControls, { job: selected, token: token }, selected.id + selected.status)] })] })] }), tab === 'AI Analysis' && _jsxs(_Fragment, { children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "VISUAL OBSERVATIONS" }), _jsx("h1", { children: "AI analysis" }), _jsx("p", { children: "Observations from the inspections assigned to you or in your QA queue." })] }) }), analyses.length === 0 ? _jsx("div", { className: "card", children: "No inspection photographs are available in your work queue." }) : analyses.map(e => _jsxs("div", { className: "card analysisCard", children: [_jsx(SecureImage, { path: '/api/evidence/' + e.id + '/file', token: token }), _jsxs("div", { children: [_jsxs("div", { className: "eyebrow", children: [e.registration, " \u00B7 Inspection #", e.job_id, " \u00B7 ", e.task_name] }), e.task_description && _jsx("p", { children: e.task_description }), e.technician_comment && _jsxs("p", { children: [_jsx("b", { children: "Technician comment:" }), " ", e.technician_comment] }), e.technician_check && _jsxs("p", { children: [_jsx("b", { children: "Technician check:" }), " ", e.technician_check] }), _jsx("h2", { children: e.analysis.visual_assessment }), _jsxs("p", { children: ["Image quality: ", e.analysis.image_quality] }), _jsx("p", { children: e.analysis.limitations }), _jsxs("p", { children: ["Model: ", e.analysis.provider, " \u00B7 ", e.analysis.model_version] }), e.analysis.possible_defects?.map((finding, index) => _jsxs("div", { className: "findingCard", children: [_jsx("b", { children: finding.defect || 'Possible finding' }), _jsx("p", { children: finding.description }), _jsx("strong", { children: finding.guidance_type === 'demo' ? 'DEMO reference suggestion — not for maintenance' : 'Document-based suggested next step' }), _jsx("p", { children: finding.recommended_action || 'No matching corrective action was found in the supplied report. Consult the applicable approved AMM and authorized maintenance personnel.' }), _jsx("small", { children: finding.recommendation_source || 'No matching source found in the supplied report.' })] }, index)), _jsx("button", { onClick: () => openJob(e.job_id), children: "Open inspection" })] })] }, e.id))] }), tab === 'Reports' && _jsxs(_Fragment, { children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "INSPECTION RECORDS" }), _jsx("h1", { children: "Reports" }), _jsx("p", { children: "Download inspection reports directly from this list." })] }) }), _jsx(ReportList, { jobs: jobs, badge: badge, token: token })] }), tab === 'Impact & ROI' && _jsx(ImpactSavings, {}), tab === 'Parts Management' && _jsx(PartsManagement, { parts: parts, users: users, actor: actor, call: call, action: action }), tab === 'Users & Settings' && _jsxs(_Fragment, { children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "ACCESS CONTROL" }), _jsx("h1", { children: "Users & settings" }), _jsx("p", { children: "Shop Incharge-managed roles and accounts." })] }) }), actor?.role === 'admin' ? _jsxs(_Fragment, { children: [_jsxs("form", { className: "card inlineform", onSubmit: e => formSubmit(e, async (v) => { await call('/users', { method: 'POST', body: JSON.stringify(v) }); setUsers(await call('/users')); }), children: [_jsx("h2", { children: "Create account" }), _jsx("input", { name: "name", placeholder: "Full name", required: true }), _jsxs("select", { name: "role", children: [_jsx("option", { value: "technician", children: "Technician" }), _jsx("option", { value: "qa", children: "QA inspector" }), _jsx("option", { value: "admin", children: "Shop Incharge" })] }), _jsx("input", { name: "password", type: "password", minLength: 10, placeholder: "Initial password", required: true }), _jsx("button", { className: "primary", children: "Create user" })] }), _jsx("div", { className: "card", children: users.map(u => _jsxs("div", { className: "row", children: [_jsx("b", { children: u.name }), _jsx("span", { children: roleLabel(u.role) })] }, u.id)) })] }) : _jsxs("div", { className: "card", children: ["Your role is ", actor?.role, "."] })] })] }), _jsx(FlightDeskAgent, { actor: actor, call: call, onActionComplete: refresh })] })] });
}
function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); }
function Metric({ label, value, icon }) { return _jsxs("div", { className: "metric", children: [_jsxs("div", { className: "metricTop", children: [_jsx("span", { children: label }), icon] }), _jsx("strong", { children: typeof value === 'object' ? value.f1_macro === undefined ? 'Not evaluated' : 'F1 ' + value.f1_macro : String(value) })] }); }
function SecureImage({ path, token }) {
    const [source, setSource] = useState('');
    useEffect(() => { let current = true; let objectUrl = ''; fetch(apiUrl(path), { headers: { 'x-token': token } }).then(response => { if (!response.ok)
        throw new Error('Image unavailable'); return response.blob(); }).then(blob => { objectUrl = URL.createObjectURL(blob); if (current)
        setSource(objectUrl); }).catch(() => { }); return () => { current = false; if (objectUrl)
        URL.revokeObjectURL(objectUrl); }; }, [path, token]);
    return _jsx("img", { src: source, alt: "Inspection evidence" });
}
function JobTable({ jobs, open, badge }) { return _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "INSPECTION" }), _jsx("th", { children: "AIRCRAFT" }), _jsx("th", { children: "SCHEDULE" }), _jsx("th", { children: "STATUS" }), _jsx("th", { children: "TECHNICIAN" }), _jsx("th", { children: "QA REVIEWER" }), _jsx("th", {})] }) }), _jsx("tbody", { children: jobs.map(j => _jsxs("tr", { children: [_jsx("td", { children: _jsxs("b", { children: ["INS-", String(j.id).padStart(4, '0')] }) }), _jsx("td", { children: j.registration }), _jsx("td", { children: j.schedule }), _jsx("td", { children: badge(j.status) }), _jsx("td", { children: j.technician_name || 'Unassigned' }), _jsx("td", { children: j.qa_name || 'Unassigned' }), _jsx("td", { children: _jsx("button", { className: "textbutton", onClick: () => open(j.id), children: "Open \u2192" }) })] }, j.id)) })] }); }
function AssignmentPanel({ job, users, call, action }) {
    const editable = ['Due', 'Assigned to technician', 'In Progress', 'Needs Reinspection'].includes(job.status);
    const [editing, setEditing] = useState(!job.technician_id);
    const canAssignQA = ['Submitted to Administrator', 'Submitted for QA'].includes(job.status);
    const [editingQA, setEditingQA] = useState(canAssignQA && !job.qa_id);
    useEffect(() => setEditing(!job.technician_id), [job.id, job.technician_id]);
    return _jsxs("div", { className: "card assignmentPanel", children: [_jsxs("div", { children: [_jsx("h2", { children: "Technician assignment" }), _jsx("p", { children: job.technician_name ? `Assigned to ${job.technician_name}` : 'No technician assigned yet.' })] }), editable && job.technician_id && !editing && _jsx("button", { type: "button", onClick: () => setEditing(true), children: "Change technician" }), editable && editing && _jsxs("form", { className: "assignmentForm", onSubmit: event => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget).entries()); action(() => call('/jobs/' + job.id + '/assign', { method: 'POST', body: JSON.stringify({ technician_id: Number(values.technician_id) }) })); }, children: [_jsxs("select", { name: "technician_id", defaultValue: job.technician_id || '', required: true, children: [_jsx("option", { value: "", children: "Select technician" }), users.filter(user => user.role === 'technician').map(user => _jsx("option", { value: user.id, children: user.name }, user.id))] }), _jsx("button", { className: "primary", children: job.technician_id ? 'Save assignment' : 'Assign technician' })] }), canAssignQA && _jsxs(_Fragment, { children: [_jsxs("div", { children: [_jsx("h2", { children: "QA assignment" }), _jsx("p", { children: job.qa_name ? `Assigned to ${job.qa_name}` : 'Returned for QA assignment by the Shop Incharge.' })] }), job.qa_id && !editingQA && _jsx("button", { type: "button", onClick: () => setEditingQA(true), children: "Change QA reviewer" }), editingQA && _jsxs("form", { className: "assignmentForm", onSubmit: event => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget).entries()); action(() => call('/jobs/' + job.id + '/assign-qa', { method: 'POST', body: JSON.stringify({ qa_id: Number(values.qa_id) }) })); }, children: [_jsxs("select", { name: "qa_id", defaultValue: job.qa_id || '', required: true, children: [_jsx("option", { value: "", children: "Select QA reviewer" }), users.filter(user => user.role === 'qa').map(user => _jsx("option", { value: user.id, children: user.name }, user.id))] }), _jsx("button", { className: "primary", children: job.qa_id ? 'Save QA assignment' : 'Assign to QA' })] })] })] });
}
function QADecisionPanel({ job, technicians, call, action }) {
    const [comments, setComments] = useState('');
    const [reinspectionComments, setReinspectionComments] = useState('');
    const [technicianId, setTechnicianId] = useState(String(job.technician_id || ''));
    const [dialogOpen, setDialogOpen] = useState(false);
    useEffect(() => { setTechnicianId(String(job.technician_id || '')); setComments(''); setReinspectionComments(''); setDialogOpen(false); }, [job.id]);
    const decide = (decision) => action(() => call('/jobs/' + job.id + '/review', { method: 'POST', body: JSON.stringify({ decision, comments }) }));
    const returnForReinspection = () => action(async () => {
        await call('/jobs/' + job.id + '/review', { method: 'POST', body: JSON.stringify({ decision: 'Needs Reinspection', technician_id: Number(technicianId), comments: reinspectionComments }) });
        setDialogOpen(false);
    });
    return _jsxs("div", { className: "qa", children: [_jsx("h3", { children: "AI observations" }), job.evidence.map((e) => { const task = job.checklist.tasks.find((item) => item.key === e.task_key); return _jsxs("div", { className: "row", children: [_jsxs("span", { children: [task?.component || task?.description || e.task_key, ": ", e.analysis.visual_assessment] }), !e.reviewed && _jsx("button", { onClick: () => action(() => call('/evidence/' + e.id + '/reviewed', { method: 'POST' })), children: "Mark reviewed" })] }, e.id); }), _jsx("textarea", { "aria-label": "QA comments", placeholder: "QA comments", value: comments, onChange: event => setComments(event.target.value) }), _jsxs("div", { className: "chips", children: [_jsx("button", { onClick: () => decide('Approved'), children: "Approved" }), _jsx("button", { onClick: () => setDialogOpen(true), children: "Needs Reinspection" }), _jsx("button", { onClick: () => decide('Rejected'), children: "Rejected" })] }), dialogOpen && _jsx("div", { className: "confirmBackdrop", children: _jsxs("section", { className: "confirmDialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "reinspection-title", children: [_jsx("h2", { id: "reinspection-title", children: "Return for reinspection" }), _jsx("p", { children: "Choose who will make the requested corrections. The current technician is selected by default." }), _jsx("label", { htmlFor: "reinspection-technician", children: "Technician" }), _jsxs("select", { id: "reinspection-technician", value: technicianId, onChange: event => setTechnicianId(event.target.value), required: true, children: [_jsx("option", { value: "", children: "Select technician" }), technicians.filter(user => user.role === 'technician').map(user => _jsx("option", { value: user.id, children: user.name }, user.id))] }), _jsx("label", { htmlFor: "reinspection-comments", children: "What needs to be corrected?" }), _jsx("textarea", { id: "reinspection-comments", placeholder: "Describe the missing or corrective work for the technician", value: reinspectionComments, onChange: event => setReinspectionComments(event.target.value), required: true }), _jsxs("div", { className: "dialogActions", children: [_jsx("button", { type: "button", onClick: () => setDialogOpen(false), children: "Cancel" }), _jsx("button", { className: "primary", type: "button", disabled: !technicianId || !reinspectionComments.trim(), onClick: returnForReinspection, children: "Assign technician and return" })] })] }) })] });
}
function Task({ task, job, actor, call, action, openJob }) {
    const [replacementResult, setReplacementResult] = useState('');
    const canEdit = actor?.role === 'technician' && job.technician_id === actor.id && ['Due', 'Assigned to technician', 'In Progress', 'Needs Reinspection'].includes(job.status);
    const result = job.results.find((r) => r.task_key === task.key);
    const physical = task.human_required ?? true;
    const needsPhysical = physical || (!task.photo_required && !task.measurement_required);
    return _jsxs("div", { className: "card task", children: [_jsxs("div", { className: "taskhead", children: [_jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: task.component }), _jsx("h2", { children: task.description }), _jsx("small", { children: task.reference })] }), _jsxs("div", { className: "requirements", children: [task.photo_required && _jsx("span", { children: "Photo required" }), task.measurement_required && _jsx("span", { children: "Measurement required" })] })] }), _jsx("div", { className: "evidence", children: job.evidence.filter((e) => e.task_key === task.key).map((e) => _jsxs("div", { className: 'evidenceItem' + (e.analysis.possible_defects?.length ? ' hasFindings' : ''), children: [_jsxs("div", { className: "evidencePreview", children: [_jsx(SecureImage, { path: '/api/evidence/' + e.id + '/file', token: localStorage.getItem('token') || '' }), canEdit && _jsx("button", { type: "button", className: "photoRemove", "aria-label": 'Remove image ' + e.id, title: "Remove photo", onClick: () => { if (window.confirm('Remove this photo from the inspection?'))
                                        action(async () => { await call('/jobs/' + job.id + '/evidence/' + e.id, { method: 'DELETE' }); setReplacementResult(''); }); }, children: "\u00D7" })] }), _jsxs("small", { children: ["AI observation \u00B7 ", e.analysis.visual_assessment] }), e.analysis.visual_assessment === 'Unable to determine' && _jsx("small", { children: e.analysis.limitations }), canEdit && _jsx(_Fragment, { children: _jsx(PhotoUpload, { replacement: true, upload: async (form) => {
                                    const [photo] = await call('/jobs/' + job.id + '/evidence/' + task.key + '?replace_id=' + e.id, { method: 'POST', body: form });
                                    const analysis = JSON.parse(photo.analysis_json);
                                    setReplacementResult('Replacement analyzed. ' + analysis.visual_assessment + '.');
                                    await openJob(job.id);
                                } }) }), e.analysis.possible_defects?.length > 0 && _jsx("div", { className: "findingList", children: e.analysis.possible_defects.map((finding, index) => _jsxs("div", { className: "findingCard", children: [_jsx("b", { children: finding.defect || 'Possible finding' }), finding.description && _jsx("p", { children: finding.description }), _jsx("strong", { children: finding.guidance_type === 'demo' ? 'DEMO reference suggestion — not for maintenance' : 'Document-based suggested next step' }), _jsx("p", { children: finding.recommended_action || 'No matching corrective action was found in the supplied report. Consult the applicable approved AMM and authorized maintenance personnel.' }), _jsx("small", { children: finding.recommendation_source || 'No matching source found in the supplied report.' })] }, index)) })] }, e.id)) }), replacementResult && _jsx("p", { role: "status", children: replacementResult }), result && _jsxs("div", { className: "physicalEvidence", children: [result.outcome && _jsxs("p", { children: ["Physical check: ", result.outcome] }), result.measurement_value && _jsxs("p", { children: ["Measurement: ", result.measurement_value, " ", result.measurement_unit, " \u00B7 Instrument ", result.instrument_id, " \u00B7 ", result.calibration_status] }), result.comments && _jsxs("div", { className: "technicianComment", children: [_jsx("strong", { children: "Technician comment" }), _jsx("p", { children: result.comments })] })] }), canEdit && _jsxs(_Fragment, { children: [_jsxs("form", { className: "taskform", onSubmit: e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget).entries()); action(() => call('/jobs/' + job.id + '/results/' + task.key, { method: 'POST', body: JSON.stringify(v) })); }, children: [needsPhysical && _jsxs("select", { "aria-label": "Physical check result", name: "outcome", defaultValue: result?.outcome || '', required: true, children: [_jsx("option", { value: "", children: "Select result" }), ['Pass', 'Fail', 'Not Applicable', 'Requires Further Inspection'].map(x => _jsx("option", { children: x }, x))] }), _jsx("textarea", { className: "taskComments", name: "comments", placeholder: "Technician comments for this checklist item (required)", defaultValue: result?.comments || '', required: true, "aria-label": "Technician comments, required" }), task.measurement_required && _jsxs(_Fragment, { children: [_jsx("input", { name: "measurement_value", placeholder: "Value", defaultValue: result?.measurement_value || '' }), _jsx("input", { name: "measurement_unit", placeholder: "Unit", defaultValue: result?.measurement_unit || '' }), _jsx("input", { name: "instrument_id", placeholder: "Instrument ID", defaultValue: result?.instrument_id || '' }), _jsx("input", { name: "calibration_status", placeholder: "Calibration status", defaultValue: result?.calibration_status || '' })] }), _jsx("button", { className: "primary", children: needsPhysical || task.measurement_required ? 'Save checklist item' : 'Save comments' })] }), task.photo_required && _jsx(PhotoUpload, { upload: async (form) => {
                            const photos = await call('/jobs/' + job.id + '/evidence/' + task.key, { method: 'POST', body: form });
                            await openJob(job.id);
                            return photos.map(photo => JSON.parse(photo.analysis_json).visual_assessment).join(' · ');
                        } })] })] });
}
function ReportList({ jobs, badge, token }) { return _jsx("div", { className: "card", children: _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "INSPECTION" }), _jsx("th", { children: "AIRCRAFT" }), _jsx("th", { children: "SCHEDULE" }), _jsx("th", { children: "STATUS" }), _jsx("th", { children: "TECHNICIAN" }), _jsx("th", { children: "QA REVIEWER" }), _jsx("th", { children: "REPORT" })] }) }), _jsx("tbody", { children: jobs.map(job => _jsxs("tr", { children: [_jsx("td", { children: _jsxs("b", { children: ["INS-", String(job.id).padStart(4, '0')] }) }), _jsx("td", { children: job.registration }), _jsx("td", { children: job.schedule }), _jsx("td", { children: badge(job.status) }), _jsx("td", { children: job.technician_name || 'Unassigned' }), _jsx("td", { children: job.qa_name || 'Unassigned' }), _jsx("td", { children: _jsx(ReportControls, { job: job, token: token, downloadOnly: true }) })] }, job.id)) })] }) }); }
function ReportControls({ job, token, downloadOnly = false }) {
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const final = job.status === 'Approved' || job.status === 'Rejected';
    const label = final ? 'Final report' : ['Due', 'Assigned to technician', 'In Progress'].includes(job.status) ? 'Draft PDF' : job.status === 'Needs Reinspection' ? 'QA reinspection report' : 'Submitted report';
    async function retrieve(open) {
        const tab = open ? window.open('about:blank', '_blank') : null;
        setError('');
        setLoading(true);
        try {
            const response = await fetch(apiUrl('/jobs/' + job.id + '/report'), { headers: { 'x-token': token } });
            if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) {
                const body = await response.json().catch(() => null);
                throw new Error(typeof body?.detail === 'string' ? body.detail : 'Unable to open the inspection PDF. Try again.');
            }
            const url = URL.createObjectURL(await response.blob());
            if (tab && !tab.closed) {
                tab.opener = null;
                tab.location.href = url;
            }
            else {
                const download = document.createElement('a');
                download.href = url;
                download.download = 'inspection-' + job.id + '-' + job.status.toLowerCase().replace(/ /g, '-') + '.pdf';
                document.body.appendChild(download);
                download.click();
                download.remove();
            }
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
        catch (failure) {
            tab?.close();
            setError(failure instanceof Error ? failure.message : 'Unable to retrieve the PDF.');
        }
        finally {
            setLoading(false);
        }
    }
    return _jsxs("div", { id: downloadOnly ? undefined : 'inspection-report', className: "reportlink", children: [!downloadOnly && _jsxs("button", { type: "button", disabled: loading, onClick: () => retrieve(true), children: ["Open ", label.toLowerCase()] }), !downloadOnly && ' ', _jsx("button", { type: "button", disabled: loading, onClick: () => retrieve(false), children: downloadOnly ? 'Download report' : 'Download PDF' }), loading && _jsx("p", { role: "status", children: "Preparing the report\u2026" }), error && _jsx("p", { role: "alert", children: error })] });
}
function PhotoUpload({ upload, replacement = false }) {
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    async function selectPhotos(event) {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        if (!files.length)
            return;
        setPending(true);
        setError('');
        setMessage('Uploading and analyzing ' + files.length + ' photo(s)…');
        const form = new FormData();
        files.forEach(file => form.append('files', file));
        try {
            const summary = await upload(form);
            setMessage(summary ? 'Photos saved. ' + summary : files.length + ' photo(s) saved. Review their observations above.');
        }
        catch (failure) {
            setMessage('');
            setError(failure instanceof Error ? failure.message : 'Upload failed. Try again.');
        }
        finally {
            setPending(false);
        }
    }
    return _jsxs("div", { children: [_jsxs("label", { className: "upload", children: [_jsx(Upload, { size: 18 }), " ", pending ? 'Analyzing photos…' : replacement ? 'Replace photo' : 'Upload component photos', _jsx("input", { "aria-label": replacement ? "Replace photo" : "Upload component photos", type: "file", accept: "image/png,image/jpeg,image/webp", multiple: !replacement, disabled: pending, onChange: selectPhotos })] }), !replacement && _jsx("p", { children: "Choose one or more JPG, PNG, or WebP files for this component. Up to 10 MB each." }), message && _jsx("p", { role: "status", children: message }), error && _jsx("p", { role: "alert", className: "notice", children: error })] });
}
const demoAccounts = [
    { role: 'Shop Incharge', name: 'Alex Morgan', password: 'AdminDemo2026!' },
    { role: 'Technician', name: 'Sam Rivera', password: 'TechDemo2026!' },
    { role: 'QA inspector', name: 'Jordan Lee', password: 'QaDemo2026!' },
];
function LoginForm({ notice, onSignedIn }) {
    const [role, setRole] = useState('');
    const [name, setName] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    async function signIn(event) {
        event.preventDefault();
        setPending(true);
        setError('');
        try {
            const response = await fetch(apiUrl('/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, password }),
            });
            if (response.status >= 500)
                throw new Error('Could not reach the sign-in service. Check that the backend is running on port 8000.');
            const session = await response.json();
            if (!response.ok)
                throw new Error(typeof session.detail === 'string' ? session.detail : 'Sign-in failed.');
            onSignedIn(session);
        }
        catch (failure) {
            setError(failure instanceof TypeError
                ? 'Could not reach the sign-in service. Check that the backend is running on port 8000.'
                : failure instanceof Error ? failure.message : 'Sign-in failed.');
        }
        finally {
            setPending(false);
        }
    }
    return _jsx("div", { className: "loginPage", children: _jsxs("div", { className: "loginShell", children: [_jsxs("section", { className: "loginStory", "aria-label": "Flight Desk inspection workflow", children: [_jsxs("div", { className: "loginBrand", children: [_jsx("div", { className: "brandmark", children: "F" }), _jsxs("div", { children: [_jsx("strong", { children: "Flight Desk" }), _jsx("small", { children: "AIRCRAFT INSPECTION WORKSPACE" })] })] }), _jsxs("div", { className: "loginStoryMain", children: [_jsxs("div", { className: "loginTag", children: [_jsx("span", {}), " INSPECTION OPERATIONS"] }), _jsxs("h1", { children: ["From first photo", _jsx("br", {}), _jsx("em", { children: "to QA sign-off." })] }), _jsx("p", { children: "Bring aircraft evidence, AI observations, technician notes and quality review together in one clear workflow." })] }), _jsxs("div", { className: "workflowPreview", children: [_jsxs("div", { className: "workflowTop", children: [_jsx("span", { children: "INSPECTION FLOW" }), _jsxs("span", { className: "workflowState", children: [_jsx("i", {}), " READY"] })] }), _jsxs("div", { className: "workflowSteps", children: [_jsxs("div", { className: "workflowStep", children: [_jsx("span", { children: "01" }), _jsxs("div", { children: [_jsx("b", { children: "Capture" }), _jsx("small", { children: "Upload component photos" })] })] }), _jsx("div", { className: "workflowConnector" }), _jsxs("div", { className: "workflowStep", children: [_jsx("span", { children: "02" }), _jsxs("div", { children: [_jsx("b", { children: "Review" }), _jsx("small", { children: "AI drafts visual findings" })] })] }), _jsx("div", { className: "workflowConnector" }), _jsxs("div", { className: "workflowStep", children: [_jsx("span", { children: "03" }), _jsxs("div", { children: [_jsx("b", { children: "Approve" }), _jsx("small", { children: "QA makes the final decision" })] })] })] }), _jsxs("div", { className: "workflowFoot", children: [_jsx(ShieldCheck, { size: 17 }), " Human review stays in the loop"] })] }), _jsxs("div", { className: "loginStoryFooter", children: ["FLIGHT DESK ", _jsx("span", { children: "\u00B7" }), " INSPECTION WORKSPACE"] })] }), _jsx("main", { className: "loginPane", children: _jsxs("form", { className: "loginForm", onSubmit: signIn, children: [_jsxs("div", { className: "loginFormHead", children: [_jsxs("span", { className: "loginEyebrow", children: [_jsx(ScanLine, { size: 14 }), " SECURE WORKSPACE"] }), _jsx("h2", { children: "Welcome back" }), _jsx("p", { children: "Sign in to continue your inspection work." })] }), (error || notice) && _jsx("div", { className: "loginAlert", role: "alert", children: error || notice }), _jsxs("div", { className: "demoSelectBlock", children: [_jsxs("label", { htmlFor: "demo-role", children: ["Quick demo sign-in ", _jsx("span", { children: "OPTIONAL" })] }), _jsxs("select", { id: "demo-role", value: role, disabled: pending, onChange: event => {
                                            const selected = demoAccounts.find(account => account.role === event.target.value);
                                            setRole(event.target.value);
                                            setName(selected?.name ?? '');
                                            setPassword(selected?.password ?? '');
                                            setError('');
                                        }, children: [_jsx("option", { value: "", children: "Choose a demo role or enter your account" }), demoAccounts.map(account => _jsx("option", { children: account.role }, account.role))] }), _jsx("small", { children: "Selecting a role fills the demo account details below." })] }), _jsxs("div", { className: "loginField", children: [_jsx("label", { htmlFor: "login-name", children: "Account name" }), _jsxs("div", { className: "loginInputWrap", children: [_jsx(UserRound, { size: 17 }), _jsx("input", { id: "login-name", name: "name", placeholder: "Enter your account name", autoComplete: "username", value: name, onChange: event => { setName(event.target.value); setRole(''); setError(''); }, required: true, disabled: pending })] })] }), _jsxs("div", { className: "loginField", children: [_jsx("label", { htmlFor: "login-password", children: "Password" }), _jsxs("div", { className: "loginInputWrap", children: [_jsx(LockKeyhole, { size: 17 }), _jsx("input", { id: "login-password", name: "password", type: showPassword ? 'text' : 'password', placeholder: "Enter your password", autoComplete: "current-password", value: password, onChange: event => { setPassword(event.target.value); setRole(''); setError(''); }, required: true, disabled: pending }), _jsx("button", { className: "passwordToggle", type: "button", "aria-label": showPassword ? 'Hide password' : 'Show password', onClick: () => setShowPassword(value => !value), children: _jsx(_Fragment, { children: showPassword ? _jsx(EyeOff, { size: 17 }) : _jsx(Eye, { size: 17 }) }) })] })] }), _jsx("button", { className: "loginSubmit", disabled: pending, children: pending ? 'Signing in…' : _jsxs(_Fragment, { children: ["Sign in ", _jsx(ArrowRight, { size: 17 })] }) }), _jsxs("div", { className: "loginTrust", children: [_jsx("span", { children: _jsx(ShieldCheck, { size: 15 }) }), _jsxs("div", { children: [_jsx("b", { children: "Fictional demonstration environment" }), _jsx("small", { children: "Use a demo role above or sign in with your account." })] })] }), _jsx("div", { className: "loginHelp", children: "Access managed by your Flight Desk Shop Incharge" })] }) })] }) });
}
const rootElement = document.getElementById('root');
if (rootElement)
    createRoot(rootElement).render(_jsx(App, {}));
