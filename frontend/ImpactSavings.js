import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { BarChart3, Clock3, Coins, Calculator, RotateCcw, TrendingUp } from 'lucide-react';
const defaults = { currency: 'INR', inspections: 120, inspectionBefore: 45, inspectionAfter: 25,
    parts: 180, partsBefore: 15, partsAfter: 7, adoption: 80, hourlyCost: 800, monthlyCost: 15000, setupCost: 150000 };
const presets = {
    Conservative: { adoption: 50, inspectionAfter: 35, partsAfter: 12 },
    Expected: { adoption: 80, inspectionAfter: 25, partsAfter: 7 },
    'Full adoption': { adoption: 100, inspectionAfter: 25, partsAfter: 7 }
};
const storageKey = 'flightdesk-impact-v1';
const limits = {
    inspections: 1000000, inspectionBefore: 1440, inspectionAfter: 1440, parts: 1000000,
    partsBefore: 1440, partsAfter: 1440, adoption: 100, hourlyCost: 10000000, monthlyCost: 10000000000, setupCost: 10000000000
};
function readInputs() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (!saved || !['INR', 'USD', 'EUR', 'GBP'].includes(saved.currency))
            return { ...defaults };
        const result = { ...defaults, currency: saved.currency };
        for (const key of Object.keys(limits)) {
            if (typeof saved[key] === 'number' && Number.isFinite(saved[key]) && saved[key] >= 0)
                result[key] = Math.min(saved[key], limits[key]);
        }
        return result;
    }
    catch {
        return { ...defaults };
    }
}
const number = (n, d = 1) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: d }).format(n);
export default function ImpactSavings() {
    const [inputs, setInputs] = useState(readInputs);
    const [scenario, setScenario] = useState('Custom');
    useEffect(() => { try {
        localStorage.setItem(storageKey, JSON.stringify(inputs));
    }
    catch { } }, [inputs]);
    const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: inputs.currency, maximumFractionDigits: 0 }).format(n);
    function change(key, value) {
        const n = Number(value);
        if (!Number.isFinite(n))
            return;
        setInputs(old => ({ ...old, [key]: Math.min(limits[key], Math.max(0, n)) }));
        setScenario('Custom');
    }
    function choose(preset) {
        setInputs(old => ({ ...old, ...presets[preset] }));
        setScenario(preset);
    }
    function reset() { setInputs({ ...defaults }); setScenario('Expected'); }
    const fraction = inputs.adoption / 100;
    const inspectionHours = inputs.inspections * (inputs.inspectionBefore - inputs.inspectionAfter) * fraction / 60;
    const partsHours = inputs.parts * (inputs.partsBefore - inputs.partsAfter) * fraction / 60;
    const hours = inspectionHours + partsHours;
    const baselineHours = (inputs.inspections * inputs.inspectionBefore + inputs.parts * inputs.partsBefore) / 60;
    const assistedHours = baselineHours - hours;
    const gross = hours * inputs.hourlyCost;
    const monthlyNet = gross - inputs.monthlyCost;
    const yearGross = gross * 12, yearCosts = inputs.setupCost + inputs.monthlyCost * 12;
    const yearNet = yearGross - yearCosts;
    const roi = yearCosts > 0 ? yearNet / yearCosts * 100 : null;
    const payback = monthlyNet > 0 ? inputs.setupCost / monthlyNet : null;
    const reduction = baselineHours > 0 ? hours / baselineHours * 100 : null;
    const maxHours = Math.max(baselineHours, assistedHours, 1);
    function field(key, label, unit, step = 1) {
        return _jsxs("label", { className: "impactField", children: [_jsx("span", { children: label }), _jsxs("div", { children: [_jsx("input", { type: "number", min: "0", max: limits[key], step: step, value: inputs[key], onChange: e => change(key, e.target.value) }), _jsx("small", { children: unit })] })] }, key);
    }
    const metrics = [
        { label: 'Annual time saved', value: number(hours * 12) + ' h', note: 'Inspection and parts handling', Icon: Clock3 },
        { label: 'Annual capacity value', value: money(yearGross), note: 'Before platform costs', Icon: Coins },
        { label: 'First year net value', value: money(yearNet), note: 'After setup and running costs', Icon: TrendingUp },
        { label: 'First year ROI', value: roi === null ? 'N/A' : number(roi) + '%', note: 'Net value ÷ total costs', Icon: BarChart3 }
    ];
    return _jsxs("div", { className: "impactPage", children: [_jsx("div", { className: "heading", children: _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "BUSINESS CASE" }), _jsx("h1", { children: "Impact & savings" }), _jsx("p", { children: "Estimate the time and cost impact of AI assisted inspection review and parts tracking." })] }) }), _jsxs("div", { className: "impactNotice", children: [_jsx(Calculator, { size: 19 }), _jsxs("div", { children: [_jsx("b", { children: "Projection using editable assumptions" }), _jsx("span", { children: "These are example figures, not measured company results. Replace them with your own volumes, times and costs." })] })] }), _jsx("div", { className: "impactMetrics", children: metrics.map(({ label, value, note, Icon }) => _jsxs("div", { className: "metric impactMetric", children: [_jsxs("div", { className: "metricTop", children: [_jsx("span", { children: label }), _jsx(Icon, { size: 18 })] }), _jsx("strong", { children: value }), _jsx("small", { children: note })] }, label)) }), _jsxs("div", { className: "impactLayout", children: [_jsxs("section", { className: "card impactAssumptions", children: [_jsxs("div", { className: "impactSectionHead", children: [_jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "MODEL INPUTS" }), _jsx("h2", { children: "Planning assumptions" })] }), _jsxs("button", { type: "button", onClick: reset, children: [_jsx(RotateCcw, { size: 15 }), " Reset"] })] }), _jsx("div", { className: "impactPresets", "aria-label": "Scenario presets", children: Object.keys(presets).map(p => _jsx("button", { type: "button", "aria-pressed": scenario === p, className: scenario === p ? 'selected' : '', onClick: () => choose(p), children: p }, p)) }), _jsx("p", { className: "impactHint", children: "Presets change adoption and assisted times. Other values stay as entered." }), _jsxs("fieldset", { children: [_jsx("legend", { children: "Inspection review" }), _jsxs("div", { className: "impactFields", children: [field('inspections', 'Inspections per month', 'count'), field('inspectionBefore', 'Current review time', 'min / item'), field('inspectionAfter', 'Assisted review time', 'min / item')] })] }), _jsxs("fieldset", { children: [_jsx("legend", { children: "Parts management" }), _jsxs("div", { className: "impactFields", children: [field('parts', 'Parts transactions per month', 'count'), field('partsBefore', 'Current handling time', 'min / item'), field('partsAfter', 'Assisted handling time', 'min / item')] })] }), _jsxs("fieldset", { children: [_jsx("legend", { children: "Adoption and costs" }), _jsxs("div", { className: "impactFields", children: [field('adoption', 'Work using Flight Desk', '%', 1), _jsxs("label", { className: "impactField", children: [_jsx("span", { children: "Currency" }), _jsx("select", { value: inputs.currency, onChange: e => { setInputs(old => ({ ...old, currency: e.target.value })); setScenario('Custom'); }, children: ['INR', 'USD', 'EUR', 'GBP'].map(c => _jsx("option", { children: c }, c)) })] }), field('hourlyCost', 'Loaded staff cost', inputs.currency + ' / h', 0.01), field('monthlyCost', 'Monthly running cost', inputs.currency, 0.01), field('setupCost', 'One time setup cost', inputs.currency, 0.01)] }), _jsx("p", { className: "impactHint", children: "Changing currency changes the unit only. Enter costs in the selected currency." })] })] }), _jsxs("div", { className: "impactResults", children: [_jsxs("section", { className: "card", children: [_jsx("div", { className: "eyebrow", children: "MONTHLY VIEW" }), _jsx("h2", { children: "Time by workflow" }), _jsxs("div", { className: "impactBreakdown", children: [_jsxs("div", { children: [_jsx("span", { children: "Inspection review" }), _jsxs("b", { children: [number(inspectionHours), " h"] })] }), _jsxs("div", { children: [_jsx("span", { children: "Parts handling" }), _jsxs("b", { children: [number(partsHours), " h"] })] }), _jsxs("div", { children: [_jsx("span", { children: "Total time saved" }), _jsxs("b", { children: [number(hours), " h"] })] })] }), _jsxs("div", { className: "impactBars", children: [_jsxs("div", { children: [_jsx("span", { children: "Current workload" }), _jsxs("b", { children: [number(baselineHours), " h"] })] }), _jsx("div", { className: "impactTrack", children: _jsx("i", { style: { width: (baselineHours / maxHours * 100) + '%' } }) }), _jsxs("div", { children: [_jsx("span", { children: "With Flight Desk" }), _jsxs("b", { children: [number(assistedHours), " h"] })] }), _jsx("div", { className: "impactTrack", children: _jsx("i", { className: "assisted", style: { width: (assistedHours / maxHours * 100) + '%' } }) })] }), _jsx("p", { className: "impactHint", children: reduction === null ? 'Time reduction is unavailable without a baseline.' : number(reduction) + '% change in total time saved at the selected adoption rate.' })] }), _jsxs("section", { className: "card", children: [_jsx("div", { className: "eyebrow", children: "FINANCIAL VIEW" }), _jsx("h2", { children: "Value and payback" }), _jsxs("div", { className: "impactBreakdown", children: [_jsxs("div", { children: [_jsx("span", { children: "Monthly capacity value" }), _jsx("b", { children: money(gross) })] }), _jsxs("div", { children: [_jsx("span", { children: "Monthly running cost" }), _jsx("b", { children: money(inputs.monthlyCost) })] }), _jsxs("div", { children: [_jsx("span", { children: "Monthly net value" }), _jsx("b", { children: money(monthlyNet) })] }), _jsxs("div", { children: [_jsx("span", { children: "First year total cost" }), _jsx("b", { children: money(yearCosts) })] }), _jsxs("div", { children: [_jsx("span", { children: "Estimated payback" }), _jsx("b", { children: payback === null ? 'Not reached' : number(payback) + ' months' })] })] })] })] })] }), _jsxs("section", { className: "card impactMethod", children: [_jsx("div", { className: "eyebrow", children: "METHODOLOGY" }), _jsx("h2", { children: "How these figures are calculated" }), _jsx("p", { children: "Monthly hours saved = volume \u00D7 (current minutes \u2212 assisted minutes) \u00D7 adoption \u00F7 60, summed across inspections and parts. Capacity value = hours saved \u00D7 loaded staff cost. First year net value = 12 months of capacity value \u2212 12 months of running costs \u2212 setup cost. ROI = first year net value \u00F7 first year total cost. Payback = setup cost \u00F7 positive monthly net value." }), _jsx("p", { children: "Time released represents staff capacity. Actual cash savings depend on staffing and spending changes. The estimate assumes steady monthly activity and excludes unmeasured benefits." })] })] });
}
