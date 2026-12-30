const app=document.getElementById('app'),KEY='terimce2',SIZE=50;
const GAPS=[1,1,3,7,15]; // days to next review by level; top level repeats twice a month
let S={p:{},days:{},goal:300,skip:true,basics:true,known:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY))||{})}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const T=TOPICS.map(([name,list])=>({name,words:list.map(([id,en,tr,def,ex])=>({id,en,tr:tr.split('|'),def,ex,g:name}))}));
const W=T.flatMap(t=>t.words),BY=new Map(W.map(w=>[w.id,w]));
// night mode: dark background, same pink and purple accents
const paint=()=>{const d=S.theme==='dark';document.documentElement.classList.toggle('dark',d);document.querySelector('meta[name=theme-color]').content=d?'#1c1b2b':'#fdf3f6'};
// menu language only: terms, meanings and sentences stay as they are
const L=(en,tr)=>S.lang==='tr'?tr:en;
const TR_NAMES={'Starter (with sentences)':'Başlangıç (örnek cümleli)','International Relations':'Uluslararası İlişkiler','International Organisations':'Uluslararası Kuruluşlar','Law of the Sea':'Deniz Hukuku','General Legal':'Genel Hukuk','Criminal Law':'Ceza Hukuku','Migration':'Göç','Law Enforcement & Borders':'Kolluk ve Sınır Yönetimi','Population & Citizenship':'Nüfus ve Vatandaşlık','Judicial Institutions':'Yargı Kurumları','Economy & Finance':'Ekonomi ve Maliye','G-20':'G-20','Environment':'Çevre','Cultural Heritage':'Kültürel Miras','Copyright':'Telif Hakları','Music & Performing Arts':'Müzik ve Sahne Sanatları','Country Names':'Ülke Adları','Capitals':'Başkentler','Military':'Askeri','Public Institutions':'Kamu Kurumları'};
const nm=n=>S.lang==='tr'?TR_NAMES[n]||n:n;
// words the learner never wants to see: marked "I know this", or basic ones while the switch is on
const BASICS=new Set(window.BASIC||[]);
const show=w=>!S.known[w.id]&&!(S.basics&&BASICS.has(w.id));
let undo=null; // last word marked as known
// the same English term can sit in several topics with different Turkish: all of them are correct answers
const SAME=new Map();
W.forEach(w=>{const k=w.en.toLowerCase();SAME.set(k,[...new Set([...(SAME.get(k)||[]),...w.tr])])});
const meanings=w=>SAME.get(w.en.toLowerCase());
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// a new study day starts at 03:00
const day=(d=new Date())=>Math.floor((d.getTime()-d.getTimezoneOffset()*6e4-3*36e5)/864e5);
const later=()=>50+Math.floor(Math.random()*51); // learned words return on a random day 50-100 days later
const solved=id=>{const p=S.p[id];return p?(p.c??(p.lv>0?1:0)):0}; // how many times a word was solved
const fewest=(list,count=w=>solved(w.id))=>shuffle(list).sort((a,b)=>count(a)-count(b));
// military: only the key terms are part of the daily packs, unless switched on
const MK=new Set(window.MILKEY||[]);
const active=w=>w.g!=='Military'||S.mil||MK.has(w.id);
// older saves: spread the 100-day words, and check first-sight guesses soon
if(S.v!==3){
  const t=day();
  Object.values(S.p).forEach(p=>{p.c=p.c??(p.lv>0?1:0);if(p.lv===4&&p.due-t>50){if(p.n===1){p.lv=3;p.chk=1;p.due=t+7}else p.due=t+later()}});
  S.v=3;save();
}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
// accents and Turkish letters do not count: agrément = agrement, şart = sart
const fold=s=>/^[ -~]*$/.test(s)?s.toLowerCase():s.toLocaleLowerCase('tr').replace(/’/g,"'").normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const norm=s=>fold(s).replace(/\(.*?\)/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const accepts=(w,v)=>meanings(w).some(t=>[t,...t.split(/[\/,;]/)].some(x=>norm(x)===v));
const variants=t=>[t,...t.split(/[\/,;|]/)].map(x=>x.replace(/\(.*?\)/g,'').trim()).filter(Boolean);
// letters added, dropped, changed or swapped
function dist(a,b){
  let p2=[],p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])c[j]=Math.min(c[j],p2[j-2]+1)}p2=p;p=c}
  return p[b.length];
}
// a typed answer that is one or two letters off; returns the intended spelling, or nothing
const REAL={en:{set:new Set(),i:0},tr:{set:new Set(),i:0}};
function addReal(dict,n){
  const r=REAL[dict],end=Math.min(W.length,r.i+n);
  for(;r.i<end;r.i++){const w=W[r.i];variants(dict==='en'?w.en:w.tr.join('|')).forEach(x=>r.set.add(norm(x)))}
  return r.i<W.length;
}
function near(typed,targets,dict){
  const v=norm(typed),close=targets.flatMap(variants).find(x=>{const y=norm(x),max=y.length>=8?2:y.length>=4?1:0;return max&&dist(v,y)<=max});
  if(!close)return;
  addReal(dict,W.length); // finishes whatever the background has not done yet
  if(!REAL[dict].set.has(v))return close; // another real term is not a typo
}
// small slices, so no tap ever has to wait
const warm=()=>{if(['en','tr'].some(d=>addReal(d,400)))setTimeout(warm,30)};
// the right spelling with the letters you missed hidden
function hint(typed,right){
  const a=fold(typed.trim()),b=fold(right);let i=0,j=0;
  while(i<b.length&&a[i]===b[i])i++;
  while(j<b.length-i&&j<a.length-i&&a[a.length-1-j]===b[b.length-1-j])j++;
  if(i+j>=b.length)i=Math.max(0,b.length-j-1);
  return right.slice(0,i)+right.slice(i,right.length-j).replace(/\S/g,'•')+right.slice(right.length-j);
}
const spellBox=(text)=>{let n=$('near');if(!n){$('f').insertAdjacentHTML('beforebegin','<div class="card near" id="near" role="status"></div>');n=$('near')}n.innerHTML=text};
const spellHint=(typed,right)=>spellBox(`<b>${L('Almost! Check the spelling.','Neredeyse! Yazımı kontrol et.')}</b><p class="hint">${esc(hint(typed,right))}</p>`);
const $=id=>document.getElementById(id);
// dir: 1 slides in from the right, -1 from the left, 0 redraws in place
let dir=0,goBack=null,origin=null;
const page=(h,back=null)=>{
  app.innerHTML=h;goBack=back;app.style.cssText='';app.className='';
  if(dir){void app.offsetWidth;app.className=dir>0?'in':'from-left';scrollTo(0,0)}
  dir=1;
};
const back=()=>{if(goBack){dir=-1;goBack()}};
const due=(t=day())=>Object.keys(S.p).filter(i=>S.p[i].due<=t&&BY.has(i)&&show(BY.get(i))).sort((a,b)=>S.p[a].due-S.p[b].due).map(i=>BY.get(i));
const hard=()=>Object.keys(S.p).filter(i=>S.p[i].miss&&S.p[i].lv<4&&BY.has(i)&&show(BY.get(i))).sort((a,b)=>S.p[b].miss-S.p[a].miss).map(i=>BY.get(i));
const title=name=>`<div class="top"><button class="x" id="back" aria-label="${L('Back','Geri')}">‹</button><h2>${esc(name)}</h2></div>`;
const wireBack=()=>$('back').onclick=back;

// ---- statistics: every answer is counted as 0 correct, 1 wrong or 2 "I don't know" ----
function initStats(){
  if(S.st)return;
  S.st={t:{},d:{},rec:0};S.unk={};
  Object.entries(S.p).forEach(([id,p])=>{ // answers given before statistics existed
    const w=BY.get(id);if(!w)return;
    const x=S.st.t[w.g]=S.st.t[w.g]||{n:[0,0,0],first:'',last:''};x.n[0]+=p.c||0;x.n[1]+=p.miss||0;
    if(p.miss&&!p.lv)S.unk[id]=1;
    if(p.miss)S.st.old=1;
  });
  save();
}
initStats();
// returns a function that takes this answer back (for "My answer was right")
function record(w,res){
  const d=day(),st=S.st,was=JSON.stringify([st.t[w.g]||null,st.d[d]||null,S.unk[w.id]||0,st.rec]);
  const x=st.t[w.g]=st.t[w.g]||{n:[0,0,0],first:'',last:''};
  x.n[res]++;if(x.first.length<20)x.first+=res;x.last=(x.last+res).slice(-20);
  (st.d[d]=st.d[d]||[0,0,0])[res]++;
  Object.keys(st.d).forEach(k=>{if(+k<d-60)delete st.d[k]});
  if(res)S.unk[w.id]=1;else if(S.unk[w.id]){delete S.unk[w.id];st.rec++}
  return ()=>{
    const [t,dd,u,r]=JSON.parse(was);
    if(t)st.t[w.g]=t;else delete st.t[w.g];
    if(dd)st.d[d]=dd;else delete st.d[d];
    if(u)S.unk[w.id]=1;else delete S.unk[w.id];
    st.rec=r;
  };
}
const add=list=>list.reduce((a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],[0,0,0]);
// whole percentages that always add up to 100
function percents(n){
  const all=n[0]+n[1]+n[2];if(!all)return [0,0,0];
  const raw=n.map(v=>v*100/all),out=raw.map(Math.floor);
  raw.map((v,i)=>[v-out[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,100-out[0]-out[1]-out[2]).forEach(a=>out[a[1]]++);
  return out;
}
const share=text=>Math.round([...text].filter(c=>c==='0').length*100/text.length);
const split=n=>{const [c,w,u]=percents(n);return `<span class="split"><i class="c" style="width:${c}%"></i><i class="w" style="width:${w}%"></i><i class="u" style="width:${u}%"></i></span>
  <p class="legend"><span class="c">${L('Correct','Doğru')} ${c}%</span><span class="w">${L('Wrong','Yanlış')} ${w}%</span><span class="u">${L("Didn't know",'Bilmiyorum')} ${u}%</span></p>`};
const trend=(before,now,a,b)=>`<p class="row">${a} <b>${before}%</b> → ${b} <b>${now}%</b> <span class="delta ${now>before?'up':now<before?'down':''}">${now>before?'▲ +'+(now-before):now<before?'▼ '+(now-before):'＝'}</span></p>`;
function stats(){
  const t=day(),st=S.st,total=add(Object.values(st.t).map(x=>x.n));
  const range=(from,to)=>add(Array.from({length:to-from+1},(_,i)=>st.d[t-to+i]||[0,0,0]));
  const now=range(0,6),before=range(7,13),sum=n=>n[0]+n[1]+n[2];
  const seen={},unk={};
  W.forEach(w=>{if(S.p[w.id])seen[w.g]=(seen[w.g]||0)+1;if(S.unk[w.id]&&show(w))unk[w.g]=(unk[w.g]||0)+1});
  const unknown=Object.values(unk).reduce((a,b)=>a+b,0),words=Object.keys(S.p).filter(i=>BY.has(i)).length;
  const days=Array.from({length:14},(_,i)=>st.d[t-13+i]||null);
  const rows=T.filter(x=>st.t[x.name]||seen[x.name]).sort((a,b)=>sum((st.t[b.name]||{n:[0,0,0]}).n)-sum((st.t[a.name]||{n:[0,0,0]}).n));
  page(title(L('Statistics','İstatistikler'))+(!sum(total)?`<div class="card"><p>${L('Answer a few words and your statistics will appear here.','Birkaç kelime cevapla, istatistiklerin burada görünecek.')}</p></div>`:
  `<div class="stats"><div class="card"><b>${words}</b><small>${L('words tried','denenen kelime')}</small></div><div class="card"><b>${unknown}</b><small>${L("don't know yet",'henüz bilinmiyor')}</small></div><div class="card"><b>${st.rec}</b><small>${L('fixed after a miss','yanlıştan düzeltilen')}</small></div></div>
  <div class="card"><b>${L('All answers','Tüm cevaplar')}</b> <small>(${sum(total)})</small>${split(total)}</div>
  <div class="card"><b>${L('Your improvement','Gelişimin')}</b>${sum(now)&&sum(before)?trend(percents(before)[0],percents(now)[0],L('Week before','Önceki hafta'),L('last 7 days','son 7 gün')):`<p class="soft row">${L('A weekly comparison appears after you have studied in two different weeks.','Haftalık karşılaştırma, iki farklı haftada çalıştıktan sonra görünür.')}</p>`}
   <p class="soft row">${L('Correct answers per day, last 14 days (%)','Son 14 günde günlük doğru cevap oranı (%)')}</p><div class="chart">${days.map(n=>{const c=n?percents(n)[0]:null;return `<div><small>${c??''}</small><i style="height:${c??0}px;${n?'':'visibility:hidden'}"></i></div>`}).join('')}</div></div>
  <h2 class="row">${L('Topic by topic','Konu konu')}</h2>`+rows.map(x=>{const a=st.t[x.name]||{n:[0,0,0],first:'',last:''},m=x.words.length,k=seen[x.name]||0;return `<div class="card topic"><b>${esc(nm(x.name))}</b>
    <p class="soft">${L(`${k} of ${m} words tried`,`${m} kelimenin ${k} tanesi denendi`)} · ${L("don't know",'bilinmeyen')}: <b>${unk[x.name]||0}</b></p><span class="meter"><i style="width:${k/m*100}%"></i></span>
    ${sum(a.n)?split(a.n):''}${sum(a.n)>=40&&a.first.length===20?trend(share(a.first),share(a.last),L('First 20 answers','İlk 20 cevap'),L('latest 20','son 20')):''}</div>`}).join('')+
  (st.old?`<p class="soft row">${L('For answers given before this screen was added, "I didn\'t know" is counted as wrong.','Bu ekran eklenmeden önceki cevaplarda "Bilmiyorum" yanlış sayıldı.')}</p>`:'')),home);
  wireBack();
}

function streak(){let d=day(),n=0;if(!S.days[d])d--;while(S.days[d]){n++;d--}return n}

function home(){
  const today=S.days[day()]||0,pct=Math.min(100,today/S.goal*100),D=due().length,H=hard().length;
  const learned=Object.values(S.p).filter(p=>p.lv>=3&&!p.chk).length;
  page(`<button class="statbtn" id="st">📊 ${L('Stats','İstatistik')}</button><h1>Terim<span>ce</span></h1><p class="soft">${L('Foreign affairs terms','Dışişleri terimleri')}</p>
  <div class="card hero"><div class="ring" style="background:conic-gradient(var(--sun) ${pct}%,#ffffff40 0)"><b>${today}</b></div>
   <div><h2>${L("Today's goal",'Günlük hedef')}</h2><small>${today>=S.goal?L('Goal reached. Well done.','Hedefe ulaştın. Tebrikler.'):L((S.goal-today)+' correct answers to go',(S.goal-today)+' doğru cevap kaldı')}</small></div></div>
  <div class="stats"><div class="card"><b>${streak()}</b><small>${L('day streak','gün seri')}</small></div><div class="card"><b>${D}</b><small>${L('to review','tekrar')}</small></div><div class="card"><b>${learned}</b><small>${L('learned','öğrenilen')}</small></div></div>
  ${S.ses?`<button class="btn" id="res">${L('Continue session','Çalışmaya devam et')} (${S.ses.done}/${S.ses.total})</button>`:''}
  <button class="btn ${S.ses?'plain':''}" id="pk">${L("Today's packs",'Bugünün paketleri')}</button>
  <button class="btn alt" id="rv" ${D?'':'disabled'}>${L('Review','Tekrar et')} (${Math.min(D,S.goal)})</button>
  <div class="two"><button class="btn plain" id="fill">${L('Fill the blank','Boşluk doldur')}</button><button class="btn plain" id="hd" ${H?'':'disabled'}>${L('Hard words','Zor kelimeler')} (${H})</button></div>
  <button class="btn plain" id="pr">${L('Progress and settings','İlerleme ve ayarlar')}</button>`);
  if(S.ses)$('res').onclick=resume;
  $('pk').onclick=daily;
  $('rv').onclick=()=>{origin=home;start(due().slice(0,S.goal),'review')};
  $('hd').onclick=()=>{origin=home;start(hard().slice(0,SIZE),'hard')};
  $('st').onclick=stats;$('fill').onclick=fill;$('pr').onclick=progress;
}

const seenIn=L=>L.filter(w=>solved(w.id)).length;
// today's packs: unsolved words only, one topic per pack, topics rotate every day
const CORE=['International Relations','General Legal','International Organisations','Law of the Sea','Criminal Law','Migration','Environment','Economy & Finance','Law Enforcement & Borders','Population & Citizenship','Judicial Institutions'];
const SIDE=['Public Institutions','Cultural Heritage','G-20','Military','Country Names','Capitals','Music & Performing Arts','Copyright'];
function makePacks(n,used){
  const pool=name=>{const t=T.find(x=>x.name===name)||{words:[]};
    const open=t.words.filter(w=>show(w)&&active(w)&&!solved(w.id)&&!used.has(w.id));
    return {t:name,open:[...open.filter(w=>S.p[w.id]),...open.filter(w=>!S.p[w.id])]}}; // tried but unsolved first
  const starter=T[0].words.filter(w=>show(w)&&!solved(w.id)&&!used.has(w.id)),out=[];
  if(starter.length)out.push({t:T[0].name,ids:starter.slice(0,SIZE).map(w=>w.id)});
  // mostly exam topics, one side topic a day; topics rotate, and either group fills in when the other runs out
  const core=CORE.map(pool),side=SIDE.map(pool),at={core:day()*4,side:day()};
  const take=(list,key)=>{for(let k=0;k<list.length;k++){const p=list[at[key]++%list.length];if(p.open.length){out.push({t:p.t,ids:p.open.splice(0,SIZE).map(w=>w.id)});return true}}return false};
  let sided=false;
  while(out.length<n){
    if(!sided&&out.length===n-1){sided=true;if(take(side,'side'))continue}
    if(!take(core,'core')&&!take(side,'side'))break;
  }
  return out;
}
function daily(){
  const n=Math.max(2,Math.round(S.goal/SIZE));
  if(!S.daily||S.daily.d!==day()){S.daily={d:day(),packs:makePacks(n,new Set())};save()}
  const P=S.daily.packs.map(p=>({...p,words:p.ids.map(i=>BY.get(i)).filter(w=>w&&show(w))}));
  const all=P.every(p=>p.words.every(w=>solved(w.id)));
  page(title(L("Today's packs",'Bugünün paketleri'))+`<p class="soft">${L('New packs every night at 03:00.','Paketler her gece 03.00’te yenilenir.')}</p>`+P.map((p,i)=>{const k=seenIn(p.words),m=p.words.length;return `<button class="opt ${k===m?'ok':''}" data-i="${i}">${k===m?'✓ ':''}${esc(nm(p.t))}<small>${k} ${L('solved','çözüldü')} · ${m-k} ${L('unsolved','çözülmedi')}</small><span class="meter"><i style="width:${k/(m||1)*100}%"></i></span></button>`}).join('')+
  (all?`<button class="btn" id="more">${L('More packs','Daha fazla paket')}</button>`:'')+`<button class="btn plain" id="all">${L('Browse all topics','Tüm konulara bak')}</button>`,home);
  wireBack();
  app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const p=P[b.dataset.i],open=p.words.filter(w=>!solved(w.id));origin=daily;start(open.length?open:p.words,'today')});
  $('all').onclick=topics;
  if(all)$('more').onclick=()=>{S.daily.packs.push(...makePacks(n,new Set(S.daily.packs.flatMap(p=>p.ids))));save();dir=0;daily()};
}
function topics(){
  page(title(L('Choose a topic','Konu seç'))+T.map((t,i)=>{const open=t.words.filter(show),n=seenIn(open);return `<button class="opt" data-i="${i}">${esc(nm(t.name))}<small>${open.length} ${L('words','kelime')} · ${n} ${L('studied','çalışıldı')}</small><span class="meter"><i style="width:${n/(open.length||1)*100}%"></i></span></button>`}).join(''),daily);
  wireBack();app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>packs(T[b.dataset.i]));
  const x=T.findIndex(t=>t.name==='Military');app.querySelector(`[data-i="${x}"]`).insertAdjacentHTML('beforebegin',`<p class="soft row">${L('Extra: large topics for later','Ek: sonraya bırakılabilecek büyük konular')}</p>`);
}
function packs(t){
  const words=t.name==='Military'?[...t.words.filter(w=>MK.has(w.id)),...t.words.filter(w=>!MK.has(w.id))]:t.words;
  const n=Math.ceil(words.length/SIZE);
  page(title(nm(t.name))+`<p class="soft">${L('Pick a pack. Each has up to 50 words.','Bir paket seç. Her pakette en fazla 50 kelime var.')}</p><div class="grid">`+Array.from({length:n},(_,i)=>{const all=words.slice(i*SIZE,(i+1)*SIZE),part=all.filter(show),s=seenIn(part);return `<button class="opt ${s===part.length?'ok':''}" data-i="${i}" ${part.length?'':'disabled'}>${L('Pack','Paket')} ${i+1}<small>${s}/${part.length}${all.some(w=>w.ex)?' · '+L('sentences','cümleli'):''}</small></button>`}).join('')+'</div>',topics);
  wireBack();app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;origin=()=>packs(t);start(words.slice(i*SIZE,(i+1)*SIZE).filter(show),'pack')});
}

let Q=[],total=0,done=0,right=0;
function start(list,mode){
  undo=null;
  // a pack asks only new or due words; once everything is scheduled it becomes free practice
  if(mode==='pack'){const open=list.filter(w=>!S.p[w.id]||S.p[w.id].due<=day());if(open.length)list=open}
  list.forEach(w=>w.retry=false);Q=fewest(list);total=Q.length;done=right=0;keep();ask()}
// the running session is stored so that leaving or closing the app does not lose it
function keep(){
  if(Q.length)S.ses={ids:Q.map(w=>w.id),retry:Q.filter(w=>w.retry).map(w=>w.id),total,done,right};else delete S.ses;
  save();
}
function resume(){
  const o=S.ses;undo=null;Q=o.ids.map(i=>BY.get(i)).filter(w=>w&&show(w));Q.forEach(w=>w.retry=o.retry.includes(w.id));
  total=o.total-(o.ids.length-Q.length);done=o.done;right=o.right;origin=home;ask();
}
const bar=()=>`<div class="bar"><button class="x" id="quit" aria-label="${L('Close','Kapat')}">×</button><div><i style="width:${done/total*100}%;--from:${Math.max(0,done-1)/total*100}%"></i></div><small>${done}/${total}</small></div>`;
const head=w=>`${bar()}<div class="card"><span class="tag">${esc(nm(w.g))}</span> <span class="tag count">${solved(w.id)?L(`solved ${solved(w.id)}×`,`${solved(w.id)} kez çözüldü`):L('new','yeni')}</span><div class="word ${w.en.length>30?'long':''}">${esc(w.en)}</div><button class="say" data-say="${esc(w.en)}" aria-label="${L('Listen','Dinle')}">🔊</button>${w.def?`<p class="soft">${esc(w.def)}</p>`:''}</div>`;

function options(list,isRight,onPick){
  shuffle(list).forEach(o=>{const b=document.createElement('button');b.className='opt';b.textContent=o;b.onclick=()=>onPick(isRight(o),o);$('opts').append(b)});
}
// wrong choices should look like the right one (length, shared words), so it cannot be guessed by shape
function wrongOnes(w,get,pool){
  const mine=get(w),not=new Set([mine,...meanings(w)]),words=x=>x.split(/\s+/),m=words(mine);
  const score=x=>{const y=words(x);return Math.abs(y.length-m.length)*3+Math.abs(x.length-mine.length)/6-(y.some(t=>t.length>3&&m.includes(t))?2:0)+Math.random()*2};
  const list=[...new Set(shuffle(pool).slice(0,400).map(get))].filter(x=>!not.has(x));
  return list.map(x=>[score(x),x]).sort((a,b)=>a[0]-b[0]).slice(0,3).map(a=>a[1]);
}
const knowBtn=(label=L('I know this, never ask again','Biliyorum, bir daha sorma'))=>`<button class="btn plain" id="know">${label}</button>`;
function markKnown(w){
  const i=Q.indexOf(w),counted=i<0; // not in the queue: it was just answered correctly
  if(i>-1){Q.splice(i,1);total--}
  S.known[w.id]=1;undo={w,counted};keep();dir=1;ask();
}
function unmark(){
  const {w,counted}=undo;undo=null;delete S.known[w.id];
  if(!counted){w.retry=false;Q.unshift(w);total++}
  keep();dir=0;ask();
}
function ask(){
  if(!Q.length){keep();return end()}
  const w=Q[0],typing=S.p[w.id]&&S.p[w.id].lv>0&&w.tr[0].length<=28;
  let tries=0;
  page(head(w)+(typing
   ?`<form id="f"><input type="text" id="a" placeholder="${L('Type it in Turkish','Türkçesini yaz')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="tr"><button class="btn">${L('Check','Kontrol et')}</button></form>`
   :`<div id="opts"></div>`)+`<div class="two"><button class="btn plain" id="idk">${L("I don't know",'Bilmiyorum')}</button>${knowBtn(L('Never ask again','Bir daha sorma'))}</div>`+(undo?`<button class="btn plain" id="undo">${L('Undo','Geri al')}: ${esc(undo.w.en)}</button>`:''),origin);
  $('quit').onclick=back;$('know').onclick=()=>markKnown(w);
  if(undo)$('undo').onclick=unmark;
  if(typing){
    $('f').onsubmit=e=>{
      e.preventDefault();const raw=$('a').value,v=norm(raw);if(!v)return;
      if(accepts(w,v))return answer(w,true,raw,true);
      const close=near(raw,meanings(w),'tr');
      if(close&&!tries++){spellHint(raw,close);$('a').focus();return}
      answer(w,false,raw,true,close);
    };
    $('idk').onclick=()=>answer(w,false);$('a').focus();
  }else{
    const pool=T.find(t=>t.name===w.g).words;
    $('idk').onclick=()=>answer(w,false);
    options([w.tr[0],...wrongOnes(w,x=>x.tr[0],pool.length>3?pool:W)],o=>o===w.tr[0],(ok,o)=>answer(w,ok,o));
  }
}

function sentence(w,n){
  if(!w.ex)return '';
  const [en,tr]=w.ex[n%w.ex.length],i=en.toLowerCase().indexOf(w.en.toLowerCase());
  return `<div class="card"><b>${L('In a sentence','Örnek cümle')}</b><div class="ex"><p>${esc(en.slice(0,i))}<mark>${esc(en.slice(i,i+w.en.length))}</mark>${esc(en.slice(i+w.en.length))}</p><p class="soft">${esc(tr)}</p></div></div>`;
}

function answer(w,ok,picked,typed,close){
  undo=null;
  const t=day(),before=S.p[w.id]?{...S.p[w.id],c:solved(w.id)}:{lv:0,n:0,miss:0,c:0};
  const firstTry=!w.retry;
  const set=good=>{
    let lv=0,due=t+1,chk=0;
    if(good){
      if(S.skip&&before.n===0&&firstTry){lv=3;chk=1;due=t+7} // may be a lucky guess: confirm by typing in a week
      else{lv=before.chk&&firstTry?4:firstTry?Math.min(4,before.lv+1):before.lv;due=t+(lv===4?later():GAPS[lv])}
    }
    S.p[w.id]={lv,due,chk,n:before.n+1,c:before.c+(good?1:0),miss:(before.miss||0)+(good?0:1)};
  };
  if(close){ // right word, wrong spelling: solved, but it does not move up or down
    const lv=Math.max(1,before.lv);
    S.p[w.id]={...before,lv,n:before.n+1,c:before.c+1,due:before.due>t?before.due:t+GAPS[lv]};
  }
  // practising a word before it is due never pushes it further away
  else if(ok&&firstTry&&before.n&&before.due>t)S.p[w.id]={...before,c:before.c+1};
  else set(ok);
  const pass=ok||!!close;
  if(pass)S.days[t]=(S.days[t]||0)+1;
  const takeBack=record(w,pass?0:picked===undefined?2:1);
  Q.shift();w.retry=!pass;if(pass){done++;right++}else Q.splice(Math.min(4,Q.length),0,w);
  keep();dir=0;
  page(head(w)+`<div class="card pop ${ok?'ok':close?'near':'no'}" role="status"><b>${ok?L('Correct!','Doğru!'):close?L('Right word, but misspelled.','Doğru kelime, ama yazımı hatalı.'):L('Not quite. It will come back.','Olmadı. Bu kelime tekrar gelecek.')}</b><div class="word ${w.tr[0].length>30?'long':''}">${esc(w.tr.join(' / '))}</div>${meanings(w).length>w.tr.length?`<p class="soft">${L('Also','Ayrıca')}: ${esc(meanings(w).filter(x=>!w.tr.includes(x)).join(' / '))}</p>`:''}${!ok&&picked?`<small>${L('Your answer','Senin cevabın')}: ${esc(picked)}</small>`:''}</div>${sentence(w,before.n)}
  <button class="btn" id="next">${L('Continue','Devam')}</button>${!ok&&!close&&typed?`<button class="btn plain" id="was">${L('My answer was right','Cevabım doğruydu')}</button>`:''}${knowBtn()}`,origin);
  $('know').onclick=()=>markKnown(w);
  $('quit').onclick=back;$('next').onclick=ask;
  if($('was'))$('was').onclick=()=>{const i=Q.indexOf(w);if(i>-1)Q.splice(i,1);w.retry=false;set(true);takeBack();record(w,0);S.days[t]=(S.days[t]||0)+1;save();done++;right++;keep();ask()};
}

function end(){
  page(`<div class="card hero"><div><h2>${L('Session complete','Çalışma tamamlandı')}</h2><small>${L(right+' words answered correctly',right+' kelime doğru cevaplandı')}</small></div></div><button class="btn" id="h">${L('Back home','Ana sayfa')}</button>${undo?`<button class="btn plain" id="undo">${L('Undo','Geri al')}: ${esc(undo.w.en)}</button>`:''}`,home);
  if(undo)$('undo').onclick=unmark;
  $('h').onclick=back;
}

const filled=w=>(S.f||{})[w.id]||0;
function fill(){
  const all=W.filter(w=>w.ex&&show(w));if(!all.length)return;
  const known=all.filter(w=>S.p[w.id]);
  Q=fewest(known.length>=8?known:all,filled).slice(0,10);total=Q.length;done=right=0;origin=home;blank();
}
function blank(){
  if(!Q.length)return end();
  const w=Q.shift(),[en,tr]=w.ex[Math.random()*w.ex.length|0],i=en.toLowerCase().indexOf(w.en.toLowerCase());
  const word=en.slice(i,i+w.en.length),rest=en.slice(i+w.en.length),end_=(rest.match(/^(es|s)(?![a-z])/i)||[''])[0];
  const letters=word.replace(/[^\p{L}]/gu,'').length;
  page(`${bar()}<div class="card"><span class="tag">${L('Fill the blank','Boşluk doldur')}</span><p class="sent">${esc(en.slice(0,i))}<span class="gap"></span>${esc(rest)}</p><p class="soft">${esc(tr)}</p><p class="row">${L('Starts with','İlk harf')} <b>${esc(word[0])}</b> · ${letters} ${L('letters','harf')}${word.includes(' ')?' · '+word.split(' ').length+' '+L('words','kelime'):''}</p></div>
  <form id="f"><input type="text" id="a" placeholder="${L('Type the English term','İngilizce terimi yaz')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="en"><button class="btn">${L('Check','Kontrol et')}</button></form>
  <div id="opts"></div><div class="two" id="help"><button class="btn plain" id="ch">${L('Show choices','Şıkları göster')}</button><button class="btn plain" id="idk">${L("I don't know",'Bilmiyorum')}</button></div>`,origin);
  $('quit').onclick=back;
  let tries=0;
  // result: 'ok', 'near' or 'no'
  const finish=(result,picked)=>{
    done++;if(result!=='no'){right++;(S.f=S.f||{})[w.id]=filled(w)+1}
    record(w,result!=='no'?0:picked===undefined?2:1);save();
    $('f').remove();$('help').remove();if($('near'))$('near').remove();app.querySelectorAll('.opt').forEach(b=>{b.disabled=true;if(b.textContent===w.en)b.classList.add('ok');else if(b.textContent===picked)b.classList.add('no')});
    const g=app.querySelector('.gap');g.outerHTML=`<mark>${esc(word)}</mark>`;
    app.insertAdjacentHTML('beforeend',`<div class="card pop ${result}" role="status"><b>${result==='ok'?L('Correct!','Doğru!'):result==='near'?L('Right word, but misspelled.','Doğru kelime, ama yazımı hatalı.'):L('Not quite.','Olmadı.')}</b><div class="word long">${esc(word+end_)}</div><p class="soft">${esc(w.tr.join(' / '))}</p></div><button class="btn" id="next">${L('Continue','Devam')}</button>`);
    $('next').onclick=blank;$('next').scrollIntoView({block:'nearest'});
  };
  $('f').onsubmit=e=>{
    e.preventDefault();const raw=$('a').value,v=norm(raw);if(!v)return;
    if([w.en,word,word+end_].some(x=>norm(x)===v))return finish('ok');
    const close=near(raw,[word,word+end_],'en');
    if(close&&!tries++){spellHint(raw,close);$('a').focus();return}
    finish(close?'near':'no');
  };
  $('idk').onclick=()=>finish('no');
  $('ch').onclick=()=>{$('f').hidden=true;$('ch').disabled=true;options([w.en,...wrongOnes(w,x=>x.en,W.filter(x=>x.ex))],o=>o===w.en,(ok,o)=>finish(ok?'ok':'no',o))};
  $('a').focus();
}

function progress(){
  const t=day(),days=Array.from({length:14},(_,i)=>S.days[t-13+i]||0),max=Math.max(S.goal,...days);
  page(title(L('Progress','İlerleme'))+`<div class="card"><b>${L('Correct answers, last 14 days','Son 14 günde doğru cevaplar')}</b><div class="chart">${days.map(v=>`<div><small>${v||''}</small><i style="height:${v/max*100}px"></i></div>`).join('')}</div></div>
  <div class="card"><b>${L('Words learned by topic','Konulara göre öğrenilen kelimeler')}</b>${T.map(x=>{const n=x.words.filter(w=>{const p=S.p[w.id];return p&&p.lv>=3&&!p.chk}).length;return n?`<p class="row">${esc(nm(x.name))} <small>${n}/${x.words.length}</small></p><span class="meter"><i style="width:${n/x.words.length*100}%"></i></span>`:''}).join('')||`<p class="soft">${L('A word counts as learned after three correct reviews.','Bir kelime üç doğru tekrardan sonra öğrenilmiş sayılır.')}</p>`}</div>
  <div class="card"><b>${L('Daily goal and review limit','Günlük hedef ve tekrar sınırı')}</b><select id="goal">${[100,200,300,400,500].map(n=>`<option ${n===S.goal?'selected':''}>${n}</option>`).join('')}</select><p class="row">${L('Words you get right the first time','İlk seferde bildiğin kelimeler')}</p><select id="skip"><option value="1" ${S.skip?'selected':''}>${L('Confirm after 7 days, then every 50-100 days','7 gün sonra doğrula, sonra 50-100 günde bir')}</option><option value="0" ${S.skip?'':'selected'}>${L('Review them like other words','Diğer kelimeler gibi tekrar et')}</option></select></div>
  <div class="card"><b>${L('Basic words','Basit kelimeler')}</b><select id="basics"><option value="1">${L('Skip them','Atla')} (${BASICS.size})</option><option value="0" ${S.basics?'':'selected'}>${L('Ask them too','Onları da sor')}</option></select><p class="soft row">${L('Terms that look the same in Turkish, and obvious place names.','Türkçesiyle neredeyse aynı yazılan terimler ve bariz yer adları.')}</p>
   <p class="row">${L('Marked "I know this"','"Biliyorum" dediklerin')}: <b>${Object.keys(S.known).length}</b></p>${Object.keys(S.known).length?`<button class="btn plain" id="unknow">${L('Ask them again','Tekrar sor')}</button>`:''}</div>
  <div class="card"><b>${L('Military terms in daily packs','Günlük paketlerde askeri terimler')}</b><select id="mil"><option value="0">${L('Key terms only','Sadece temel terimler')} (${MK.size})</option><option value="1" ${S.mil?'selected':''}>${L('All of them','Hepsi')}</option></select></div>
  <div class="card"><b>${L('Appearance','Görünüm')}</b><select id="theme"><option value="light">${L('Light','Açık')}</option><option value="dark" ${S.theme==='dark'?'selected':''}>${L('Night mode','Gece modu')}</option></select></div>
  <div class="card"><b>Dil / Language</b><select id="lang"><option value="en" ${S.lang==='tr'?'':'selected'}>English</option><option value="tr" ${S.lang==='tr'?'selected':''}>Türkçe</option></select></div>
  <button class="btn plain" id="exp">${L('Back up progress','İlerlemeyi yedekle')}</button><label class="btn plain file">${L('Restore backup','Yedeği geri yükle')}<input type="file" id="imp" accept=".json,application/json"></label>`,home);
  wireBack();
  $('basics').onchange=e=>{S.basics=e.target.value==='1';save()};
  if($('unknow'))$('unknow').onclick=()=>{if(confirm(L('Ask all the words you marked as known again?','Bildiğini işaretlediğin tüm kelimeler tekrar sorulsun mu?'))){S.known={};save();dir=0;progress()}};
  $('mil').onchange=e=>{S.mil=e.target.value==='1';delete S.daily;save()};
  $('theme').onchange=e=>{S.theme=e.target.value;save();paint()};
  $('goal').onchange=e=>{S.goal=+e.target.value;delete S.daily;save()};
  $('lang').onchange=e=>{S.lang=e.target.value;save();dir=0;progress()};
  $('skip').onchange=e=>{S.skip=e.target.value==='1';save()};
  $('exp').onclick=async()=>{
    const f=new File([JSON.stringify(S)],'terimce-backup.json',{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();
  };
  $('imp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.p||!d.days)throw 0;S={goal:300,skip:true,basics:true,known:{},...d};S.v=S.v||0;save();location.reload()}catch(x){alert(L('That file is not a Terimce backup.','Bu dosya bir Terimce yedeği değil.'))}};
}

// iPhone Home Screen apps are fussy about speech: choose the voice ourselves, keep a reference to the
// utterance, and cancel only when something is really playing
let utter=null;
// what the voice is given: no bracketed notes, "or" for slashes, and headings in capitals read as words
function spoken(t){
  let x=t.replace(/\([^()]*\)/g,' ').replace(/[()]/g,' ').replace(/\s*\/\s*/g,' or ').replace(/\s+/g,' ').replace(/ ,/g,',').trim()||t;
  if(/^[^a-z0-9]{6,}$/.test(x))x=x.replace(/İ/g,'I').toLowerCase();
  return x;
}
if(window.speechSynthesis)speechSynthesis.getVoices(); // the list loads lazily
function speak(text,button){
  const sy=window.speechSynthesis;
  const fail=()=>{if(button.isConnected&&!$('mute'))button.closest('.card').insertAdjacentHTML('beforeend',`<p class="soft row" id="mute">${L('The sound did not start. Close the app fully and open it again.','Ses başlamadı. Uygulamayı tamamen kapatıp yeniden aç.')}</p>`)};
  if(!sy)return fail();
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){} // play even in silent mode where supported
  if(sy.speaking||sy.pending)sy.cancel();
  sy.resume();
  const u=utter=new SpeechSynthesisUtterance(spoken(text)),vs=sy.getVoices().filter(v=>/^en[-_]/i.test(v.lang));
  const v=vs.find(v=>/^(Daniel|Samantha|Karen|Moira)/.test(v.name))||vs.find(v=>v.localService&&/GB|US/.test(v.lang));
  u.lang='en-US';if(v){u.voice=v;u.lang=v.lang}
  u.rate=.9;
  let started=false;u.onstart=()=>started=true;
  sy.speak(u);
  setTimeout(()=>{if(!started&&utter===u)fail()},2500);
}
app.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b)speak(b.dataset.say,b)});

// swipe right goes back; swipe left presses Continue. The screen follows the finger.
let sw=null;
addEventListener('touchstart',e=>{sw=e.touches.length===1&&!e.target.closest('input,select')?{x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now(),dx:0,on:false}:null},{passive:true});
addEventListener('touchmove',e=>{
  if(!sw)return;
  const dx=e.touches[0].clientX-sw.x,dy=e.touches[0].clientY-sw.y;
  if(!sw.on){
    if(Math.abs(dx)<12&&Math.abs(dy)<12)return;
    if(Math.abs(dx)<Math.abs(dy)*1.5||!(dx>0?goBack:$('next'))){sw=null;return}
    sw.on=true;app.className='';
  }
  e.preventDefault();sw.dx=dx>0?(goBack?dx:0):($('next')?dx:0);
  app.style.transition='none';app.style.transform=`translateX(${sw.dx}px)`;app.style.opacity=1-Math.min(.5,Math.abs(sw.dx)/600);
},{passive:false});
const drop=cancel=>{
  const s=sw;sw=null;if(!s||!s.on)return;
  const far=!cancel&&(Math.abs(s.dx)>90||(Math.abs(s.dx)>40&&Date.now()-s.t<250));
  app.style.transition='transform .18s ease-out,opacity .18s';
  if(!far){app.style.transform='';app.style.opacity='';return}
  app.style.transform=`translateX(${s.dx>0?100:-100}%)`;app.style.opacity=0;
  const scr=goBack,next=$('next');
  setTimeout(()=>{if(goBack!==scr||$('next')!==next)return;s.dx>0?back():next.click()},170);
};
addEventListener('touchend',()=>drop(false));addEventListener('touchcancel',()=>drop(true));
paint();home();
// a quote a day greets you when the app opens: 5 seconds, or tap to go straight on
let quoteDay=null;
function welcome(pick){
  if(!window.QUOTES||$('splash'))return;
  quoteDay=day();
  const [en,tr,name,we,wt,src]=QUOTES[pick??quoteDay*37%QUOTES.length],first=S.lang==='tr';
  const line=(text,lang)=>`<p class="hand" lang="${lang}">“${esc(text)}”</p>`;
  const el=document.createElement('div');el.id='splash';el.setAttribute('role','dialog');
  el.innerHTML=`<div class="splashbox">${first?line(tr,'tr'):line(en,'en')}<span class="rule"></span>${first?line(en,'en'):line(tr,'tr')}
   <p class="who"><b>${esc(name)}</b><small>${esc(we)} · ${esc(wt)}</small><small class="src">${esc(src)}</small></p></div>
   <div class="wait"><i></i></div><small class="tap">${L('Tap to continue · hold to read','Geçmek için dokun · okumak için basılı tut')}</small>`;
  document.body.appendChild(el);app.inert=true;
  let gone=false;
  const go=()=>{
    if(gone)return;gone=true;clearTimeout(timer);el.classList.remove('held');el.classList.add('out');app.inert=false;
    if(!goBack&&$('pk'))app.className='in';
    setTimeout(()=>el.remove(),450);
  };
  // a finger on the screen stops the countdown; it carries on from the same point when lifted
  let left=5000,from=Date.now(),timer=setTimeout(go,left),held=false,downAt=0;
  const fingers=new Set();
  el.addEventListener('pointerdown',e=>{
    if(!fingers.size){downAt=Date.now();held=false;clearTimeout(timer);left-=downAt-from;el.classList.add('held')}
    fingers.add(e.pointerId);
  });
  const lift=e=>{
    if(!fingers.delete(e.pointerId)||fingers.size||gone)return;
    held=Date.now()-downAt>=300||e.type==='pointercancel';
    from=Date.now();timer=setTimeout(go,Math.max(0,left));el.classList.remove('held');
  };
  el.addEventListener('pointerup',lift);el.addEventListener('pointercancel',lift);
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('click',e=>{e.stopPropagation();if(!held)go()}); // only a short tap skips
}
welcome();
// iPhone often keeps the app asleep for days: greet again when a new day has started
addEventListener('visibilitychange',()=>{if(!document.hidden&&quoteDay!==null&&quoteDay!==day())welcome()});
// example sentences arrive just after the first screen, so the app opens quickly
const loadEx=(files=['sentences.js','sentences2.js'])=>{const s=document.createElement('script');s.src=files[0];
  s.onload=()=>{if(files.length>1)return loadEx(files.slice(1));for(const id in window.EX){const w=BY.get(id);if(w)w.ex=window.EX[id]}setTimeout(warm,500)};
  s.onerror=()=>{s.remove();setTimeout(()=>loadEx(files),3000)};document.body.appendChild(s)};
loadEx();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
