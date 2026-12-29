const app=document.getElementById('app'),KEY='terimce2',SIZE=50;
const GAPS=[1,1,3,7,15]; // days to next review by level; top level repeats twice a month
let S={p:{},days:{},goal:300,skip:true};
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
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const day=(d=new Date())=>Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const norm=s=>s.toLocaleLowerCase('tr').replace(/\(.*?\)/g,'').replace(/[çğıöşüâîû]/g,c=>'cgiosuaiu'['çğıöşüâîû'.indexOf(c)]).replace(/[^a-z0-9]+/g,' ').trim();
const accepts=(w,v)=>w.tr.some(t=>[t,...t.split(/[\/,;]/)].some(x=>norm(x)===v));
const $=id=>document.getElementById(id);
const page=h=>{app.innerHTML=h;scrollTo(0,0)};
const due=()=>Object.keys(S.p).filter(i=>S.p[i].due<=day()&&BY.has(i)).sort((a,b)=>S.p[a].due-S.p[b].due).map(i=>BY.get(i));
const hard=()=>Object.keys(S.p).filter(i=>S.p[i].miss&&S.p[i].lv<4&&BY.has(i)).sort((a,b)=>S.p[b].miss-S.p[a].miss).map(i=>BY.get(i));
const title=name=>`<div class="top"><button class="x" id="back" aria-label="${L('Back','Geri')}">‹</button><h2>${esc(name)}</h2></div>`;
const wireBack=f=>$('back').onclick=f;

function streak(){let d=day(),n=0;if(!S.days[d])d--;while(S.days[d]){n++;d--}return n}

function home(){
  const today=S.days[day()]||0,pct=Math.min(100,today/S.goal*100),D=due().length,H=hard().length;
  const learned=Object.values(S.p).filter(p=>p.lv>=3).length;
  page(`<h1>Terim<span>ce</span></h1><p class="soft">${L('Foreign affairs terms','Dışişleri terimleri')}</p>
  <div class="card hero"><div class="ring" style="background:conic-gradient(var(--sun) ${pct}%,#ffffff40 0)"><b>${today}</b></div>
   <div><h2>${L("Today's goal",'Günlük hedef')}</h2><small>${today>=S.goal?L('Goal reached. Well done.','Hedefe ulaştın. Tebrikler.'):L((S.goal-today)+' correct answers to go',(S.goal-today)+' doğru cevap kaldı')}</small></div></div>
  <div class="stats"><div class="card"><b>${streak()}</b><small>${L('day streak','gün seri')}</small></div><div class="card"><b>${D}</b><small>${L('to review','tekrar')}</small></div><div class="card"><b>${learned}</b><small>${L('learned','öğrenilen')}</small></div></div>
  <button class="btn" id="pk">${L("Choose today's pack",'Bugünün paketini seç')}</button>
  <button class="btn alt" id="rv" ${D?'':'disabled'}>${L('Review','Tekrar et')} (${Math.min(D,S.goal)})</button>
  <div class="two"><button class="btn plain" id="fill">${L('Fill the blank','Boşluk doldur')}</button><button class="btn plain" id="hd" ${H?'':'disabled'}>${L('Hard words','Zor kelimeler')} (${H})</button></div>
  <button class="btn plain" id="pr">${L('Progress and settings','İlerleme ve ayarlar')}</button>`);
  $('pk').onclick=topics;
  $('rv').onclick=()=>start(due().slice(0,S.goal),'review');
  $('hd').onclick=()=>start(hard().slice(0,SIZE),'hard');
  $('fill').onclick=fill;$('pr').onclick=progress;
}

const seenIn=L=>L.filter(w=>S.p[w.id]).length;
function topics(){
  page(title(L('Choose a topic','Konu seç'))+T.map((t,i)=>{const n=seenIn(t.words);return `<button class="opt" data-i="${i}">${esc(nm(t.name))}<small>${t.words.length} ${L('words','kelime')} · ${n} ${L('studied','çalışıldı')}</small><span class="meter"><i style="width:${n/t.words.length*100}%"></i></span></button>`}).join(''));
  wireBack(home);app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>packs(T[b.dataset.i]));
  const x=T.findIndex(t=>t.name==='Military');app.querySelector(`[data-i="${x}"]`).insertAdjacentHTML('beforebegin',`<p class="soft row">${L('Extra: large topics for later','Ek: sonraya bırakılabilecek büyük konular')}</p>`);
}
function packs(t){
  const n=Math.ceil(t.words.length/SIZE);
  page(title(nm(t.name))+`<p class="soft">${L('Pick a pack. Each has up to 50 words.','Bir paket seç. Her pakette en fazla 50 kelime var.')}</p><div class="grid">`+Array.from({length:n},(_,i)=>{const part=t.words.slice(i*SIZE,(i+1)*SIZE),s=seenIn(part);return `<button class="opt ${s===part.length?'ok':''}" data-i="${i}">${L('Pack','Paket')} ${i+1}<small>${s}/${part.length}</small></button>`}).join('')+'</div>');
  wireBack(topics);app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;start(t.words.slice(i*SIZE,(i+1)*SIZE),'pack')});
}

let Q=[],total=0,done=0,right=0;
function start(list,mode){
  // a pack asks only new or due words; once everything is scheduled it becomes free practice
  if(mode==='pack'){const open=list.filter(w=>!S.p[w.id]||S.p[w.id].due<=day());if(open.length)list=open}
  list.forEach(w=>w.retry=false);Q=shuffle(list);total=Q.length;done=right=0;ask()}
const bar=()=>`<div class="bar"><button class="x" id="quit" aria-label="${L('Close','Kapat')}">×</button><div><i style="width:${done/total*100}%"></i></div><small>${done}/${total}</small></div>`;
const head=w=>`${bar()}<div class="card"><span class="tag">${esc(nm(w.g))}</span><div class="word ${w.en.length>30?'long':''}">${esc(w.en)}</div>${w.def?`<p class="soft">${esc(w.def)}</p>`:''}</div>`;

function options(list,isRight,onPick){
  shuffle(list).forEach(o=>{const b=document.createElement('button');b.className='opt';b.textContent=o;b.onclick=()=>onPick(isRight(o),o);$('opts').append(b)});
}
function wrongOnes(w,get,pool){
  const mine=get(w);
  return [...new Set(shuffle(pool).map(get))].filter(x=>x!==mine&&!w.tr.includes(x)).slice(0,3);
}

function ask(){
  if(!Q.length)return end();
  const w=Q[0],typing=S.p[w.id]&&S.p[w.id].lv>0&&w.tr[0].length<=28;
  page(head(w)+(typing
   ?`<form id="f"><input type="text" id="a" placeholder="Türkçesini yaz" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="tr"><button class="btn">${L('Check','Kontrol et')}</button></form><button class="btn plain" id="idk">${L("I don't know",'Bilmiyorum')}</button>`
   :`<div id="opts"></div><button class="btn plain" id="idk">${L("I don't know",'Bilmiyorum')}</button>`));
  $('quit').onclick=home;
  if(typing){
    $('f').onsubmit=e=>{e.preventDefault();const v=norm($('a').value);if(v)answer(w,accepts(w,v),$('a').value,true)};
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

function answer(w,ok,picked,typed){
  const t=day(),before=S.p[w.id]?{...S.p[w.id]}:{lv:0,n:0,miss:0};
  const firstTry=!w.retry;
  const set=good=>{
    // a retry in the same session only clears the card; it stays due tomorrow
    const lv=good?(firstTry?Math.min(4,before.lv+1):before.lv):0;
    // fast first pass: right at first sight means no reviews for 100 days
    const known=good&&S.skip&&before.n===0&&firstTry;
    S.p[w.id]={lv:known?4:lv,due:t+(known?100:GAPS[lv]),n:before.n+1,miss:(before.miss||0)+(good?0:1)};
  };
  // practising a word before it is due never pushes it further away
  if(!(ok&&firstTry&&before.n&&before.due>t))set(ok);
  if(ok)S.days[t]=(S.days[t]||0)+1;save();
  Q.shift();w.retry=!ok;if(ok){done++;right++}else Q.splice(Math.min(4,Q.length),0,w);
  page(head(w)+`<div class="card ${ok?'ok':'no'}" role="status"><b>${ok?L('Correct!','Doğru!'):L('Not quite. It will come back.','Olmadı. Bu kelime tekrar gelecek.')}</b><div class="word ${w.tr[0].length>30?'long':''}">${esc(w.tr.join(' / '))}</div>${!ok&&picked?`<small>${L('Your answer','Senin cevabın')}: ${esc(picked)}</small>`:''}</div>${sentence(w,before.n)}
  <button class="btn" id="next">${L('Continue','Devam')}</button>${!ok&&typed?`<button class="btn plain" id="was">${L('My answer was right','Cevabım doğruydu')}</button>`:''}`);
  $('quit').onclick=home;$('next').onclick=ask;
  if($('was'))$('was').onclick=()=>{const i=Q.indexOf(w);if(i>-1)Q.splice(i,1);w.retry=false;set(true);S.days[t]=(S.days[t]||0)+1;save();done++;right++;ask()};
}

function end(){
  page(`<div class="card hero"><div><h2>${L('Session complete','Çalışma tamamlandı')}</h2><small>${L(right+' words answered correctly',right+' kelime doğru cevaplandı')}</small></div></div><button class="btn" id="h">${L('Back home','Ana sayfa')}</button>`);
  $('h').onclick=home;
}

function fill(){
  const all=W.filter(w=>w.ex),known=all.filter(w=>S.p[w.id]);
  Q=shuffle(known.length>=8?known:all).slice(0,10);total=Q.length;done=right=0;blank();
}
function blank(){
  if(!Q.length)return end();
  const w=Q.shift(),[en,tr]=w.ex[Math.random()*w.ex.length|0],i=en.toLowerCase().indexOf(w.en.toLowerCase());
  page(`${bar()}<div class="card"><span class="tag">${L('Fill the blank','Boşluk doldur')}</span><p class="sent">${esc(en.slice(0,i))}<span class="gap"></span>${esc(en.slice(i+w.en.length))}</p><p class="soft">${esc(tr)}</p></div><div id="opts"></div>`);
  $('quit').onclick=home;
  options([w.en,...wrongOnes(w,x=>x.en,W.filter(x=>x.ex))],o=>o===w.en,(ok,o)=>{
    done++;if(ok)right++;
    app.querySelectorAll('.opt').forEach(b=>{b.disabled=true;if(b.textContent===w.en)b.classList.add('ok');else if(b.textContent===o)b.classList.add('no')});
    app.insertAdjacentHTML('beforeend',`<button class="btn" id="next">${L('Continue','Devam')}</button>`);$('next').onclick=blank;$('next').scrollIntoView({block:'nearest'});
  });
}

function progress(){
  const t=day(),days=Array.from({length:14},(_,i)=>S.days[t-13+i]||0),max=Math.max(S.goal,...days);
  page(title(L('Progress','İlerleme'))+`<div class="card"><b>${L('Correct answers, last 14 days','Son 14 günde doğru cevaplar')}</b><div class="chart">${days.map(v=>`<div><small>${v||''}</small><i style="height:${v/max*100}px"></i></div>`).join('')}</div></div>
  <div class="card"><b>${L('Words learned by topic','Konulara göre öğrenilen kelimeler')}</b>${T.map(x=>{const n=x.words.filter(w=>(S.p[w.id]||{}).lv>=3).length;return n?`<p class="row">${esc(nm(x.name))} <small>${n}/${x.words.length}</small></p><span class="meter"><i style="width:${n/x.words.length*100}%"></i></span>`:''}).join('')||`<p class="soft">${L('A word counts as learned after three correct reviews.','Bir kelime üç doğru tekrardan sonra öğrenilmiş sayılır.')}</p>`}</div>
  <div class="card"><b>${L('Daily goal and review limit','Günlük hedef ve tekrar sınırı')}</b><select id="goal">${[100,200,300,400,500].map(n=>`<option ${n===S.goal?'selected':''}>${n}</option>`).join('')}</select><p class="row">${L('Words you get right the first time','İlk seferde bildiğin kelimeler')}</p><select id="skip"><option value="1" ${S.skip?'selected':''}>${L('Check again after 100 days','100 gün sonra tekrar sor')}</option><option value="0" ${S.skip?'':'selected'}>${L('Review them like other words','Diğer kelimeler gibi tekrar et')}</option></select></div>
  <div class="card"><b>${L('Appearance','Görünüm')}</b><select id="theme"><option value="light">${L('Light','Açık')}</option><option value="dark" ${S.theme==='dark'?'selected':''}>${L('Night mode','Gece modu')}</option></select></div>
  <div class="card"><b>Dil / Language</b><select id="lang"><option value="en" ${S.lang==='tr'?'':'selected'}>English</option><option value="tr" ${S.lang==='tr'?'selected':''}>Türkçe</option></select></div>
  <button class="btn plain" id="exp">${L('Back up progress','İlerlemeyi yedekle')}</button><label class="btn plain file">${L('Restore backup','Yedeği geri yükle')}<input type="file" id="imp" accept=".json,application/json"></label>`);
  wireBack(home);
  $('theme').onchange=e=>{S.theme=e.target.value;save();paint()};
  $('goal').onchange=e=>{S.goal=+e.target.value;save()};
  $('lang').onchange=e=>{S.lang=e.target.value;save();progress()};
  $('skip').onchange=e=>{S.skip=e.target.value==='1';save()};
  $('exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='terimce-backup.json';a.click()};
  $('imp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.p||!d.days)throw 0;S={goal:300,skip:true,...d};save();home()}catch(x){alert(L('That file is not a Terimce backup.','Bu dosya bir Terimce yedeği değil.'))}};
}
paint();home();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
