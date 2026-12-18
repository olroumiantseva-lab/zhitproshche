const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function read(p){return fs.readFileSync(path.join(root,p),'utf8')}
function el(id=''){
 const e={id,value:'',dataset:{},attrs:{},hidden:false,disabled:false,textContent:'',children:[],events:{},style:{},
 addEventListener(type,cb){(this.events[type]??=[]).push(cb)},setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]??null},
 async fire(type){for(const cb of this.events[type]||[])await cb({preventDefault(){},key:'Enter'})},
 dispatchEvent(ev){for(const cb of this.events[ev.type]||[])cb(ev)},click(){if(!this.disabled)this.fire('click')},
 scrollIntoView(){},focus(){},replaceChildren(){this.children=[]},append(...x){this.children.push(...x)},appendChild(x){this.children.push(x)},querySelector(){return null},querySelectorAll(){return[]},closest(){return this.form||null}
 };return e;
}
test('gift form buttons use existing API field names, custom recipient and examples',async()=>{
 const source=read('podarit/index.html');const script=source.match(/<script>\s*(const giftForm=[\s\S]*?)<\/script>/)[1];
 const ids={},get=id=>ids[id]??=el(id);
 const groups=['gift-person','gift-occasion','gift-budget','gift-kind'];
 const buttons={};for(const id of groups){
  buttons[id]=['gift-person','gift-occasion','gift-budget','gift-kind'].includes(id)?[...source.match(new RegExp('<fieldset[^>]*id="'+id+'-choices"[\\s\\S]*?</fieldset>'))[0].matchAll(/data-value="([^"]*)" data-default="([^"]*)"/g)].map(m=>{const b=el();b.dataset.value=m[1];b.dataset.default=m[2];b.form=get('gift-form');return b}):[];
  const g=get(id+'-choices');g.dataset.zpGroup='single';g.querySelectorAll=()=>buttons[id];g.querySelector=()=>get(id);g.form=get('gift-form');
 }
 const examples=[0,1,2,3].map(i=>{const e=el();e.dataset.example=i;return e});
 const submit=el();get('gift-form').querySelector=()=>submit;
 const requests=[];let calls=0;
 const document={readyState:'complete',getElementById:get,addEventListener(){},querySelectorAll(sel){
  if(sel==='[data-zp-group]')return groups.map(id=>get(id+'-choices'));
  if(sel==='[data-zp-counter]')return[];
  if(sel==='[data-example]')return examples;
  return buttons[sel.slice(1).replace('-choices button','')]||[];
 }};
 const window={ZHITPRO_ACCESS:{createToolController(){return{request:async(endpoint,payload)=>{calls++;requests.push({endpoint,payload});return{ok:true,data:{ideas:[{title:'Подарок',why:'Подходит',price:'500 ₽',how:'Магазин'}]}}}}},reachMetric(){},errorMessage(e,x){return x}}};
 const ctx={document,window,CustomEvent:class{constructor(type,opts){this.type=type;Object.assign(this,opts)}},queueMicrotask:fn=>fn()};
 vm.runInNewContext(read('assets/js/ui-components.js'),ctx);vm.runInNewContext(script,ctx);
 await get('gift-form').fire('submit');assert.equal(calls,0);
 const choose=async(id,value)=>buttons[id].find(b=>b.dataset.value===value).fire('click');
 await choose('gift-person','Маме');await choose('gift-occasion','День рождения');await choose('gift-budget','1 000–3 000 ₽');await choose('gift-kind','Практичный');
 get('gift-extra').value='Любит сад';await get('gift-form').fire('submit');
 assert.deepEqual(JSON.parse(JSON.stringify(requests[0])),{endpoint:'gift',payload:{person:'Маме',occasion:'День рождения',budget:'1 000–3 000 ₽',kind:'Практичный',extra:'Любит сад'}});
 assert.equal(get('gift-results').hidden,false);
 await choose('gift-person','Другому');assert.equal(get('gift-custom-person-wrap').hidden,false);get('gift-custom-person').value='Соседке';
 await get('gift-form').fire('submit');assert.equal(requests[1].payload.person,'Соседке');
 await examples[2].fire('click');assert.equal(get('gift-custom-person').value,'Хозяевам дома');assert.equal(get('gift-occasion').value,'В гости');
});
test('cook form: toggles, payload, retry, limit and prefill; no automatic API call',async()=>{
 const ids={},get=id=>ids[id]??=el(id);const form=get('food-form'),submit=el(),status=get('status'),retry=get('retry'),ingredients=get('ingredients');
 form.querySelector=()=>submit;
 const productButtons=['курица','рис'].map(value=>{const b=el();b.dataset.product=value;return b});
 const timeButtons=['10','15','30',''].map(value=>{const b=el();b.dataset.value=value;return b});
 const fields={people:'3',max_time:'30',excluded:'лук'};
 for(const b of timeButtons)b.addEventListener('click',()=>{fields.max_time=b.dataset.value});
 const requests=[],store=new Map();let isLimit=false;
 const document={querySelector:s=>get(s.slice(1)),querySelectorAll:s=>s.includes('data-product')?productButtons:timeButtons,createElement:()=>el()};
 const window={location:{search:'?ingredients=%D1%80%D0%B8%D1%81&max_time=15'},ZHITPRO_ACCESS:{
 getAnonymousId:()=> 'anon',apiEndpoint:p=>'/'+p,getAccessToken:()=>'',fetchJson:async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return isLimit?{status:429,data:{error:'daily_limit'}}:{status:200,data:{suggestions:[{name:'Блюдо',missing:[],steps:['Шаг']}],request_id:'id'}}},
 isDailyLimit:(s,d)=>s===429&&d.error==='daily_limit',ensureResponse:r=>r.data,errorMessage:(e,s)=>s}};
 const ctx={document,window,URLSearchParams,FormData:class{get(k){return k==='ingredients'?ingredients.value:fields[k]}},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem(){},removeItem(){}},console};
 vm.runInNewContext(read('assets/js/cook-v2.js'),ctx);
 assert.equal(ingredients.value,'рис');assert.equal(fields.max_time,'15');assert.equal(requests.length,0);
 await productButtons[0].fire('click');assert.equal(ingredients.value,'рис, курица');assert.equal(productButtons[0].getAttribute('aria-pressed'),'true');
 await productButtons[1].fire('click');assert.equal(ingredients.value,'курица');assert.equal(productButtons[1].getAttribute('aria-pressed'),'false');
 await form.fire('submit');await new Promise(setImmediate);assert.deepEqual(requests[0],{url:'/food',body:{ingredients:['курица'],people:3,max_time:15,excluded:['лук'],source_page:'prigotovit',anonymous_id:'anon'}});
 assert.equal(get('results').hidden,false);assert.equal(get('cards').children.length,1);assert.equal(submit.disabled,false);
 isLimit=true;await retry.fire('click');await new Promise(setImmediate);assert.match(status.textContent,/лимит/);assert.match(status.children[0].href,/podpiska/);
});
