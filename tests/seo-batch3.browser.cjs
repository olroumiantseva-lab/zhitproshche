const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const routes = ['/chto-prigotovit-iz-kartofelnogo-pyure/', '/chto-prigotovit-iz-fasoli/', '/chto-prigotovit-iz-ryby/', '/kak-vybrat-stiralnuyu-mashinu/', '/kak-otvetit-na-vopros-kak-dela/'];
const base = process.env.ZP_TEST_URL || 'http://127.0.0.1:4173';
(async () => {
 const browser = await chromium.launch({headless:true});
 const ctx = await browser.newContext({permissions:['clipboard-read','clipboard-write']});
 let externalPosts=0;
 await ctx.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==new URL(base).origin){
     if(route.request().method()==='POST') externalPosts++;
     return route.abort();
   }
   return route.continue();
 });
 fs.mkdirSync('seo-review',{recursive:true});
 try {
  for (const width of [320,375,390,640,768,1024,1440,1920,2560,3840]) {
    const p = await ctx.newPage();
    await p.setViewportSize({width,height:950});
    const errors=[];
    p.on('pageerror', e=>errors.push(String(e)));
    for (const url of routes) {
      const res=await p.goto(base+url,{waitUntil:'domcontentloaded'});
      assert.equal(res.status(),200,url);
      await p.evaluate(()=>document.fonts.ready);
      await p.locator('section.zp-hero img').evaluate(i=>i.decode());
      assert.equal(await p.locator('h1').count(),1,url);
      assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://zhitproshche.ru'+url);
      assert.equal(await p.locator('footer.zp-footer').count(),1);
      assert.equal(await p.locator('meta[name=robots][content*="noindex"]').count(),0);
      const measured=await p.evaluate(()=>{
        const img=document.querySelector('section.zp-hero img');
        const hero=document.querySelector('section.zp-hero');
        const h1=document.querySelector('h1');
        let over=[...document.querySelectorAll('main *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.left<-1||r.right>innerWidth+1)}).map(el=>el.tagName+'.'+el.className).slice(0,8);
        return {viewport:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,over,image:img.complete&&img.naturalWidth===1600&&img.naturalHeight===1200,hero:hero.getBoundingClientRect().width,h1:getComputedStyle(h1).fontSize,columns:getComputedStyle(hero).gridTemplateColumns.split(' ').length};
      });
      assert.equal(measured.viewport,width,url+' viewport');
      assert.equal(measured.overflow,false, url+' '+width+' '+JSON.stringify(measured));
      assert.deepEqual(measured.over,[],url+' '+width);
      assert.equal(measured.image,true,url);
      assert.equal(measured.columns,width<=640?1:2,url+' '+width);
      assert.ok(parseFloat(measured.h1)>=34);
      assert.deepEqual(errors,[]);
      if ([375,1440].includes(width)) await p.screenshot({path:'seo-review/'+url.split('/')[1]+'-'+width+'.png',fullPage:true,animations:'disabled'});
    }
    await p.close(); console.log('PASS 5 pages @ '+width);
  }
  const p=await ctx.newPage(); await p.setViewportSize({width:375,height:900});
  for (const [i,value] of [[0,'картофельное пюре, яйца, сыр, мука'],[1,'консервированная фасоль, лук, морковь, томаты'],[2,'рыбное филе, картофель, морковь, лимон']]) {
   await p.goto(base+routes[i]); const field=p.locator('#seo-input'); await field.fill('мой список');
   await p.getByRole('button',{name:'Подставить пример'}).click(); assert.equal(await field.inputValue(),'мой список');
   await field.fill(''); await p.getByRole('button',{name:'Подставить пример'}).click(); assert.equal(await field.inputValue(),value);
   await p.getByRole('button',{name:'Подобрать рецепты →',exact:true}).click();
   await p.waitForFunction(value=>value.split(', ').every(item=>(document.querySelector('#ingredients')?.value||'').includes(item)),value,{timeout:10000});
  }
  await p.goto(base+routes[3]); let button=p.locator('[data-seo-copy="compare-text"]'); await button.click();
  await p.waitForFunction(()=>/Скопировано|Выделено/.test(document.querySelector('[data-copy-status]')?.textContent||''));
  await p.getByRole('link',{name:'Сравнить варианты →',exact:true}).first().click(); await p.locator('#choose-options').waitFor();
  assert.equal(await p.locator('#choose-options').inputValue(),'');
  await p.goto(base+routes[4]); assert.equal(await p.locator('[data-seo-copy]').count(),12);
  button=p.locator('[data-seo-copy="reply-1"]'); await button.click();
  await p.waitForFunction(()=>/Скопировано|Выделено/.test(document.querySelector('[data-copy-status]')?.textContent||''));
  const field=p.locator('#seo-input'); await field.fill('мой ответ'); await p.getByRole('button',{name:'Подставить пример'}).click(); assert.equal(await field.inputValue(),'мой ответ');
  await field.fill(''); await p.getByRole('button',{name:'Подставить пример'}).click(); const sample=await field.inputValue(); assert.equal(sample,'Привет! Как дела? Давно не общались.');
  await p.getByRole('button',{name:'Подобрать ответ →',exact:true}).click();
  await p.waitForFunction(sample=>document.querySelector('#incoming')?.value===sample,sample,{timeout:10000});
  assert.equal(externalPosts,0,'No external POST allowed in read-only transitions');
  console.log('PASS 3 food prefills, comparison copy and link, 12 reply snippets and reply prefill; no external POST'); await p.close();
 } finally {await ctx.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
