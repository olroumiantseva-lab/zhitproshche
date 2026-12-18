const {test, expect}=require('@playwright/test');
const routes=["/", "/analizy/", "/chto-otvetit-klientu-na-pretenziyu/", "/chto-otvetit-na-khamstvo/", "/chto-otvetit-nachalniku/", "/chto-prigotovit-bez-myasa/", "/chto-prigotovit-bystro/", "/chto-prigotovit-dlya-gostey/", "/chto-prigotovit-iz-farsha/", "/chto-prigotovit-iz-grechki/", "/chto-prigotovit-iz-kabachkov/", "/chto-prigotovit-iz-kapusty/", "/chto-prigotovit-iz-kartoshki/", "/chto-prigotovit-iz-kuritsy/", "/chto-prigotovit-iz-makaron/", "/chto-prigotovit-iz-ostatkov/", "/chto-prigotovit-iz-risa/", "/chto-prigotovit-iz-togo-chto-est/", "/chto-prigotovit-iz-tvoroga/", "/chto-prigotovit-iz-yaic/", "/chto-prigotovit-k-chayu/", "/chto-prigotovit-na-4-cheloveka/", "/chto-prigotovit-na-obed/", "/chto-prigotovit-na-perekus/", "/chto-prigotovit-na-prazdnichnyy-stol/", "/chto-prigotovit-na-uzhin-za-15-minut/", "/chto-prigotovit-na-uzhin/", "/chto-prigotovit-na-zavtrak/", "/chto-vzyat-v-poezdku/", "/dogovor/", "/esche/", "/kak-vezhlivo-otkazat-v-perepiske/", "/menyu-na-nedelyu/", "/oferta/", "/otvetit/", "/pismo/", "/podarit/", "/podpiska/", "/politika/", "/pretenziya-na-nekachestvennuyu-uslugu/", "/pretenziya-na-vozvrat-tovara/", "/pretenziya-v-upravlyayushchuyu-kompaniyu/", "/pretenziya-za-zaderzhku-dostavki/", "/pretenziya/", "/prigotovit/", "/proverit-dogovor-arendy-kvartiry/", "/proverit-dogovor-uslug-i-podryada/", "/proverit-ofertu-i-podpisku/", "/proverit-raspisku-i-pokupku-s-ruk/", "/spisok-pokupok/", "/vybrat/", "/zhkh/"];
test.beforeEach(async({page})=>{
 await page.route('https://mc.yandex.ru/**',r=>r.fulfill({status:200,body:''}));
 await page.route('https://api.zhitproshche.ru/**',r=>r.abort());
 await page.route('http://127.0.0.1:8787/**',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({status:'free'})}));
});
for(const route of routes)test('v2: '+route,async({page},info)=>{
 test.skip(info.project.name!=='desktop','six viewports are checked once on desktop context');
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(route);await expect(page.locator('body.zp-v2')).toBeVisible();
 await expect(page.locator('h1')).toHaveCount(1);
 await page.locator('main img').evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode()})));
 for(const width of [320,375,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width).toBeTruthy();
 }
 expect(errors).toEqual([]);
});
test('ответ: выбор кнопкой и пример синхронизируют исходные значения',async({page})=>{
 await page.goto('/otvetit/');
 await page.getByRole('button',{name:'По работе',exact:true}).click();
 await expect(page.locator('#relation')).toHaveValue('По работе');
 await page.getByRole('button',{name:'Отказать',exact:true}).focus();await page.keyboard.press('Space');
 await expect(page.locator('#goal')).toHaveValue('Отказать');
 await page.locator('.answer-example').first().click();
 await expect(page.locator('#tone')).toHaveValue('Спокойно');
 await expect(page.locator('button[data-value="Спокойно"]')).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Очистить форму'}).click();
 await expect(page.locator('#relation')).toHaveValue('');
});
test('рецепт: зелёные кнопки продуктов и нативное время',async({page})=>{
 await page.goto('/chto-prigotovit-bystro/');
 const product=page.locator('.seo-tags button').first();
 await product.click();await expect(product).toHaveAttribute('aria-pressed','true');
 await product.click();await expect(product).toHaveAttribute('aria-pressed','false');
 await page.locator('label').filter({has:page.locator('input[name="quick-time"][value="30"]')}).click();
 await expect(page.locator('input[name="quick-time"][value="30"]')).toBeChecked();
});
test('возврат после оплаты не теряет параметры и не вызывает новый платёж',async({page})=>{
 await page.goto('/podpiska/fail/?test=1');
 await expect(page).toHaveURL(/\/podpiska\/\?test=1&status=fail/);
 await page.goto('/podpiska/success/?test=1');
 await expect(page).toHaveURL(/\/podpiska\/\?test=1&status=success/);
});

test('visual acceptance: navigation, illustrated catalog and free plan',async({page},info)=>{
  test.skip(info.project.name!=='desktop','explicit visual widths tested once');
  await page.goto('/');
  for(const width of [320,375,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    const rows=await page.locator('.zp-nav a').evaluateAll(as=>[...new Set(as.map(a=>Math.round(a.getBoundingClientRect().top)))].length);
    if(width>=375 && width<=640) expect(rows).toBe(1);
    if(width===320) expect(rows).toBe(2);
    if(width<=640) expect(await page.locator('.zp-footer .zp-container').evaluate(el=>getComputedStyle(el).flexDirection)).toBe('column');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  await page.goto('/otvetit/');
  await expect(page.getByRole('button',{name:'Выберите вариант',exact:true})).toHaveCount(0);
  await expect(page.locator('form button[aria-pressed=true]')).toHaveCount(0);
  await page.goto('/esche/');
  await expect(page.locator('section[aria-labelledby="more-lists"] .zp-card-media')).toHaveCount(4);
  await page.goto('/podpiska/');
  await expect(page.locator('.pricing-grid .plan-card')).toHaveCount(3);
  await expect(page.locator('.pricing-grid a[href="/#tools"]')).toBeVisible();
  await expect(page.locator('.buy-btn')).toHaveCount(2);
  await page.goto('/spisok-pokupok/');
  await expect(page.locator('#shopping-copy')).toBeDisabled();
  await page.locator('#shopping-input').fill('Яблоки');
  await page.locator('#shopping-form button').click();
  await expect(page.locator('#shopping-copy')).toBeEnabled();
  await expect(page.getByRole('button',{name:'Удалить: Яблоки'})).toHaveClass(/zp-button-secondary/);
});
