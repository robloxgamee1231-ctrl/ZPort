// Actual game UI and keyboard smoke test; only opponent AI is disabled during actions.
// PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers node tests/character-playtest.cjs gogeta|vegito
const { chromium } = require('/opt/playwright/node_modules/playwright');
const requested = process.argv[2];
if (!['gogeta', 'vegito'].includes(requested)) throw Error('Choose gogeta or vegito');
(async () => {
  const b = await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport:{width:1200,height:720}});
  const errors=[]; p.on('pageerror', e=>errors.push(e.message));
  try {
    if (process.env.QUALITY) await p.addInitScript(quality => localStorage.setItem('ZLegendsResolution', quality), process.env.QUALITY);
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8004/');
    const g=()=>p.frames().find(f=>f.url().includes('/game.html'));
    await g().waitForFunction(()=>cr_getC2Runtime()?.running_layout?.name==='Menu Inicial',null,{timeout:90000});
    await p.waitForTimeout(800);
    if (process.env.SKIN) { await p.selectOption('#fan-skin', process.env.SKIN); console.log('COSTUME_SELECTED', process.env.SKIN); }
    const click=async(x,y)=>{const r=await p.frameLocator('#game').locator('canvas').boundingBox(); await p.mouse.click(r.x+r.width*x/960,r.y+r.height*y/514)};
    await click(150,150);
    await g().waitForFunction(()=>cr_getC2Runtime().running_layout.name==='Nova Selecao De Personagens',null,{timeout:60000});
    await p.waitForTimeout(1500);
    // Roster page 1 last icon is Gogeta Blue (id 2); page 2 first is Vegito Blue (id 3).
    await click(770,450);await p.waitForTimeout(700);
    if(requested==='gogeta'){
      await click(700,450);await p.waitForTimeout(600);
      await click(770,450);await p.waitForTimeout(600);await click(260,450);
    } else {
      await click(770,450);await p.waitForTimeout(600);await click(260,450);await p.waitForTimeout(600);
      await click(190,450);await p.waitForTimeout(600);await click(700,450);
    }
    await p.waitForTimeout(900);
    let ids=await g().evaluate(()=>{let r=cr_getC2Runtime(),v=n=>r.all_global_vars.find(x=>x.name===n).data;return [v('Jogador'),v('Inimigo')]});
    console.log('SELECTION',JSON.stringify(ids));
    if(ids[0] !== (requested==='gogeta'?2:3) || ids[1] !== (requested==='gogeta'?3:2)) throw Error('Unexpected selection');
    await click(890,450);await p.waitForTimeout(1000);await click(890,450);await p.waitForTimeout(2200);
    let ready=false;
    for(let i=0;i<25;i++){
      await click(920,21);await p.waitForTimeout(850);
      let state=await g().evaluate(()=>{let r=cr_getC2Runtime();return [r.running_layout.name,r.all_global_vars.find(v=>v.name==='BLOQUEAR_CONTROLES').data]});
      if(state[0]==='Cena De Luta'&&!state[1]){ready=true;break}
    }
    if(!ready)throw Error('Battle not ready');
    const disabled=await g().evaluate(()=>{let r=cr_getC2Runtime();return ['inimigo ia','inteligencia do inimigo'].filter(n=>{let z=r.groups_by_name[n];if(!z)return false;z.setGroupActive(false);return true})});
    console.log('TEST_ONLY_AI_DISABLED',JSON.stringify(disabled));
    await p.waitForTimeout(1000);
    const snap=()=>g().evaluate(()=>{let r=cr_getC2Runtime(),box=r.types_by_index.find(t=>t.name==='t384')?.instances[0],s=r.types_by_index.find(t=>t.name==='t403')?.instances[0];return {x:box?.x,y:box?.y,type:s?.type?.name,anim:s?.cur_animation?.name,blocked:r.all_global_vars.find(v=>v.name==='BLOQUEAR_CONTROLES').data}});
    console.log('PLAYER',JSON.stringify(await snap()));
    if (process.env.SKIN) { await p.waitForTimeout(1500); const status=await g().evaluate(()=>window.ZLFanSkins.status()); console.log('COSTUME_STATUS',JSON.stringify(status)); await p.screenshot({path:'/tmp/zlegwalk/'+process.env.SKIN+'-battle.png'}); if(status.selected!==process.env.SKIN||!status.textures.some(t=>t.ready&&t.uploaded))throw Error('Fan costume texture did not load and upload'); }
    if (process.env.SKIN && process.env.SKIN_CHECK_TOGGLE === '1') {
      await p.selectOption('#fan-skin','original');await p.waitForTimeout(500);
      const plain=await g().evaluate(()=>window.ZLFanSkins.status());console.log('TOGGLE_ORIGINAL',JSON.stringify(plain));
      if(plain.selected!=='original'||plain.textures.length)throw Error('Original toggle did not clear cached fan textures');
      await p.selectOption('#fan-skin',process.env.SKIN);await p.waitForTimeout(1800);
      const restored=await g().evaluate(()=>window.ZLFanSkins.status());console.log('TOGGLE_RESTORED',JSON.stringify(restored));
      if(restored.selected!==process.env.SKIN||!restored.textures.some(t=>t.ready&&t.uploaded))throw Error('Costume did not restore');
    }
    await p.locator('#game').focus();
    const move=async key=>{await p.waitForTimeout(500);const a=await snap();await p.keyboard.down(key);await p.waitForTimeout(450);const z=await snap();await p.keyboard.up(key);console.log('MOVEMENT',key,JSON.stringify({before:a,after:z,dx:z.x-a.x,dy:z.y-a.y}));};
    await move('a');await move('d');await p.waitForTimeout(1000);await move('w');
    for(const key of ['j','k','l','p','o','u']){
      await p.waitForTimeout(1100);let before=await snap(),seen=new Set();
      await p.keyboard.down(key);
      for(let n=0;n<8;n++){await p.waitForTimeout(100);let s=await snap();seen.add(s.anim)}
      await p.keyboard.up(key);console.log('ACTION',key,JSON.stringify({before:before.anim,seen:[...seen]}));
    }
    if(process.env.EXTRA_KI === '1'){
      await p.waitForTimeout(3000);
      const ki=()=>g().evaluate(()=>cr_getC2Runtime().all_global_vars.filter(v=>/ki|energia/i.test(v.name)).map(v=>[v.name,v.data]));
      console.log('KI_BEFORE',JSON.stringify(await ki()));
      await p.keyboard.down('Space');await p.waitForTimeout(5000);await p.keyboard.up('Space');await p.waitForTimeout(1500);
      console.log('KI_AFTER',JSON.stringify(await ki()));
      for(const key of ['p','o','u']){
        await p.waitForTimeout(3000);let before=await snap(),seen=new Set();await p.keyboard.down(key);
        for(let n=0;n<12;n++){await p.waitForTimeout(100);seen.add((await snap()).anim)}
        await p.keyboard.up(key);console.log('POST_CHARGE_ACTION',key,JSON.stringify({before:before.anim,seen:[...seen]}));
      }
    }
    console.log('PAGE_ERRORS',JSON.stringify(errors));
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
