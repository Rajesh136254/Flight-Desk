import React, {useEffect, useMemo, useState} from 'react';
import {CalendarClock, Check, ChevronDown, Plus, Trash2, FileSpreadsheet, Download, Upload} from 'lucide-react';
import {apiUrl} from './api';

type Item = Record<string, any>;
type Props = {
  schedules: Item[];
  call: (path: string, options?: RequestInit) => Promise<any>;
  action: (fn: () => Promise<any>) => Promise<void> | void;
  isAdmin: boolean;
};

const DEMO_TASK_CATALOG: Item[] = [
  {key: 'gearbox', component: 'Main gearbox area', description: 'Record visible external condition and any observed leakage.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false},
  {key: 'rotor', component: 'Rotor area', description: 'Record visual observations from the applicable inspection procedure.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false},
  {key: 'tail', component: 'Tail assembly', description: 'Record visual observations for the tail assembly.', reference: 'Demo item — approved maintenance reference required', photo_required: true, measurement_required: false, human_required: false},
  {key: 'measurement', component: 'Configured measurement point', description: 'Record the value specified by the approved maintenance source.', reference: 'Demo item — approved measurement procedure required', photo_required: false, measurement_required: true, human_required: true},
];

const modeFor = (task: Item) => task.measurement_required ? 'measurement' : task.photo_required ? (task.human_required === false ? 'ai_photo' : 'photo_check') : 'physical';
const modeLabels: Record<string, string> = {ai_photo: 'Photo — AI drafts observation', photo_check: 'Photo plus technician check', physical: 'Physical check', measurement: 'Measurement'};
const modeLabel = (mode: string) => modeLabels[mode] || 'Physical check';

function applyMode(task: Item, mode: string) {
  return {...task,
    photo_required: mode === 'ai_photo' || mode === 'photo_check',
    measurement_required: mode === 'measurement',
    human_required: mode !== 'ai_photo',
  };
}

export default function MaintenancePlans({schedules, call, action, isAdmin}: Props) {
  const [versionsByPlan, setVersionsByPlan] = useState<Record<number, Item[]>>({});
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Item[]>([]);
  const [source, setSource] = useState('');
  const [editing, setEditing] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [editProgramme, setEditProgramme] = useState('');
  const [editInterval, setEditInterval] = useState('');
  const [editCustomInterval, setEditCustomInterval] = useState('');
  const [taskToAdd, setTaskToAdd] = useState('');
  const [newProgramme, setNewProgramme] = useState(false);
  const [customTaskOpen, setCustomTaskOpen] = useState(false);
  const [customTask, setCustomTask] = useState({component: '', description: '', reference: '', mode: 'ai_photo'});
  const [planInterval, setPlanInterval] = useState('200h');
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState('');
  const [importedTasks, setImportedTasks] = useState<Item[]>([]);
  const [importedSource, setImportedSource] = useState('');
  const programmes = useMemo(() => Array.from(new Set(schedules.map(item => item.programme).filter(Boolean))), [schedules]);

  async function loadPlanVersions(id: number) {
    const rows = await call(`/schedules/${id}/checklists`);
    setVersionsByPlan(old => ({...old, [id]: rows}));
    return rows;
  }

  useEffect(() => {
    let active = true;
    Promise.all(schedules.map(async plan => {
      try { return [plan.id, await call(`/schedules/${plan.id}/checklists`)] as const; }
      catch { return [plan.id, []] as const; }
    })).then(rows => {
      if (active) setVersionsByPlan(Object.fromEntries(rows));
    });
    return () => {active = false;};
  // The plan IDs are the only input; parent refreshes change this key when plans are created.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedules.map(plan => plan.id).join(',')]);

  const selectedPlan = schedules.find(item => item.id === selectedId);
  const versions = selectedId ? versionsByPlan[selectedId] || [] : [];
  const activeList = versions[0];
  const availableTasks = DEMO_TASK_CATALOG.filter(item => !draft.some(existing => existing.key === item.key));

  function openPlan(id: number) {
    setSelectedId(id);
    setEditing(false);
    setCustomTaskOpen(false);
    setImportedTasks([]); setImportedSource(''); setImportError('');
    if (!(versionsByPlan[id] || []).length) loadPlanVersions(id).catch(() => {});
  }

  function startNewRevision() {
    setImportedTasks([]); setImportedSource(''); setImportError('');
    setDraft((activeList?.tasks || []).map((task: Item) => ({...task})));
    setSource(activeList?.source || 'Demonstration task list — not approved for maintenance');
    setTaskToAdd('');
    setEditing(true);
  }

  function addCatalogTask() {
    const item = DEMO_TASK_CATALOG.find(task => task.key === taskToAdd);
    if (!item) return;
    setDraft(previous => [...previous, {...item}]);
    setTaskToAdd('');
  }

  function addCustomTask() {
    if (!customTask.component.trim() || !customTask.description.trim() || !customTask.reference.trim()) return;
    const key = 'custom_' + customTask.component.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now();
    setDraft(previous => [...previous, applyMode({
      key,
      component: customTask.component.trim(),
      description: customTask.description.trim(),
      reference: customTask.reference.trim(),
    }, customTask.mode)]);
    setCustomTask({component: '', description: '', reference: '', mode: 'ai_photo'});
    setCustomTaskOpen(false);
  }

  function createPlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const programme = values.programme === '__new' ? values.new_programme.trim() : values.programme;
    if (!programme) return;
    let intervalHours: number | null = null;
    let intervalDays: number | null = null;
    if (planInterval.endsWith('h')) intervalHours = Number(planInterval.slice(0, -1));
    else if (planInterval === 'custom_hours') intervalHours = Number(values.custom_interval);
    else if (planInterval === 'custom_days') intervalDays = Number(values.custom_interval);
    if ((!intervalHours && !intervalDays) || (intervalHours !== null && intervalHours <= 0) || (intervalDays !== null && intervalDays <= 0)) return;
    const intervalName = intervalHours ? `${intervalHours}-hour` : `${intervalDays}-day`;
    action(async () => {
      const created = await call('/schedules', {method: 'POST', body: JSON.stringify({
        programme,
        name: `${intervalName} scheduled inspection`,
        interval_hours: intervalHours,
        interval_days: intervalDays,
        warning_hours: 5,
        warning_days: 7,
      })});
      setSelectedId(created.id);
      setEditing(false);
      form.reset();
      setNewProgramme(false);
      setPlanInterval('200h');
    });
  }

  function startPlanEdit() {
    if (!selectedPlan) return;
    setEditProgramme(selectedPlan.programme);
    if (selectedPlan.interval_hours) {
      const preset = [200, 400, 600, 1000].includes(Number(selectedPlan.interval_hours)) ? `${selectedPlan.interval_hours}h` : 'custom_hours';
      setEditInterval(preset);
      setEditCustomInterval(String(selectedPlan.interval_hours));
    } else {
      setEditInterval('custom_days');
      setEditCustomInterval(String(selectedPlan.interval_days || ''));
    }
    setEditingPlan(true);
  }

  function savePlanEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPlan) return;
    const hours = editInterval.endsWith('h') ? Number(editInterval.slice(0, -1)) : editInterval === 'custom_hours' ? Number(editCustomInterval) : null;
    const days = editInterval === 'custom_days' ? Number(editCustomInterval) : null;
    if ((!hours && !days) || (hours !== null && hours <= 0) || (days !== null && days <= 0)) return;
    const intervalName = hours ? `${hours}-hour` : `${days}-day`;
    action(async () => {
      await call(`/schedules/${selectedPlan.id}`, {method: 'PUT', body: JSON.stringify({
        programme: editProgramme,
        name: `${intervalName} scheduled inspection`,
        interval_hours: hours,
        interval_days: days,
        warning_hours: selectedPlan.warning_hours || 5,
        warning_days: selectedPlan.warning_days || 7,
      })});
      setEditingPlan(false);
    });
  }


  async function previewWorkbook(file: File) {
    if (!selectedId) return;
    setImportBusy(true); setImportError(''); setImportedTasks([]);
    try {
      const data = new FormData(); data.append('file', file);
      const response = await call(`/schedules/${selectedId}/checklists/import-preview`, {method: 'POST', body: data});
      setImportedTasks(response.tasks); setImportedSource(response.source);
    } catch (error) { setImportError(error instanceof Error ? error.message : 'Could not read this workbook.'); }
    finally { setImportBusy(false); }
  }

  function applyWorkbook(mode: 'replace' | 'append') {
    const next = importedTasks.map(task => ({...task}));
    if (mode === 'replace') setDraft(next);
    else setDraft(previous => {
      const used = new Set(previous.map(task => String(task.key)));
      return [...previous, ...next.map((task, index) => {
        const base = String(task.key || `imported_${index + 1}`); let key = base; let suffix = 2;
        while (used.has(key)) key = `${base}_${suffix++}`;
        used.add(key); return {...task, key};
      })];
    });
    setSource(previous => mode === 'replace' || !previous.trim() ? importedSource : `${previous}; ${importedSource}`);
    setImportedTasks([]); setImportedSource(''); setImportError('');
  }

  async function saveChecklist(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !draft.length || !source.trim()) return;
    const normalized = draft.map(task => ({
      ...task,
      component: String(task.component || '').trim(),
      description: String(task.description || '').trim(),
      reference: String(task.reference || '').trim(),
    }));
    await action(async () => {
      await call(`/schedules/${selectedId}/checklists`, {method: 'POST', body: JSON.stringify({source: source.trim(), tasks: normalized})});
      await loadPlanVersions(selectedId);
      setEditing(false);
    });
  }

  return <>
    <div className="heading">
      <div><div className="eyebrow">WHEN WORK BECOMES DUE</div><h1>Maintenance plans</h1>
        <p>A plan sets the interval. Its task list tells the technician what evidence to collect.</p>
      </div>
    </div>
    <div className="cautionNote">The built-in task list is fictional demo content. AI research image datasets are not aircraft maintenance instructions. Use the operator-approved maintenance programme and manual references for real work.</div>

    {isAdmin && <details className="card setupDetails">
      <summary><Plus size={17}/> Add maintenance plan</summary>
      <form className="setupForm" onSubmit={createPlan}>
        <label>Maintenance programme<select name="programme" defaultValue={programmes[0] || ''} onChange={event => setNewProgramme(event.target.value === '__new')} required>
          <option value="" disabled>Select programme</option>
          {programmes.map(item => <option key={item} value={item}>{item}</option>)}
          <option value="__new">Add a new programme…</option>
        </select></label>
        {newProgramme && <label>New programme name<input name="new_programme" placeholder="Programme name" required/></label>}
        <label>Inspection interval<select value={planInterval} onChange={event => setPlanInterval(event.target.value)}>
          <option value="200h">Every 200 flight hours</option><option value="400h">Every 400 flight hours</option>
          <option value="600h">Every 600 flight hours</option><option value="1000h">Every 1,000 flight hours</option>
          <option value="custom_hours">Custom flight-hour interval</option><option value="custom_days">Calendar interval</option>
        </select></label>
        {(planInterval === 'custom_hours' || planInterval === 'custom_days') && <label>{planInterval === 'custom_days' ? 'Days between inspections' : 'Flight hours between inspections'}<input name="custom_interval" type="number" min="1" step="1" placeholder="Enter interval" required/></label>}
        <button className="primary"><CalendarClock size={16}/> Create plan</button>
      </form>
      <small className="setupNote">Creating a plan sets when work becomes due. Choose a plan below to add its inspection tasks.</small>
    </details>}

    <div className="card">
      <h2>Configured plans</h2>
      {schedules.length === 0 ? <p>No maintenance plans configured.</p> : <table>
        <thead><tr><th>PLAN</th><th>APPLIES TO</th><th>DUE EVERY</th><th>TASK LIST</th><th></th></tr></thead>
        <tbody>{schedules.map(plan => {
          const list = versionsByPlan[plan.id]?.[0];
          const trigger = plan.interval_hours ? `${plan.interval_hours} flight hours` : `${plan.interval_days} calendar days`;
          return <tr key={plan.id}>
            <td><b>{plan.name}</b></td><td>{plan.programme}</td><td>{trigger}</td>
            <td>{list ? `Revision ${list.version} · ${list.tasks.length} tasks` : 'Task list not loaded'}</td>
            <td><button className="textbutton" onClick={() => openPlan(plan.id)}>{selectedId === plan.id ? 'Selected' : 'Configure tasks'}</button></td>
          </tr>;
        })}</tbody>
      </table>}
    </div>

    {selectedPlan && <div className="card">
      <div className="planHeader"><div><div className="eyebrow">{selectedPlan.programme}</div><h2>{selectedPlan.name}</h2><p>Due every {selectedPlan.interval_hours ? `${selectedPlan.interval_hours} flight hours` : `${selectedPlan.interval_days} days`}.</p></div><div><button onClick={startPlanEdit}>Edit interval</button>{' '}<button onClick={() => {setSelectedId(null); setEditing(false); setEditingPlan(false);}}>Close</button></div></div>
      {editingPlan && <form className="setupForm planEditForm" onSubmit={savePlanEdit}>
        <label>Maintenance programme<select value={editProgramme} onChange={event => setEditProgramme(event.target.value)} required>{programmes.map(programme => <option key={programme}>{programme}</option>)}</select></label>
        <label>Inspection interval<select value={editInterval} onChange={event => setEditInterval(event.target.value)}>
          <option value="200h">Every 200 flight hours</option><option value="400h">Every 400 flight hours</option><option value="600h">Every 600 flight hours</option><option value="1000h">Every 1,000 flight hours</option><option value="custom_hours">Custom flight-hour interval</option><option value="custom_days">Calendar interval</option>
        </select></label>
        {(editInterval === 'custom_hours' || editInterval === 'custom_days') && <label>{editInterval === 'custom_days' ? 'Days between inspections' : 'Flight hours between inspections'}<input type="number" min="1" step="1" value={editCustomInterval} onChange={event => setEditCustomInterval(event.target.value)} required/></label>}
        <button className="primary">Save plan revision</button><button type="button" onClick={() => setEditingPlan(false)}>Cancel</button>
      </form>}
      {activeList ? <>
        <div className="planNotice"><b>Active task list · Revision {activeList.version}</b><span>New inspections use this revision. Jobs already open keep the task list they started with.</span></div>
        {activeList.tasks.map((task: Item) => <div className="row" key={task.key}>
          <div><b>{task.component}</b><small>{task.description}</small><small>Reference: {task.reference}</small></div>
          <span>{modeLabel(modeFor(task))}</span>
        </div>)}
        <details className="historyDetails"><summary>Revision history</summary>
          {versions.map((revision: Item) => <div className="historyRow" key={revision.id}><b>Revision {revision.version}</b><span>{revision.source}</span><small>{revision.tasks.map((task: Item) => task.component).join(' · ')}</small></div>)}
        </details>
      </> : <p>This plan has no task list yet. Add tasks from the demo catalogue or create a custom task with its approved maintenance reference.</p>}

      {isAdmin && !editing && <button className="primary" onClick={startNewRevision}><Plus size={16}/>{activeList ? 'Create new task-list revision' : 'Create task list'}</button>}
      {isAdmin && editing && <form className="taskListEditor" onSubmit={saveChecklist}>
        <div className="eyebrow">TASK-LIST BUILDER</div><h3>{activeList ? 'Create a revised task list' : 'Create the task list for this plan'}</h3>
        <p>Pick a task instead of entering JSON. Photo tasks default to an AI draft; the technician still reviews it. Measurements remain recorded from the actual tool reading.</p>
        <label>Checklist source / maintenance programme reference<input value={source} onChange={event => setSource(event.target.value)} placeholder="Document title and revision" required/></label>
        <div className="workbookImport">
          <div className="workbookImportHead"><span className="workbookIcon"><FileSpreadsheet size={19}/></span><div><b>Upload checklist from Excel</b><small>Import task rows from an .xlsx workbook, review them, then save the checklist revision.</small></div></div>
          <div className="workbookImportActions"><a href={apiUrl('/checklist-template')} className="templateLink"><Download size={15}/> Download Excel template</a><label className="workbookUpload"><Upload size={16}/>{importBusy ? 'Reading workbook…' : 'Choose Excel file'}<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={importBusy} onChange={event => {const file = event.target.files?.[0]; if (file) void previewWorkbook(file); event.target.value = '';}}/></label></div>
          <small className="workbookHint">Required columns: Component, Task Description, Approved Reference, Evidence Type.</small>
          {importError && <div className="workbookError" role="alert">{importError}</div>}
          {importedTasks.length > 0 && <div className="workbookPreview"><b>Found {importedTasks.length} checklist {importedTasks.length === 1 ? 'item' : 'items'}</b><span>{importedTasks.slice(0, 4).map(task => task.component).join(' · ')}{importedTasks.length > 4 ? ` · +${importedTasks.length - 4} more` : ''}</span><div><button type="button" className="primary" onClick={() => applyWorkbook('replace')}>Use imported checklist</button>{draft.length > 0 && <button type="button" onClick={() => applyWorkbook('append')}>Add to current draft</button>}</div></div>}
        </div>
        {draft.map((task: Item, index: number) => <div className="taskEditorRow" key={task.key}>
          <div className="taskEditorInfo"><b>{task.component}</b><small>{task.description}</small>
            <label>Approved task reference<input value={task.reference || ''} onChange={event => setDraft(old => old.map((item, i) => i === index ? {...item, reference: event.target.value} : item))} required/></label>
          </div>
          <select aria-label={`Evidence type for ${task.component}`} value={modeFor(task)} onChange={event => setDraft(old => old.map((item, i) => i === index ? applyMode(item, event.target.value) : item))}>
            <option value="ai_photo">Photo — AI drafts observation</option>
            <option value="photo_check">Photo plus technician check</option>
            <option value="physical">Physical check</option>
            <option value="measurement">Measurement</option>
          </select>
          <button type="button" aria-label={`Remove ${task.component}`} onClick={() => setDraft(old => old.filter((_, i) => i !== index))}><Trash2 size={16}/></button>
        </div>)}
        <div className="addTaskRow">
          <select value={taskToAdd} onChange={event => setTaskToAdd(event.target.value)}>
            <option value="">Select a task from the demo catalogue</option>
            {availableTasks.map(task => <option key={task.key} value={task.key}>{task.component} — {modeLabel(modeFor(task))}</option>)}
          </select>
          <button type="button" onClick={addCatalogTask} disabled={!taskToAdd}><Plus size={16}/> Add task</button>
          <button type="button" className="textbutton" onClick={() => setCustomTaskOpen(old => !old)}><ChevronDown size={15}/> Custom task</button>
        </div>
        {customTaskOpen && <div className="customTaskForm">
          <label>Inspection area<input value={customTask.component} onChange={event => setCustomTask(old => ({...old, component: event.target.value}))} placeholder="Component or area" required/></label>
          <label>What must be checked?<input value={customTask.description} onChange={event => setCustomTask(old => ({...old, description: event.target.value}))} placeholder="Task description" required/></label>
          <label>Approved manual reference<input value={customTask.reference} onChange={event => setCustomTask(old => ({...old, reference: event.target.value}))} placeholder="Manual, chapter, task and revision" required/></label>
          <label>Evidence<select value={customTask.mode} onChange={event => setCustomTask(old => ({...old, mode: event.target.value}))}><option value="ai_photo">Photo — AI drafts observation</option><option value="physical">Physical check</option><option value="measurement">Measurement</option></select></label>
          <button type="button" className="primary" onClick={addCustomTask} disabled={!customTask.component.trim() || !customTask.description.trim() || !customTask.reference.trim()}><Plus size={15}/> Add custom task</button>
        </div>}
        <div className="taskEditorActions"><button type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary" disabled={!draft.length || !source.trim()}><Check size={16}/> Save task-list revision</button></div>
        <div className="cautionNote">The built-in task catalogue is fictional demonstration content. It is not manufacturer data or an approved maintenance checklist. Do not use it to perform or release aircraft maintenance.</div>
      </form>}
    </div>}
  </>;
}
