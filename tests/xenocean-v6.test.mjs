// Publication identity and actual offline/hosted evaluator checks.
// This repository copies the canonical build; it must never maintain another implementation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=process.cwd(),manifest=JSON.parse(fs.readFileSync('docs/xenocean-v6-provenance.json','utf8'));
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
assert.equal(digest('xenocean-v6.html'),manifest.htmlSha256,'canonical standalone identity');
for(const [file,sha]of Object.entries(manifest.legacySha256))assert.equal(digest(file),sha,'historical edition changed: '+file);
const html=fs.readFileSync('xenocean-v6.html','utf8');
const identity=JSON.parse(html.match(/globalThis\.XO_PRODUCT=Object\.freeze\((.*?)\);/)[1]);
assert.equal(identity.sourceDigest,manifest.sourceDigest);assert.equal(identity.defaultScene,'living-kelp-cathedral');
assert.equal(identity.disposition,'Experimental / Draft / HOLD');
const engine=process.argv.includes('--firefox')?'firefox':'chromium';
const pw=createRequire(path.join(process.env.XO_PLAYWRIGHT||root,'loader.cjs'))('playwright');
const server=createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  if(url.pathname!=='/xenocean-v6.html'){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await pw[engine].launch();
const evidence={engine,version:browser.version(),sourceCommit:manifest.sourceCommit,htmlSha256:manifest.htmlSha256,rows:[],errors:[]};
fs.mkdirSync('screenshots/xenocean-v6',{recursive:true});
try{
  for(const mode of ['offline-file','hosted-http']){
    const page=await browser.newPage({viewport:{width:1440,height:900}}),external=[];
    page.on('pageerror',e=>evidence.errors.push({mode,message:e.message}));
    await page.route('**/*',r=>{
      const u=r.request().url();
      if(u.startsWith('file:')||u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
      external.push(u);return r.abort();
    });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    try{
      await page.goto(mode==='offline-file'?pathToFileURL(path.join(root,'xenocean-v6.html')).href:origin+'/xenocean-v6.html');
      await page.waitForFunction(()=>globalThis.XO?.N>0);
      const boot=await page.evaluate(()=>({scene:XO.ENV.scene.id,product:XO.product,ids:XO.ENV.modules.scenes.list().map(s=>s.id),
        reducedFlash:XO.ENV.features.reducedFlash,disco:XO.ENV.features.disco,warframe:!!XO.ENV.modules.warframeHabitats,
        originalSpecies:XO.ENV.modules.livingSpecies.ids,physics:XO.ENV.modules.livingPhysics.isActive(),organisms:XO.ENV.modules.organisms.isActive()}));
      assert.equal(boot.scene,'living-kelp-cathedral');assert.equal(boot.ids.length,23);assert.equal(boot.ids.filter(s=>s.startsWith('living-')).length,8);
      assert.ok(boot.ids.includes('aquatic-critter-cove')&&boot.ids.includes('lua-crustdust'));assert.equal(boot.warframe,false);
      assert.equal(boot.originalSpecies.length,4);assert.equal(boot.reducedFlash,true);assert.equal(boot.disco,false);
      assert.equal(boot.product.sourceDigest,manifest.sourceDigest);assert.ok(boot.physics&&boot.organisms);
      await page.locator('#xu-scenes').click();
      await page.waitForFunction(()=>[...document.querySelectorAll('#xo-scene-controls img')].length===23&&[...document.querySelectorAll('#xo-scene-controls img')].every(i=>i.complete&&i.naturalWidth>0));
      await page.getByRole('button',{name:'Load Kelp Cathedral',exact:true}).click();
      await page.locator('#xu-living').click();
      await page.locator('#xo-living-enabled').uncheck();
      assert.deepEqual(await page.evaluate(()=>[XO.ENV.modules.organisms.isActive(),XO.ENV.modules.livingPhysics.isActive()]),[false,true]);
      await page.locator('#xo-living-enabled').check();
      await page.locator('#xo-living-wakes').uncheck();
      assert.deepEqual(await page.evaluate(()=>[XO.ENV.modules.organisms.isActive(),XO.ENV.modules.livingPhysics.options.wakes]),[true,false]);
      await page.locator('#xo-living-wakes').check();
      await page.keyboard.press('Escape');
      const run=await page.evaluate(()=>{const E=XO.ENV,b=E.tick;XO.paused=false;for(let i=0;i<180;i++)XO.step();XO.paused=true;XO.render();return {ticks:E.tick-b,actors:XO.crActors.length,finite:XO.crActors.every(c=>Number.isFinite(c.x+c.y+c.vx+c.vy)),physics:E.modules.livingPhysics.snapshot()};});
      assert.equal(run.ticks,180);assert.equal(run.finite,true);assert.ok(run.physics.liquidWrites>0);
      await page.getByRole('button',{name:'EXHIBIT',exact:true}).click();
      const exhibit=await page.evaluate(()=>({state:XO.ENV.modules.exhibition.snapshot(),grid:[XO.W,XO.H],autoFit:XO.P.autoFit,disco:XO.ENV.features.disco}));
      assert.equal(exhibit.state.active,true);assert.equal(exhibit.autoFit,0);assert.equal(exhibit.disco,false);
      await page.setViewportSize({width:1024,height:768});
      assert.deepEqual(await page.evaluate(()=>[XO.W,XO.H]),exhibit.grid,'exhibition resize must retain native grid');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>XO.ENV.modules.exhibition.snapshot().active),false);
      await page.setViewportSize({width:1440,height:900});
      await page.waitForTimeout(60);await page.screenshot({path:'screenshots/xenocean-v6/'+engine+'-'+mode+'.png'});
      assert.deepEqual(external,[],'offline product requested external resources');
      evidence.rows.push({mode,boot,run,external});console.log('PASS '+engine+' '+mode+' identity, catalogue, controls, actual simulation and no external requests');
    }finally{await page.close();}
  }
  assert.deepEqual(evidence.errors,[]);evidence.pass=true;
}catch(e){evidence.pass=false;evidence.failure=e.stack||String(e);throw e;}
finally{
  fs.writeFileSync('screenshots/xenocean-v6/'+engine+'-qualification.json',JSON.stringify(evidence,null,2)+'\n');
  await browser.close();await new Promise(ok=>server.close(ok));
}
