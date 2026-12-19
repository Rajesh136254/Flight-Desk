import React, {useEffect, useMemo, useState} from 'react';
import {Plus, X} from 'lucide-react';

type Item = Record<string, any>;
type Props = {
  aircraft: Item[];
  schedules: Item[];
  actor: Item | null;
  call: (path: string, options?: RequestInit) => Promise<any>;
  action: (fn: () => Promise<any>, onError?: (error: unknown) => void) => Promise<void> | void;
};

export default function FleetPage({aircraft, schedules, actor, call, action}: Props) {
  const types = useMemo(() => Array.from(new Map(
    aircraft.map(item => [`${item.manufacturer}|||${item.model}`, {manufacturer: item.manufacturer, model: item.model}])
  ).values()), [aircraft]);
  const [customType, setCustomType] = useState(types.length === 0);
  const [raiseRequest, setRaiseRequest] = useState<{aircraftId: number; registration: string; hours: number; scheduleId: number; scheduleName: string} | null>(null);
  const [raising, setRaising] = useState(false);
  const [raiseError, setRaiseError] = useState('');
  const [raiseConflict, setRaiseConflict] = useState(false);
  const firstType = types[0] ? `${types[0].manufacturer}|||${types[0].model}` : '__custom';
  const [aircraftType, setAircraftType] = useState(firstType);
  useEffect(() => {
    setCustomType(types.length === 0);
    setAircraftType(types[0] ? `${types[0].manufacturer}|||${types[0].model}` : '__custom');
  }, [types.map(type => `${type.manufacturer}|||${type.model}`).join(',')]);
  const programmes = Array.from(new Set([
    ...schedules.map(item => item.programme),
    ...aircraft.map(item => item.programme),
  ].filter(Boolean)));

  useEffect(() => {
    if (!raiseRequest) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !raising) setRaiseRequest(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [raiseRequest, raising]);

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    let manufacturer = '';
    let model = '';
    if (values.aircraft_type === '__custom') {
      manufacturer = values.custom_manufacturer.trim();
      model = values.custom_model.trim();
    } else {
      [manufacturer, model] = values.aircraft_type.split('|||');
    }
    await action(async () => {
      await call('/aircraft', {method: 'POST', body: JSON.stringify({
        registration: values.registration,
        manufacturer,
        model,
        serial: values.serial,
        programme: values.programme,
        hours: Number(values.hours),
      })});
      form.reset();
      setCustomType(false);
      setAircraftType(firstType);
    });
  }

  function raiseInspection(event: React.FormEvent<HTMLFormElement>, aircraftId: number, registration: string) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    const schedule = schedules.find(item => String(item.id) === values.schedule_id);
    if (!schedule) return;
    setRaiseError('');
    setRaiseConflict(false);
    setRaiseRequest({
      aircraftId,
      registration,
      hours: Number(values.hours),
      scheduleId: Number(values.schedule_id),
      scheduleName: schedule.name,
    });
  }

  async function confirmRaiseInspection() {
    if (!raiseRequest || raising) return;
    const request = raiseRequest;
    setRaising(true);
    await action(async () => {
      const result = await call(`/aircraft/${request.aircraftId}/raise-inspection`, {
        method: 'POST',
        body: JSON.stringify({hours: request.hours, schedule_id: request.scheduleId}),
      });
      setRaiseRequest(null);
      return `Inspection #${result.job.id} raised for ${request.registration}. Assign a technician in Inspections.`;
    }, error => {
      const message = error instanceof Error ? error.message : String(error);
      const alreadyOpen = /already (due|assigned|in progress|submitted for qa|needs reinspection|rejected)/i.test(message);
      setRaiseConflict(alreadyOpen);
      const activeInspection = message.match(/Inspection #(\d+).*?already ([^.]+)\./i);
      setRaiseError(alreadyOpen && activeInspection
        ? `Inspection #${activeInspection[1]} is already ${activeInspection[2]}. Open it from the Inspections tab and complete it before raising another for this plan.`
        : message.replace(/^Error:\s*/, ''));
    });
    setRaising(false);
  }

  return <>
    <div className="heading">
      <div><div className="eyebrow">FLEET &amp; FLIGHT HOURS</div><h1>Aircraft</h1>
        <p>Each aircraft stores its model, maintenance programme, and current hours. The programme determines when inspections become due.</p>
      </div>
    </div>
    {actor?.role === 'admin' && <details className="card setupDetails">
      <summary><Plus size={17}/> Register aircraft</summary>
      <form className="setupForm" onSubmit={register}>
        <label>Registration<input name="registration" placeholder="e.g. VT-ABC" required/></label>
        <label>Aircraft model<select name="aircraft_type" value={aircraftType} onChange={event => {setAircraftType(event.target.value); setCustomType(event.target.value === '__custom');}} required>
          {types.map(type => <option key={`${type.manufacturer}-${type.model}`} value={`${type.manufacturer}|||${type.model}`}>{type.manufacturer} {type.model}</option>)}
          <option value="__custom">Other model…</option>
        </select></label>
        {customType && <>
          <label>Manufacturer<input name="custom_manufacturer" placeholder="Manufacturer name" required/></label>
          <label>Model<input name="custom_model" placeholder="Aircraft model" required/></label>
        </>}
        <label>Serial number<input name="serial" placeholder="Aircraft serial number" required/></label>
        <label>Maintenance programme<select name="programme" defaultValue={programmes[0] || ''} required>
          <option value="" disabled>Select a programme</option>
          {programmes.map(programme => <option key={programme} value={programme}>{programme}</option>)}
        </select></label>
        <label>Current flight hours<input name="hours" type="number" step="0.1" min="0" placeholder="e.g. 1420.5" required/></label>
        <button className="primary">Register aircraft</button>
      </form>
      <small className="setupNote">Model choices come from aircraft already in this demo fleet. New model details can be entered under “Other model”.</small>
    </details>}
    <div className="card">
      <h2>Fleet</h2>
      {aircraft.length === 0 ? <p>No aircraft registered yet.</p> : <table>
        <thead><tr><th>REGISTRATION</th><th>AIRCRAFT</th><th>MAINTENANCE PROGRAMME</th><th>FLIGHT HOURS</th><th>RECORD HOURS &amp; RAISE</th></tr></thead>
        <tbody>{aircraft.map(item => <tr key={item.id}>
          <td><b>{item.registration}</b><small>{item.serial}</small></td>
          <td>{item.manufacturer} {item.model}</td><td>{item.programme}</td><td><b>{item.hours} h</b></td>
          <td>{actor?.role === 'admin' ? (() => {
            const availablePlans = schedules.filter(plan => plan.programme === item.programme);
            return <form className="raiseInspectionForm" onSubmit={event => raiseInspection(event, item.id, item.registration)}>
              <input aria-label={`Actual total flight hours for ${item.registration}`} name="hours" type="number" step="0.1" min={item.hours} defaultValue={item.hours} className="short" required/>
              <select aria-label={`Inspection plan for ${item.registration}`} name="schedule_id" defaultValue={String(availablePlans[0]?.id ?? '')} required disabled={!availablePlans.length}>
                {availablePlans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
              </select>
              <button className="primary" disabled={!availablePlans.length}>Raise inspection</button>
            </form>;
          })() : '—'}</td>
        </tr>)}</tbody>
      </table>}
    </div>
    {raiseRequest && <div className="confirmBackdrop" onMouseDown={event => {if (event.target === event.currentTarget && !raising) setRaiseRequest(null);}}>
      <section className="confirmDialog" role="dialog" aria-modal="true" aria-labelledby="raise-confirm-title" aria-describedby="raise-confirm-description">
        <div className="confirmDialogHeader">
          <div className="confirmIcon"><Plus size={20}/></div>
          <button className="confirmClose" type="button" aria-label="Close confirmation" disabled={raising} onClick={() => setRaiseRequest(null)}><X size={18}/></button>
        </div>
        {raiseError && <div className={raiseConflict ? 'confirmError conflict' : 'confirmError'} role="alert">
          <b>{raiseConflict ? 'An inspection is already open for this plan' : 'Could not raise inspection'}</b>
          <p>{raiseError}</p>
        </div>}
        <div className="eyebrow">NEW INSPECTION</div>
        <h2 id="raise-confirm-title">Raise this inspection?</h2>
        <p id="raise-confirm-description">This will record the current aircraft hours and open a new inspection using the plan’s latest checklist.</p>
        <dl className="confirmDetails">
          <div><dt>Aircraft</dt><dd>{raiseRequest.registration}</dd></div>
          <div><dt>Flight hours</dt><dd>{raiseRequest.hours} h</dd></div>
          <div><dt>Inspection plan</dt><dd>{raiseRequest.scheduleName}</dd></div>
        </dl>
        <div className="confirmActions">
          <button type="button" disabled={raising} onClick={() => setRaiseRequest(null)}>Cancel</button>
          <button type="button" className="primary" disabled={raising||raiseConflict} onClick={confirmRaiseInspection}>{raising?'Creating inspection…':raiseConflict?'Inspection already open':'Confirm and raise inspection'}</button>
        </div>
      </section>
    </div>}
  </>;
}
