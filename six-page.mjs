import {updateChat} from './practice-chat.mjs'
import {boardHash} from './hold.mjs?v=2'
import {hands,letters,play,readShared,rivals,sharedURL,versus} from './six.mjs?v=2'
import {picture} from './pack-art.mjs'

const $=id=>document.getElementById(id)
const el=(name,text='',css='')=>{
  const r=document.createElement(name)
  if(css)r.className=css
  if(text!=='')r.textContent=text
  return r
}
const url=new URL(location.href)
const names=['en','zh','pt','id']
const locale=(url.searchParams.get('lang')||navigator.language).toLowerCase().split('-')[0]
let language=names.includes(locale)?locale:'en'
const lang=()=>language
const t=(en,cn,pt=en,id=en)=>[en,cn,pt,id][names.indexOf(language)]
const set=(id,...s)=>$(id).textContent=t(...s)
const labels=()=>t(['ATK','DEF','SPD'],['攻击','防御','速度'],
    ['ATQ','DEF','VEL'],['ATK','DEF','SPD'])
const parts=()=>t(['Root','Stem','Leaf','Heart','Seed','Bloom','Crown','Core'],['根','茎','叶子','心','种子','花朵','冠','核心'],
    ['Raiz','Caule','Folha','Coração','Semente','Flor','Coroa','Núcleo'],['Akar','Batang','Daun','Hati','Benih','Bunga','Mahkota','Inti'])
const rivalNames=()=>[parts()[2],parts()[5]]
const qualities=()=>t(['Bronze','Silver','Gold','Platinum','Diamond'],['青铜','白银','黄金','铂金','钻石'],
    ['Bronze','Prata','Ouro','Platina','Diamante'],['Perunggu','Perak','Emas','Platinum','Berlian'])
let round=0,selections=[],shown=null,revision=0,copyRev=0

function icon(src){
  const img=el('img')
  img.alt=''
  img.src=src
  img.width=img.height=38
  return img
}
function heading(){
  const row=el('div','','row head')
  row.setAttribute('aria-hidden','true')
  row.append(el('span'),...labels().map(name=>el('span',name)))
  return row
}
function rivalBoard(){
  $('versus').replaceChildren(heading())
  rivals.forEach((stats,i)=>{
    const line=el('div','','row')
    const who=el('div','','identity')
    who.append(icon(i?'bloom.svg':'leaf.svg'),el('span',rivalNames()[i]))
    line.append(who,...stats.map(x=>el('span',x)))
    $('versus').append(line)
  })
}

function row(card, index, answer){
  const opening=index===null
  const selecting=!opening&&!answer
  const node=el(selecting?'button':'div','','row')
  const id=el('span','','identity')
  if(!opening)id.append(el('span',letters[index],'letter'))
  if(card.position!==undefined){
    const part=parts()[card.position]
    id.append(icon(picture(card.quality??0,card.position)),el('span',part,'part'))
  }else id.append(el('span',t('Shared','分享的卡',
    'Desafio','Kiriman')))
  node.append(id)
  const hit=opening||answer?.pick===index
  const points=hit?versus(card.stats).gaps:undefined
  node.classList.toggle('kept',hit)
  node.classList.toggle('best',!opening && answer?.winner===index)
  for(const [i,n] of card.stats.entries()){
    const cell=el('span',n)
    if(hit){
      const wins=Number(points[0][i]>0)+Number(points[1][i]>0)
      cell.append(el('span','+'+wins,'point'+(wins?'':' none')))
    }
    node.append(cell)
  }
  if(selecting){
    node.setAttribute('aria-label',[letters[index],parts()[card.position],...labels().map((l,k)=>l+' '+card.stats[k])].join(', '))
    node.onclick=()=>{
      if(shown||selections.length!==round)return
      cancelRead()
      selections.push(letters[index])
      draw()
      focusResult()
    }
  }
  return node
}
function focusResult(){
  $('outcome').focus({preventScroll:true})
  if(shown?.id!==undefined){
    const card=$('moves').closest('.practice')
    if(card.offsetHeight+12<=window.innerHeight){
      card.scrollIntoView({block:'nearest'})
      return
    }
  }
  if(!shown){
    const fees=$('cost').closest('.live')
    fees.scrollIntoView({block:'nearest'})
  }
  $('moves').scrollIntoView({block:'nearest'})
  $('outcome').scrollIntoView({block:'nearest'})
}

function pointsFor(stats){
  const {gaps,points}=versus(stats)
  const details=gaps.map((gap,k)=>{
    const wins=labels().filter((_,i)=>gap[i]>0)
    const label=wins.length?wins.join(t(' + ','、')):t('no wins','无得分',
    'sem pontos','tanpa poin')
    return rivalNames()[k]+' · '+label
  })
  return {points,details}
}
function showCard(card){
  const {points,details}=pointsFor(card.stats)
  const isReal=card.id!==undefined
  set('your',isReal?'Card #'+card.id:'Shared stats',isReal?'卡号 '+card.id:'分享的属性',
    isReal?'Carta #'+card.id:'Atributos recebidos',isReal?'Kartu #'+card.id:'Statistik kiriman')
  $('track').textContent=isReal?qualities()[card.quality]+' T'+card.tier:t('Unverified','未核实',
    'Sem verificação','Belum dicek')
  $('picks').append(row(card,null))
  const title=el('h3',t(points+' of 6 points',points+' / 6 分',
    points+' de 6 pontos',points+' dari 6 poin'))
  $('outcome').append(title,el('p',details.join(t('. ','。'))+t('.','。')))
  if(isReal){
    const state=card.pending?t('Pending','处理中',
    'Aguardando','Diproses'):card.archived?t('Archived','已消耗',
    'Arquivada','Diarsipkan'):t('Current stats','当前属性',
    'Atributos atuais','Statistik saat ini')
    $('outcome').append(el('small',state+t(' · BNB Chain block ',' · BNB Chain 区块 ',
    ' · Bloco da BNB Chain ',' · Blok BNB Chain ')+card.block))
  }
  if(isReal){
    $('outcome').append(el('p',t('Practice keeps the card intact. Only stats are shared.','练习不会改卡。分享只含三项属性。',
      'O treino não muda a carta. O link só leva os atributos.','Latihan tak mengubah kartu. Hanya angka yang dibagikan.')))
  }else $('outcome').append(el('p',t('Challenge a friend to match this score. Only the three numbers are shared.','邀朋友比一比。链接只含三项属性。',
    'Desafie alguém a igualar sua pontuação. O link só leva os três números.','Tantang teman untuk menyamai skormu. Tautan hanya berisi tiga angka.')))
  set('next','Try the hands','去选牌',
    'Escolher cartas','Pilih kartu')
}
function showHand(){
  const answer=selections.length>round?play(round,selections[round]):null
  set('your','Pick one card','三选一',
    'Escolha uma carta','Pilih satu kartu')
  set('track','Hand '+(round+1)+' / '+hands.length,'第 '+(round+1)+' / '+hands.length+' 局',
    'Mão '+(round+1)+' / '+hands.length,'Ronde '+(round+1)+' / '+hands.length)
  hands[round].forEach((c,i)=>$('picks').append(row(c,i,answer)))
  if(!answer)return
  const {winner,pick,scores,points}=answer
  const details=pointsFor(hands[round][pick].stats).details
  const line=letters[pick]+' · '+points+' / 6'
  $('outcome').append(el('h3',line+t(pick===winner?' · Best pick!':' · '+letters[winner]+' scores '+scores[winner],pick===winner?' · 最佳选择！':' · '+letters[winner]+' 得 '+scores[winner]+' 分',
    pick===winner?' · Melhor escolha!':' · '+letters[winner]+' faz '+scores[winner],pick===winner?' · Pilihan terbaik!':' · '+letters[winner]+' dapat '+scores[winner])),
    el('p',details.join(t('. ','。'))+t('.','。')))
  const note=[
    t('Crown ties Bloom at 458 attack. Core wins that point by one.','冠的攻击与花朵同为 458。核心多 1 点，拿下这分。',
    'A Coroa empata com a Flor em 458 de ataque. O Núcleo ganha por um ponto.','Serangan Mahkota dan Bunga sama, 458. Inti unggul satu angka.'),
    t('Stem beats Bloom on speed by one. Root and Bloom only tie it.','茎的速度比花朵高 1 点，根和花朵都只打平。',
    'O Caule supera a Flor por um ponto de velocidade. A Raiz e a outra Flor só empatam.','Kecepatan Batang unggul satu angka atas Bunga. Akar dan Bunga lainnya hanya seri.'),
    t('Heart scores twice on defense and once each on attack and speed.','心的防御拿 2 分，攻击和速度各拿 1 分。',
    'O Coração marca dois pontos na defesa, um no ataque e um na velocidade.','Hati meraih dua poin dari pertahanan, satu dari serangan dan satu dari kecepatan.')
  ]
  $('outcome').append(el('p',note[round]))
  const done=selections.length===hands.length
  if(done)$('outcome').prepend(el('h3',t('Final score · ','总分 · ',
    'Total · ','Skor akhir · ')+total()+' / 12'))
  set('next',done?'Play again':'Next hand →',done?'再来一轮':'下一局 →',
    done?'Jogar de novo':'Próxima mão →',done?'Main lagi':'Ronde berikutnya →')
}
function total(){
  return selections.reduce((n,a,i)=>n+play(i,a).points,0)
}
function clearCopy(){
  copyRev++
  $('manual').value=''
  $('manual').hidden=true
  $('notice').textContent=''
}
// Keep the same three stats in practice. No card number or wallet goes in the link.
function positionActions(){
  const read=shown?.id!==undefined
  const hand=$('moves').closest('.practice')
  const fees=$('more').closest('.live')
  const played=!shown&&!$('moves').hidden
  hand.classList.toggle('scored-card',read)
  hand.classList.toggle('scored-hand',played)
  if(read||played){
    hand.after(fees)
    $('lookup').after($('club'))
  }else if(fees.previousElementSibling===hand){
    hand.append($('club'))
    $('lookup').after(fees)
  }
  if(read){
    $('moves').prepend($('practice'))
    set('practice','Try a build','配点练习','Simular pontos','Simulasi poin')
    set('more','18+ · On-chain draw costs','18+ · 正式版抽卡费用',
      '18+ · Custos do sorteio','18+ · Biaya undian')
    set('about','A draw uses a slot or credit. A zero card price still requires BNB for keeper prepayment and gas. Random result. Once accepted, no cancellation or refund.',
      '抽卡需额度或额外次数。免卡价仍需用 BNB 预付结算费并付 Gas。结果随机，受理后不能取消或退款。',
      'Sorteio aleatório. Usa uma chance ou crédito. Com preço zero, ainda há pré-pagamento do keeper e gás em BNB. Após o aceite, sem cancelamento ou reembolso.',
      'Undian acak memakai slot atau kredit. Meski harga kartu nol, prabayar keeper dan gas tetap perlu BNB. Setelah diterima, tak bisa dibatalkan atau dikembalikan.')
    set('cost','Preview without a wallet ↗','免连钱包查看费用 ↗',
      'Ver sem carteira (EN) ↗','Lihat tanpa dompet (EN) ↗')
  }else{
    if($('practice').parentNode===$('moves'))$('chat').after($('practice'))
    if(!played)return
    if(language==='pt')$('cost').textContent='Ver custos sem carteira (EN) ↗'
    if(language==='id')$('cost').textContent='Cek biaya tanpa dompet (EN) ↗'
    set('more','18+ · How live draws work','18+ · 正式版如何抽卡',
      '18+ · Como funciona o sorteio','18+ · Cara kerja undian')
    set('about','Each live draw uses a slot or credit and gives one random card. Even at zero card price, Keeper prepayment and gas cost BNB. No refunds once accepted.',
      '每抽随机发一张卡，消耗额度或额外次数。免卡价也要用 BNB 预付 Keeper 费用并支付 Gas。受理后不退款。',
      'Cada sorteio usa uma chance ou crédito e dá uma carta aleatória. Mesmo com preço zero, o adiantamento do Keeper e o gás custam BNB. Sem reembolso após o aceite.',
      'Tiap undian memakai slot atau kredit untuk satu kartu acak. Meski harga kartu nol, biaya awal Keeper dan gas tetap dibayar dalam BNB. Tanpa pengembalian setelah diterima.')
  }
}
function draw(){
  clearCopy()
  document.documentElement.lang=t('en','zh-CN','pt-BR','id')
  $('lang').value=language
  $('lang').setAttribute('aria-label',t('Language','语言','Idioma','Bahasa'))
  $('manual').setAttribute('aria-label',t('Challenge link','挑战链接',
    'Link do desafio','Tautan tantangan'))
  set('free','Free practice','免费练习',
    'Treino grátis','Latihan gratis')
  set('rivals','Two rivals','两张对手卡',
    'Duas rivais','Dua lawan')
  set('headline',shown?'How does this card score?':'Which card scores 4?',shown?'这张卡能拿几分？':'哪张卡能拿 4 分？',
    shown?'Quantos pontos a carta faz?':'Qual carta faz 4 pontos?',shown?'Berapa skor kartu ini?':'Mana yang dapat 4 poin?')
  document.title=$('headline').textContent+' · Celery Leaf Lab'
  set('rule','Compare each stat with both rivals. Each higher number wins 1 point. Ties score 0.','每项属性和两张对手卡分别比。每超过一张得 1 分，打平不得分。',
    'Compare cada atributo com o das duas rivais. Ganhe 1 ponto por rival superada. Empate vale 0.','Bandingkan tiap atribut dengan kedua lawan. Setiap angka yang lebih tinggi memberi 1 poin. Seri bernilai 0.')
  if(!shown)$('rule').append(t(' Fixed practice hands.',' 练习牌组固定。',
    ' As mãos são fixas.',' Kartu latihan selalu sama.'))
  rivalBoard()
  $('outcome').replaceChildren()
  $('picks').replaceChildren(heading())
  if(shown)showCard(shown)
  else showHand()
  $('moves').hidden=!shown&&selections.length<=round
  set('club','Telegram · 18+ · Say “Leaf” to play free ↗','Telegram · 18+ · 回「叶子」免费对局 ↗',
    'Telegram · 18+ · Digite “Folha” para jogar grátis ↗','Telegram · 18+ · Ketik “Daun” untuk main gratis ↗')
  set('copy',shown?'Share stats':'Challenge a friend',shown?'分享属性':'挑战朋友',
    shown?'Enviar atributos':'Desafiar alguém',shown?'Bagikan angka':'Tantang teman')
  set('own','Score a real card by number','用公开卡号比一局',
    'Pontuar uma carta pelo número','Cek skor dari nomor kartu')
  set('how','Read current stats on BNB Chain. The public node sees the number. No wallet or fee. This replaces your practice hand.','只读当前属性，公开节点会收到卡号。无需钱包和费用，会替换当前练习。',
    'Consulte os atributos atuais na BNB Chain. O nó público recebe o número da carta. Sem carteira ou taxa. A carta substitui a mão atual.','Baca statistik terkini di BNB Chain. Node publik menerima nomor kartu. Tanpa dompet atau biaya. Kartu ini menggantikan ronde saat ini.')
  set('label','Card #','卡号',
    'Carta #','Kartu #')
  set('byNumber','Score','查看',
    'Pontuar','Cek skor')
  set('recent','Play the latest card','用最新的卡比一局',
    'Usar a carta mais recente','Pakai kartu terbaru')
  set('more','How would your first card do?','你的首张卡能拿几分？',
    'Quantos pontos sua primeira carta faz?','Berapa skor kartu pertamamu?')
  set('about','Practice has no wallet, rewards or live battles. To use your own card here, draw it in Celery and enter its number above. The first eligible Standard request waives one card price. You need a slot or credit. Extra cards, Keeper and gas cost BNB. Accepted draws are random and nonrefundable.',
    '练习免钱包，无奖励，也不影响天梯。想用自己的卡比一局，可在 Celery 抽卡后回到上方输入卡号。符合条件的首次 Standard 抽卡免一张卡价，需额度或额外次数。其余卡、Keeper 和 Gas 仍需 BNB。抽卡结果随机，受理后不退款。',
    'O treino não exige carteira e não dá prêmios nem conta no ranking. Para jogar com sua carta do Celery, digite o número acima. O primeiro pedido Standard elegível isenta o preço de uma carta e usa uma chance ou crédito. Cartas extras, Keeper e gás custam BNB. O sorteio é aleatório. Após a aceitação, não há reembolso.','Latihan tanpa dompet, hadiah, atau peringkat. Untuk memainkan kartu Celery milikmu, masukkan nomornya di atas. Pada permintaan Standard pertama yang memenuhi syarat, harga satu kartu digratiskan. Perlu satu kesempatan atau kredit. Kartu ekstra, Keeper dan gas dibayar dengan BNB. Hasilnya acak. Setelah diterima, dana tidak bisa dikembalikan.')
  set('cost','Preview draw costs without a wallet ↗','免连钱包查看抽卡费用 ↗',
    'Ver custos sem conectar carteira (EN) ↗','Lihat biaya tanpa koneksi dompet (EN) ↗')
  set('chat','JSON','JSON')
  updateChat(language,{rivals,hands,card:shown?.stats})
  set('practice','Move points','挪点挑战',
    'Mover pontos','Pindah poin')
  if($('hold')){
    set('hold','Hold the line','再战一点','Segure a linha','Jaga pertahanan')
    const other=shown&&shown.stats.join('-')===rivals[0].join('-')?rivals[1]:rivals[0]
    $('hold').href='hold.html?lang='+lang()+(shown?boardHash([shown.stats,other]):'')
  }
  set('records','Draw receipts','两笔实付',
    'Recibos (EN)','Bukti biaya (EN)')
  $('records').href='replay.html?lang='+t('en','zh')
  $('practice').href='rematch.html?lang='+lang()+(shown?'#start='+shown.stats.join('-'):'')
  positionActions()
}

function cancelRead(){
  revision++
  $('recent').disabled=$('byNumber').disabled=false
  $('message').textContent=''
}
function replaceQuery(hash=location.hash){
  history.replaceState(null,'','?lang='+lang()+hash)
}
function begin(){
  cancelRead()
  selections=[]
  round=0
  $('number').value=''
  const stats=readShared(location.hash)
  shown=stats?{stats}:null
  $('lookup').open=location.hash==='#lookup'
  draw()
}
$('lang').onchange=()=>{
  cancelRead()
  language=$('lang').value
  replaceQuery()
  draw()
}
$('next').onclick=()=>{
  cancelRead()
  if(shown||selections.length===hands.length){
    replaceQuery('')
    begin()
  }else{
    round++
    draw()
  }
  $('picks').querySelector('button').focus({preventScroll:true})
  $('headline').scrollIntoView({block:'start'})
}
$('copy').onclick=async()=>{
  clearCopy()
  const base='https://celery-web.github.io/leaf-lab/six.html?lang='+lang()
  const copy=shown?t('Can you match my '+versus(shown.stats).points+'/6? ','能追平我的 '+versus(shown.stats).points+'/6 吗？',
    'Consegue igualar meus '+versus(shown.stats).points+'/6? ','Bisa samai skorku '+versus(shown.stats).points+'/6? ')+sharedURL(shown.stats,lang())
    :t('Celery · '+selections.length+'/3 hands · '+total()+' points. Your turn! ','我玩了 '+selections.length+'/3 局，拿了 '+total()+' 分。能追平我吗？',
    'Celery · '+selections.length+'/3 mãos · '+total()+' pontos. Sua vez! ','Celery · '+selections.length+'/3 ronde · '+total()+' poin. Giliranmu! ')+base
  const seq=copyRev
  try{
    await navigator.clipboard.writeText(copy)
    if(seq===copyRev)set('notice','Challenge copied.','挑战已复制。',
    'Desafio copiado.','Tantangan disalin.')
  }catch{
    if(seq!==copyRev)return
    set('notice','Select and copy this challenge.','请手动复制挑战。',
    'Selecione e copie este desafio.','Pilih dan salin tantangan ini.')
    $('manual').hidden=false
    $('manual').value=copy
    $('manual').select()
  }
}
async function loadCard(id){
  cancelRead()
  if(id!==null&&!/^[1-9][0-9]{0,19}$/.test(id)){
    set('message','Enter a positive card number.','请输入有效的卡号。',
    'Use um número de carta positivo, sem zeros à esquerda.','Masukkan nomor kartu positif tanpa nol di depan.')
    return
  }
  const seq=revision
  $('recent').disabled=$('byNumber').disabled=true
  set('message','Reading public stats…','正在读取公开属性…',
    'Lendo atributos públicos…','Membaca statistik publik…')
  try{
    const api=await import('./rematch-card.mjs')
    if(seq!==revision)return
    const card=await (id===null?api.readLatestCard():api.readRival(id))
    if(seq!==revision||!$('lookup').open)return
    cancelRead()
    shown=card
    replaceQuery('')
    $('number').value=''
    $('lookup').open=false
    draw()
    focusResult()
  }catch{
    if(seq!==revision)return
    cancelRead()
    set('message','Could not read this card. Check the number or try later. Your hand is unchanged.','读取失败，请核对卡号或稍后再试。牌组已保留。',
    'Falha na leitura. Confira o número ou tente novamente mais tarde. Sua mão foi mantida.','Kartu tidak terbaca. Cek nomor atau coba lagi nanti. Rondemu tetap sama.')
  }
}
$('lookup').ontoggle=()=>{if(!$('lookup').open)cancelRead()}
$('number').oninput=cancelRead
$('recent').onclick=()=>loadCard(null)
$('read').onsubmit=event=>{
  event.preventDefault()
  if(!$('byNumber').disabled)loadCard($('number').value.trim())
}
window.addEventListener('hashchange',begin)
begin()
