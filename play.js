const $ = id => document.getElementById(id)
const tags = ['ATK','DEF','SPD']
const base = [250,156,594]
const levels = [
  {title:['Save the sprinter','保住速度'],goal:['Lock SPD at 594. Slide left to raise DEF to 200 or more.','点 SPD 锁定 594 速度，左滑让 DEF 达到 200 或以上。'],ok:([a,d,s])=>s===594 && d>=200,lock:2},
  {title:['Build a wall','铜墙铁壁'],goal:['Keep 250 ATK. Reach 400 DEF and at least 300 SPD.','攻击保持 250，防御至少 400，速度至少 300。'],ok:([a,d,s])=>a===250 && d>=400 && s>=300,lock:0},
  {title:['A close race','势均力敌'],goal:['Keep 156 DEF. Give ATK a 10–40 point lead over SPD.','防御保持 156，攻击比速度高 10 到 40 点。'],ok:([a,d,s])=>d===156 && a-s>=10 && a-s<=40,lock:1}
]
function raceFeedback([attack,,speed],zh,attackGoal=false){
  const gap=attack-speed
  const tally=zh?'攻击 − 速度 = '+gap+'。':'ATK − SPD = '+gap+'. '
  if(gap>=10 && gap<=40){
    if(attackGoal){
      const max=gap>=39
      return tally+(zh?(max?'达标！攻击已达最高值。':'达标！攻击还能再高吗？'):
        (max?'Perfect. Maximum attack!':'Valid. Can you hit harder?'))
    }
    const fastest=gap<=11
    return tally+(zh?(fastest?'达标！速度已达最高值。':'达标！还能再提速吗？'):
      (fastest?'Perfect. Maximum speed!':'Valid. Can you go faster?'))
  }
  const short=gap<10
  const amount=Math.ceil((short?10-gap:gap-40)/2)
  const [from,to]=short?['SPD','ATK']:['ATK','SPD']
  return tally+(zh?'把'+(short?'速度':'攻击')+'的 '+amount+' 点分给'+(short?'攻击':'速度')+'，配点达标。':
    'Move '+amount+(amount===1?' point':' points')+' from '+from+' to '+to+'.')
}
function relayDefense(value){
  return /^(?:15[0-9]|160)$/.test(value)?Number(value):null
}
function isFastest([a,d,s]){
  return a+s+d===1000 && a-s>=10 && a-s<=11
}
function isStrongest([a,d,s]){
  return a+s+d===1000 && a-s>=39 && a-s<=40
}
// A handoff carries only the other seat's optimal split. Never infer who played it.
function readLeg(hash,defense,wantsAttack){
  const parts=/^#from=([1-9][0-9]{2})-([1-9][0-9]{2})-([1-9][0-9]{2})$/.exec(hash)
  if(!parts)return null
  const stats=parts.slice(1).map(Number)
  if(stats[1]!==defense || !(wantsAttack?isFastest:isStrongest)(stats))return null
  return stats
}
let zh=(new URLSearchParams(location.search).get('lang') || navigator.language).startsWith('zh'), level=0, lock=-1, points=[...base], done=false, hint=false
const relay=relayDefense(new URLSearchParams(location.search).get('relay'))
const attackGoal=relay!==null && new URLSearchParams(location.search).get('goal')==='attack'
const prior=readLeg(location.hash,relay,attackGoal)
let firstAttack=null
if(relay){
  base[1]=relay
  base[2]=1000-base[0]-relay
  level=2
  levels[2].ok=attackGoal?isStrongest:isFastest
  document.title='Celery Leaf Lab · DEF '+relay
}
const t=(a,b)=>zh?b:a
const budget=()=>1000-base[lock]
const moving=()=>[0,1,2].filter(i=>i!==lock)
const cleared=()=>lock===levels[level].lock && levels[level].ok(points)
for(const [i,tag] of tags.entries()){
  const row=document.createElement('button')
  row.className='stat'
  row.innerHTML='<b>'+tag+'</b><span></span><em aria-hidden="true"><i></i></em><small></small>'
  row.style.setProperty('--bar',['#f28b65','#6597df','#65bf83'][i])
  row.onclick=()=>select(i===lock?-1:i)
  $('stats').append(row)
}
function select(i,startingValue){
  lock=i
  points=[...base]
  hint=false
  if(i>=0){
    $('split').max=budget()-1
    $('split').value=startingValue??base[moving()[0]]
    readSplit()
  }
  draw()
  if(i>=0 && !relay){
    // Reveal the new controls once on lock, never during a drag.
    const overflow=$('action').getBoundingClientRect().bottom-innerHeight
    if(overflow>0)window.scrollBy(0,overflow+20)
  }
}
function renderPair(){
  if(!prior)return
  $('baton').hidden=false
  $('batonTitle').textContent=done?t('Both goals solved','两套配点已完成'):t('Your turn · 2 of 2','你来试试 · 2 / 2')
  $('legA').textContent=attackGoal?t('Speed','速度'):t('Attack','攻击')
  $('legB').textContent=attackGoal?t('Attack','攻击'):t('Speed','速度')
  const cells=$('batonGrid').querySelectorAll('b')
  for(let i=0;i<3;i++){
    cells[i].textContent=prior[i]
    cells[3+i].textContent=done?points[i]:'?'
  }
  const delta=Math.abs(prior[0]-points[0])
  $('batonNote').textContent=done?
    t('Move '+delta+' points between ATK and SPD to switch builds.','攻击和速度之间移动 '+delta+' 点，防御不变。'):
    t('First split from the link. Keep DEF and solve the other goal.','第一套为上次配点。防御不变，来试另一套。')
  $('shareBoth').hidden=!done
  $('shareBoth').textContent=t('Copy both builds','复制两套配点')
  $('quote').hidden=!done
  $('quote').href='offer.html?lang='+t('en','zh')
  $('quote').textContent=t('Check 1 Standard card · BNB costs','查看单张卡的 BNB 费用')
}
function draw(){
  document.documentElement.lang=t('en','zh-CN')
  const task=levels[level]
  $('invite').hidden=relay?!done:firstAttack===null
  $('copy').textContent=t('Copy my round 1 challenge','复制我的第一关挑战')
  $('notice').textContent=''
  $('manual').hidden=true
  $('manual').setAttribute('aria-label',t('Challenge text','挑战内容'))
  $('free').textContent=t('Free puzzle · No wallet','免费解谜 · 无需钱包')
  $('lang').textContent=t('中文','English')
  const albumChallenge = $('albumChallenge')
  albumChallenge.hidden = relay !== null
  albumChallenge.textContent = t('Switch to the 14-pack game →','切换到 14 包集卡挑战 →')
  albumChallenge.href = 'pack.html?race=14&lang='+t('en','zh')
  $('total').textContent=t('1,000 POINTS','1,000 属性点')
  $('reset').textContent=t('Restart','重新开始')
  const fromWall=level>0 && firstAttack===null && !relay
  $('steps').innerHTML=t('STAGE ','第 ')+(level+1)+' / 3 '+levels.map((_,i)=>'<i class="'+(i<=level&&(!fromWall||i!==0)?'on':'')+'"></i>').join('')
  $('name').textContent=done?t('Leaf is ready!','叶子毕业啦！'):task.title[+zh]
  $('goal').textContent=!done?task.goal[+zh]:fromWall?
    t('Stages 2 and 3 solved. Play again to start at stage 1.','第二、三关通过。点「再玩一次」从第一关开始。'):
    t('Three builds solved. You kept 1,000 points in every round.','三关全部通过，每套配点都保留了 1,000 点。')
  const canSwitch=lock>=0 && !done && !relay
  const changed=canSwitch && points.some((n,i)=>n!==base[i])
  $('lockWarning').hidden=!canSwitch
  $('lockWarning').textContent=t('Switching locks or unlocking resets your split.','更换锁定项或解锁会重置本关配点。')
  $('stats').classList.toggle('changed',changed)
  Array.from($('stats').children).forEach((row,i)=>{
    if(canSwitch)row.setAttribute('aria-describedby','lockWarning')
    else row.removeAttribute('aria-describedby')
    row.setAttribute('aria-pressed',String(i===lock))
    row.disabled=done || Boolean(relay)
    row.querySelector('span').textContent=points[i]
    row.querySelector('i').style.width=points[i]/10+'%'
    const start=level===0 && lock<0 && i===task.lock
    row.classList.toggle('start',start)
    row.querySelector('small').textContent=start?t('Start','开始'):changed?(i===lock?t('Unlock','解锁'):t('Switch','更换')):
      i===lock?t('Locked','已锁定'):t('Lock','锁定')
  })
  const [a,b]=moving()
  $('controls').hidden=done
  const results=done && relay===null
  $('packs').hash=results?'lifetime-reward':''
  const offer=$('next')
  if(results!==offer.classList.contains('after-play')){
    offer.classList.toggle('after-play',results)
    if(results)$('action').before(offer)
    else document.querySelector('main > section').after(offer)
  }
  $('offerTitle').textContent=t('18+ · Standard draw on BNB Chain', '18+ · BNB Chain 正式版 Standard 抽卡')
  $('packs').textContent=t('Check sample costs ↗','查看首抽费用示例 ↗')
  $('quote-how').textContent=t("How to use “Check my quote”","如何使用「Check my quote」")
  $('watch').textContent=t("“Check my quote” opens the “Watch an address” form. Enter your public address on BSC. Choosing “Watch this address” saves it in your browser and sends it to the RPC provider. No signature needed. Address already active? Under “Lifetime offer”, choose “Review 1 Standard card” if available.","点「Check my quote」会打开「Watch an address」表单。填公开地址，无需签名。点「Watch this address」后，浏览器会保存地址并发给 RPC 服务商查询。已选地址？在「Lifetime offer」里点「Review 1 Standard card」。")
  $('cost').textContent=t('Eligible addresses get one card price waived. A draw uses a slot or extra credit. Keeper prepayment and gas cost BNB. Accepted draws are random and nonrefundable.', '符合条件的地址首次免一张卡价。消耗一次机会或额外额度，Keeper 预付和网络 Gas 仍需 BNB。抽卡随机，受理后不可退款。')
  if(results){
    $('offerTitle').textContent=t('18+ · Standard on BNB Chain','18+ · BNB Chain 首张 Standard 卡')
    $('cost').textContent=t('Eligible first draws waive one card price. You still need a slot or credit and BNB for Keeper and gas. Draws are random and nonrefundable.','符合条件的首抽免一张卡价。仍消耗额度，需用 BNB 预付 Keeper 和支付 Gas。抽卡随机，受理后不可退款。')
    $('packs').textContent=t('See fees · no wallet ↗','免钱包查看首抽费用 ↗')
  }
  $('split').disabled=done || lock<0
  $('caption').textContent=lock<0?t('Locking keeps that stat at its starting value.','锁定的属性保持在起始值。'):
    tags[a]+' + '+tags[b]+' = '+budget()
  $('adjust').hidden=lock<0
  $('adjust').textContent=lock<0?'':t('Adjust ','调整 ')+tags[a]+' · '+points[a]
  if(lock<0)$('split').setAttribute('aria-label',t('Lock a stat first','请先锁定一项属性'))
  else $('split').removeAttribute('aria-label')
  $('less').hidden=$('more').hidden=lock<0
  $('less').disabled=done || lock<0 || points[a]<=1
  $('more').disabled=done || lock<0 || points[b]<=1
  $('less').setAttribute('aria-label',t('Decrease '+tags[a]+' by 1',tags[a]+' 少 1 点'))
  $('more').setAttribute('aria-label',t('Increase '+tags[a]+' by 1',tags[a]+' 加 1 点'))
  $('bounds').hidden=lock<0
  $('bounds').textContent=lock<0?'':t(
    'Each needs at least 1 point. Max '+tags[a]+' is '+$('split').max+'.',
    '两项都至少留 1 点，'+tags[a]+' 最多 '+$('split').max+' 点。')
  if(lock>=0)$('split').setAttribute('aria-valuetext',tags[a]+' '+points[a]+', '+tags[b]+' '+points[b])
  else $('split').removeAttribute('aria-valuetext')
  $('advice').textContent=adviceFor(task)
  $('action').disabled=!done && lock<0
  $('action').textContent=done?t('Play again','再玩一次'):cleared()?(level===2?t('Finish  ★','完成挑战  ★'):t('Next stage  →','下一关  →')):t('Check my build','检查配点')
  $('note').textContent=t('No cards or rewards in practice. Live reforges are random and cost extra.','练习不发卡或奖励。正式游戏重铸结果随机且另收费。')
  $('garden').textContent=t('3D Garden ↗','3D 练习 ↗')
  $('estimate').textContent=t('Check card price','查看卡价')
  $('pack').textContent=t('Practice pack','免费抽卡练习')
  $('pack').href='pack.html?lang='+t('en','zh')
  $('estimate').href='offer.html?lang='+t('en','zh')
  $('eight').textContent=t('Build an eight-card set','挑战八张卡')
  $('eight').href='logicpot/?lang='+t('en','zh')
  $('replay').textContent=t('Flip 2 cards','翻开两张卡')
  $('replay').href='replay.html?lang='+t('en','zh')
  $('fees').textContent=t('Gacha fees','抽卡费用')
  $('race').textContent=relay?t('Play three stages','练习三关'):t('Speed vs. attack','速度和攻击')
  $('race').href='./?lang='+t('en','zh')+(relay?'':'&relay=156')
  if(relay){
    $('steps').textContent='DEF '+relay+' / '+(attackGoal?'ATK':'SPD')
    $('name').textContent=attackGoal?(done?t('Top attack achieved!','攻击已达最高值！'):t('Attack relay','攻击挑战')):
      (done?t('Top speed achieved!','速度已达最高值！'):t('Speed relay','速度挑战'))
    const target=attackGoal?t('ATK','攻击'):t('SPD','速度')
    $('goal').textContent=t('DEF is fixed at '+relay+'. Get the highest '+target+' you can with ATK 10–40 points ahead of SPD.','锁定 '+relay+' 防御。攻击比速度高 10 到 40 点，让'+target+'达到最高值。')
    Array.from($('stats').children).forEach((row,i)=>row.querySelector('small').textContent=i===1?t('Locked','已锁定'):'')
    $('action').disabled=!done && !cleared()
    $('action').textContent=done?t('Try again','再来一次'):cleared()?t('Finish  ★','完成挑战  ★'):
      attackGoal?t('Aim for max attack','攻击越高越好'):t('Aim for max speed','速度越高越好')
    $('swap').hidden=!done
    renderPair()
    $('score').textContent=prior?t('Send the results back or swap seats.','给玩家看两套配点，或再玩一次。'):t('Same card. Switch goals with a friend.','同一张卡，换个玩法。')
    $('switch').textContent=attackGoal?t('Try speed','挑战速度'):t('Try attack','挑战攻击')
    $('shareSeat').textContent=attackGoal?t('Copy speed challenge','复制速度挑战'):t('Copy attack challenge','复制攻击挑战')
    $('pass').hidden=!done
    $('nextDef').textContent=t('Choose DEF for the next player','给下一位玩家选防御')
    $('copy').textContent=t('Copy the next speed challenge','复制下一个速度挑战')
  }
  $('guide').textContent=t('Celery game guide ↗','查看 Celery 玩法 ↗')
}
function adviceFor(task){
  if(relay)return raceFeedback(points,zh,attackGoal)
  if(done)return t('Practice only. No live card.','练习结束。配点仅限本局。')
  const fixed=tags[task.lock]
  if(lock<0)return level===0?t('Tap the green SPD row to start.','点绿色的 SPD 行开始。'):
    t('Lock '+fixed+', then split the other points.','锁定 '+fixed+'，再分配剩余点数。')
  if(lock!==task.lock)return hint?
    t('Switch to '+fixed+'. Your split will reset.','更换为 '+fixed+'，配点会重置。'):
    t('Lock '+fixed+' to keep '+base[task.lock]+'.','点 '+fixed+' 锁定 '+base[task.lock]+' 点。')
  if(level===2){
    if(hint && !cleared())return t('Keep ATK between 427 and 442.','把攻击调到 427 到 442 之间。')
    return raceFeedback(points,zh)
  }
  if(cleared())return t('Perfect fit! Your build meets every target.','达标啦！这套配点满足了所有条件。')
  if(level===0){
    if(hint)return t('Every point you take from ATK goes to DEF.','把攻击的点数分给防御。')
    return t('Slide left. DEF needs '+(200-points[1])+' more.','向左拖动，防御还差 '+(200-points[1])+' 点。')
  }
  if(hint && points[2]===299)return t('DEF 400–450. Tap −1 for 300 SPD.','防御 400–450。点 −1，速度升到 300。')
  if(hint && points[1]===399)return t('DEF 400–450. Tap +1 for 400 DEF.','防御 400–450。点 +1，防御升到 400。')
  if(hint)return t('Keep DEF between 400 and 450.','把防御调到 400 到 450 之间。')
  if(points[1]<400)return t('Slide right. DEF needs '+(400-points[1])+' more.','向右拖动，防御还差 '+(400-points[1])+' 点。')
  return t('Slide left. SPD needs '+(300-points[2])+' more.','向左拖动，速度还差 '+(300-points[2])+' 点。')
}
function readSplit(){
  const [a,b]=moving()
  points[a]=+$('split').value
  points[b]=budget()-points[a]
}
$('split').oninput=()=>{
  if(done || lock<0)return
  hint=false
  readSplit()
  draw()
}
function stepSplit(amount){
  if($('split').disabled)return
  $('split').stepUp(amount)
  $('split').dispatchEvent(new Event('input',{bubbles:true}))
}
$('less').onclick=()=>stepSplit(-1)
$('more').onclick=()=>stepSplit(1)
$('lang').onclick=()=>{zh=!zh;draw()}
$('reset').onclick=()=>{done=false;firstAttack=null;level=relay?2:0;select(relay?1:-1)}
$('action').onclick=()=>{
  if(done) return $('reset').click()
  if(!cleared()){hint=true;draw();return}
  if(level===0)firstAttack=points[0]
  if(level===2){done=true;draw();return}
  level++
  select(-1)
  $('stats').firstChild.focus({preventScroll:true})
}
function seatLink(){
  return 'https://celery-web.github.io/leaf-lab/?relay='+relay+'&goal='+(attackGoal?'speed':'attack')+'&lang='+t('en','zh')+'#from='+points.join('-')
}
$('switch').onclick=()=>{if(relay && done)location.assign(seatLink())}
function challengeText(swap=false){
  if(swap==='both' && prior && done){
    const [fast,hard]=attackGoal?[prior,points]:[points,prior]
    return t('Celery Leaf Lab · ATK / DEF / SPD\nFastest ','Celery · 攻击 / 防御 / 速度\n速度最高 ')+fast.join(' / ')+
      t('\nStrongest ','\n攻击最高 ')+hard.join(' / ')+
      t('\nKeep defense fixed. Can you explain why the two attack scores differ? Free practice, no wallet or prizes.',
        '\n防御不变，两套配点的攻击为什么有差别？免费练习，无需钱包，无奖励。')+
      '\nhttps://celery-web.github.io/leaf-lab/?relay='+relay+'&lang='+t('en','zh')
  }
  if(relay){
    if(swap){
      const score=attackGoal?'ATK '+points[0]:'SPD '+points[2]
      return t('🍃 Celery Leaf Lab · I got '+score+'. Your turn! Maximize '+(attackGoal?'speed':'attack')+' with the same '+relay+' defense. Split 1,000 points total. Attack must beat speed by 10 to 40. Free puzzle, no wallet or prizes.',
        '🍃 Celery · 我达到了 '+score+'。你来试试！锁定 '+relay+' 防御，让'+(attackGoal?'速度':'攻击')+'达到最高值。三项共 1,000 点，攻击比速度高 10 到 40 点。免费练习，无需钱包，无奖励。')+'\n'+seatLink()
    }
    const d=Number($('defense').value)
    if(attackGoal)return t(
      '🍃 Celery Leaf Lab · I reached '+points[0]+' attack. Can you maximize speed with '+d+' defense? Split 1,000 points total. Attack must beat speed by 10 to 40. Free puzzle, no wallet or prizes.',
      '🍃 Celery · 我的攻击达到 '+points[0]+'。锁定 '+d+' 防御，三项共 1,000 点，攻击比速度高 10 到 40 点。速度最高能到多少？免费练习，无需钱包，无奖励。'
    )+'\nhttps://celery-web.github.io/leaf-lab/?relay='+d+'&lang='+t('en','zh')
    return t(
      '🍃 Celery Leaf Lab · I hit '+points[2]+' speed with '+relay+' defense. Your turn! Fix defense at '+d+'. Split 1,000 points total across attack, defense and speed. Attack must beat speed by 10 to 40. What is the fastest build? Free puzzle, no wallet or prizes.',
      '🍃 Celery 速度挑战 · 我锁定 '+relay+' 防御，速度达到 '+points[2]+'。你来试试！锁定 '+d+' 防御，三项共 1,000 点，攻击比速度高 10 到 40 点。速度最高能到多少？免费练习，无需钱包，无奖励。'
    )+'\nhttps://celery-web.github.io/leaf-lab/?relay='+d+'&lang='+t('en','zh')
  }
  const goal=firstAttack===206?t('Can you match it?', '你能做到吗？'):t('Can you beat it?', '你能更高吗？')
  return t(
    '🍃 Celery Leaf Lab · Round 1\nI kept 594 speed and reached at least 200 defense with '+firstAttack+' attack left. '+goal+' Split 1,000 points. Free puzzle, no wallet or rewards.',
    '🍃 Celery 叶子第一关\n总共 1,000 点，我保住了 594 速度，防御至少 200，还剩 '+firstAttack+' 攻击。'+goal+' 免费练习，无需钱包，无奖励。'
  )+'\nhttps://celery-web.github.io/leaf-lab/?lang='+t('en','zh')
}
async function copyChallenge(swap){
  if(relay?!done:firstAttack===null)return
  const text=challengeText(swap)
  try{
    await navigator.clipboard.writeText(text)
    $('notice').textContent=t('Copied','已复制')
    $('manual').hidden=true
  }catch{
    $('manual').value=text
    $('manual').hidden=false
    $('manual').select()
    $('notice').textContent=t('Select and copy below','请手动复制')
  }
}
$('shareSeat').onclick=()=>copyChallenge(true)
$('shareBoth').onclick=()=>copyChallenge('both')
$('copy').onclick=()=>copyChallenge(false)
if(relay){
  for(let d=150;d<=160;d++){
    if(d!==relay)$('defense').add(new Option(d,d,false,d===(relay===150?151:relay-1)))
  }
  $('defense').onchange=draw
  select(1)
}else if(location.hash==='#wall'){
  // Open this practice position locally. No completed first round or share score.
  level=1
  select(0,451)
}else draw()
