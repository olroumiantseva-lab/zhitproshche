const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../podpiska/index.html'),'utf8').match(/<script>\s*(\(\(\) => \{\s*const qs = new URLSearchParams[\s\S]*?)<\/script>/)[1];
const tick=()=>new Promise(setImmediate);
function setup(search='',opts={}){
 const values=new Map(),checkout=[],statusCalls=[],tokens=[];
 const node=()=>({dataset:{},disabled:false,textContent:'',children:[],style:{},listeners:{},addEventListener(k,f){this.listeners[k]=f},replaceChildren(...nodes){this.children=nodes}});
 const buttons=['single_99','month_990'].map(plan=>Object.assign(node(),{dataset:{plan},textContent:plan}));
 const banner=node(),note=node(),location={search,href:'http://local/podpiska/'};
 const api={
 sanitizeReturnPath:v=>['/podarit/','/prigotovit/'].includes(v)?v:'/otvetit/',
 fetchAccessStatus:async(id,confirm)=>{statusCalls.push({id,confirm});return id?opts.order||null:opts.access||null},
 formatAccessLabel:()=> 'Доступ активен',
 setAccessToken:t=>tokens.push(t),
 getAnonymousId:()=> 'anonymous-test',
 reachMetric:()=>{},
 apiEndpoint:x=>'/'+x,
 fetchJson:async(url,request)=>{checkout.push({url,body:JSON.parse(request.body)});return opts.payment?await opts.payment():{ok:true,data:{payment_url:'https://auth.robokassa.ru/Merchant/Index.aspx?mock=1'}}}
 };
 const document={getElementById:id=>id==='pay-status-box'?banner:note,querySelectorAll:()=>buttons,createElement:()=>node(),createTextNode:text=>({textContent:text})};
 const ctx={window:{ZHITPRO_ACCESS:api},document,location,URL,URLSearchParams,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},setTimeout:f=>f(),Date};
 vm.runInNewContext(source,ctx);return{buttons,checkout,statusCalls,tokens,banner,location,values};
}
test('one checkout at a time; both plans disabled while link is pending',async()=>{
 let resolve;
 const x=setup('',{payment:()=>new Promise(r=>resolve=r)});
 assert.ok(x.buttons.every(b=>b.disabled));await tick();assert.ok(x.buttons.every(b=>!b.disabled));
 const first=x.buttons[0].listeners.click();await x.buttons[1].listeners.click();
 assert.equal(x.checkout.length,1);assert.deepEqual(x.checkout[0],{url:'/checkout',body:{plan:'single_99',anonymous_id:'anonymous-test'}});
 assert.ok(x.buttons.every(b=>b.disabled));
 resolve({ok:true,data:{payment_url:'https://auth.robokassa.ru/Merchant/Index.aspx?mock=1'}});await first;
 assert.match(x.location.href,/^https:\/\/auth\.robokassa\.ru\//);
});
test('failed or untrusted checkout stays on pricing and restores controls',async()=>{
 const x=setup('',{payment:async()=>({ok:true,data:{payment_url:'https://robokassa.ru.evil.invalid/'}})});
 await tick();await x.buttons[0].listeners.click();assert.equal(x.location.href,'http://local/podpiska/');assert.ok(x.buttons.every(b=>!b.disabled));assert.match(x.banner.className,/is-err/);
});
test('confirmed return accepts token only from server and preserves safe back path',async()=>{
 const x=setup('?status=success&InvId=77&OutSum=99&SignatureValue=test&Shp_plan=single_99&return=%2Fpodarit%2F',{order:{status:'paid',access_token:'token-mock'}});
 await tick();assert.deepEqual(x.tokens,['token-mock']);assert.equal(x.checkout.length,0);
 assert.equal(x.statusCalls.find(c=>c.id).id,'77');assert.equal(x.banner.children[2].href,'/podarit/?paid=1');assert.ok(x.buttons.every(b=>b.disabled));
});
test('success without order ID or pending confirmation cannot start new checkout',async()=>{
 const missing=setup('?status=success');await tick();await missing.buttons[0].listeners.click();assert.equal(missing.checkout.length,0);assert.ok(missing.buttons.every(b=>b.disabled));
 const pending=setup('?status=success&InvId=78');await tick();assert.equal(pending.tokens.length,0);await pending.buttons[0].listeners.click();assert.equal(pending.checkout.length,0);assert.ok(pending.buttons.every(b=>b.disabled));assert.match(pending.banner.children[0].textContent,/ещё в пути/);
});
test('active monthly access does not create charge; cancelled return makes no claim of no debit',async()=>{
 const active=setup('?return=%2Fprigotovit%2F',{access:{status:'paid',plan:'month_990',expires_at:Date.now()+10000}});await tick();await active.buttons[1].listeners.click();assert.equal(active.checkout.length,0);assert.match(active.banner.children[0].textContent,/уже активен/);
 const fail=setup('?status=fail');await tick();assert.equal(fail.checkout.length,0);assert.match(fail.banner.children[1].textContent,/Проверьте статус операции/);
});
