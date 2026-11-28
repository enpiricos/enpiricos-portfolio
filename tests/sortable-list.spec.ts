import { test, expect, type Page } from '@playwright/test';

// Run: E2E_PORT=4231 bun x --bun playwright test tests/sortable-list.spec.ts --workers=1 --trace=off
test.use({ trace: 'off' });

type Options = { orientation?: 'vertical' | 'horizontal'; as?: 'ul' | 'ol'; disabled?: boolean; count?: number; tall?: boolean; controlled?: boolean; className?: string; nested?: boolean };
const initial = ['a', 'b', 'c'];
const rows = (page: Page) => page.getByRole('list', { name: 'Projetos', exact: true }).locator(':scope > [data-sortable-id]');
const handle = (page: Page, name = 'Item a') => page.getByRole('button', { name: `Arrastar ${name}`, exact: true });
const order = (page: Page) => rows(page).evaluateAll(elements => elements.map(element => element.getAttribute('data-sortable-id')));
const state = (page: Page) => page.evaluate(() => {
  const harness = Reflect.get(window, 'sortableHarness');
  return { calls: harness.calls, nestedCalls: harness.nestedCalls, original: harness.original.map((item: { id: string }) => item.id), references: harness.references, edits: harness.edits };
});
const update = (page: Page, options: Options & { remove?: string; reverse?: boolean; unmount?: boolean }) =>
  page.evaluate(options => Reflect.get(window, 'sortableHarness').update(options), options);

async function mount(page: Page, options: Options = {}) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const origin = new URL(test.info().project.use.baseURL!).origin;
  await page.route(`${origin}/__sortable_harness`, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html>
    <html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;padding:80px 12px;font:16px sans-serif}*{box-sizing:border-box}.admin-row{display:flex;align-items:center;gap:12px;min-height:72px;border:1px solid #888;padding:8px}.copy{flex:1;min-width:0}.tall .admin-row{height:240px;align-items:flex-start}.horizontal .project-row{flex:1}.project-list.project-layout-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}button{font:inherit}.after{height:900px}</style></head>
    <body><div id="harness"></div><div class="after">Área com rolagem</div><script type="module">
    import React from '/node_modules/.vite/deps/react.js';
    import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
    const {createElement:h, useState} = React;
    const {createRoot} = ReactDOM;
    import RefreshRuntime from '/@react-refresh';
    RefreshRuntime.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => type => type;
    window.__vite_plugin_react_preamble_installed__ = true;
    const {SortableList} = await import('/src/components/SortableList.tsx');
    const options = ${JSON.stringify(options)};
    const original = Object.freeze(Array.from({length:options.count ?? 3}, (_, index) => Object.freeze({id:String.fromCharCode(97+index), name:'Item '+String.fromCharCode(97+index), metadata:{index}})));
    const api = window.sortableHarness = {original,calls:[],nestedCalls:[],references:[],edits:0};
    const nestedOriginal = [{id:'x',name:'Filho x'},{id:'y',name:'Filho y'}];
    function Harness(){
      const [items,setItems]=useState(original);
      const [settings,setSettings]=useState(options);
      const [mounted,setMounted]=useState(true);
      const [nestedItems,setNestedItems]=useState(nestedOriginal);
      api.update = patch => {setSettings(value=>({...value,...patch})); if(patch.remove)setItems(value=>value.filter(item=>item.id!==patch.remove));if(patch.reverse)setItems(value=>[...value].reverse());if(patch.unmount)setMounted(false);};
      return mounted ? h(SortableList,{items,label:'Projetos',getLabel:item=>item.name,as:settings.as,disabled:settings.disabled,orientation:settings.orientation,
        className:[settings.className,settings.tall?'tall':'',settings.orientation==='horizontal'?'horizontal':''].filter(Boolean).join(' '),itemClassName:'project-row',
        onReorder:next=>{api.calls.push(next.map(item=>item.id));api.references.push(next!==original && next.every(item=>original.includes(item)));if(settings.controlled!==false)setItems(next);},
        renderItem:(item,dragHandle)=>h('div',null,
          h('div',{className:'admin-row'},dragHandle,h('div',{className:'copy'},h('strong',null,item.name)),h('button',{type:'button',onClick:()=>{api.edits++}},'Editar '+item.name)),
          settings.nested && item.id==='b' ? h(SortableList,{items:nestedItems,label:'Filhos',getLabel:child=>child.name,
            onReorder:next=>{api.nestedCalls.push(next.map(child=>child.id));setNestedItems(next)},
            renderItem:(child,childHandle)=>h('div',{className:'admin-row'},childHandle,h('strong',null,child.name))}) : null)}) : null;
    }
    createRoot(document.getElementById('harness')).render(h(Harness));
    </script></body></html>` }));
  await page.goto(`${origin}/__sortable_harness`);
  await expect.poll(async () => errors.length ? errors : page.getByRole('list', { name: 'Projetos' }).count()).toEqual(1);
  await expect(page.getByRole('list', { name: 'Projetos' })).toBeVisible();
}

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket(() => true, socket => socket.close());
});

test('semântica, classes, 44px, controles internos e hover sem emissão', async ({ page }) => {
  await mount(page, { as: 'ul', className: 'project-list project-layout-grid' });
  await expect(page.getByRole('list')).toHaveJSProperty('tagName', 'UL');
  await expect(page.locator('ul.project-list.project-layout-grid')).toHaveCSS('display', 'grid');
  await expect(page.locator('.sortable-list')).not.toHaveClass(/project-list/);
  await expect(rows(page)).toHaveClass(['sortable-list__item project-row', 'sortable-list__item project-row', 'sortable-list__item project-row']);
  const dimensions = await handle(page).evaluate(element => {
    const box = element.getBoundingClientRect();
    return { width: box.width, height: box.height, touch: getComputedStyle(element).touchAction, rowTouch: getComputedStyle(element.closest('li')!).touchAction };
  });
  expect(dimensions.width).toBeGreaterThanOrEqual(44);
  expect(dimensions.height).toBeGreaterThanOrEqual(44);
  expect(dimensions.touch).toBe('none');
  expect(dimensions.rowTouch).toBe('auto');
  await rows(page).last().hover();
  await page.getByRole('button', { name: 'Editar Item a', exact: true }).click();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  expect(await order(page)).toEqual(initial);
  expect(await state(page)).toMatchObject({ calls: [], edits: 2, original: initial });
  await expect(page.locator('[data-sortable-active]')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('sortable-list.png') });
});

test('teclado: rascunho, limites, foco, Escape e um drop com objetos originais', async ({ page }) => {
  await mount(page);
  await expect(page.getByRole('list')).toHaveJSProperty('tagName', 'OL');
  await handle(page).focus();
  await page.keyboard.press('Space');
  await expect(handle(page)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowUp');
  expect(await order(page)).toEqual(initial);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  expect(await order(page)).toEqual(['b', 'c', 'a']);
  await expect(handle(page)).toBeFocused();
  await expect(page.getByRole('status')).toContainText('posição 3 de 3');
  expect((await state(page)).calls).toEqual([]);
  await page.keyboard.press('Escape');
  expect(await order(page)).toEqual(initial);
  await expect(page.getByRole('status')).toContainText('cancelada');
  await expect(handle(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect(await order(page)).toEqual(['b', 'a', 'c']);
  expect(await state(page)).toMatchObject({ calls: [['b', 'a', 'c']], references: [true], original: initial });
  await expect(page.getByRole('status')).toContainText('confirmada');
  await expect(handle(page)).toBeFocused();
});

test('horizontal usa Left/Right e mantém contrato controlado', async ({ page }) => {
  await mount(page, { orientation: 'horizontal', controlled: false });
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  expect(await order(page)).toEqual(initial);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  expect(await order(page)).toEqual(['b', 'a', 'c']);
  await page.keyboard.press('Enter');
  expect((await state(page)).calls).toEqual([['b', 'a', 'c']]);
  expect(await order(page)).toEqual(initial);
});

test('mouse real: captura, alvo descendente, rascunho e drop único', async ({ page }) => {
  await mount(page);
  const start = (await handle(page).boundingBox())!;
  const target = (await rows(page).last().locator('strong').boundingBox())!;
  await page.mouse.move(start.x + 20, start.y + 20);
  await page.mouse.down();
  expect(await page.locator('[data-sortable-list]').evaluate(element => element.hasPointerCapture(1))).toBe(true);
  await page.mouse.move(target.x + 5, target.y + target.height / 2 + 2, { steps: 5 });
  await expect.poll(() => order(page)).toEqual(['b', 'c', 'a']);
  expect((await state(page)).calls).toEqual([]);
  await page.mouse.up();
  expect((await state(page)).calls).toEqual([['b', 'c', 'a']]);
  expect(await page.locator('[data-sortable-list]').evaluate(element => element.hasPointerCapture(1))).toBe(false);
});

for (const reason of ['Escape', 'pointercancel', 'lostpointercapture']) {
  test(`pointer cancela por ${reason} sem persistir`, async ({ page }) => {
    await mount(page);
    const start = (await handle(page).boundingBox())!;
    const target = (await rows(page).last().boundingBox())!;
    await page.mouse.move(start.x + 20, start.y + 20);
    await page.mouse.down();
    await page.mouse.move(target.x + 100, target.y + target.height / 2 + 5);
    await expect.poll(() => order(page)).toEqual(['b', 'c', 'a']);
    if (reason === 'Escape') await page.keyboard.press('Escape');
    else if (reason === 'pointercancel') await page.locator('[data-sortable-list]').dispatchEvent('pointercancel', { pointerId: 1 });
    else await page.locator('[data-sortable-list]').evaluate(element => element.releasePointerCapture(1));
    await page.mouse.up();
    await expect.poll(() => order(page)).toEqual(initial);
    expect((await state(page)).calls).toEqual([]);
    await expect(handle(page)).toBeFocused();
  });
}

test('clique sem mover, botão direito e pointer secundário não confirmam ordem', async ({ page }) => {
  await mount(page);
  await handle(page).click();
  await handle(page).click({ button: 'right' });
  await handle(page).dispatchEvent('pointerdown', { pointerId: 9, isPrimary: false, button: 0 });
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  expect((await state(page)).calls).toEqual([]);
  await expect(page.locator('[data-sortable-active]')).toHaveCount(0);
});

test('listas aninhadas: pai reconhece área dos filhos e filho permanece na própria coleção', async ({ page }) => {
  await mount(page, { nested: true });
  const childList = page.getByRole('list', { name: 'Filhos', exact: true });
  const childOrder = () => childList.locator(':scope > li').evaluateAll(elements => elements.map(element => element.getAttribute('data-sortable-id')));
  const start = (await handle(page).boundingBox())!;
  const childTarget = (await childList.getByText('Filho y', { exact: true }).boundingBox())!;
  await page.mouse.move(start.x + 22, start.y + 22);
  await page.mouse.down();
  await page.mouse.move(childTarget.x + 5, childTarget.y + childTarget.height / 2 + 2);
  await expect.poll(() => order(page)).toEqual(['b', 'a', 'c']);
  // A stationary pointer over the taller parent must not toggle the order.
  await page.waitForTimeout(150);
  expect(await order(page)).toEqual(['b', 'a', 'c']);
  expect(await childOrder()).toEqual(['x', 'y']);
  await page.mouse.up();
  expect((await state(page)).calls).toEqual([['b', 'a', 'c']]);
  const childStart = (await handle(page, 'Filho x').boundingBox())!;
  const childEnd = (await childList.locator(':scope > li').last().boundingBox())!;
  await page.mouse.move(childStart.x + 22, childStart.y + 22);
  await page.mouse.down();
  await page.mouse.move(childEnd.x + 100, childEnd.y + childEnd.height / 2 + 5);
  await expect.poll(childOrder).toEqual(['y', 'x']);
  // Leaving the nested list cannot insert its item into the outer collection.
  await rows(page).last().locator('strong').hover();
  await page.mouse.up();
  expect(await order(page)).toEqual(['b', 'a', 'c']);
  expect(await childOrder()).toEqual(['y', 'x']);
  expect(await state(page)).toMatchObject({ calls: [['b', 'a', 'c']], nestedCalls: [['y', 'x']] });
});

test('disabled, vazio, item único e mudanças externas cancelam rascunho', async ({ page }) => {
  await mount(page, { disabled: true });
  await expect(handle(page)).toBeDisabled();
  await update(page, { disabled: false });
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await update(page, { disabled: true });
  await expect(page.locator('[data-sortable-active]')).toHaveCount(0);
  expect(await order(page)).toEqual(initial);
  await update(page, { disabled: false });
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await update(page, { reverse: true });
  await expect.poll(() => order(page)).toEqual(['c', 'b', 'a']);
  await expect(page.locator('[data-sortable-active]')).toHaveCount(0);
  await handle(page).focus();
  await page.keyboard.press('Enter');
  await update(page, { remove: 'a' });
  await expect.poll(() => order(page)).toEqual(['c', 'b']);
  await expect(page.locator('[data-sortable-active]')).toHaveCount(0);
  await update(page, { remove: 'b' });
  await expect(handle(page, 'Item c')).toBeDisabled();
  await update(page, { remove: 'c' });
  await expect(rows(page)).toHaveCount(0);
  expect((await state(page)).calls).toEqual([]);
});

test('teclado rola até o item ativo em seções altas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await mount(page, { tall: true, count: 8 });
  await handle(page).focus();
  await page.keyboard.press('Enter');
  for (let index = 0; index < 5; index++) await page.keyboard.press('ArrowDown');
  await expect(handle(page)).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
  expect((await state(page)).calls).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(handle(page)).toBeInViewport();
});

for (const touch of [false, true]) {
  test(`${touch ? 'touch real' : 'mouse'} autoscroll contínuo nas bordas e limpeza no cancelamento`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 600 }, hasTouch: touch, serviceWorkers: 'block' });
    const page = await context.newPage();
    const origin = new URL(test.info().project.use.baseURL!).origin;
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket(() => true, socket => socket.close());
    const client = await context.newCDPSession(page);
    const dispatchTouch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x: number, y: number) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }] });
    try {
      await mount(page, { tall: true, count: 12 });
      const start = (await handle(page).boundingBox())!;
      const x = start.x + 22;
      if (touch) {
        await dispatchTouch('touchStart', x, start.y + 22);
        await dispatchTouch('touchMove', x, 592);
      } else {
        await page.mouse.move(x, start.y + 22);
        await page.mouse.down();
        await page.mouse.move(x, 592);
      }
      await expect.poll(() => page.evaluate(() => scrollY), { timeout: 15_000 }).toBeGreaterThan(650);
      // No further movement: the edge loop alone scrolls and discovers items.
      await expect.poll(() => order(page).then(ids => ids.indexOf('a'))).toBeGreaterThanOrEqual(4);
      expect((await state(page)).calls).toEqual([]);
      if (touch) await dispatchTouch('touchMove', x, 8);
      else await page.mouse.move(x, 8);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(150);
      if (touch) await dispatchTouch('touchCancel', x, 8);
      else { await page.keyboard.press('Escape'); await page.mouse.up(); }
      await expect.poll(() => order(page).then(ids => ids[0])).toBe('a');
      const stopped = await page.evaluate(() => scrollY);
      await page.waitForTimeout(120);
      expect(await page.evaluate(() => scrollY)).toBe(stopped);
      expect((await state(page)).calls).toEqual([]);
      if (touch) {
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        const source = (await handle(page).boundingBox())!;
        const destination = (await rows(page).nth(1).boundingBox())!;
        await dispatchTouch('touchStart', source.x + 22, source.y + 22);
        await dispatchTouch('touchMove', source.x + 22, destination.y + destination.height / 2 + 2);
        await expect.poll(() => order(page).then(ids => ids.slice(0, 2))).toEqual(['b', 'a']);
        expect((await state(page)).calls).toEqual([]);
        await dispatchTouch('touchEnd', source.x + 22, destination.y + destination.height / 2 + 2);
        expect((await state(page)).calls).toHaveLength(1);
        expect((await state(page)).references).toEqual([true]);
        // Swiping the row's text retains native page scrolling.
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await dispatchTouch('touchStart', 200, 480);
        for (const y of [400, 300, 200, 100]) await dispatchTouch('touchMove', 200, y);
        await dispatchTouch('touchEnd', 200, 100);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
      }
      await update(page, { unmount: true });
      await expect(page.locator('[data-sortable-list]')).toHaveCount(0);
    } finally { await context.close(); }
  });
}
