const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const routes = JSON.parse(fs.readFileSync(path.join(__dirname,'rollout.spec.js'),'utf8').match(/const routes=(\[[^\n]+\]);/)[1]);
const reference = ['home','tool','article','catalog','utility','pricing','info'].map(x=>'/design-system/'+x+'.html');
const focus = ['/','/podarit/','/prigotovit/','/otvetit/','/analizy/','/esche/','/podpiska/','/chto-prigotovit-bystro/'];
const output = 'visual-review';
const escape = s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch();
 const review = [];
 for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  await ctx.route('**/*',r=> {
   const url=r.request().url();
   if(url.startsWith('http://127.0.0.1:4173/')) return r.continue();
   if(url.startsWith('http://127.0.0.1:8787/')) return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({status:'free'})});
   return r.abort();
  });
  const page=await ctx.newPage(), sheets=[];
  for(const [i,route] of [...routes,...reference].entries()){
   await page.goto('http://127.0.0.1:4173'+route,{waitUntil:'domcontentloaded'});
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>{x.loading='eager';return x.decode().catch(()=>{})}));});
   const metrics=await page.evaluate(()=>{const h=document.querySelector('h1'),s=h?getComputedStyle(h):null;return {font:s?.fontFamily,h1:s?.fontSize,weight:s?.fontWeight,body:getComputedStyle(document.body).backgroundColor,images:[...document.querySelectorAll('main img')].map(x=>({src:x.getAttribute('src'),ok:x.complete&&x.naturalWidth>0})),height:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth>innerWidth}});
   review.push({name,route,...metrics});
   const shot=await page.screenshot({type:'jpeg',quality:80,animations:'disabled'});
   sheets.push({route,shot:shot.toString('base64')});
   if(focus.includes(route))await page.screenshot({path:path.join(output,`${name}-full-${i}.jpg`),type:'jpeg',quality:82,fullPage:true,animations:'disabled'});
  }
  await ctx.close();
  const sheet=await browser.newPage({viewport:{width:name==='desktop'?1500:1320,height:1000},deviceScaleFactor:1});
  for(let i=0;i<sheets.length;i+=name==='desktop'?6:8){
   const group=sheets.slice(i,i+(name==='desktop'?6:8));
   await sheet.setContent('<style>body{margin:12px;background:#d9d9d9;font:16px Arial;color:#111;display:grid;grid-template-columns:repeat('+(name==='desktop'?3:4)+',1fr);gap:10px} article{min-width:0;background:white;padding:6px} img{width:100%;display:block} b{display:block;overflow-wrap:anywhere;margin-bottom:4px}</style>'+group.map(x=>'<article><b>'+escape(x.route)+'</b><img src="data:image/jpeg;base64,'+x.shot+'"></article>').join(''));
   await sheet.screenshot({path:path.join(output,`${name}-sheet-${String(i).padStart(2,'0')}.jpg`),type:'jpeg',quality:85,fullPage:true});
  }
  await sheet.close();
 }
 fs.writeFileSync(path.join(output,'metrics.json'),JSON.stringify(review,null,2));
 await browser.close();
})().catch(err=>{console.error(err);process.exit(1)});
