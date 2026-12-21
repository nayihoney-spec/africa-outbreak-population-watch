const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('assets/data-client.js','utf8'),original=JSON.parse(fs.readFileSync('data/published.json','utf8'));
async function scenario(lang,age,failed,offline,outbreak){
 const bundle=structuredClone(original),now=Date.parse(bundle.verification.checked_at)+age*3600000;
 bundle.published_at=bundle.verification.checked_at;
 class Clock extends Date{static now(){return now}}
 const rendered=[],root={setAttribute(){},replaceChildren(){rendered.length=0},append(x){if(x?.textContent)rendered.push(x.textContent)}};
 const context={URL,Date:Clock,AbortSignal,location:{pathname:outbreak?'/pages/outbreak.html':'/'},window:{addEventListener(){}},document:{currentScript:{src:'https://example.test/assets/data-client.js'},documentElement:{lang},getElementById:()=>root,createElement:()=>({append(){}}),createTextNode:x=>x},fetch:async url=>{
  if(url.includes('maintenance.json'))return {ok:true,json:async()=>({status:failed?'failed':'passed',checked_at:new Date(Date.parse(bundle.verification.checked_at)+3600000).toISOString()})};
  if(offline&&url.includes('raw.githubusercontent.com'))throw Error('offline');
  return {ok:true,json:async()=>bundle};
 }};
 vm.createContext(context);vm.runInContext(code,context);await context.AOPWData.load();return rendered;
}
(async()=>{
 const live=await scenario('en',49,true,false,true);
 assert.ok(live[0].includes('Data verified'));
 assert.ok(live.some(x=>x.includes('Latest outbreak source comparison failed')));
 assert.ok(live.some(x=>x.includes('over 48 hours old')));
 assert.ok(live.some(x=>x.includes('History uses reported event totals')));
 assert.ok(!live.some(x=>x.includes('Bundled fallback')));
 const offline=await scenario('en',49,true,true,false);
 assert.ok(offline[0].includes('Bundled fallback'));
 assert.ok(offline.some(x=>x.includes('over 48 hours old')));
 assert.ok(offline.some(x=>x.includes('Latest outbreak source comparison failed')));
 assert.ok(!(await scenario('en',48,true,false,false)).some(x=>x.includes('over 48 hours old')));
 assert.ok(!(await scenario('en',49,false,false,false)).some(x=>x.includes('Latest outbreak source comparison failed')));
 const zh=await scenario('zh-Hant',49,true,false,false);
 assert.ok(zh.some(x=>x.includes('最新疫情來源核對未通過')));
 assert.ok(zh.some(x=>x.includes('資料快照已超過 48 小時')));
 assert.ok(!zh.some(x=>x.includes('備援快照')));
 for(const lang of ['zh-Hans','ja','ko','th','fr','es','pt']){
  const rows=await scenario(lang,49,true,false,false);
  assert.ok(rows.some(x=>x.startsWith('⚠ ')));
  assert.ok(!rows.some(x=>x.includes('Latest outbreak source comparison failed')));
 }
 console.log('PASS: independent failure, freshness, fallback and history notices in nine languages.');
})().catch(e=>{console.error(e);process.exitCode=1});
