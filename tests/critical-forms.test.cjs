const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/access.js'), 'utf8');
class El {
  constructor(id='') { this.id=id; this.listeners={}; this.hidden=false; this.disabled=false; this.value=''; this.textContent=''; this.style={}; this.children=[]; this.tagName='INPUT'; }
  addEventListener(k,cb){(this.listeners[k]??=[]).push(cb)}
  dispatchEvent(e){for(const cb of this.listeners[e.type]||[])cb(e)}
  async fire(k){await Promise.all((this.listeners[k]||[]).map(cb=>cb({key:'Enter',preventDefault(){}})))}
  append(x){this.children.push(x)} appendChild(x){this.append(x)}
  replaceChildren(){this.children=[]}
  setAttribute(){}
  scrollIntoView(){}
  insertAdjacentElement(_,x){this.after=x}
}
function setup(fetchImpl, extra={}) {
  const values = new Map([['zhitpro_analizy_draft_v1','sensitive'],['zp_access_token','paid-token'],['zp_anonymous_id','id']]);
  const storage = {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const document={createElement:()=>new El(),getElementById:()=>null};
  const ctx={window:{ZHITPRO_CONFIG:{apiBase:'https://mock.invalid'}},localStorage:storage,sessionStorage:storage,document,location:{search:'',href:'https://mock.invalid/'},URLSearchParams,URL,AbortController,setTimeout,clearTimeout,fetch:fetchImpl,Date,Event:class{constructor(type){this.type=type}},...extra};
  vm.runInNewContext(source,ctx);
  return {api:ctx.window.ZHITPRO_ACCESS,values,document};
}
const response=(status,data)=>({status,ok:status>=200&&status<300,text:async()=>JSON.stringify(data)});
test('only explicit normal values receive green status; deviations never do',()=>{
  const {api}=setup();
  for(const s of ['норма','В НОРМЕ','в пределах нормы','Normal'])assert.equal(api.isNormalIndicator(s),true);
  for(const s of ['выше нормы','ниже нормы','не в норме','ненормальный','пограничная норма','',null])assert.equal(api.isNormalIndicator(s),false);
});
test('legacy drafts cleared, paid and anonymous tokens preserved',()=>{
  const {values}=setup();assert.equal(values.has('zhitpro_analizy_draft_v1'),false);assert.equal(values.get('zp_access_token'),'paid-token');assert.equal(values.get('zp_anonymous_id'),'id');
});
test('only explicit daily limit triggers payment',()=>{
  const {api}=setup();assert.equal(api.isDailyLimit(429,{error:'daily_limit'}),true);assert.equal(api.isDailyLimit(429,{error:'rate_limit'}),false);assert.equal(api.isDailyLimit(500,{error:'daily_limit'}),false);
  assert.throws(()=>api.ensureResponse({status:429,data:{}}),e=>e.code==='rate_limit');
  assert.throws(()=>api.ensureResponse({status:503,data:{}}),e=>e.code==='server');
});
test('payment needs valid subscription or credit',()=>{
  const {api}=setup();assert.equal(api.hasActiveAccess({status:'paid',plan:'single_99',credits_left:0}),false);
  assert.equal(api.hasActiveAccess({status:'paid',plan:'single_99',credits_left:1}),true);
  assert.equal(api.hasActiveAccess({status:'paid',plan:'month_990',expires_at:Date.now()-1}),false);
  assert.equal(api.hasActiveAccess({status:'paid',plan:'month_990',expires_at:Date.now()+10000}),true);
});
test('timeout also covers response body and network errors',async()=>{
  const {api}=setup(async(_,opts)=>({status:200,ok:true,text:()=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(new Error('abort'))))}));
  await assert.rejects(api.fetchJson('/x',{},5),e=>e.code==='timeout');
  const other=setup(async()=>{throw new Error('offline')});
  await assert.rejects(other.api.fetchJson('/x',{},10),e=>e.code==='network');
});
test('request duplicate is blocked; busy 429 never opens paywall; daily limit does',async()=>{
  let finish, calls=0;
  const {api,document}=setup(async(url)=>url.endsWith('access-status')?response(200,{status:'paid',plan:'single_99',credits_left:1}):(++calls===1?new Promise(r=>finish=r):response(429,{error:'daily_limit'})));
  const form=new El('answer-form'),button=new El(),status=new El(),note=new El();
  form.querySelector=s=>s.includes('submit')?button:null;
  form.reset=()=>{};
  const tool=api.createToolController({form,fieldIds:[],draftKey:'draft',statusEl:status,noteEl:note,fromSlug:'otvetit',returnPath:'/otvetit/',submitBtnText:'Send'});
  const first=tool.request('answer',{message:'x'});
  await assert.rejects(tool.request('answer',{message:'y'}),e=>e.code==='busy');
  finish(response(429,{error:'overload'}));
  await assert.rejects(first,e=>e.code==='rate_limit');assert.equal(form.children[0].hidden,true);
  const limit=await tool.request('answer',{});assert.equal(limit.limited,true);assert.equal(form.children[0].hidden,false);assert.equal(calls,2);
});
test('photos cannot be submitted during processing, clearing cancels stale completion',async()=>{
  const readers=[],images=[];
  class Reader {constructor(){readers.push(this)}readAsDataURL(){this.result='data:image/png;base64,abc'}}
  class Image {constructor(){images.push(this);this.width=100;this.height=100}}
  const {api,document}=setup(undefined,{FileReader:Reader,Image});
  document.createElement=()=>Object.assign(new El(),{getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>'data:image/jpeg;base64,abc'});
  const input=new El(),list=new El(),clearButton=new El(),submitButton=new El(),statusEl=new El(),form=new El();
  const pc=api.createPhotoController({input,list,clearButton,submitButton,statusEl,form});
  input.files=[{name:'a.png',type:'image/png',size:10}];
  const pending=input.fire('change');assert.equal(submitButton.disabled,true);assert.equal(pc.canSubmit(),false);
  pc.clear();assert.equal(pc.canSubmit(),true);readers[0].onload();images[0].onload();await pending;assert.equal(pc.getImages().length,0);
  input.files=[{name:'b.png',type:'image/png',size:10}];
  const second=input.fire('change');readers[1].onload();images[1].onload();await second;assert.equal(pc.getImages().length,1);
  pc.setSubmitting(true);assert.equal(input.disabled,true);assert.equal(clearButton.disabled,true);
  pc.setSubmitting(false);input.files=[{},{},{}];await input.fire('change');assert.equal(pc.getImages().length,0);assert.match(statusEl.textContent,/двух/);
});
