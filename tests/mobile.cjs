// Run from the project root with a local server on port 8181.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.route('https://**/*', route => route.abort());
    await page.goto('http://127.0.0.1:8181/');
    await page.locator('#startButton').tap();
    // The owl is at (120,357) in the cropped portrait world.
    await page.touchscreen.tap(188, 558);
    await page.waitForFunction(() => heard.has(0));
    assert.equal(await page.evaluate(() => player.x),79);
    await page.touchscreen.tap(290, 422);
    await page.waitForFunction(() => destination === null && player.x > 170);
    await page.touchscreen.tap(270, 422);
    await page.waitForFunction(() => destination === null && player.x > 213);
    await page.evaluate(() => {
      destination = { x: 850, y: 350 };
      const simulate = (type, key) => window.dispatchEvent(new KeyboardEvent(type, { key }));
      simulate('keydown', 'ArrowRight');
      pressDirection(22, 'arrowright');
      pressDirection(23, 'arrowright');
      const right = document.querySelector('[data-direction="arrowright"]');
      const cancel = id => right.dispatchEvent(new PointerEvent('pointercancel', { pointerId:id }));
      cancel(22);
      simulate('keyup', 'ArrowRight');
      if (!keys.arrowright) throw Error('Segundo toque perdeu a direção');
      cancel(23);
      if (keys.arrowright) throw Error('Direção ficou presa');
      pressDirection(26, 'arrowup');
      simulate('keydown','ArrowLeft');
      window.dispatchEvent(new Event('resize'));
      if (keys.arrowup || !keys.arrowleft) throw Error('Rotação confundiu o dedo com o teclado');
      simulate('keyup','ArrowLeft');
      simulate('keydown', 'a');
      update(1);
      if (destination || player.facing !== -1) throw Error('Direcional deve ter prioridade');
      clearKeys();
      destination = { x: 850, y: 350 };
      pressDirection(24, 'arrowleft');
      pause();
      if (destination || inputSources.size) throw Error('Entrada não cancelada ao pausar');
      resume();
      sound = false;
      if (!atLake && (flightWeight(240,390) !== 0 || flightWeight(335,115) !== 1))
        throw Error('A trilha e a copa devem usar poses diferentes');
      for (const friend of friends) {
        Object.assign(player, friend);
        update(0);
        listen();
      }
      for (const star of stars) {
        Object.assign(player, star);
        update(0);
      }
    });
    await page.waitForSelector('#againButton');
    assert.match(await page.locator('#endingText').textContent(), /coruja/);
    await page.locator('#againButton').tap();
    assert.deepEqual(await page.evaluate(() => [found.size, heard.size, playing]), [0, 0, true]);
    await page.evaluate(() => {
      for (const star of stars) {
        Object.assign(player, star);
        update(0);
      }
    });
    await page.waitForSelector('#againButton');
    assert.match(await page.locator('#endingText').textContent(), /voltar para casa/);
    await page.locator('#lakeButton').tap();
    const note = async id => {
      await page.evaluate(([x, y]) => {
        Object.assign(player, {x, y});
        update(0);
      }, [[222, 295], [478, 201], [737, 330]][id - 1]);
      await page.locator('#listenButton').tap();
    };
    await note(3);
    assert.equal(await page.locator('#melody .current').textContent(), '1');
    await note(1);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.locator('#resume').tap();
    assert.equal(await page.locator('#melody .current').textContent(), '2');
    for (const id of [2, 3, 2, 1, 2, 3, 1, 2]) await note(id);
    await page.waitForSelector('#againButton');
    assert.match(await page.locator('#endingText').textContent(), /três cantigas/);
    await page.locator('#againButton').tap();
    assert.equal(await page.evaluate(() => atLake || found.size > 0), false);
    // Chromium can only change its window bounds after leaving native fullscreen.
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForFunction(() => !document.fullscreenElement);
    for (const [width, height] of [[390, 844], [740, 360], [820, 1180], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const boxes = await page.locator('#game, .touch-controls button').evaluateAll(elements =>
        elements.filter(el => el.getClientRects().length).map(el => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return { name: el.id || el.className, left, right, top, bottom };
        }));
      assert.ok(boxes.length > 0);
      for (const box of boxes) {
        assert.ok(box.left >= -1 && box.right <= width + 1, JSON.stringify({ width, box }));
        assert.ok(box.bottom > box.top, JSON.stringify(box));
        assert.ok(box.top >= -1 && box.bottom <= height + 1, JSON.stringify({ height, box }));
      }
    }
    await page.locator('[data-fullscreen]').click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.locator('[data-fullscreen]').click();
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.reload();
    await page.locator('#visitButton').tap();
    await page.locator('#pauseButton').tap();
    await page.locator('#home').tap();
    await page.locator('#startButton').waitFor({state: 'visible'});
    await page.locator('#startButton').tap();
    await page.evaluate(() => {
      Object.assign(player, friends[0]); update(0); listen();
      Object.assign(player, stars[3]); update(0);
    });
    await page.locator('#pauseButton').tap();
    await page.locator('#home').tap();
    await page.locator('#visitButton').tap();
    await note(1); await note(2); await note(3);
    await page.reload();
    assert.match(await page.locator('#startButton').textContent(), /1\/7/);
    assert.match(await page.locator('#visitButton').textContent(), /2\/3/);
    await page.locator('#visitButton').tap();
    assert.equal(await page.locator('#melody .current').textContent(),'2');
    assert.equal(await page.locator('#melody .done').count(),1);
    await page.locator('#pauseButton').tap();
    await page.locator('#home').tap();
    await page.locator('#startButton').tap();
    assert.deepEqual(await page.evaluate(()=>[[...found],[...heard],player.x,player.y]),[[3],[0],700,135]);
    await page.evaluate(()=>{playing=false;localStorage.setItem('naya.clareira.v1','{');});
    await page.reload();
    assert.match(await page.locator('#startButton').textContent(),/começar/);
    assert.match(await page.locator('#visitButton').textContent(),/2\/3/);
    await page.evaluate(() => {
      localStorage.removeItem('naya.lago');
      localStorage.removeItem(walkKey(true));
      start(false);
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'naya.lago') throw new DOMException('Full', 'QuotaExceededError');
        original.call(this, key, value);
      };
      try {
        for (const star of stars) { Object.assign(player, star); update(0); }
      } finally { Storage.prototype.setItem = original; }
    });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(walkKey(false))).found.length),6);
    assert.match(await page.locator('#endingText').textContent(), /navegador não conseguiu/);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('naya.lago'),localStorage.getItem(walkKey(false))]),['1',null]);
    console.log('PASS last safe checkpoint, interrupted lake unlock, retry and rotation');
    // The first read alone fails. Both writes and deletes still work.
    const denied = await browser.newPage();
    denied.on('pageerror', error => errors.push(error.message));
    const slot = 'naya.clareira.v1';
    const originalSave = JSON.stringify({x:350,y:270,facing:1,found:[1,2],heard:[0]});
    await denied.addInitScript(({slot, originalSave}) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded','1');
      localStorage.setItem(slot, originalSave);
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) {
        if (name === slot) {
          Storage.prototype.getItem = read;
          throw new DOMException('Read denied', 'SecurityError');
        }
        return read.call(this, name);
      };
    }, {slot, originalSave});
    await denied.goto('http://127.0.0.1:8181/');
    await denied.locator('#startButton').click();
    await denied.evaluate(() => { pause(); window.dispatchEvent(new Event('pagehide')); });
    assert.equal(await denied.evaluate(k => localStorage.getItem(k), slot), originalSave, 'protect the unread save');
    assert.match(await denied.locator('#saveHint').textContent(), /nesta aba/);
    await denied.evaluate(() => {
      resume();
      for (const star of stars) { Object.assign(player, star); update(0); }
      window.dispatchEvent(new Event('pagehide'));
    });
    assert.equal(await denied.evaluate(k => localStorage.getItem(k), slot), originalSave, 'unlock cannot delete unread walk');
    await denied.reload();
    assert.ok(await denied.evaluate(() => walks[0]?.found.length === 2), 'the original journey returns after reload');
    await denied.close();
    console.log('PASS transient read failure and recovery');
    assert.deepEqual(errors, []);
    console.log('Partida, controles e quatro formatos de tela verificados.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
