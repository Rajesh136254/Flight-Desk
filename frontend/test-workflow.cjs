const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const {JSDOM} = require('jsdom');
const {buildSync} = require('esbuild');

const dom = new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost:8000'});
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.localStorage = dom.window.localStorage;
global.FormData = dom.window.FormData;

const bundle = buildSync({entryPoints:['src.tsx'],bundle:true,platform:'node',format:'cjs',write:false,packages:'external',loader:{'.css':'empty'},jsx:'automatic',define:{'import.meta.env.VITE_API_URL':JSON.stringify('')}});
const compiled = new Module(path.join(__dirname,'src.test-bundle.cjs'),module);
compiled.filename = path.join(__dirname,'src.test-bundle.cjs');
compiled.paths = Module._nodeModulePaths(__dirname);
compiled._compile(bundle.outputFiles[0].text,compiled.filename);
const {App} = compiled.exports;
const React = require('react');
const {render,screen,fireEvent,waitFor,cleanup} = require('@testing-library/react');

test('password sign-in opens the dashboard and inspection list',async()=>{
  localStorage.clear();
  global.fetch = async (input)=>{
    const url = String(input);
    const data = url.endsWith('/login')?{token:'test-token',user:{id:1,name:'Alex Morgan',role:'admin'}}:
      url.endsWith('/me')?{id:1,name:'Alex Morgan',role:'admin'}:
      url.endsWith('/aircraft')?[{id:1,registration:'DEMO-H001',manufacturer:'Fictional Rotorworks',model:'HX-1',serial:'SIM-1',programme:'Demo',hours:19}]:
      url.endsWith('/schedules')?[]:
      url.endsWith('/jobs')?[{id:4,registration:'DEMO-H001',schedule:'20-hour demonstration',status:'Due'}]:
      url.endsWith('/dashboard')?{aircraft:1,upcoming:[],jobs:[]}:
      url.endsWith('/users')?[{id:1,name:'Alex Morgan',role:'admin'}]:{};
    return {ok:true,json:async()=>data};
  };
  render(React.createElement(App));
  for (const [role,name,password] of [
    ['Technician','Sam Rivera','TechDemo2026!'],
    ['QA inspector','Jordan Lee','QaDemo2026!'],
    ['Developer','Dev Analyst','DevDemo2026!'],
    ['Administrator','Alex Morgan','AdminDemo2026!'],
  ]) {
    fireEvent.change(screen.getByLabelText('Demo role'),{target:{value:role}});
    assert.equal(screen.getByLabelText('Account name').value,name);
    assert.equal(screen.getByLabelText('Password').value,password);
  }
  fireEvent.click(screen.getByText('Sign in'));
  await screen.findByText('Inspection dashboard');
  fireEvent.click(screen.getByRole('button',{name:'Inspections'}));
  await screen.findByText('INS-0004');
  assert.equal(localStorage.getItem('token'),'test-token');
  cleanup();
});

test('Flight Desk Agent requires confirmation before applying a proposed action',async()=>{
  localStorage.clear();
  localStorage.setItem('token','test-token');
  const requests=[];
  global.fetch=async(input,options={})=>{
    const url=String(input);
    requests.push({url,method:options.method||'GET'});
    let data={};
    if(url.endsWith('/me'))data={id:1,name:'Alex Morgan',role:'admin'};
    else if(url.endsWith('/aircraft'))data=[{id:1,registration:'DEMO-H001',manufacturer:'Fictional Rotorworks',model:'HX-1',serial:'SIM-1',programme:'Demo',hours:19}];
    else if(url.endsWith('/schedules'))data=[{id:2,name:'20-hour plan',programme:'Demo',interval_hours:20}];
    else if(url.endsWith('/jobs'))data=[];
    else if(url.endsWith('/dashboard'))data={aircraft:1,upcoming:[],jobs:[]};
    else if(url.endsWith('/parts'))data=[];
    else if(url.endsWith('/users'))data=[{id:2,name:'Sam Rivera',role:'technician'}];
    else if(url.endsWith('/agent/chat'))data={reply:'I can raise the inspection for DEMO-H001.',action:{type:'raise_inspection',aircraft_id:1,schedule_id:2,hours:20,summary:'Record 20 flight hours and raise the 20-hour plan for DEMO-H001.'}};
    else if(url.endsWith('/raise-inspection'))data={aircraft:{},job:{id:88}};
    return {ok:true,json:async()=>data};
  };
  render(React.createElement(App));
  await screen.findByText('Inspection dashboard');
  assert.equal(screen.queryByRole('button',{name:'Flight Desk Agent'}),null);
  fireEvent.click(screen.getByRole('button',{name:'Open Flight Desk Agent'}));
  await screen.findByRole('heading',{name:'Flight Desk Agent'});
  const agentPanel=screen.getByRole('heading',{name:'Flight Desk Agent'}).closest('.agentPanel');
  fireEvent.click(screen.getByRole('button',{name:'Expand chat'}));
  assert.equal(agentPanel.classList.contains('expanded'),true);
  fireEvent.click(screen.getByRole('button',{name:'Restore chat size'}));
  assert.equal(agentPanel.classList.contains('expanded'),false);
  fireEvent.change(screen.getByLabelText('Message Flight Desk Agent'),{target:{value:'Raise the due inspection'}});
  fireEvent.click(screen.getByRole('button',{name:'Send message'}));
  await screen.findByRole('button',{name:'Review'});
  assert.equal(requests.some(request=>request.url.endsWith('/raise-inspection')),false);
  fireEvent.click(screen.getByRole('button',{name:'Review'}));
  await screen.findByRole('heading',{name:'Confirm this action?'});
  fireEvent.click(screen.getByRole('button',{name:/Confirm action/}));
  await screen.findByText('Action completed');
  assert.equal(requests.some(request=>request.url.endsWith('/raise-inspection')&&request.method==='POST'),true);
  fireEvent.click(screen.getByRole('button',{name:'Close Flight Desk Agent'}));
  await waitFor(()=>assert.equal(screen.queryByRole('heading',{name:'Flight Desk Agent'}),null));
  fireEvent.click(screen.getByRole('button',{name:'Open Flight Desk Agent'}));
  await screen.findByText('Action completed');
  cleanup();
});
