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

const bundle = buildSync({entryPoints:['src.tsx'],bundle:true,platform:'node',format:'cjs',write:false,packages:'external',loader:{'.css':'empty'},jsx:'automatic'});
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
