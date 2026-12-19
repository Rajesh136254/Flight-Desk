import React, {useEffect, useState} from 'react';
import {BarChart3, Clock3, Coins, Calculator, RotateCcw, TrendingUp} from 'lucide-react';

type Currency = 'INR' | 'USD' | 'EUR' | 'GBP';
type Inputs = {
 currency: Currency; inspections: number; inspectionBefore: number; inspectionAfter: number;
 parts: number; partsBefore: number; partsAfter: number; adoption: number;
 hourlyCost: number; monthlyCost: number; setupCost: number;
};
type Scenario = 'Conservative' | 'Expected' | 'Full adoption' | 'Custom';
const defaults: Inputs = {currency:'INR', inspections:120, inspectionBefore:45, inspectionAfter:25,
 parts:180, partsBefore:15, partsAfter:7, adoption:80, hourlyCost:800, monthlyCost:15000, setupCost:150000};
const presets: Record<Exclude<Scenario,'Custom'>,Partial<Inputs>> = {
 Conservative:{adoption:50,inspectionAfter:35,partsAfter:12},
 Expected:{adoption:80,inspectionAfter:25,partsAfter:7},
 'Full adoption':{adoption:100,inspectionAfter:25,partsAfter:7}
};
type ExampleScenario = Exclude<Scenario,'Custom'>;
type Model = {scenario:Scenario; custom:Inputs|null};
const scenarioNotes: Record<ExampleScenario,string> = {
 Conservative:'A cautious example with partial use and more time needed for assisted work.',
 Expected:'An example of planned use across most work.',
 'Full adoption':'An example where all work uses Flight Desk at the same assisted times as Expected.'
};
const storageKey='flightdesk-impact-v2';
const legacyKey='flightdesk-impact-v1';
const limits: Record<Exclude<keyof Inputs,'currency'>,number> = {
 inspections:1000000,inspectionBefore:1440,inspectionAfter:1440,parts:1000000,
 partsBefore:1440,partsAfter:1440,adoption:100,hourlyCost:10000000,monthlyCost:10000000000,setupCost:10000000000
};
function normalizeInputs(saved:any):Inputs {
 const result={...defaults};
 if(!saved || !['INR','USD','EUR','GBP'].includes(saved.currency)) return result;
 result.currency=saved.currency;
 for(const key of Object.keys(limits) as (keyof typeof limits)[]){
  if(typeof saved[key]==='number' && Number.isFinite(saved[key]) && saved[key]>=0)
   result[key]=Math.min(saved[key],limits[key]);
 }
 return result;
}
function readModel():Model {
 try {
  const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
  if(saved && ['Conservative','Expected','Full adoption','Custom'].includes(saved.scenario))
   return {scenario:saved.scenario,custom:saved.custom?normalizeInputs(saved.custom):null};
  const legacy=JSON.parse(localStorage.getItem(legacyKey)||'null');
  return {scenario:'Expected',custom:legacy?normalizeInputs(legacy):null};
 } catch {return {scenario:'Expected',custom:null}}
}
const number=(n:number,d=1)=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:d}).format(n);

export default function ImpactSavings(){
 const [model,setModel]=useState<Model>(readModel);
 const [copyPending,setCopyPending]=useState(false);
 const scenario=model.scenario;
 const inputs:Inputs=scenario==='Custom'?(model.custom||{...defaults,...presets.Expected}):{...defaults,...presets[scenario]};
 useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(model))}catch{}},[model]);
 const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:inputs.currency,maximumFractionDigits:0}).format(n);
 function updateInput<K extends keyof Inputs>(key:K,value:Inputs[K]){
  setModel(old=>({...old,scenario:'Custom',custom:{...(old.custom||{...defaults,...presets.Expected}),[key]:value}}));
 }
 function change(key:keyof typeof limits,value:string){
  const n=Number(value);
  if(!Number.isFinite(n))return;
  updateInput(key,Math.min(limits[key],Math.max(0,n)));
 }
 function choose(next:Scenario){
  setCopyPending(false);
  setModel(old=>({...old,scenario:next,custom:next==='Custom'?(old.custom||{...defaults,...presets.Expected}):old.custom}));
 }
 function copyExample(){
  setModel(old=>({...old,scenario:'Custom',custom:{...inputs}}));
  setCopyPending(false);
 }
 function reset(){setModel(old=>({...old,scenario:'Custom',custom:{...defaults,...presets.Expected}}))}
 const fraction=inputs.adoption/100;
 const inspectionHours=inputs.inspections*(inputs.inspectionBefore-inputs.inspectionAfter)*fraction/60;
 const partsHours=inputs.parts*(inputs.partsBefore-inputs.partsAfter)*fraction/60;
 const hours=inspectionHours+partsHours;
 const baselineHours=(inputs.inspections*inputs.inspectionBefore+inputs.parts*inputs.partsBefore)/60;
 const assistedHours=baselineHours-hours;
 const gross=hours*inputs.hourlyCost;
 const monthlyNet=gross-inputs.monthlyCost;
 const yearGross=gross*12, yearCosts=inputs.setupCost+inputs.monthlyCost*12;
 const yearNet=yearGross-yearCosts;
 const roi=yearCosts>0?yearNet/yearCosts*100:null;
 const payback=monthlyNet>0?inputs.setupCost/monthlyNet:null;
 const reduction=baselineHours>0?hours/baselineHours*100:null;
 const maxHours=Math.max(baselineHours,assistedHours,1);
 function field(key:keyof typeof limits,label:string,unit:string,step=1){
  return <label className="impactField" key={key}><span>{label}</span><div><input type="number" disabled={scenario!=='Custom'} min="0" max={limits[key]} step={step} value={inputs[key]} onChange={e=>change(key,e.target.value)}/><small>{unit}</small></div></label>
 }
 const metrics=[
  {label:'Annual time saved',value:number(hours*12)+' h',note:'Inspection and parts handling',Icon:Clock3,tone:hours},
  {label:'Annual capacity value',value:money(yearGross),note:'Before platform costs',Icon:Coins,tone:yearGross},
  {label:'First year net value',value:money(yearNet),note:'After setup and running costs',Icon:TrendingUp,tone:yearNet},
  {label:'First year ROI',value:roi===null?'N/A':number(roi)+'%',note:'Net value ÷ total costs',Icon:BarChart3,tone:roi}
 ];
 return <div className="impactPage">
  <div className="heading"><div><div className="eyebrow">BUSINESS CASE</div><h1>Impact & savings</h1><p>Estimate the time and cost impact of AI assisted inspection review and parts tracking.</p></div></div>
  <div className="impactNotice"><Calculator size={19}/><div><b>Projection using editable assumptions</b><span>These are example figures, not measured company results. Replace them with your own volumes, times and costs.</span></div></div>
  <div className="impactMetrics">{metrics.map(({label,value,note,Icon,tone})=><div className={'metric impactMetric '+(tone===null||tone===0?'':tone>0?'impactPositive':'impactNegative')} key={label}><div className="metricTop"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{note}</small></div>)}</div>
  <div className="impactLayout">
   <section className="card impactAssumptions">
    <div className="impactSectionHead"><div><div className="eyebrow">MODEL INPUTS</div><h2>Planning assumptions</h2></div>{scenario==='Custom'&&<button type="button" onClick={reset}><RotateCcw size={15}/> Reset inputs</button>}</div>
    <div className="impactPresets" aria-label="Scenario presets">{([...Object.keys(presets),'Custom'] as Scenario[]).map(p=><button type="button" key={p} aria-pressed={scenario===p} className={scenario===p?'selected':''} onClick={()=>choose(p)}>{p==='Custom'?'Company inputs':p}</button>)}</div>
    <div className="impactScenarioNote" role="status" aria-live="polite">
     <b>{scenario==='Custom'?'Company inputs':scenario+' example'}</b>
     <p>{scenario==='Custom'?'Edit the figures below to match your company. Your inputs are saved in this browser.':scenarioNotes[scenario]}</p>
     <p>{number(inputs.adoption)}% of work uses Flight Desk. Assisted review takes {number(inputs.inspectionAfter)} minutes per inspection and parts handling takes {number(inputs.partsAfter)} minutes per transaction. Other work keeps its current time.</p>
     {monthlyNet<0?<p className="impactWarning">Monthly net value is negative ({money(monthlyNet)}) because the estimated value of time saved is below the monthly running cost.</p>:yearNet<0?<p className="impactWarning">First year net value is negative ({money(yearNet)}) after including setup and running costs.</p>:null}
     {scenario!=='Custom'&&<>
      <p>Examples use 120 inspections and 180 parts transactions per month, with sample staff and platform costs. Company inputs are saved separately.</p>
      {!copyPending?<button type="button" className="impactCopyButton" onClick={()=>model.custom?setCopyPending(true):copyExample()}>Edit a copy</button>:
       <div className="impactCopyConfirm"><p>Replace your saved company inputs with this example?</p><div><button type="button" onClick={()=>setCopyPending(false)}>Cancel</button><button type="button" onClick={copyExample}>Replace inputs</button></div></div>}
     </>}
    </div>
    <fieldset><legend>Inspection review</legend><div className="impactFields">
     {field('inspections','Inspections per month','count')}
     {field('inspectionBefore','Current review time','min / item')}
     {field('inspectionAfter','Assisted review time','min / item')}
    </div></fieldset>
    <fieldset><legend>Parts management</legend><div className="impactFields">
     {field('parts','Parts transactions per month','count')}
     {field('partsBefore','Current handling time','min / item')}
     {field('partsAfter','Assisted handling time','min / item')}
    </div></fieldset>
    <fieldset><legend>Adoption and costs</legend><div className="impactFields">
     {field('adoption','Work using Flight Desk','%',1)}
     <label className="impactField"><span>Currency</span><select disabled={scenario!=='Custom'} value={inputs.currency} onChange={e=>updateInput('currency',e.target.value as Currency)}>{(['INR','USD','EUR','GBP'] as Currency[]).map(c=><option key={c}>{c}</option>)}</select></label>
     {field('hourlyCost','Loaded staff cost',inputs.currency+' / h',0.01)}
     {field('monthlyCost','Monthly running cost',inputs.currency,0.01)}
     {field('setupCost','One time setup cost',inputs.currency,0.01)}
    </div><p className="impactHint">Changing currency changes the unit only. Enter costs in the selected currency.</p></fieldset>
   </section>
   <div className="impactResults">
    <section className="card"><div className="eyebrow">MONTHLY VIEW</div><h2>Time by workflow</h2>
     <div className="impactBreakdown"><div><span>Inspection review</span><b>{number(inspectionHours)} h</b></div><div><span>Parts handling</span><b>{number(partsHours)} h</b></div><div><span>Total time saved</span><b>{number(hours)} h</b></div></div>
     <div className="impactBars">
      <div><span>Current workload</span><b>{number(baselineHours)} h</b></div><div className="impactTrack"><i style={{width:(baselineHours/maxHours*100)+'%'}}/></div>
      <div><span>With Flight Desk</span><b>{number(assistedHours)} h</b></div><div className="impactTrack"><i className="assisted" style={{width:(assistedHours/maxHours*100)+'%'}}/></div>
     </div>
     <p className="impactHint">{reduction===null?'Time reduction is unavailable without a baseline.':number(reduction)+'% of the current workload time is saved at the selected adoption rate.'}</p>
    </section>
    <section className="card"><div className="eyebrow">FINANCIAL VIEW</div><h2>Value and payback</h2>
     <div className="impactBreakdown">
      <div><span>Monthly capacity value</span><b>{money(gross)}</b></div>
      <div><span>Monthly running cost</span><b>{money(inputs.monthlyCost)}</b></div>
      <div><span>Monthly net value</span><b>{money(monthlyNet)}</b></div>
      <div><span>First year total cost</span><b>{money(yearCosts)}</b></div>
      <div><span>Estimated payback</span><b>{payback===null?'Not reached':number(payback)+' months'}</b></div>
     </div>
    </section>
   </div>
  </div>
  <section className="card impactMethod"><div className="eyebrow">METHODOLOGY</div><h2>How these figures are calculated</h2>
   <p>Monthly hours saved = volume × (current minutes − assisted minutes) × adoption ÷ 60, summed across inspections and parts. Capacity value = hours saved × loaded staff cost. First year net value = 12 months of capacity value − 12 months of running costs − setup cost. ROI = first year net value ÷ first year total cost. Payback = setup cost ÷ positive monthly net value.</p>
   <p>Time released represents staff capacity. Actual cash savings depend on staffing and spending changes. The estimate assumes steady monthly activity and excludes unmeasured benefits.</p>
  </section>
 </div>;
}
