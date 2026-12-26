const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const routes = [
 '/chto-prigotovit-v-aerogrile/',
 '/chto-podarit-mame-na-den-rozhdeniya/',
 '/chto-podarit-muzhu-na-den-rozhdeniya/',
 '/chto-prigotovit-iz-kartoshki-i-farsha/',
 '/kak-otvetit-na-blagodarnost/'
];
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
  const p=await ctx.newPage();
  await p.setViewportSize({width:375,height:900});
  await p.goto(base+routes[1]);
  await p.getByRole('link',{name:'Подобрать подарок маме →',exact:true}).first().click();
  await p.waitForFunction(()=>document.querySelector('#gift-person')?.value==='Маме' && document.querySelector('#gift-occasion')?.value==='День рождения',null,{timeout:10000});
  assert.equal(await p.locator('#gift-person').inputValue(),'Маме');
  assert.equal(await p.locator('#gift-occasion').inputValue(),'День рождения');
  assert.equal(await p.locator('#gift-person-choices button[data-value="Маме"]').getAttribute('aria-pressed'),'true');
  await p.goto(base+routes[2]);
  await p.getByRole('link',{name:'Подобрать подарок мужу →',exact:true}).first().click();
  await p.waitForFunction(()=>document.querySelector('#gift-person')?.value==='Мужу' && document.querySelector('#gift-occasion')?.value==='День рождения',null,{timeout:10000});
  assert.equal(await p.locator('#gift-person').inputValue(),'Мужу');
  assert.equal(await p.locator('#gift-occasion').inputValue(),'День рождения');
  await p.goto(base+'/podarit/?gift_for=unknown');
  assert.equal(await p.locator('#gift-person').inputValue(),'');
  await p.goto(base+routes[3]);
  const field=p.locator('#seo-input');
  await field.fill('мой список');
  await p.getByRole('button',{name:'Подставить пример'}).click();
  assert.equal(await field.inputValue(),'мой список');
  await field.fill('');
  await p.getByRole('button',{name:'Подставить пример'}).click();
  assert.equal(await field.inputValue(),'картофель, фарш, лук');
  await p.getByRole('button',{name:'Подобрать рецепты →',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('#ingredients')?.value.includes('картофель'),null,{timeout:10000});
  assert.ok((await p.locator('#ingredients').inputValue()).includes('картофель'));
  assert.ok((await p.locator('#ingredients').inputValue()).includes('фарш'));
  await p.goto(base+routes[4]);
  const copy=p.locator('[data-seo-copy]').first();
  await copy.click();
  await p.waitForFunction(()=>/Скопировано|Выделено/.test(document.querySelector('[data-copy-status]')?.textContent||''),null,{timeout:10000});
  const status=await copy.locator('..').locator('[data-copy-status]').innerText();
  assert.match(status,/Скопировано|Выделено/);
  if(status.includes('Скопировано'))assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'Пожалуйста!');
  await p.locator('#seo-input').fill('Спасибо, что помогли.');
  await p.getByRole('button',{name:'Подобрать ответ →',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('#incoming')?.value==='Спасибо, что помогли.',null,{timeout:10000});
  assert.equal(await p.locator('#incoming').inputValue(),'Спасибо, что помогли.');
  assert.equal(await p.locator('#tone').inputValue(),'Спокойно');
  assert.equal(externalPosts,0,'No external POST allowed in read-only transitions');
  console.log('PASS recipient/occasion, examples, clipboard, food and answer prefill, no API submissions');
  await p.close();
 } finally {await ctx.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
