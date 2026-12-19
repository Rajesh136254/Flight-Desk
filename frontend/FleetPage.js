import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
export default function FleetPage({ aircraft, schedules, actor, call, action }) {
    const types = useMemo(() => Array.from(new Map(aircraft.map(item => [`${item.manufacturer}|||${item.model}`, { manufacturer: item.manufacturer, model: item.model }])).values()), [aircraft]);
    const [customType, setCustomType] = useState(types.length === 0);
    const [raiseRequest, setRaiseRequest] = useState(null);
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
        if (!raiseRequest)
            return;
        function handleKeyDown(event) {
            if (event.key === 'Escape' && !raising)
                setRaiseRequest(null);
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [raiseRequest, raising]);
    async function register(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form).entries());
        let manufacturer = '';
        let model = '';
        if (values.aircraft_type === '__custom') {
            manufacturer = values.custom_manufacturer.trim();
            model = values.custom_model.trim();
        }
        else {
            [manufacturer, model] = values.aircraft_type.split('|||');
        }
        await action(async () => {
            await call('/aircraft', { method: 'POST', body: JSON.stringify({
                    registration: values.registration,
                    manufacturer,
                    model,
                    serial: values.serial,
                    programme: values.programme,
                    hours: Number(values.hours),
                }) });
            form.reset();
            setCustomType(false);
            setAircraftType(firstType);
        });
    }
    function raiseInspection(event, aircraftId, registration) {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries());
        const schedule = schedules.find(item => String(item.id) === values.schedule_id);
        if (!schedule)
            return;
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
        if (!raiseRequest || raising)
            return;
        const request = raiseRequest;
        setRaising(true);
        await action(async () => {
            const result = await call(`/aircraft/${request.aircraftId}/raise-inspection`, {
                method: 'POST',
                body: JSON.stringify({ hours: request.hours, schedule_id: request.scheduleId }),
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
    return _jsxs(_Fragment, { children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "FLEET & FLIGHT HOURS" }), _jsx("h1", { children: "Aircraft" }), _jsx("p", { children: "Each aircraft stores its model, maintenance programme, and current hours. The programme determines when inspections become due." })] }) }), actor?.role === 'admin' && _jsxs("details", { className: "card setupDetails", children: [_jsxs("summary", { children: [_jsx(Plus, { size: 17 }), " Register aircraft"] }), _jsxs("form", { className: "setupForm", onSubmit: register, children: [_jsxs("label", { children: ["Registration", _jsx("input", { name: "registration", placeholder: "e.g. VT-ABC", required: true })] }), _jsxs("label", { children: ["Aircraft model", _jsxs("select", { name: "aircraft_type", value: aircraftType, onChange: event => { setAircraftType(event.target.value); setCustomType(event.target.value === '__custom'); }, required: true, children: [types.map(type => _jsxs("option", { value: `${type.manufacturer}|||${type.model}`, children: [type.manufacturer, " ", type.model] }, `${type.manufacturer}-${type.model}`)), _jsx("option", { value: "__custom", children: "Other model\u2026" })] })] }), customType && _jsxs(_Fragment, { children: [_jsxs("label", { children: ["Manufacturer", _jsx("input", { name: "custom_manufacturer", placeholder: "Manufacturer name", required: true })] }), _jsxs("label", { children: ["Model", _jsx("input", { name: "custom_model", placeholder: "Aircraft model", required: true })] })] }), _jsxs("label", { children: ["Serial number", _jsx("input", { name: "serial", placeholder: "Aircraft serial number", required: true })] }), _jsxs("label", { children: ["Maintenance programme", _jsxs("select", { name: "programme", defaultValue: programmes[0] || '', required: true, children: [_jsx("option", { value: "", disabled: true, children: "Select a programme" }), programmes.map(programme => _jsx("option", { value: programme, children: programme }, programme))] })] }), _jsxs("label", { children: ["Current flight hours", _jsx("input", { name: "hours", type: "number", step: "0.1", min: "0", placeholder: "e.g. 1420.5", required: true })] }), _jsx("button", { className: "primary", children: "Register aircraft" })] }), _jsx("small", { className: "setupNote", children: "Model choices come from aircraft already in this demo fleet. New model details can be entered under \u201COther model\u201D." })] }), _jsxs("div", { className: "card", children: [_jsx("h2", { children: "Fleet" }), aircraft.length === 0 ? _jsx("p", { children: "No aircraft registered yet." }) : _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "REGISTRATION" }), _jsx("th", { children: "AIRCRAFT" }), _jsx("th", { children: "MAINTENANCE PROGRAMME" }), _jsx("th", { children: "FLIGHT HOURS" }), _jsx("th", { children: "RECORD HOURS & RAISE" })] }) }), _jsx("tbody", { children: aircraft.map(item => _jsxs("tr", { children: [_jsxs("td", { children: [_jsx("b", { children: item.registration }), _jsx("small", { children: item.serial })] }), _jsxs("td", { children: [item.manufacturer, " ", item.model] }), _jsx("td", { children: item.programme }), _jsx("td", { children: _jsxs("b", { children: [item.hours, " h"] }) }), _jsx("td", { children: actor?.role === 'admin' ? (() => {
                                                const availablePlans = schedules.filter(plan => plan.programme === item.programme);
                                                return _jsxs("form", { className: "raiseInspectionForm", onSubmit: event => raiseInspection(event, item.id, item.registration), children: [_jsx("input", { "aria-label": `Actual total flight hours for ${item.registration}`, name: "hours", type: "number", step: "0.1", min: item.hours, defaultValue: item.hours, className: "short", required: true }), _jsx("select", { "aria-label": `Inspection plan for ${item.registration}`, name: "schedule_id", defaultValue: String(availablePlans[0]?.id ?? ''), required: true, disabled: !availablePlans.length, children: availablePlans.map(plan => _jsx("option", { value: plan.id, children: plan.name }, plan.id)) }), _jsx("button", { className: "primary", disabled: !availablePlans.length, children: "Raise inspection" })] });
                                            })() : '—' })] }, item.id)) })] })] }), raiseRequest && _jsx("div", { className: "confirmBackdrop", onMouseDown: event => { if (event.target === event.currentTarget && !raising)
                    setRaiseRequest(null); }, children: _jsxs("section", { className: "confirmDialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "raise-confirm-title", "aria-describedby": "raise-confirm-description", children: [_jsxs("div", { className: "confirmDialogHeader", children: [_jsx("div", { className: "confirmIcon", children: _jsx(Plus, { size: 20 }) }), _jsx("button", { className: "confirmClose", type: "button", "aria-label": "Close confirmation", disabled: raising, onClick: () => setRaiseRequest(null), children: _jsx(X, { size: 18 }) })] }), raiseError && _jsxs("div", { className: raiseConflict ? 'confirmError conflict' : 'confirmError', role: "alert", children: [_jsx("b", { children: raiseConflict ? 'An inspection is already open for this plan' : 'Could not raise inspection' }), _jsx("p", { children: raiseError })] }), _jsx("div", { className: "eyebrow", children: "NEW INSPECTION" }), _jsx("h2", { id: "raise-confirm-title", children: "Raise this inspection?" }), _jsx("p", { id: "raise-confirm-description", children: "This will record the current aircraft hours and open a new inspection using the plan\u2019s latest checklist." }), _jsxs("dl", { className: "confirmDetails", children: [_jsxs("div", { children: [_jsx("dt", { children: "Aircraft" }), _jsx("dd", { children: raiseRequest.registration })] }), _jsxs("div", { children: [_jsx("dt", { children: "Flight hours" }), _jsxs("dd", { children: [raiseRequest.hours, " h"] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Inspection plan" }), _jsx("dd", { children: raiseRequest.scheduleName })] })] }), _jsxs("div", { className: "confirmActions", children: [_jsx("button", { type: "button", disabled: raising, onClick: () => setRaiseRequest(null), children: "Cancel" }), _jsx("button", { type: "button", className: "primary", disabled: raising || raiseConflict, onClick: confirmRaiseInspection, children: raising ? 'Creating inspection…' : raiseConflict ? 'Inspection already open' : 'Confirm and raise inspection' })] })] }) })] });
}
