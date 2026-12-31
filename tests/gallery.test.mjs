import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'};
const server = createServer(async (req, res) => {
  try {
    const raw = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const candidate = resolve(root, '.' + raw);
    if (candidate !== root && !candidate.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const file = (await stat(candidate)).isDirectory() ? resolve(candidate, 'index.html') : candidate;
    const data = await readFile(file);
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, {'Content-Type':types[ext] || 'application/octet-stream'});
    res.end(data);
  } catch (_) { res.writeHead(404).end('Missing'); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const paths = ['shattered-art-stash','signal-relics','salvage-apparatus','salvage-arcade'];
const viewports = [
  {width:320,height:240},
  {width:320,height:480},
  {width:390,height:844},
  {width:768,height:500},
  {width:1440,height:900}
];
try {
  for (const name of paths) {
    for (const viewport of viewports) {
      const page = await browser.newPage({viewport});
      try {
        await page.goto(origin + '/' + name + '/', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => document.getElementById('frame')?.getAttribute('src')?.endsWith('.html'));
        const result = await page.evaluate(() => {
          const rail = document.querySelector('.rail').getBoundingClientRect();
          const stage = document.querySelector('.stage').getBoundingClientRect();
          const frame = document.querySelector('iframe').getBoundingClientRect();
          return {documentWidth:document.documentElement.scrollWidth,documentHeight:document.documentElement.scrollHeight,
            clientWidth:document.documentElement.clientWidth,clientHeight:document.documentElement.clientHeight,
            railHeight:rail.height,frameTop:frame.top,frameBottom:frame.bottom,frameWidth:frame.width,
            stageHeight:stage.height,selectWidth:document.querySelector('select').getBoundingClientRect().width,
            railOverflow:document.querySelector('.rail').scrollWidth-document.querySelector('.rail').clientWidth};
        });
        assert.ok(result.documentWidth <= result.clientWidth + 1, name + ' horizontal document scroll at ' + JSON.stringify(viewport) + ': ' + JSON.stringify(result));
        assert.ok(result.documentHeight <= result.clientHeight + 1, name + ' vertical document scroll at ' + JSON.stringify(viewport) + ': ' + JSON.stringify(result));
        assert.ok(result.railOverflow <= 1, name + ' clipped toolbar at ' + JSON.stringify(viewport) + ': ' + JSON.stringify(result));
        assert.ok(result.selectWidth >= 45 && result.frameWidth >= viewport.width - 2, name + ' controls/artwork clipped at ' + JSON.stringify(viewport));
        assert.ok(result.frameBottom >= viewport.height - 2 && result.frameTop <= 37 && result.stageHeight > viewport.height - 39, name + ' artwork is not viewport-filling');
        assert.equal(await page.locator('#work-select option').count(), 8);
        await page.selectOption('#work-select', '7');
        assert.match(await page.locator('#frame').getAttribute('src'), /works\/.+\.html$/);
        assert.equal(await page.locator('#count').textContent(), '08 / 08');
        await page.getByRole('button', {name:'Next artwork'}).click();
        assert.equal(await page.locator('#count').textContent(), '01 / 08');
        await page.getByRole('button', {name:'Artwork information'}).click();
        assert.equal(await page.locator('#information').getAttribute('aria-expanded'), 'true');
        assert.equal(await page.locator('#info-panel').isVisible(), true);
      } finally { await page.close(); }
    }
    console.log('PASS ' + name + ' across ' + viewports.length + ' viewport sizes');
  }
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  try {
    await page.goto(origin + '/', {waitUntil:'domcontentloaded'});
    const cards = await page.locator('article.card h3').allTextContents();
    assert.equal(cards.length, 30);
    assert.equal(cards.filter(t => t === 'GLB / P3D → STL').length, 1);
    const converter = page.locator('#mesh-stl-converter').getByRole('link',{name:'CONVERT',exact:true});
    assert.equal(await converter.getAttribute('href'),'3dscripts/');
    assert.equal((await page.request.get(origin+'/3dscripts/')).status(),200);
    assert.equal(await page.locator('.readout-foot span').first().textContent(), cards.length + ' ENTRIES');
    assert.equal(cards.filter(t => t === 'TokenSplurge Arcade').length, 1);
    assert.equal(cards.filter(t => t === 'Roof Atlas').length, 1);
    for (const [label, href] of [['PLAY','roof-atlas/'], ['CONCEPT','roof-atlas/concept.html']]) {
      const link=page.locator('#roof-atlas').getByRole('link',{name:label,exact:true});
      assert.equal(await link.getAttribute('href'),href);
      assert.equal((await page.request.get(origin+'/'+href)).status(),200);
    }
    for (const [name, slug] of [['GlyphPaint','glyphpaint'], ['GlyphPoint','glyphpoint'], ['GlyphPoint Studio','glyphpoint-studio']]) {
      const card = page.locator('article.card').filter({has:page.getByRole('heading',{name,exact:true})});
      assert.equal(await card.count(),1,name);
      for (const [label, href] of [['OPEN',slug+'/'], ['INFO','projects/'+slug+'.html']]) {
        assert.equal(await card.getByRole('link',{name:label,exact:true}).getAttribute('href'),href);
        assert.equal((await page.request.get(origin+'/'+href)).status(),200);
      }
    }
    assert.equal(cards.filter(t => t === 'ASTROMECHA').length, 1);
    const astromecha = page.locator('#astromecha-evaluator');
    assert.equal(await astromecha.getByRole('link', {name:'PLAY EVALUATOR'}).getAttribute('href'), 'astromecha/evaluation/');
    const selectionResponse = await page.request.get(origin + '/astromecha/evaluation/selection.json');
    assert.equal(selectionResponse.status(), 200);
    const selection = await selectionResponse.json();
    assert.match(selection.source, /^[0-9a-f]{40}$/);
    const build = await page.request.get(origin + '/astromecha/builds/' + selection.source + '/build.json');
    assert.equal(build.status(), 200);
    assert.equal((await build.json()).commit, selection.source);
    assert.equal((await page.request.get(origin + '/astromecha/evaluation/')).status(), 200);
    assert.deepEqual(cards.filter(t => /^Xenocean/.test(t)), [
      'Xenocean / Xenoflora Lab', 'Xenocean v2 / Player Mode', 'Xenocean v3 / Worlds',
      'Xenocean v4 / Critter Cove', 'Xenocean v5 / Fishing Worlds', 'Xenocean v6 / Living Worlds'
    ]);
    const fishing = page.locator('article.card').filter({has: page.locator('h3', {hasText: 'Xenocean v5 / Fishing Worlds'})});
    assert.equal(await fishing.count(), 1);
    assert.equal(await fishing.getByRole('link', {name:'OPEN'}).getAttribute('href'), 'xenocean-v5.html');
    assert.equal((await page.request.get(origin + '/xenocean-v5.html')).status(), 200);
    assert.deepEqual(cards.filter(t => /Relay Moth/i.test(t)), ['Relay Moth Beta']);
    const flatcad = page.locator('article.card').filter({has: page.locator('h3', {hasText: 'flatCAD'})});
    assert.equal(await flatcad.count(), 1, 'flatCAD appears once in the original card layout');
    assert.deepEqual(await flatcad.locator('.actions a').evaluateAll(links => links.map(link => [link.textContent.trim(), link.getAttribute('href')])), [
      ['WEBAPP', 'flatcad/'], ['INFO', 'projects/flatcad.html'], ['GITHUB', 'https://github.com/techrote/flatCAD']
    ]);
    const bolts = await page.locator('.stash-bolt').evaluateAll(nodes => nodes.map(n => ({href:n.getAttribute('href'),label:n.getAttribute('aria-label')})));
    assert.deepEqual(bolts.map(x => x.href), paths.map(p => p + '/'));
    assert.ok(bolts.every(x => x.label?.includes('gallery')));
    for (const link of bolts) {
      const response = await page.request.get(origin + '/' + link.href);
      assert.equal(response.status(), 200, 'Hidden gallery is reachable: ' + link.href);
    }
  } finally { await page.close(); }
  const fishing = await browser.newPage({viewport:{width:1280,height:800}});
  const fishingErrors=[];
  fishing.on('pageerror',e=>fishingErrors.push(e.message));
  try {
    await fishing.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await fishing.goto(origin + '/xenocean-v5.html', {waitUntil:'domcontentloaded'});
    await fishing.waitForFunction(()=>globalThis.XO?.N>0 && XO.ENV.scene?.id==='wf-eidolon-lake',undefined,{timeout:30000});
    const witness=await fishing.evaluate(()=>{
      const E=XO.ENV,S=E.modules.scenes,M=E.modules.warframeHabitats;
      return {scenes:S.list().length,batches:M.batches.length,species:M.species.length,
        cove:!!S.get('aquatic-critter-cove'),defaultScene:E.scene.id,
        initial:[...new Set(XO.crActors.map(c=>c.s.id))].sort()};
    });
    assert.deepEqual(witness,{scenes:24,batches:9,species:44,cove:true,defaultScene:'wf-eidolon-lake',initial:['wf-charc-eel','wf-mawfish','wf-norg']});
    const gallery=await fishing.evaluate(()=>{
      const E=XO.ENV,S=E.modules.scenes,M=E.modules.warframeHabitats;
      XO.paused=true;XO.applyValues({autoFit:0,gridW:384,gridH:240,pbrOn:0});
      const rows=[];
      for(const b of M.batches){
        const load=S.load(b.id,{seed:13579,locks:'override',silent:true});
        if(!load.ok){rows.push({id:b.id,load});continue;}
        const coverage=E.census()[XO.T.WATER]/XO.N;
        const cast=XO.crActors.length,initial=[...new Set(XO.crActors.map(c=>c.s.id))].sort();
        const expected=[...b.species].sort();
        XO.paused=false;for(let t=0;t<120;t++)XO.step();XO.paused=true;XO.render();
        rows.push({id:b.id,load,coverage,cast,initial,expected,behaviour:M.snapshot(),finite:XO.crActors.every(c=>Number.isFinite(c.x)&&Number.isFinite(c.y)),regional:XO.crActors.every(c=>b.species.includes(c.s.id))});
      }
      return {profiles:Object.keys(M.profiles).length,rows,panel:!!document.querySelector('#wf-behaviour-panel')};
    });
    assert.equal(gallery.profiles,44);assert.equal(gallery.rows.length,9);assert.equal(gallery.panel,true);
    for(const row of gallery.rows){
      assert.equal(row.load.ok,true,JSON.stringify(row));assert.deepEqual(row.initial,row.expected,row.id);
      assert.ok(row.coverage>.40,row.id+' initial coolant coverage '+row.coverage);assert.ok(row.cast>row.initial.length,row.id+' initial shoals');
      assert.ok(row.finite&&row.regional,row.id+' finite regional cast');
      assert.ok(row.behaviour.steers>0&&row.behaviour.mixed>0&&row.behaviour.wakeEvents>0&&row.behaviour.liquidWrites>0&&row.behaviour.peakWrites<=512,row.id+' behaviour '+JSON.stringify(row.behaviour));
    }
    assert.deepEqual(fishingErrors,[]);
  } finally {await fishing.close();}
  console.log('PASS homepage, all six Xenocean tiles, v5 boot and nine social/liquid scene witnesses, plus 4 discrete hidden gallery entries');
} finally {
  await browser.close();
  await new Promise(ok => server.close(ok));
}
