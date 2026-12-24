// Offline browser checks. Run with Node and Chromium, no npm dependencies.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp, readFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'

const profile = await mkdtemp(join(tmpdir(), 'leaf-slider-'))
const browser = spawn(process.env.CHROMIUM || 'chromium', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-background-networking',
  '--disable-component-update', '--no-first-run', '--remote-debugging-pipe',
  '--user-data-dir=' + profile
], {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']})

let buffer = '', next = 0, sessionId
const pending = new Map(), external = []
browser.stdio[4].setEncoding('utf8').on('data', chunk => {
  const lines = (buffer + chunk).split('\0')
  buffer = lines.pop()
  for (const line of lines) {
    const msg = JSON.parse(line)
    if (msg.method === 'Network.requestWillBeSent' && /^https?:/.test(msg.params.request.url)) {
      external.push(msg.params.request.url)
    }
    if (msg.id) pending.get(msg.id)?.(msg)
  }
})
function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++next
    const timeout = setTimeout(() => reject(new Error(method + ' timed out')), 15000)
    pending.set(id, msg => {
      pending.delete(id)
      clearTimeout(timeout)
      if (msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    })
    browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0')
  })
}
async function run(expression) {
  const {result, exceptionDetails} = await cdp('Runtime.evaluate', {expression, awaitPromise:true, returnByValue:true})
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text)
  return result.value
}

function exercise() {
  const byId = id => document.getElementById(id)
  const slider = byId('split'), warning = byId('lockWarning'), rows = [...document.querySelectorAll('.stat')]
  const less = byId('less'), more = byId('more'), adjustLabel = byId('adjust')
  const values = () => rows.map(r => Number(r.querySelector('span').textContent))
  const check = (ok, message) => { if (!ok) throw new Error(message + ' at width ' + innerWidth) }
  const adjust = n => {
    slider.value = n
    slider.dispatchEvent(new Event('input'))
    const stats = values()
    check(stats.every(v => v >= 1) && stats.reduce((a,b) => a+b) === 1000, 'legal split')
  }
  const layout = () => {
    for (const el of document.querySelectorAll('html,.work,.stat,#lockWarning,#controls,#bounds')) {
      check(el.scrollWidth <= el.clientWidth+1, 'overflow in ' + (el.id || el.className || el.tagName))
    }
    check(slider.getBoundingClientRect().bottom <= byId('action').getBoundingClientRect().top, 'slider overlaps action')
  }
  for (const lang of ['en','zh-CN']) {
    byId('reset').click()
    if (document.documentElement.lang !== lang) byId('lang').click()
    const link = byId('albumChallenge')
    const dest = new URL(link.href)
    check(link.getBoundingClientRect().bottom <= 170 && link.offsetWidth > 0, 'pack race above puzzles')
    check(dest.pathname.endsWith('/pack.html') && dest.searchParams.get('race') === '14', 'fixed deck')
    check(dest.searchParams.get('lang') === lang.slice(0,2), 'pack language')
    check(warning.hidden && slider.disabled, 'initial state')
    check(less.hidden && more.hidden && adjustLabel.hidden, 'no active adjustment before locking')
    check(/starting value|起始值/.test(byId('caption').innerText),'lock preserves the starting number')
    check(/Switch to|切换到/.test(link.innerText), 'header distinguishes the other game')
    check(/SPD.+594.+DEF.+200/.test(byId('goal').innerText), 'show the first move and the goal together')
    check(rows[2].classList.contains('start') && /Start|开始/.test(rows[2].innerText), 'first move is visible on the button')
    rows[2].click()
    check(!slider.disabled && !rows.some(r=>r.classList.contains('start')), 'first move reveals slider')
    check(/44/.test(byId('advice').innerText), 'live defense gap before first adjustment')
    adjust(300)
    check(/94/.test(byId('advice').innerText) && values()[1]===106, 'live hint at the reported split')
    adjust(207)
    check(/\b1\b/.test(byId('advice').innerText), 'one point short')
    adjust(206)
    check(/Next stage|下一关/.test(byId('action').innerText), '200 defense completes stage one')
    byId('reset').click()
    rows[0].click()
    adjust(400)
    byId('action').click()
    check(!warning.hidden && byId('stats').classList.contains('changed'), 'warning with hint')
    rows[1].click()
    check(String(values())==='250,156,594' && slider.value==='250', 'switch restores base')
    adjust(427)
    rows[1].click()
    check(String(values())==='250,156,594' && warning.hidden && slider.disabled, 'unlock restores base')
    for (const [fixed,total,win] of [[2,406,206],[0,750,400],[1,844,427]]) {
      if(fixed!==2){
        rows[(fixed+1)%3].click()
        check(byId('advice').innerText.includes(fixed===0?'ATK':'DEF'), 'wrong lock explained before checking')
      }
      rows[fixed].click()
      check(rows.every(r=>r.getAttribute('aria-describedby')==='lockWarning'), 'accessible warning')
      check(byId('caption').textContent.includes(total), 'combined points')
      check(slider.min==='1' && +slider.max===total-1 && slider.step==='1', 'range')
      check(byId('bounds').textContent.includes(total-1) && /at least 1|至少留 1/.test(byId('bounds').textContent), 'range help')
      const moving = [0,1,2].filter(i=>i!==fixed)
      const tag = fixed===0?'DEF':'ATK'
      check(!adjustLabel.hidden && adjustLabel.control===slider && adjustLabel.innerText.includes(tag), 'label names the stat being adjusted')
      for(const step of [less,more]) {
        check(!step.disabled && !step.hidden && step.getAttribute('aria-label').includes(tag),'one-point action names the stat')
        check(step.offsetHeight>=44 && step.offsetWidth>=44, 'touch target')
      }
      if(fixed===0){
        adjust(300)
        check(/right.*100|右.*100/.test(byId('advice').innerText), 'live DEF shortfall in stage two')
        byId('action').click()
        check(/400.*450/.test(byId('advice').innerText),'manual hint when requested')
        adjust(451)
        check(/left.*1 more|左.*1 点/.test(byId('advice').innerText), 'recover live SPD hint after checking')
        byId('action').click()
        check(/400.*450.*−1.*300/.test(byId('advice').innerText), 'keep the exact SPD repair after checking')
        adjust(399)
        byId('action').click()
        check(/400.*450.*\+1.*400/.test(byId('advice').innerText), 'keep the exact DEF repair after checking')
        more.click()
        check(/Next stage|下一关/.test(byId('action').innerText), '400 passes')
        adjust(451)
        less.click()
        check(/Next stage|下一关/.test(byId('action').innerText), '450 passes')
      }
      for (const v of [0,total,win]) {
        adjust(v)
        const [a,b] = moving
        check(values()[a]===Math.max(1,Math.min(total-1,v)) && values()[b]===total-values()[a], 'range limit')
        check(!warning.hidden && /resets your split|重置本关配点/.test(warning.innerText), 'warning visible')
        check(rows[fixed].getAttribute('aria-pressed')==='true', 'locked indicator')
        check(less.disabled===(v===0) && more.disabled===(v===total), 'only legal one-point moves')
        check(adjustLabel.innerText.includes(values()[a]), 'label tracks changed value')
        const saved=String(values())
        if(v!==win)(v===0 ? less : more).click()
        check(String(values())===saved, 'stepper does not cross the bound')
        layout()
      }
      const start=values()
      // Stage one caps attack. Stages two and three start at the lower bound.
      const delta = fixed===2?1:-1
      const [away,back] = delta===1?[more,less]:[less,more]
      away.click()
      check(Number(slider.value)===win+delta && values()[moving[0]]===win+delta &&
        values()[moving[1]]===total-win-delta && values()[fixed]===start[fixed], 'one point moves between the two free stats')
      check(/Check my build|检查配点/.test(byId('action').innerText), 'one step outside target')
      back.click()
      check(String(values())===String(start) && slider.getAttribute('aria-valuetext').includes(tag+' '+win),'recover exact solution')
      if(fixed===1)check(/Maximum speed|速度已达最高值/.test(byId('advice').innerText),'427 gives maximum speed')
      byId('action').click()
      check(warning.hidden && slider.disabled,'warning removed after advancing')
    }
    check(byId('controls').hidden, 'finished all three stages')
    const offer=byId('next'), preview=byId('packs')
    check(offer.nextElementSibling===byId('action'), 'fee preview precedes replay')
    const how=byId('quote-how'),note=byId('watch')
    check(how.textContent.includes('Check my quote') && !note.parentElement.open, 'personal quote after the sample')
    how.click()
    check(note.innerText.includes('Watch this address') && note.innerText.includes('Review 1 Standard card') && note.innerText.includes('RPC'), 'guest and active address steps')
    check(note.scrollWidth<=note.clientWidth+1, 'quote instructions fit')
    how.click()
    check(preview.href==='https://app.celery.trade/draw#lifetime-reward', 'finished practice opens the fee example')
    check(byId('offerTitle').textContent.startsWith('18+'), 'adult notice accompanies the paid draw')
    check(preview.getAttribute('aria-describedby')==='cost' && /Keeper/.test(byId('cost').innerText) &&
      /BNB/.test(byId('cost').innerText) && /nonrefundable|不可退款/.test(byId('cost').innerText), 'fees visible')
    check(document.querySelectorAll('#next').length===1 && offer.scrollWidth<=offer.clientWidth+1,'one offer fits')
    byId('lang').click()
    check(document.querySelectorAll('#next').length===1 && /wallet|钱包/.test(preview.innerText),'language switch keeps preview')
    byId('action').click()
    check(preview.href==='https://app.celery.trade/draw', 'reset restores the regular preview link')
    check(byId('offerTitle').textContent.startsWith('18+'), 'adult notice accompanies the paid draw')
    check(offer.previousElementSibling.matches('main > section') && !offer.classList.contains('after-play'), 'reset restores original placement')
  }
}

try {
  const {targetId} = await cdp('Target.createTarget', {url:'about:blank'})
  sessionId = (await cdp('Target.attachToTarget', {targetId,flatten:true})).sessionId
  await cdp('Network.enable')
  await cdp('Network.setBlockedURLs', {urls:['http://*','https://*']})
  await cdp('Page.enable')
  for (const defense of [null,150,155,156,160]) {
    const url = new URL('index.html', import.meta.url)
    if (defense) url.searchParams.set('relay',defense)
    await cdp('Page.navigate', {url:url.href})
    for (let i=0; i<100; i++) {
      await pause(30)
      if (await run(`location.href===${JSON.stringify(url.href)} && document.readyState==='complete' && !!document.querySelector('.stat')`)) break
    }
    if (defense) {
      assert.ok(await run("document.getElementById('albumChallenge').hidden"))
      assert.ok(await run(`document.getElementById('lockWarning').hidden && document.getElementById('split').max === '${999-defense}' &&
        document.getElementById('bounds').textContent.includes('${999-defense}') && document.getElementById('caption').textContent.includes('${1000-defense}')`))
      assert.ok(await run(`(() => {
        const by = id => document.getElementById(id)
        by('split').value = Math.ceil((1000-${defense}+10)/2)-1
        by('split').dispatchEvent(new Event('input'))
        if(!by('action').disabled)return false
        by('more').click()
        return !by('action').disabled && by('adjust').innerText.includes('ATK')
      })()`))
    } else {
      await run('document.fonts.ready.then(()=>true)')
      for (const width of [320,360,390,680,681,768,1280]) {
        await cdp('Emulation.setDeviceMetricsOverride',{width,height:800,mobile:false,deviceScaleFactor:1})
        await run('(' + exercise + ')()')
      }
    }
  }
  // A shared position skips stage 1 without crediting or sharing that round.
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:568,mobile:true,deviceScaleFactor:1})
  const wall = new URL('index.html?lang=en#wall',import.meta.url)
  await cdp('Page.navigate',{url:wall.href})
  for(let i=0;i<100;i++){
    await pause(30)
    if(await run(`location.href===${JSON.stringify(wall.href)} && document.readyState==='complete'`))break
  }
  await run('document.fonts.ready.then(()=>true)')
  assert.deepEqual(await run(`(()=>{
    const by=id=>document.getElementById(id)
    const visible=id=>{const box=by(id).getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight}
    const before=[by('split').value,by('invite').hidden,['goal','advice','less','more','action'].every(visible)]
    by('less').click()
    by('action').click()
    document.querySelectorAll('.stat')[1].click()
    by('split').value=427
    by('split').dispatchEvent(new Event('input'))
    by('action').click()
    const result=[by('invite').hidden,by('goal').innerText]
    by('action').click()
    return [...before,...result,by('name').innerText]
  })()`),['451',true,true,true,'Stages 2 and 3 solved. Play again to start at stage 1.','Save the sprinter'])
  // Exercise the player restrictions without contacting a third party.
  const embedded = await readFile(new URL('embedded.js', import.meta.url),'utf8')
  assert.equal(await run(`(async()=>{
    const frame=document.createElement('iframe')
    frame.sandbox='allow-scripts allow-same-origin'
    frame.referrerPolicy='no-referrer'
    const ready=new Promise(resolve=>{frame.onload=resolve})
    frame.srcdoc='<a target="_blank" href="https://app.celery.trade/draw">Offer</a><script>'+${JSON.stringify(embedded)}+'</script>'
    document.body.append(frame)
    await ready
    const doc=frame.contentDocument
    doc.querySelector('a').click()
    const box=doc.querySelector('dialog[open]')
    const field=box.querySelector('textarea')
    if(field.value!==doc.querySelector('a').href||field.selectionEnd!==field.value.length||!field.readOnly)return false
    box.querySelector('button').click()
    return !box.open
  })()`),true)
  // Isolate GameHavn's sandbox. The website button leads specifically to the
  // draw page, so the guide and other links must keep the plain fallback.
  assert.equal(await run(`(async()=>{
    const frame=document.createElement('iframe')
    frame.sandbox='allow-scripts allow-same-origin'
    const loaded=new Promise(resolve=>{frame.onload=resolve})
    frame.srcdoc='<a id="dest" target="_blank">Offer</a>'
    document.body.append(frame)
    await loaded
    const doc=frame.contentDocument
    const script=doc.createElement('script')
    script.textContent=${JSON.stringify(embedded.replace(/const parentOrigin = .*/, "const parentOrigin = 'https://gamehavn.com'"))}
    doc.body.append(script)
    const link=doc.getElementById('dest')
    for(const lang of ['en','zh-CN','ja','pt']) for(const hash of ['', '#lifetime-reward']) {
      doc.documentElement.lang=lang
      link.href='https://app.celery.trade/draw'+hash
      link.click()
      const popup=doc.querySelector('dialog[open]')
      const details=popup.querySelector('details')
      if(!popup.innerText.includes('View website') || !popup.innerText.includes('Preview costs') || !popup.innerText.includes('Sample costs') || !popup.innerText.includes('BNB') || details.open) return false
      details.querySelector('summary').click()
      if(!details.open || details.querySelector('textarea').value!==link.href) return false
      popup.querySelector('button').click()
      if (popup.open) return false
    }
    link.href='https://app.celery.trade/agents/'
    link.click()
    const popup=doc.querySelector('dialog[open]')
    return !popup.querySelector('details') && popup.querySelector('textarea').value===link.href
  })()`), true)
  assert.deepEqual(external,[])
  console.log('Bilingual warnings, lock changes, point limits, progression, relay and layouts passed.')
} finally {
  if (browser.exitCode === null) {
    browser.kill()
    await once(browser, 'exit')
  }
  await rm(profile, {recursive:true,force:true,maxRetries:3})
}
