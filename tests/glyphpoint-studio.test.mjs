// node tests/glyphpoint-studio.test.mjs ../gpoint
// The argument is a GlyphPoint checkout with its development dependencies installed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const {chromium, firefox, webkit} = createRequire(resolve(process.argv[2] || '.', 'package.json'))('playwright');
const files = new Map();
const load = async path => (await readFile(resolve(root, path), 'utf8')).replaceAll('\r\n', '\n');
for (const path of ['index.html', 'site.css']) files.set('/' + path, await load(path));
files.set('/', files.get('/index.html'));
for (const slug of ['glyphpaint', 'glyphpoint', 'glyphpoint-studio']) {
  const app = await load(slug + '/index.html');
  files.set('/' + slug + '/', app);
  files.set('/' + slug + '/index.html', app);
  files.set('/projects/' + slug + '.html', await load('projects/' + slug + '.html'));
  if (slug === 'glyphpoint-studio') continue;
  const workflow = await load('.github/workflows/sync-' + slug + '.yml');
  const hash = createHash('sha256').update(app).digest('hex');
  assert.ok(workflow.includes(hash + '  ' + slug + '/index.html.tmp'));
  assert.match(workflow, /raw\.githubusercontent\.com\/techrote\/Glyph\w+\/[a-f0-9]{40}\//);
  assert.doesNotMatch(workflow, /\/main\//);
}

const server = createServer((req, res) => {
  const body = files.get(req.url);
  if (!body) return res.writeHead(404).end();
  res.writeHead(200, {'Content-Type': (req.url.endsWith('.css') ? 'text/css' : 'text/html') + '; charset=utf-8'}).end(body);
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;

async function check(engine) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({viewport:{width:1280, height:800}});
    const errors = [];
    context.setDefaultTimeout(7000);
    context.on('page', p => p.on('pageerror', err => errors.push(err.message)));
    await context.route(/^https?:/, route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      errors.push(route.request().url());
      return route.abort();
    });
    const home = await context.newPage();
    await home.goto(origin);
    const card = home.locator('article.card').filter({has:home.getByRole('heading',{name:'GlyphPoint Studio',exact:true})});
    assert.equal(await card.count(),1);
    for (const width of [1280, 375]) {
      await home.setViewportSize({width,height:800});
      assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    const open = async slug => {
      const link = home.locator('a[href="' + slug + '/"]');
      assert.equal(await link.count(),1);
      const page = await context.newPage();
      await page.goto(await link.evaluate(el=>el.href));
      await page.waitForFunction(()=>state.cells.length===6400);
      return page;
    };
    const paint = await open('glyphpaint');
    await paint.click('#uiModeToggle');
    const old = await open('glyphpoint');
    await old.click('#uiModeToggle');
    await old.evaluate(async()=>{
      setPrimaryGlyph('+');
      state.docName='Old field';
      setCell(0,0,makeCell('+'));
      markDirty();
      await recovery.flush();
    });
    const legacy = await old.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
    assert.equal(legacy['glyphpoint.uiMode.v1'],'classic');
    assert.ok(legacy['glyphpaint.uiMode.v1'] && legacy['glyphpoint.palette.v3']);
    const studio = await open('glyphpoint-studio');
    assert.deepEqual(await studio.evaluate(async()=>[state.uiMode,state.glyphPrimary,state.square,(await recovery.list()).length]),['pointer','#',true,0]);
    await studio.selectOption('#studioMode','paint');
    await studio.evaluate(async()=>{
      setPrimaryGlyph('X');
      state.docName='Studio field';
      setCell(0,0,makeCell('X'));
      markDirty();
      await recovery.flush();
    });
    const summary = p => p.evaluate(async()=>{
      const list = await recovery.list();
      return Promise.all(list.map(async item=>[item.name,(await recovery.read(item.id)).project.cells[0].ch]));
    });
    assert.deepEqual(await summary(studio),[['Studio field','X']]);
    assert.deepEqual(await summary(old),[['Old field','+']]);
    const after = await old.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
    for (const [key,value] of Object.entries(legacy)) assert.equal(after[key], value, key);
    assert.equal(after['glyphpoint-studio.uiMode.v1'],'paint');
    await home.bringToFront();
    await card.getByText('INFO',{exact:true}).click();
    await home.waitForURL(origin+'/projects/glyphpoint-studio.html');
    assert.ok(await home.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await home.getByText('OPEN STUDIO',{exact:true}).click();
    await home.waitForURL(origin+'/glyphpoint-studio/');
    assert.deepEqual(await home.evaluate(()=>[state.uiMode,state.glyphPrimary]),['paint','X']);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'legacy pins, three editor links, Studio info, separate settings and recovery');
  } finally { await browser.close(); }
}
try {
  for (const engine of [chromium,firefox,webkit]) await check(engine);
} finally { server.close(); }
