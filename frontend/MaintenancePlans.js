import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronDown, Plus, Trash2, FileSpreadsheet, Download, Upload } from 'lucide-react';
import { apiUrl } from './api';
const DEMO_TASK_CATALOG = [
    { key: 'gearbox', component: 'Main gearbox area', description: 'Record visible external condition and any observed leakage.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false },
    { key: 'rotor', component: 'Rotor area', description: 'Record visual observations from the applicable inspection procedure.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false },
    { key: 'tail', component: 'Tail assembly', description: 'Record visual observations for the tail assembly.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false },
    { key: 'measurement', component: 'Configured measurement point', description: 'Record the value specified by the approved maintenance source.', reference: 'Demo item — approved measurement procedure required', photo_required: false, measurement_required: true, human_required: true },
];
const modeFor = (task) => task.measurement_required ? 'measurement' : task.photo_required ? (task.human_required === false ? 'ai_photo' : 'photo_check') : 'physical';
const modeLabels = { ai_photo: 'Photo — AI drafts observation', photo_check: 'Photo plus technician check', physical: 'Physical check', measurement: 'Measurement' };
const modeLabel = (mode) => modeLabels[mode] || 'Physical check';
function applyMode(task, mode) {
    return { ...task,
        photo_required: mode === 'ai_photo' || mode === 'photo_check',
        measurement_required: mode === 'measurement',
        human_required: mode !== 'ai_photo',
    };
}
export default function MaintenancePlans({ schedules, call, action, isAdmin }) {
    const [versionsByPlan, setVersionsByPlan] = useState({});
    const [selectedId, setSelectedId] = useState(null);
    const [draft, setDraft] = useState([]);
    const [source, setSource] = useState('');
    const [editing, setEditing] = useState(false);
    const [editingPlan, setEditingPlan] = useState(false);
    const [editProgramme, setEditProgramme] = useState('');
    const [editInterval, setEditInterval] = useState('');
    const [editCustomInterval, setEditCustomInterval] = useState('');
    const [taskToAdd, setTaskToAdd] = useState('');
    const [newProgramme, setNewProgramme] = useState(false);
    const [customTaskOpen, setCustomTaskOpen] = useState(false);
    const [customTask, setCustomTask] = useState({ component: '', description: '', reference: '', mode: 'ai_photo' });
    const [planInterval, setPlanInterval] = useState('200h');
    const [importBusy, setImportBusy] = useState(false);
    const [importError, setImportError] = useState('');
    const [importedTasks, setImportedTasks] = useState([]);
    const [importedSource, setImportedSource] = useState('');
    const programmes = useMemo(() => Array.from(new Set(schedules.map(item => item.programme).filter(Boolean))), [schedules]);
    async function loadPlanVersions(id) {
        const rows = await call(`/schedules/${id}/checklists`);
        setVersionsByPlan(old => ({ ...old, [id]: rows }));
        return rows;
    }
    useEffect(() => {
        let active = true;
        Promise.all(schedules.map(async (plan) => {
            try {
                return [plan.id, await call(`/schedules/${plan.id}/checklists`)];
            }
            catch {
                return [plan.id, []];
            }
        })).then(rows => {
            if (active)
                setVersionsByPlan(Object.fromEntries(rows));
        });
        return () => { active = false; };
        // The plan IDs are the only input; parent refreshes change this key when plans are created.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [schedules.map(plan => plan.id).join(',')]);
    const selectedPlan = schedules.find(item => item.id === selectedId);
    const versions = selectedId ? versionsByPlan[selectedId] || [] : [];
    const activeList = versions[0];
    const availableTasks = DEMO_TASK_CATALOG.filter(item => !draft.some(existing => existing.key === item.key));
    function openPlan(id) {
        setSelectedId(id);
        setEditing(false);
        setCustomTaskOpen(false);
        setImportedTasks([]);
        setImportedSource('');
        setImportError('');
        if (!(versionsByPlan[id] || []).length)
            loadPlanVersions(id).catch(() => { });
    }
    function startNewRevision() {
        setImportedTasks([]);
        setImportedSource('');
        setImportError('');
        setDraft((activeList?.tasks || []).map((task) => ({ ...task })));
        setSource(activeList?.source || 'Demonstration task list — not approved for maintenance');
        setTaskToAdd('');
        setEditing(true);
    }
    function addCatalogTask() {
        const item = DEMO_TASK_CATALOG.find(task => task.key === taskToAdd);
        if (!item)
            return;
        setDraft(previous => [...previous, { ...item }]);
        setTaskToAdd('');
    }
    function addCustomTask() {
        if (!customTask.component.trim() || !customTask.description.trim() || !customTask.reference.trim())
            return;
        const key = 'custom_' + customTask.component.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now();
        setDraft(previous => [...previous, applyMode({
                key,
                component: customTask.component.trim(),
                description: customTask.description.trim(),
                reference: customTask.reference.trim(),
            }, customTask.mode)]);
        setCustomTask({ component: '', description: '', reference: '', mode: 'ai_photo' });
        setCustomTaskOpen(false);
    }
    function createPlan(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form).entries());
        const programme = values.programme === '__new' ? values.new_programme.trim() : values.programme;
        if (!programme)
            return;
        let intervalHours = null;
        let intervalDays = null;
        if (planInterval.endsWith('h'))
            intervalHours = Number(planInterval.slice(0, -1));
        else if (planInterval === 'custom_hours')
            intervalHours = Number(values.custom_interval);
        else if (planInterval === 'custom_days')
            intervalDays = Number(values.custom_interval);
        if ((!intervalHours && !intervalDays) || (intervalHours !== null && intervalHours <= 0) || (intervalDays !== null && intervalDays <= 0))
            return;
        const intervalName = intervalHours ? `${intervalHours}-hour` : `${intervalDays}-day`;
        action(async () => {
            const created = await call('/schedules', { method: 'POST', body: JSON.stringify({
                    programme,
                    name: `${intervalName} scheduled inspection`,
                    interval_hours: intervalHours,
                    interval_days: intervalDays,
                    warning_hours: 5,
                    warning_days: 7,
                }) });
            setSelectedId(created.id);
            setEditing(false);
            form.reset();
            setNewProgramme(false);
            setPlanInterval('200h');
        });
    }
    function startPlanEdit() {
        if (!selectedPlan)
            return;
        setEditProgramme(selectedPlan.programme);
        if (selectedPlan.interval_hours) {
            const preset = [200, 400, 600, 1000].includes(Number(selectedPlan.interval_hours)) ? `${selectedPlan.interval_hours}h` : 'custom_hours';
            setEditInterval(preset);
            setEditCustomInterval(String(selectedPlan.interval_hours));
        }
        else {
            setEditInterval('custom_days');
            setEditCustomInterval(String(selectedPlan.interval_days || ''));
        }
        setEditingPlan(true);
    }
    function savePlanEdit(event) {
        event.preventDefault();
        if (!selectedPlan)
            return;
        const hours = editInterval.endsWith('h') ? Number(editInterval.slice(0, -1)) : editInterval === 'custom_hours' ? Number(editCustomInterval) : null;
        const days = editInterval === 'custom_days' ? Number(editCustomInterval) : null;
        if ((!hours && !days) || (hours !== null && hours <= 0) || (days !== null && days <= 0))
            return;
        const intervalName = hours ? `${hours}-hour` : `${days}-day`;
        action(async () => {
            await call(`/schedules/${selectedPlan.id}`, { method: 'PUT', body: JSON.stringify({
                    programme: editProgramme,
                    name: `${intervalName} scheduled inspection`,
                    interval_hours: hours,
                    interval_days: days,
                    warning_hours: selectedPlan.warning_hours || 5,
                    warning_days: selectedPlan.warning_days || 7,
                }) });
            setEditingPlan(false);
        });
    }
    async function previewWorkbook(file) {
        if (!selectedId)
            return;
        setImportBusy(true);
        setImportError('');
        setImportedTasks([]);
        try {
            const data = new FormData();
            data.append('file', file);
            const response = await call(`/schedules/${selectedId}/checklists/import-preview`, { method: 'POST', body: data });
            setImportedTasks(response.tasks);
            setImportedSource(response.source);
        }
        catch (error) {
            setImportError(error instanceof Error ? error.message : 'Could not read this workbook.');
        }
        finally {
            setImportBusy(false);
        }
    }
    function applyWorkbook(mode) {
        const next = importedTasks.map(task => ({ ...task }));
        if (mode === 'replace')
            setDraft(next);
        else
            setDraft(previous => {
                const used = new Set(previous.map(task => String(task.key)));
                return [...previous, ...next.map((task, index) => {
                        const base = String(task.key || `imported_${index + 1}`);
                        let key = base;
                        let suffix = 2;
                        while (used.has(key))
                            key = `${base}_${suffix++}`;
                        used.add(key);
                        return { ...task, key };
                    })];
            });
        setSource(previous => mode === 'replace' || !previous.trim() ? importedSource : `${previous}; ${importedSource}`);
        setImportedTasks([]);
        setImportedSource('');
        setImportError('');
    }
    async function saveChecklist(event) {
        event.preventDefault();
        if (!selectedId || !draft.length || !source.trim())
            return;
        const normalized = draft.map(task => ({
            ...task,
            component: String(task.component || '').trim(),
            description: String(task.description || '').trim(),
            reference: String(task.reference || '').trim(),
        }));
        await action(async () => {
            await call(`/schedules/${selectedId}/checklists`, { method: 'POST', body: JSON.stringify({ source: source.trim(), tasks: normalized }) });
            await loadPlanVersions(selectedId);
            setEditing(false);
        });
    }
    return _jsxs(_Fragment, { children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "WHEN WORK BECOMES DUE" }), _jsx("h1", { children: "Maintenance plans" }), _jsx("p", { children: "A plan sets the interval. Its task list tells the technician what evidence to collect." })] }) }), _jsx("div", { className: "cautionNote", children: "The built-in task list is fictional demo content. AI research image datasets are not aircraft maintenance instructions. Use the operator-approved maintenance programme and manual references for real work." }), isAdmin && _jsxs("details", { className: "card setupDetails", children: [_jsxs("summary", { children: [_jsx(Plus, { size: 17 }), " Add maintenance plan"] }), _jsxs("form", { className: "setupForm", onSubmit: createPlan, children: [_jsxs("label", { children: ["Maintenance programme", _jsxs("select", { name: "programme", defaultValue: programmes[0] || '', onChange: event => setNewProgramme(event.target.value === '__new'), required: true, children: [_jsx("option", { value: "", disabled: true, children: "Select programme" }), programmes.map(item => _jsx("option", { value: item, children: item }, item)), _jsx("option", { value: "__new", children: "Add a new programme\u2026" })] })] }), newProgramme && _jsxs("label", { children: ["New programme name", _jsx("input", { name: "new_programme", placeholder: "Programme name", required: true })] }), _jsxs("label", { children: ["Inspection interval", _jsxs("select", { value: planInterval, onChange: event => setPlanInterval(event.target.value), children: [_jsx("option", { value: "200h", children: "Every 200 flight hours" }), _jsx("option", { value: "400h", children: "Every 400 flight hours" }), _jsx("option", { value: "600h", children: "Every 600 flight hours" }), _jsx("option", { value: "1000h", children: "Every 1,000 flight hours" }), _jsx("option", { value: "custom_hours", children: "Custom flight-hour interval" }), _jsx("option", { value: "custom_days", children: "Calendar interval" })] })] }), (planInterval === 'custom_hours' || planInterval === 'custom_days') && _jsxs("label", { children: [planInterval === 'custom_days' ? 'Days between inspections' : 'Flight hours between inspections', _jsx("input", { name: "custom_interval", type: "number", min: "1", step: "1", placeholder: "Enter interval", required: true })] }), _jsxs("button", { className: "primary", children: [_jsx(CalendarClock, { size: 16 }), " Create plan"] })] }), _jsx("small", { className: "setupNote", children: "Creating a plan sets when work becomes due. Choose a plan below to add its inspection tasks." })] }), _jsxs("div", { className: "card", children: [_jsx("h2", { children: "Configured plans" }), schedules.length === 0 ? _jsx("p", { children: "No maintenance plans configured." }) : _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "PLAN" }), _jsx("th", { children: "APPLIES TO" }), _jsx("th", { children: "DUE EVERY" }), _jsx("th", { children: "TASK LIST" }), _jsx("th", {})] }) }), _jsx("tbody", { children: schedules.map(plan => {
                                    const list = versionsByPlan[plan.id]?.[0];
                                    const trigger = plan.interval_hours ? `${plan.interval_hours} flight hours` : `${plan.interval_days} calendar days`;
                                    return _jsxs("tr", { children: [_jsx("td", { children: _jsx("b", { children: plan.name }) }), _jsx("td", { children: plan.programme }), _jsx("td", { children: trigger }), _jsx("td", { children: list ? `Revision ${list.version} · ${list.tasks.length} tasks` : 'Task list not loaded' }), _jsx("td", { children: _jsx("button", { className: "textbutton", onClick: () => openPlan(plan.id), children: selectedId === plan.id ? 'Selected' : 'Configure tasks' }) })] }, plan.id);
                                }) })] })] }), selectedPlan && _jsxs("div", { className: "card", children: [_jsxs("div", { className: "planHeader", children: [_jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: selectedPlan.programme }), _jsx("h2", { children: selectedPlan.name }), _jsxs("p", { children: ["Due every ", selectedPlan.interval_hours ? `${selectedPlan.interval_hours} flight hours` : `${selectedPlan.interval_days} days`, "."] })] }), _jsxs("div", { children: [_jsx("button", { onClick: startPlanEdit, children: "Edit interval" }), ' ', _jsx("button", { onClick: () => { setSelectedId(null); setEditing(false); setEditingPlan(false); }, children: "Close" })] })] }), editingPlan && _jsxs("form", { className: "setupForm planEditForm", onSubmit: savePlanEdit, children: [_jsxs("label", { children: ["Maintenance programme", _jsx("select", { value: editProgramme, onChange: event => setEditProgramme(event.target.value), required: true, children: programmes.map(programme => _jsx("option", { children: programme }, programme)) })] }), _jsxs("label", { children: ["Inspection interval", _jsxs("select", { value: editInterval, onChange: event => setEditInterval(event.target.value), children: [_jsx("option", { value: "200h", children: "Every 200 flight hours" }), _jsx("option", { value: "400h", children: "Every 400 flight hours" }), _jsx("option", { value: "600h", children: "Every 600 flight hours" }), _jsx("option", { value: "1000h", children: "Every 1,000 flight hours" }), _jsx("option", { value: "custom_hours", children: "Custom flight-hour interval" }), _jsx("option", { value: "custom_days", children: "Calendar interval" })] })] }), (editInterval === 'custom_hours' || editInterval === 'custom_days') && _jsxs("label", { children: [editInterval === 'custom_days' ? 'Days between inspections' : 'Flight hours between inspections', _jsx("input", { type: "number", min: "1", step: "1", value: editCustomInterval, onChange: event => setEditCustomInterval(event.target.value), required: true })] }), _jsx("button", { className: "primary", children: "Save plan revision" }), _jsx("button", { type: "button", onClick: () => setEditingPlan(false), children: "Cancel" })] }), activeList ? _jsxs(_Fragment, { children: [_jsxs("div", { className: "planNotice", children: [_jsxs("b", { children: ["Active task list \u00B7 Revision ", activeList.version] }), _jsx("span", { children: "New inspections use this revision. Jobs already open keep the task list they started with." })] }), activeList.tasks.map((task) => _jsxs("div", { className: "row", children: [_jsxs("div", { children: [_jsx("b", { children: task.component }), _jsx("small", { children: task.description }), _jsxs("small", { children: ["Reference: ", task.reference] })] }), _jsx("span", { children: modeLabel(modeFor(task)) })] }, task.key)), _jsxs("details", { className: "historyDetails", children: [_jsx("summary", { children: "Revision history" }), versions.map((revision) => _jsxs("div", { className: "historyRow", children: [_jsxs("b", { children: ["Revision ", revision.version] }), _jsx("span", { children: revision.source }), _jsx("small", { children: revision.tasks.map((task) => task.component).join(' · ') })] }, revision.id))] })] }) : _jsx("p", { children: "This plan has no task list yet. Add tasks from the demo catalogue or create a custom task with its approved maintenance reference." }), isAdmin && !editing && _jsxs("button", { className: "primary", onClick: startNewRevision, children: [_jsx(Plus, { size: 16 }), activeList ? 'Create new task-list revision' : 'Create task list'] }), isAdmin && editing && _jsxs("form", { className: "taskListEditor", onSubmit: saveChecklist, children: [_jsx("div", { className: "eyebrow", children: "TASK-LIST BUILDER" }), _jsx("h3", { children: activeList ? 'Create a revised task list' : 'Create the task list for this plan' }), _jsx("p", { children: "Pick a task instead of entering JSON. Photo tasks default to an AI draft; the technician still reviews it. Measurements remain recorded from the actual tool reading." }), _jsxs("label", { children: ["Checklist source / maintenance programme reference", _jsx("input", { value: source, onChange: event => setSource(event.target.value), placeholder: "Document title and revision", required: true })] }), _jsxs("div", { className: "workbookImport", children: [_jsxs("div", { className: "workbookImportHead", children: [_jsx("span", { className: "workbookIcon", children: _jsx(FileSpreadsheet, { size: 19 }) }), _jsxs("div", { children: [_jsx("b", { children: "Upload checklist from Excel" }), _jsx("small", { children: "Import task rows from an .xlsx workbook, review them, then save the checklist revision." })] })] }), _jsxs("div", { className: "workbookImportActions", children: [_jsxs("a", { href: apiUrl('/checklist-template'), className: "templateLink", children: [_jsx(Download, { size: 15 }), " Download Excel template"] }), _jsxs("label", { className: "workbookUpload", children: [_jsx(Upload, { size: 16 }), importBusy ? 'Reading workbook…' : 'Choose Excel file', _jsx("input", { type: "file", accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", disabled: importBusy, onChange: event => { const file = event.target.files?.[0]; if (file)
                                                            void previewWorkbook(file); event.target.value = ''; } })] })] }), _jsx("small", { className: "workbookHint", children: "Required columns: Component, Task Description, Approved Reference, Evidence Type." }), importError && _jsx("div", { className: "workbookError", role: "alert", children: importError }), importedTasks.length > 0 && _jsxs("div", { className: "workbookPreview", children: [_jsxs("b", { children: ["Found ", importedTasks.length, " checklist ", importedTasks.length === 1 ? 'item' : 'items'] }), _jsxs("span", { children: [importedTasks.slice(0, 4).map(task => task.component).join(' · '), importedTasks.length > 4 ? ` · +${importedTasks.length - 4} more` : ''] }), _jsxs("div", { children: [_jsx("button", { type: "button", className: "primary", onClick: () => applyWorkbook('replace'), children: "Use imported checklist" }), draft.length > 0 && _jsx("button", { type: "button", onClick: () => applyWorkbook('append'), children: "Add to current draft" })] })] })] }), draft.map((task, index) => _jsxs("div", { className: "taskEditorRow", children: [_jsxs("div", { className: "taskEditorInfo", children: [_jsx("b", { children: task.component }), _jsx("small", { children: task.description }), _jsxs("label", { children: ["Approved task reference", _jsx("input", { value: task.reference || '', onChange: event => setDraft(old => old.map((item, i) => i === index ? { ...item, reference: event.target.value } : item)), required: true })] })] }), _jsxs("select", { "aria-label": `Evidence type for ${task.component}`, value: modeFor(task), onChange: event => setDraft(old => old.map((item, i) => i === index ? applyMode(item, event.target.value) : item)), children: [_jsx("option", { value: "ai_photo", children: "Photo \u2014 AI drafts observation" }), _jsx("option", { value: "photo_check", children: "Photo plus technician check" }), _jsx("option", { value: "physical", children: "Physical check" }), _jsx("option", { value: "measurement", children: "Measurement" })] }), _jsx("button", { type: "button", "aria-label": `Remove ${task.component}`, onClick: () => setDraft(old => old.filter((_, i) => i !== index)), children: _jsx(Trash2, { size: 16 }) })] }, task.key)), _jsxs("div", { className: "addTaskRow", children: [_jsxs("select", { value: taskToAdd, onChange: event => setTaskToAdd(event.target.value), children: [_jsx("option", { value: "", children: "Select a task from the demo catalogue" }), availableTasks.map(task => _jsxs("option", { value: task.key, children: [task.component, " \u2014 ", modeLabel(modeFor(task))] }, task.key))] }), _jsxs("button", { type: "button", onClick: addCatalogTask, disabled: !taskToAdd, children: [_jsx(Plus, { size: 16 }), " Add task"] }), _jsxs("button", { type: "button", className: "textbutton", onClick: () => setCustomTaskOpen(old => !old), children: [_jsx(ChevronDown, { size: 15 }), " Custom task"] })] }), customTaskOpen && _jsxs("div", { className: "customTaskForm", children: [_jsxs("label", { children: ["Inspection area", _jsx("input", { value: customTask.component, onChange: event => setCustomTask(old => ({ ...old, component: event.target.value })), placeholder: "Component or area", required: true })] }), _jsxs("label", { children: ["What must be checked?", _jsx("input", { value: customTask.description, onChange: event => setCustomTask(old => ({ ...old, description: event.target.value })), placeholder: "Task description", required: true })] }), _jsxs("label", { children: ["Approved manual reference", _jsx("input", { value: customTask.reference, onChange: event => setCustomTask(old => ({ ...old, reference: event.target.value })), placeholder: "Manual, chapter, task and revision", required: true })] }), _jsxs("label", { children: ["Evidence", _jsxs("select", { value: customTask.mode, onChange: event => setCustomTask(old => ({ ...old, mode: event.target.value })), children: [_jsx("option", { value: "ai_photo", children: "Photo \u2014 AI drafts observation" }), _jsx("option", { value: "physical", children: "Physical check" }), _jsx("option", { value: "measurement", children: "Measurement" })] })] }), _jsxs("button", { type: "button", className: "primary", onClick: addCustomTask, disabled: !customTask.component.trim() || !customTask.description.trim() || !customTask.reference.trim(), children: [_jsx(Plus, { size: 15 }), " Add custom task"] })] }), _jsxs("div", { className: "taskEditorActions", children: [_jsx("button", { type: "button", onClick: () => setEditing(false), children: "Cancel" }), _jsxs("button", { className: "primary", disabled: !draft.length || !source.trim(), children: [_jsx(Check, { size: 16 }), " Save task-list revision"] })] }), _jsx("div", { className: "cautionNote", children: "The built-in task catalogue is fictional demonstration content. It is not manufacturer data or an approved maintenance checklist. Do not use it to perform or release aircraft maintenance." })] })] })] });
}
