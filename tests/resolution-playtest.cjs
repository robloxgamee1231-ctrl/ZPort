const { chromium } = require('/opt/playwright/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1200,height:720}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto('http://127.0.0.1:8004/');const game=()=>p.frames().find(f=>f.url().includes('/game.html'));
  const ready=async()=>game().waitForFunction(()=>cr_getC2Runtime()?.running_layout?.name==='Menu Inicial',null,{timeout:120000});
  const snap=()=>game().evaluate(()=>{const r=cr_getC2Runtime(),rect=r.canvas.getBoundingClientRect();return {mode:r.running_layout?.name,canvas:[r.canvas.width,r.canvas.height],draw:[r.draw_width,r.draw_height],css:[rect.width,rect.height],dpr:r.devicePixelRatio,retina:r.isRetina}});
  await ready();let low=await snap();console.log('BALANCED_DEFAULT',JSON.stringify(low));
  if(await p.locator('#resolution').inputValue()!=='balanced'||low.canvas[0]>=1920)throw Error('safe default missing');
  await p.selectOption('#resolution','hd');await p.waitForTimeout(10000);await ready();
  let hd=await snap();console.log('HD',JSON.stringify(hd));if(hd.canvas[0]!==1920||Math.abs(hd.canvas[1]-1027)>2||hd.draw[0]!==1920)throw Error('1080p-class render size not achieved');
  await p.reload();await ready();console.log('PERSISTED',JSON.stringify({selection:await p.locator('#resolution').inputValue(),state:await snap()}));
  if(await p.locator('#resolution').inputValue()!=='hd')throw Error('preference did not persist');
  await p.selectOption('#resolution','balanced');await p.waitForTimeout(10000);await ready();
  let restored=await snap();console.log('RESTORED_BALANCED',JSON.stringify(restored));if(restored.canvas[0]>=1920)throw Error('balanced was not restored');
  console.log('ERRORS',JSON.stringify(errors));
 } finally { await b.close() }
})().catch(e=>{console.error(e);process.exit(1)});
