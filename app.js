'use strict';
/* =========================================================
   Наряд — складання графіка нарядів
   Дані: S = {people, types, conf, set, days}
   ========================================================= */

/* ---------- довідники ---------- */
const $=id=>document.getElementById(id);
const MN=['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','Серпень','Вересень','Жовтень','Листопад','Грудень'];
const MG=['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const WD=['нд','пн','вт','ср','чт','пт','сб'];
const WDL=['неділя','понеділок','вівторок','середа','четвер','пʼятниця','субота'];
const WORDER=[1,2,3,4,5,6,0];
const CATS=['ch','f','m'];
const KN={ch:'Чергові',f:'Дівчата',m:'Хлопці'};
const K1={ch:'Черговий',f:'Дівчина',m:'Хлопець'};
const RN={sol:'Солдат',msg:'Мол. сержант',sgt:'Сержант',ssg:'Ст. сержант',gsg:'Гол. сержант'};
const RS={sol:'солд.',msg:'мол. с-нт',sgt:'с-нт',ssg:'ст. с-нт',gsg:'гол. с-нт'};
const ALLWD=[0,1,2,3,4,5,6];
const DEF_TYPES=()=>[
 {id:'ch',name:'Черговий курсу',short:'ЧК',slots:1,cats:['ch'],comp:'',same:false,cnt:true,wd:ALLWD.slice(),o:0},
 {id:'dk',name:'Днювальні',short:'ДК',slots:3,cats:['f','m'],comp:'fmm',same:true,cnt:true,wd:ALLWD.slice(),o:1}];
const LS='nar1',LS_THEME='nar_theme',LS_ME='nar_me';

/* ---------- утиліти ---------- */
const grp=p=>p.r==='sol'?0:1;
const SEX=['m','f'];
/* чи допущена людина до виду наряду (список — у картці людини) */
const gOff=(T,g)=>Array.isArray(T.noG)&&T.noG.includes(g||'');
/* група не заступає в наряд T у день d (правила з вкладки «Графік»; ЧК2/ДК2 — як ЧК/ДК) */
const gNo=(p,T,d)=>{const L=S.set.goff;if(!L||!L.length||!p)return false;const g=p.g||'',ids=[T.id,baseT(T).id];
 return L.some(r=>r.g===g&&(!r.t||ids.includes(r.t))&&(!r.a||d>=r.a)&&(!r.b||d<=r.b))};
/* ЧК2, ДК2 … не мають своїх допусків: хто може — як у ЧК / ДК */
/* основні ЧК/ДК — перші у списку; решта (додаткова чергова служба) бере допуски з них. Пара ДК↔ЧК — за полем D.pair (id ЧК), а не за назвою */
const baseT=T=>{if(!T)return T;const L=isCH(T)?S.types.filter(isCH):isDK(T)?S.types.filter(isDK):null;return L&&L[0]?L[0]:T};
const dkOf=C=>S.types.find(t=>isDK(t)&&t.pair===C.id);
/* назва чергової служби — з назви ЧК: «Черговий курсу(1 поверх)» → «Чергова служба (1 поверх)» */
const csN=C=>{const m=String(C.name||'').replace(/^\s*черговий\s+курсу\s*/i,'').trim(),k=S.types.filter(isCH).indexOf(C);return'Чергова служба'+(m?' '+m:k>0?' '+(k+1):'')};
/* помічник (ПЧФ, ПЧГ) — окремий допуск (позначка «<id наряду>~p» у p.t) */
const canPF=(p,T)=>Array.isArray(p.t)&&p.t.includes(T.id+'~p')&&!gOff(T,p.g)&&(!T.sex||p.k===T.sex);
const can=(p,T)=>{if(T.man)return!T.sex||p.k===T.sex;const B=baseT(T);return Array.isArray(p.t)&&p.t.includes(B.id)&&!gOff(B,p.g)&&(!B.sex||p.k===B.sex)};
const SEXL={'':'хлопці й дівчата',m:'лише хлопці',f:'лише дівчата'};
const isLead=p=>p&&p.r!=='sol';
/* особливі наряди: «старший» — лише ЧП; «змішаний склад» — лише ЧП і РЇ; у ЧП — лише хлопці */
/* ЧП ніколи не рахується — ні вид наряду (і той, що ставиться лише вручну), ні разовий наряд з такою назвою */
const cpN=s=>/^\s*чп(?![а-яіїєґ’'a-z])/i.test(s||'')||/підрозділ/i.test(s||''),noCnt=T=>!!T&&(cpN(T.short)||cpN(T.name)),exNc=e=>!!e.nc||cpN(e.n);
const isCP=T=>!!T&&!T.man&&(T.short==='ЧП'||/підрозділ/i.test(T.name)),isRI=T=>!!T&&!T.man&&(T.short==='РЇ'||T.short==='РІ'||/їдальн/i.test(T.name));
const RORD=['sol','msg','sgt','ssg','gsg'],rnk=p=>p?RORD.indexOf(p.r):-1;
/* старший у наряді (ЧП) — завжди перше місце і завжди найвищий за званням серед поставлених; за рівних звань — хто вже перший */
function leadTop(x,T){const sl=T&&T.lead&&x.s[T.id];if(!sl||!PP(sl.ids[0]))return;let b=0;sl.ids.forEach((v,j)=>{if(rnk(PP(v))>rnk(PP(sl.ids[b])))b=j});
 if(b)for(const L of[sl.ids,sl.pin]){const t=L[0];L[0]=L[b];L[b]=t}}
/* ЧК і ДК: ієрархія звань. ЧК солдат → ДК лише солдати; ЧК сержант → ДК або всі солдати, або всі сержанти не вищі за ЧК */
/* наряди «черговий + помічник»: факультету (ЧФ і ПЧФ) та гуртожитку (ЧГ і ПЧГ, лише хлопці) */
const isCG=T=>!!T&&T.id==='chg';
const isCF=T=>!!T&&!T.man&&(isCG(T)||T.short==='ЧФ'||/черговий факультет/i.test(T.name));
const pfS=T=>isCG(T)?'ПЧГ':'ПЧФ',pfN=T=>isCG(T)?'Помічник чергового гуртожитку':'Помічник чергового факультету',cfS=T=>isCG(T)?T.short:'ЧФ';
/* вартова служба: наряди ставляться лише вручну (T.man), рахуються в обліку */
/* помічник чергового військової частини: завжди одна людина, хлопець чи дівчина, з допущених */
const isPV=T=>!!T&&T.id==='pchv';
const isVS=T=>!!T&&T.grp==='vs';
/* «Поза ротою» (ПР): архівний наряд — більше не ставиться, у налаштуваннях і виборі його немає.
   Сам вид лишається в S.types: на ньому тримаються минулі записи в графіку, обліку і статистиці (не видаляти!) */
const isPR=T=>!!T&&T.man&&!isVS(T)&&(T.short==='ПР'||/поза\s*рот/i.test(T.name));
const isCH=T=>!!T&&!T.man&&(T.short==='ЧК'||/черговий курс/i.test(T.name)),isDK=T=>!!T&&!T.man&&(T.short==='ДК'||/днювальн/i.test(T.name));
/* пари: ДК ↔ ЧК, ДК2 ↔ ЧК2 … (за числом у скороченні) */
const sfx=T=>(String(T.short||'').match(/\d+$/)||[''])[0];
const chT=D=>{const L=S.types.filter(isCH);return(D&&L.find(t=>t.id===D.pair))||L[0]};
const dkList=()=>S.types.filter(isDK);
function chiefOf(x,D){const C=chT(D);const id=C&&x.s[C.id]&&x.s[C.id].ids[0];return id?PP(id):null}
function dkOpts(x,d,fixed,D){const c=chiefOf(x,D),A=p=>!isLead(p),B=p=>isLead(p)&&(!c||rnk(p)<=rnk(c));
 if(!c||!isLead(c))return[A];
 if(fixed.some(isLead))return[B];if(fixed.length)return[A];
 /* зміна солдатів чи сержантів — вирішує fillType: та, де в людей менше нарядів */
 return[A,B]}
/* частка сержантського складу: як серед допущених до ДК (зараз ≈13,8%) — для ЧП (без старшого) і РЇ */
function sgShare(){const D=dkList()[0];const P=D?active().filter(p=>can(p,D)):[];return P.length?P.filter(isLead).length/P.length:0}
/* скільки місць / сержантів у цьому наряді вже стоїть цього місяця (крім дня d) */
function sgSoFar(T,d,skipLead){let tot=0,sg=0;for(const k in S.days){if(k===d||k.slice(0,7)!==d.slice(0,7))continue;const sl=S.days[k].s[T.id];if(!sl)continue;
 sl.ids.forEach((id,j)=>{if(!id||(skipLead&&j===0))return;const p=PP(id);if(!p)return;tot++;if(isLead(p))sg++})}return[tot,sg]}
/* скільки сержантів поставити зараз, щоб за місяць вийшла потрібна частка */
function sgNeed(T,d,n,skipLead){const[t,g]=sgSoFar(T,d,skipLead);return Math.max(0,Math.min(n,Math.round(sgShare()*(t+n))-g))}
function dkIssue(x,D){const c=chiefOf(x,D);if(!x.s[D.id]||!c)return'';const P=x.s[D.id].ids.map(PP).filter(Boolean);if(!P.length)return'';const C=chT(D).short;
 if(!isLead(c)&&P.some(isLead))return`${C} — солдат (${c.name}), а в ${D.short} є сержант: з солдатом мають бути лише солдати`;
 if(P.some(isLead)&&P.some(p=>!isLead(p)))return`У ${D.short} і солдати, і сержанти — мають бути або всі солдати, або всі сержанти`;
 const h=P.find(p=>rnk(p)>rnk(c));if(h)return`У ${D.short} ${h.name} (${RS[h.r]}) старший за званням за ${C} ${c.name} (${RS[c.r]})`;return''}
function dkBad(x){for(const D of dkList()){const m=dkIssue(x,D);if(m)return m}return''}
/* склад наряду (напр. ДК: 1 дівчина + 2 хлопці) — перевіряємо, коли всі місця заповнені */
const compOf=(x,T)=>{const sl=x.s[T.id];if(!sl)return'';return sl.comp&&sl.comp.length===sl.ids.length?sl.comp:(T.comp&&T.comp.length===sl.ids.length?T.comp:'')};
function compIssue(x,T){const comp=compOf(x,T),sl=x.s[T.id];if(!comp||!sl||sl.ids.some(v=>!v))return'';
 const P=sl.ids.map(PP).filter(Boolean);if(P.length!==sl.ids.length)return'';
 const L=k=>({f:['дівчина','дівчини','дівчат'],m:['хлопець','хлопці','хлопців'],ch:['черговий','чергові','чергових']}[k]||[k,k,k]);
 const txt=cnt=>CATS.filter(k=>cnt[k]).map(k=>`${cnt[k]} ${pl(cnt[k],...L(k))}`).join(' + ')||'нікого';
 const need={},have={};comp.split('').forEach(k=>need[k]=(need[k]||0)+1);P.forEach(p=>have[p.k]=(have[p.k]||0)+1);
 if(CATS.every(k=>(need[k]||0)===(have[k]||0)))return'';
 /* зміна сержантів (або солдатів), а потрібних дівчат / хлопців такого рівня з допуском немає — склад неможливий, не зауваження */
 if(T.same&&new Set(P.map(grp)).size===1){const g=grp(P[0]);if(CATS.some(k=>(need[k]||0)>active().filter(p=>p.k===k&&grp(p)===g&&can(p,T)).length))return''}
 return`${T.short}: ${txt(have)} замість ${txt(need)}`}
const slN=(sl,T)=>sl&&sl.n>0?sl.n:T.slots;
const slLbl=(T,sl,j)=>isPR(T)?T.short:isCF(T)?(j===0?cfS(T):pfS(T)):T.lead&&j===0?T.short+' · старший':(sl.ids.length>1?T.short+' '+(j+1):T.short);
const gName=g=>g?'Група '+g:'Без групи';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* значення всередині '…' в onclick/onchange: esc() там не досить — браузер розкодовує &#39; назад у лапку до запуску коду */
const ejs=s=>String(s==null?'':s).replace(/[^\p{L}\p{N} _.@~|-]/gu,c=>[...Array(c.length).keys()].map(i=>'\\u'+c.charCodeAt(i).toString(16).padStart(4,'0')).join(''));
const pad=n=>String(n).padStart(2,'0');
const ymd=t=>t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());
const today=()=>ymd(new Date());
const curMonth=()=>today().slice(0,7);
const addD=(d,n)=>{const t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return ymd(t)};
const fd=d=>d.slice(8)+'.'+d.slice(5,7);
const fdl=d=>(+d.slice(8))+' '+MG[+d.slice(5,7)-1];
const dim=m=>{const[y,mm]=m.split('-').map(Number);return new Date(y,mm,0).getDate()};
const dow=d=>new Date(d+'T12:00:00').getDay();
/* додані вручну вихідні (свята тощо) */
const holOf=d=>typeof S!=='undefined'&&S&&S.set&&S.set.hol?S.set.hol.find(h=>h.d===d):null;
/* період без нарядів (відпустка курсу тощо): S.set.brk = [{id,a,b,n}]. Наряди за розкладом у ці дні не передбачені,
   тому порожні місця — не зауваження; додати наряд на окремий день вручну можна (sl.on) */
const brkOf=d=>typeof S!=='undefined'&&S&&S.set&&S.set.brk?S.set.brk.find(r=>d>=r.a&&d<=r.b):null;
const sched=(T,d)=>T.wd.includes(dow(d))&&!brkOf(d);
/* дні, які зробили робочими: S.set.wrk = [дати] */
const wknd=d=>dow(d)%6===0,wrkOf=d=>typeof S!=='undefined'&&!!S&&!!S.set&&Array.isArray(S.set.wrk)&&S.set.wrk.includes(d);
/* вихідний дає два дні: сам день і попередній (наряд напередодні закінчується у вихідний). Сам собою вихідний лише
   неділя, тому за замовчуванням це субота й неділя; додали середу — вівторок і середа (рішення власника 2026-12-23) */
const offD=d=>(dow(d)===0&&!wrkOf(d))||!!holOf(d);
const we=d=>offD(d)||(offD(addD(d,1))&&!wrkOf(d));
const dwe=d=>we(d);
const dnum=d=>Math.round(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8))/864e5);
const pl=(n,a,b,c)=>{const m10=n%10,m100=n%100;return m10===1&&m100!==11?a:m10>=2&&m10<=4&&(m100<10||m100>=20)?b:c};
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
const inO=(o,d)=>(!o.from||d>=o.from)&&d<=o.to;
/* p.hold = {from, note} — не заступає безстроково (до відміни) */
const offOn=(p,d)=>p.off.find(o=>inO(o,d))||(p.hold&&d>=p.hold.from?{from:p.hold.from,to:'',note:p.hold.note,hold:1}:undefined);
const av=(p,d)=>!offOn(p,d);
const offTx=o=>o.hold?'з '+fd(o.from)+' безстроково'+(o.note?' · '+o.note:''):(o.from?(o.from===o.to?fd(o.from):fd(o.from)+'–'+fd(o.to)):'до '+fd(o.to))+(o.note?' · '+o.note:'');
const uid=(c='p')=>c+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const catN=(k,n)=>k==='ch'?pl(n,'черговий','чергові','чергових'):k==='f'?pl(n,'дівчина','дівчини','дівчат'):pl(n,'хлопець','хлопці','хлопців');
const compLabel=c=>{if(!c)return 'будь-хто з дозволених';const m={};c.split('').forEach(k=>m[k]=(m[k]||0)+1);return CATS.filter(k=>m[k]).map(k=>m[k]+' '+catN(k,m[k])).join(' + ')};
function combos(T){if(T.slots<2||T.cats.length<2)return[];const cats=CATS.filter(k=>T.cats.includes(k)),r=[];
 const rec=(i,left,acc)=>{if(i===cats.length-1){r.push(acc+cats[i].repeat(left));return}for(let n=left;n>=0;n--)rec(i+1,left-n,acc+cats[i].repeat(n))};
 rec(0,T.slots,'');return r}

/* ---------- модель даних ---------- */
function normType(t,i){
 t.id=t.id||uid('t');t.name=String(t.name||'Наряд');t.short=String(t.short||t.name.slice(0,3)).slice(0,6);
 t.slots=Math.max(1,Math.min(10,t.slots|0||1));
 t.cats=(Array.isArray(t.cats)?t.cats:[]).filter(k=>CATS.includes(k));if(!t.cats.length)t.cats=['m','f'];
 t.comp=typeof t.comp==='string'&&t.comp.length===t.slots&&t.comp.split('').every(k=>t.cats.includes(k))?t.comp:'';
 t.same=!!t.same;t.cnt=t.cnt!==false;t.sex=['m','f'].includes(t.sex)?t.sex:'';t.lead=isCP(t);t.mix=isCP(t)||isRI(t);if(t.mix)t.same=false;if(isCF(t)){t.slots=2;t.same=false;t.comp='';t.sex=isCG(t)?'m':''}if(isCH(t)||isPV(t)){t.slots=1;t.sex=''}t.man=!!t.man;if(t.man)t.cnt=true;if(isDK(t))t.same=true;if(isCP(t))t.comp='';/* в обліку й ліміті рахуються всі наряди, крім ЧП */t.cnt=!noCnt(t);
 t.wd=[...new Set((Array.isArray(t.wd)?t.wd:ALLWD).filter(n=>Number.isInteger(n)&&n>=0&&n<=6))];
 if(typeof t.o!=='number')t.o=i;return t}
function normSlot(sl,n){const I=Array.isArray(sl.ids)?sl.ids:[];sl.ids=Array.from({length:n},(_,j)=>typeof I[j]==='string'?I[j]:'');if(!Array.isArray(sl.pin))sl.pin=[];sl.pin=sl.ids.map((v,j)=>!!v&&!!(sl.pin||[])[j]);return sl}
function migrate(s){
 if(!s||typeof s!=='object'||!Array.isArray(s.people))s={people:[],days:{}};
 if(!s.days||typeof s.days!=='object')s.days={};
 const old=s.set||{};s.set={sem:Array.isArray(old.sem)?[...new Set(old.sem.filter(isDate))].sort():['2027-01-12'],max:Math.max(1,Math.min(15,old.max|0||3)),
  goff:(Array.isArray(old.goff)?old.goff:[]).filter(g=>g&&typeof g.g==='string').map(g=>({id:String(g.id||uid('g')),g:g.g,t:String(g.t||''),a:isDate(g.a)?g.a:'',b:isDate(g.b)?g.b:'',...(g.n?{n:String(g.n).slice(0,100)}:{})})),
  hol:(Array.isArray(old.hol)?old.hol:[]).filter(h=>h&&isDate(h.d)).map(h=>({id:String(h.id||uid('h')),d:h.d,n:String(h.n||'').slice(0,60)})).sort((a,b)=>a.d<b.d?-1:1),
  cfp:(Array.isArray(old.cfp)?old.cfp:[]).filter(z=>z&&z.a&&z.b&&z.a!==z.b).map(z=>({id:String(z.id||uid('cp')),a:String(z.a),b:String(z.b)})),
  wrk:[...new Set((Array.isArray(old.wrk)?old.wrk:[]).filter(isDate))].sort(),
  brk:(Array.isArray(old.brk)?old.brk:[]).filter(r=>r&&isDate(r.a)&&isDate(r.b)&&r.a<=r.b).map(r=>({id:String(r.id||uid('b')),a:r.a,b:r.b,n:String(r.n||'').slice(0,60)})).sort((x,y)=>x.a<y.a?-1:1),
  vd:Math.max(0,Math.min(366,old.vd|0))};
 if(!Array.isArray(s.types)||!s.types.length){s.types=DEF_TYPES();if(old.comp&&combos(s.types[1]).includes(old.comp))s.types[1].comp=old.comp}
 s.types=s.types.filter(t=>t&&typeof t==='object').map(normType).sort((a,b)=>a.o-b.o);
 /* вбудовані наряди (ПЧЧ, ЧГ): самі в жоден день не ставляться (wd порожній), нікому не дозволені, поки не позначать у картках */
 if(!s.types.some(t=>t.id==='pchv'||/помічник\s+чергов\S*\s+(військов\S*\s+)?частин/i.test(t.name)))s.types.push(normType({id:'pchv',name:'Помічник чергового військової частини',short:'ПЧЧ',slots:1,cats:['m','f'],comp:'',same:false,cnt:true,fix:true,wd:[]},s.types.length));
 if(!s.types.some(t=>t.id==='chg'||/^\s*черговий\s+(по\s+)?гуртожит/i.test(t.name)))s.types.push(normType({id:'chg',name:'Черговий гуртожитку',short:'ЧГ',slots:2,cats:['m','f'],comp:'',sex:'m',same:false,cnt:true,fix:true,wd:[]},s.types.length));
 s.types.forEach((t,i)=>t.o=i);
 s.conf=(Array.isArray(s.conf)?s.conf:[]).filter(c=>c&&c.a&&c.b&&c.a!==c.b).map(c=>({id:c.id||uid('c'),a:c.a,b:c.b,note:String(c.note||'')}));
 s.people=s.people.filter(p=>p&&typeof p==='object');
 s.people.forEach(p=>{
  if(p.until){(p.off=p.off||[]).push({from:'',to:p.until,note:p.note||''});delete p.until;delete p.note}
  if(!Array.isArray(p.off))p.off=[];
  p.off=p.off.filter(o=>o&&isDate(o.to)).map(o=>({from:isDate(o.from)?o.from:'',to:o.to,note:String(o.note||'')}));
  if(!RN[p.r])p.r='sol';if(!KN[p.k])p.k='m';if(!p.id)p.id=uid();p.name=String(p.name||'?');p.gone=!!p.gone;
  p.g=String(p.g==null?'':p.g).trim();
  if(Array.isArray(p.ld))p.ld=p.ld.map(String);else delete p.ld;
  p.hold=p.hold&&isDate(p.hold.from)?{from:p.hold.from,note:String(p.hold.note||'')}:null;
  /* старий формат: допуск визначався списком (чергові/дівчата/хлопці) */
  if(!Array.isArray(p.t))p.t=s.types.filter(t=>t.cats.includes(p.k)).map(t=>t.id);
  p.t=[...new Set(p.t.filter(i=>typeof i==='string'))];
  if(p.k==='ch')p.k='m';
 });
 /* категорії видів наряду тепер лише для складу «дівчата/хлопці» */
 s.types.forEach(t=>{t.cats=['f','m'];t.sex=['m','f'].includes(t.sex)?t.sex:'';t.lead=!!t.lead;t.mix=!!t.mix;/* ЧП: завжди лише хлопці, зі старшим і змішаним складом; РЇ: завжди змішаний склад; іншим — ні */t.lead=isCP(t);t.mix=isCP(t)||isRI(t);if(t.mix)t.same=false;if(isCF(t)){t.slots=2;t.same=false;t.comp='';t.sex=isCG(t)?'m':''}if(isCH(t)||isPV(t)){t.slots=1;t.sex=''}t.man=!!t.man;if(t.man)t.cnt=true;if(isDK(t))t.same=true;if(isCP(t))t.comp='';/* в обліку й ліміті рахуються всі наряди, крім ЧП */t.cnt=!noCnt(t);t.noG=Array.isArray(t.noG)?t.noG.map(String):[];if(t.pair!=null)t.pair=String(t.pair);t.noG.forEach(g=>s.set.goff.push({id:uid('g'),g,t:t.id,a:'',b:''}));t.noG=[];if(t.comp&&!/^[fm]+$/.test(t.comp))t.comp=''});
 const TT={};s.types.forEach(t=>TT[t.id]=t);
 for(const d in s.days){
  let x=s.days[d];
  if(!isDate(d)||!x||typeof x!=='object'){delete s.days[d];continue}
  if(!x.s){ /* старі формати: {ch,k[,lock|pin,comp]} або {f,m} */
   if(!Array.isArray(x.k))x.k=[x.f||'',...(Array.isArray(x.m)?x.m:['',''])];
   const L=!!x.lock,P=x.pin&&typeof x.pin==='object'?x.pin:{ch:L,k:[L,L,L]};if(!Array.isArray(P.k))P.k=[];
   x.ex=(Array.isArray(x.ex)?x.ex:[]).filter(e=>e&&typeof e==='object');if(typeof x.ch!=='string')x.ch='';
   x.s={};
   if(x.ch||P.ch)x.s.ch={ids:[x.ch||''],pin:[!!P.ch]};
   x.s.dk={ids:x.k,pin:P.k.map(Boolean)};if(x.comp)x.s.dk.comp=x.comp;
   x.ex.forEach(e=>{if(!Array.isArray(e.pin))e.pin=(e.ids||[]).map(()=>L)});
   ['ch','k','f','m','lock','pin','comp'].forEach(k=>delete x[k]);
  }
  if(!x.s||typeof x.s!=='object'||Array.isArray(x.s))x.s={};
  if(Array.isArray(x.ok)&&x.ok.length)x.ok=[...new Set(x.ok.map(k=>String(k).slice(0,12)))].slice(0,60);else delete x.ok;
  if(x.ap&&x.ap.t>0&&typeof x.ap.h==='string')x.ap={t:+x.ap.t,h:x.ap.h.slice(0,12),...(x.ap.by?{by:String(x.ap.by).slice(0,100)}:{})};else delete x.ap;
  for(const tid in x.s){const sl=x.s[tid];if(!sl||typeof sl!=='object'||Array.isArray(sl)){delete x.s[tid];continue}
   const len=Array.isArray(sl.ids)?sl.ids.length:0;if(!(sl.n>0))delete sl.n;else sl.n=Math.min(20,sl.n|0);normSlot(sl,Math.max(TT[tid]?(sl.n||TT[tid].slots):1,len));
   if(sl.comp&&!(typeof sl.comp==='string'&&/^[fm]+$/.test(sl.comp)&&sl.comp.length===sl.ids.length))delete sl.comp;
   if(typeof sl.on!=='boolean')delete sl.on}
  x.ex=(Array.isArray(x.ex)?x.ex:[]).filter(e=>e&&typeof e==='object').map(e=>{e.c=Math.max(1,Math.min(20,e.c|0||1));normSlot(e,e.c);
   e.kd=(Array.isArray(e.kd)?e.kd:CATS).filter(k=>CATS.includes(k));if(!e.kd.length)e.kd=CATS.slice();e.n=String(e.n||'Наряд');e.nc=!!e.nc;return e});
 }
 /* пари ДК↔ЧК: кожен ДК прив'язаний до свого ЧК за id (назви можна змінювати як завгодно) */
 {const CH=s.types.filter(isCH),DK=s.types.filter(isDK);const used=new Set();DK.forEach(D=>{if(!CH.some(c=>c.id===D.pair)||used.has(D.pair))delete D.pair;else used.add(D.pair)});const free=CH.filter(c=>!DK.some(D=>D.pair===c.id));DK.filter(D=>!D.pair).forEach(D=>{const c=free.shift();if(c)D.pair=c.id})}
 /* днювальні завжди одразу після свого чергового курсу */
 {const dks=new Set(s.types.filter(d=>isDK(d)&&d.pair&&s.types.some(c=>isCH(c)&&c.id===d.pair)).map(d=>d.id));
  const out=[];s.types.forEach(t=>{if(dks.has(t.id))return;out.push(t);s.types.filter(d=>d.pair===t.id&&dks.has(d.id)).forEach(d=>out.push(d))});s.types=out;s.types.forEach((t,i)=>t.o=i)}
 return s}

/* ---------- режим роботи: локально чи спільна база ---------- */
const MODE=window.FB_CONFIG?'cloud':'local';
let ROLE=MODE==='local'?'ed':null;      // 'ed' — редактор, 'vw' — перегляд
let CST=MODE==='local'?'ready':'boot';  // boot | login | loading | ready | error
let CEMPTY=false,CERR='',PREV={},PENDR=false,MONTH=curMonth();
let S;
function loadLocal(){const raw=localStorage.getItem(LS);try{return migrate(JSON.parse(raw))}catch(e){console.error(e);try{if(raw)localStorage.setItem(LS+'_backup_'+Date.now(),raw)}catch(_){}setTimeout(()=>toast('Не вдалося прочитати збережені дані — їх копію збережено. Зверніться до розробника.'),500);return migrate(null)}}
S=MODE==='local'?loadLocal():migrate(null);
const canEdit=()=>ROLE==='ed'&&CST==='ready';

/* поділ стану на окремі записи — для синхронізації лише змінених частин */
function ents(s){const m={};
 s.people.forEach(p=>m['people|'+p.id]=JSON.stringify(p));
 s.types.forEach(t=>m['types|'+t.id]=JSON.stringify(t));
 s.conf.forEach(c=>m['conf|'+c.id]=JSON.stringify(c));
 m['set|']=JSON.stringify(s.set);
 for(const d in s.days)m['d|'+d]=JSON.stringify(s.days[d]);
 return m}
function save(){
 if(MODE==='cloud'&&canEdit()&&LASTJ)ensureDay(LASTJ);
 const NJ=JSON.stringify(S);if(LASTJ&&NJ!==LASTJ){if(Date.now()-LASTB>6e5)backup(LASTJ,'автоматично');const oj=LASTJ,e=pushU(LASTJ,NJ);HACT={h:e.h,l:e.l,dt:histDt(oj,NJ)}}LASTJ=NJ;
 const H=HACT&&{...HACT,w:MODE==='cloud'?meNm():''};HACT=null;
 if(MODE==='local'){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){toast('Не вдалося зберегти дані на пристрої!')}return}
 if(!canEdit()||!window.CLOUD)return;
 const cur=ents(S),ops=[];
 for(const k in cur)if(cur[k]!==PREV[k]){const[kk,id]=k.split('|');ops.push({k:kk,id,val:JSON.parse(cur[k])})}
 for(const k in PREV)if(!(k in cur)){const[kk,id]=k.split('|');ops.push({k:kk,id,val:null})}
 PREV=cur;
 for(let i=0;i<ops.length;i+=400)window.CLOUD.write(ops.slice(i,i+400),false,i?null:H).then(()=>{if(H&&!i)HIST0=0;if(H&&!i&&histOn())histLoad()}).catch(e=>{console.error(e);toast('Не вдалося зберегти в спільну базу: '+(e.code||e.message))});
 pubSync();
}
/* «вітрина» для глядачів: редактор сам публікує очищену копію (імена, групи, наряди в межах горизонту) — без причин відсутності, конфліктів і налаштувань.
   Дні, коли людина не може заступити, глядачі бачать (off, hold), а причину — ні.
   Для статистики також: допуски (t), ліміт на місяць і вихідні та свята; «групи, що не заступають» не публікуються */
const cj=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,q)=>(o[q]=x[q],o),{}):x);
let PUBP=null,PUBL=false;
/* дні за межею «Графік наперед» публікуються окремо (ah|дата): правила бази відкривають їх глядачам самі, навіть якщо редактор не заходить */
const AHMAX=62;
function pubEnts(s){const m={};
 s.people.forEach(p=>m['people|'+p.id]=cj({id:p.id,name:p.name,r:p.r,k:p.k,g:p.g,gone:p.gone,t:p.t,off:(p.off||[]).map(o=>({from:o.from,to:o.to})),hold:p.hold?{from:p.hold.from}:null}));
 s.types.forEach(t=>m['types|'+t.id]=cj(t));
 m['set|']=cj({vd:s.set.vd,max:s.set.max,hol:s.set.hol,brk:s.set.brk,wrk:s.set.wrk,sem:s.set.sem});
 const lim=s.set.vd>0?addD(today(),s.set.vd-1):'';
 const far=lim?addD(lim,AHMAX):'';
 for(const d in s.days)if(!lim||d<=far){let{ok,ap,...v}=s.days[d];if(ok&&!Object.keys(v.s||{}).length&&!(v.ex||[]).length)continue;if(ap)v.ap=ap;
  m[(lim&&d>lim?'ah|':'d|')+d]=cj(v)}
 return m}
let PUBG='';
function pubGroups(){if(MODE!=='cloud'||!canEdit()||!window.CLOUD||!window.CLOUD.setGroups)return;const g=[...new Set(S.people.filter(p=>!p.gone&&p.g).map(p=>String(p.g)))].sort((x,y)=>x.localeCompare(y,'uk',{numeric:true})),j=g.join('|');if(j===PUBG)return;PUBG=j;window.CLOUD.setGroups(g).catch(z=>{console.error(z);PUBG=''})}
function pubSync(){if(MODE!=='cloud'||!canEdit()||!window.CLOUD||!window.CLOUD.pubRead||CEMPTY)return;pubGroups();
 if(PUBL)return;
 if(!PUBP){PUBL=true;window.CLOUD.pubRead().then(r=>{const m={},M=r.M||{};
  Object.values(M.people||{}).forEach(v=>m['people|'+v.id]=cj(v));Object.values(M.types||{}).forEach(v=>m['types|'+v.id]=cj(v));
  if(M.set)m['set|']=cj(M.set);
  for(const ym in r.MO){const dd=(r.MO[ym]&&r.MO[ym].d)||{};for(const k in dd)m['d|'+ym+'-'+k]=cj(dd[k])}
  for(const d in r.AH||{})m['ah|'+d]=cj(r.AH[d]);
  PUBP=m;PUBL=false;pubSync()}).catch(e=>{console.error(e);PUBL=false});return}
 const cur=pubEnts(S),ops=[];
 for(const k in cur)if(cur[k]!==PUBP[k]){const[kk,id]=k.split('|');ops.push({k:kk,id,val:JSON.parse(cur[k])})}
 for(const k in PUBP)if(!(k in cur)){const[kk,id]=k.split('|');ops.push({k:kk,id,val:null})}
 if(!ops.length)return;
 PUBP=cur;
 for(let i=0;i<ops.length;i+=400)window.CLOUD.write(ops.slice(i,i+400),true).catch(e=>{console.error(e);PUBP=null;toast('Не вдалося оновити вітрину для глядачів: '+(e.code||e.message))})}
/* колбеки з cloud.js */
window.onCloudAuth=r=>{ROLE=r;HIS=null;HIST0=0;if(!r){UST=[];RST=[]}AHD={};AHL=null;AHT='';CST=r?'loading':'login';if(!r){S=migrate(null);ME='';MELOCK=false;SUP=[];SUPT='';SUPR={};SUPO='';SAB=null;for(const k in SPI)delete SPI[k];for(const k in SPH)delete SPH[k];MYR=null;PFN='';PFO=false}R()};
/* ---------- технічна підтримка ----------
   SUP — повідомлення {id,u,ed,tx,t,ok}: глядач отримує лише свої, редактор — усі; null — недоступно.
   SUPT — чернетка глядача, SUPR — чернетки відповідей, SUPO — чия переписка відкрита в редактора */
let SUP=[],SUPT='',SUPR={},SUPO='';
const LS_SUP='nar_sup',SUPMAX=1000;
window.onCloudSupport=L=>{SUP=L&&L.sort((x,y)=>x.t-y.t);accBadge();if(SH&&SH.t==='set')safeR()};
/* переписки: {u, L — повідомлення за часом, w — id звернень без відповіді} */
function supTh(){const m={};(SUP||[]).forEach(x=>{const h=m[x.u]||(m[x.u]={u:x.u,L:[],w:[]});h.L.push(x);if(x.ed)h.w=[];else if(!x.ok)h.w.push(x.id)});
 const last=h=>h.L[h.L.length-1].t;return Object.values(m).sort((x,y)=>(y.w.length>0)-(x.w.length>0)||last(y)-last(x))}
/* скільки нового: у редактора — звернень без відповіді, у глядача — непрочитаних відповідей */
function supN(){if(MODE!=='cloud'||!SUP)return 0;if(ROLE==='ed')return supTh().filter(h=>h.w.length).length;
 const s=+localStorage.getItem(LS_SUP)||0;return SUP.filter(x=>x.ed&&x.t>s).length}
const supDt=t=>{const d=new Date(t);return fd(ymd(d))+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const supMs=(L,ed)=>`<div class="sup">${L.map(x=>`<div class="${x.ed===ed?'me':''}"><small>${esc(x.ed?(ed?'Відповідь':'Технічна підтримка')+(x.n?' · '+x.n:''):ed?'Звернення':meNm()?meNm()+' (ви)':'Ви')} · ${supDt(x.t)}</small>${x.a?`<b>🚫 ${ed?'Не може':'Не можу'} заступити ${supPer(x)}</b>\n`:''}${esc(x.tx)}${supPic(x.im)}${ed&&x.a&&!x.ed?supAbsB(x):''}</div>`).join('')}</div>`;
const supPer=x=>x.a===x.b?fdl(x.a):`з ${fdl(x.a)} по ${fdl(x.b)}`;
/* фото лежать окремо (supimg) і завантажуються лише тоді, коли їх видно. SPI — уже завантажені, SPH — вибрані, ще не надіслані ('' — глядач, пошта — відповідь редактора) */
const SPI={},SPH={},imOk=s=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s||''),SPL=new Set();
function supPic(id){if(!/^\w{10,40}$/.test(id||''))return'';if(!SPI[id])setTimeout(()=>supLoad(id),0);return`<span class="supi" id="si_${id}">${supPicH(id)}</span>`}
const supPicH=id=>SPI[id]==='x'?'<span class="mu">Фото не завантажилося</span>':SPI[id]?`<img src="${SPI[id]}" alt="Фото" onclick="supView('${id}')">`:'<span class="mu">Завантажую фото…</span>';
async function supLoad(id){if(SPI[id]||SPL.has(id))return;SPL.add(id);let d='';try{d=await window.CLOUD.supImg(id)}catch(e){console.error(e)}SPL.delete(id);SPI[id]=imOk(d)?d:'x';const e=$('si_'+id);if(e){e.innerHTML=supPicH(id);const b=e.closest('.sup');if(b)b.scrollTop=b.scrollHeight}if(SPI[id]==='x')setTimeout(()=>delete SPI[id],5000)}
function supView(id){const o=document.createElement('div');o.className='supv';o.innerHTML=`<img src="${SPI[id]}" alt="Фото">`;o.onclick=()=>o.remove();document.body.appendChild(o)}
/* зменшуємо фото в браузері: до 1280 px і ~500 КБ; дані про місце зйомки при цьому зникають */
async function supShrink(f){const u=URL.createObjectURL(f);try{const im=new Image();await new Promise((r,j)=>{im.onload=r;im.onerror=j;im.src=u});
  for(const[s,q]of[[1280,.8],[1280,.6],[960,.6],[720,.5]]){const k=Math.min(1,s/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));
   const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',q);if(d.length<=680000)return d}}finally{URL.revokeObjectURL(u)}throw new Error('big')}
async function supPick(k,el){const f=el.files&&el.files[0];el.value='';if(!f)return;if(!/^image\//.test(f.type))return toast('Це не фото');try{SPH[k]=await supShrink(f);R()}catch(e){console.error(e);toast('Не вдалося відкрити це фото. Спробуйте інше або зробіть знімок екрана')}}
const supAtt=k=>SPH[k]?`<div class="supa"><img src="${SPH[k]}" alt="Вибране фото"><button class="sec sm" onclick="delete SPH['${ejs(k)}'];R()">✕ Прибрати фото</button></div>`:`<label class="sec sm supf">📷 Додати фото<input type="file" accept="image/*" onchange="supPick('${ejs(k)}',this)"></label>`;
/* «не можу заступити»: глядач вказує дні й причину, редактор одним натисканням вносить відсутність */
let SAB=null;
function supAbsF(){if(!ME)return'';if(!SAB)return`<button class="sec wide" style="margin-top:8px" onclick="SAB={a:'',b:'',n:''};R()">🚫 Не можу заступити в наряд</button>`;const T=today();
 return`<div class="supc" style="margin-top:10px"><b>Не можу заступити в наряд</b><div class="row2" style="margin-top:8px"><label>з <input type="date" id="sa_a" min="${T}" value="${esc(SAB.a)}" onchange="SAB.a=this.value;if(!SAB.b||SAB.b<SAB.a){SAB.b=SAB.a;$('sa_b').value=SAB.a}"></label><label>по <input type="date" id="sa_b" min="${T}" value="${esc(SAB.b)}" onchange="SAB.b=this.value"></label></div>
 <input type="text" id="sa_n" maxlength="200" style="width:100%;margin-top:8px" placeholder="Причина (напр., відпустка)" value="${esc(SAB.n)}" oninput="SAB.n=this.value">${supAtt('abs')}
 <button class="pri" style="margin-top:8px" onclick="supAbsSend()">Надіслати</button><button class="sec sm" style="width:100%;margin-top:6px" onclick="SAB=null;delete SPH.abs;R()">Скасувати</button><div class="hint">Це прохання: графік зміниться, коли редактор його прийме. Відповідь прийде сюди.</div></div>`}
function supAbsSend(){if(!SAB||ROLE!=='vw')return;const x={...SAB,n:SAB.n.trim()};if(!isDate(x.a)||!isDate(x.b))return toast('Вкажіть дати «з» і «по»');if(x.a<today())return toast('Дата «з» вже минула');if(x.b<x.a)return toast('Дата «по» не може бути раніше за «з»');if(!x.n)return toast('Напишіть причину');
 const img=SPH.abs;SAB=null;delete SPH.abs;supBlur();window.CLOUD.supSend(x.n,{a:x.a,b:x.b,img}).then(()=>toast('Надіслано ✓')).catch(e=>{if(!SAB)SAB=x;if(img)SPH.abs=img;supFail(e);R()});R()}
const supP=x=>{const r=ACC.find(z=>z.email===x.u);return r&&r.pid?PP(r.pid):null};
function supAbsB(x){const p=supP(x);if(!isDate(x.a)||!isDate(x.b)||x.b<x.a)return'';if(!p)return'<span class="supx mu">Пошту не прив’язано до людини зі списку — внесіть відсутність у її картці.</span>';
 if(p.off.some(o=>o.from===x.a&&o.to===x.b))return'<span class="supx">✓ Відсутність внесено</span>';if(x.b<today())return'';
 const n=futureDaysWith(p.id,x.a,x.b).length;return`<span class="supx">${n?`<span class="mu">У ці дні вже стоїть у графіку: ${n} ${pl(n,'день','дні','днів')}</span>`:''}<button class="pri" onclick="supAbsAdd('${ejs(x.id)}')">Внести відсутність: ${esc(p.name)}</button></span>`}
function supAbsAdd(id){if(!canEdit())return;const x=SUP.find(z=>z.id===id),p=x&&supP(x);if(!p||p.off.some(o=>o.from===x.a&&o.to===x.b))return;snap();
 p.off.push({from:x.a,to:x.b,note:x.tx.slice(0,200)});p.off.sort((a,b)=>(a.from||a.to)<(b.from||b.to)?-1:1);save();R();
 window.CLOUD.supReply(x.u,`Прийнято: ${supPer(x)} вас не ставитимуть у наряд.`,[],isOwn()?'':(meNm()||'Редактор').slice(0,100)).catch(supFail);
 const ds=futureDaysWith(p.id,x.a,x.b);toast(ds.length?`Внесено. ${p.name} уже стоїть у графіку: ${ds.length} ${pl(ds.length,'день','дні','днів')}`:'Відсутність внесено ✓',ds.length?{l:'Замінити',f:()=>{snap();ds.forEach(d=>removeFrom(S.days[d],p.id));refillDays(ds);save();R();toast('Замінено',{l:'Скасувати',f:doUndo})}}:{l:'Скасувати',f:doUndo})}
const supErr='<div class="hint">Технічна підтримка зараз недоступна. Перевірте інтернет і оновіть сторінку.</div>';
function supSec(){if(!SUP)return supErr;
 if(ROLE!=='ed'){const m=Math.max(0,...SUP.filter(x=>x.ed).map(x=>x.t));if(m>(+localStorage.getItem(LS_SUP)||0)){localStorage.setItem(LS_SUP,m);setTimeout(accBadge,0)}
  return`${SUP.length?supMs(SUP,false):''}<div class="hint" style="margin-bottom:8px">Ви пишете не анонімно, а від свого імені${meNm()?` — <b>${esc(meNm())}</b>`:''}, і редактори це бачать.</div>
  <textarea id="sup_t" rows="3" maxlength="${SUPMAX}" placeholder="Опишіть проблему" oninput="SUPT=this.value;$('sup_b').disabled=!SUPT.trim()&&!SPH['']">${esc(SUPT)}</textarea>${supAtt('')}
  <button class="pri" id="sup_b" style="margin-top:8px" onclick="supSend()"${SUPT.trim()||SPH['']?'':' disabled'}>Надіслати</button>${supAbsF()}`}
 const T=supTh();if(!T.length)return'<div class="hint">Звернень ще немає. Глядачі пишуть сюди зі своїх налаштувань.</div>';
 return T.map(h=>{const p=ACC.find(x=>x.email===h.u)||{},op=SUPO===h.u,l=h.L[h.L.length-1],u=ejs(h.u),nm0=[p.name,p.pat].filter(Boolean).join(' ')||h.u;
  return`<div class="supc"><button class="foldh" onclick="supOpen('${u}')" aria-expanded="${op}"><span style="min-width:0"><b>${esc(nm0)}</b>${h.w.length?' <b class="bdg">нове</b>':''}<br><span class="mu">${[p.rank,p.grp&&'група '+p.grp,nm0!==h.u&&h.u].filter(Boolean).map(esc).join(' · ')}</span>${op?'':`<span class="supl">${l.ed?esc(l.n||'Відповідь')+': ':''}${l.a?'🚫 Не може заступити '+supPer(l)+'. ':''}${l.im?'📷 ':''}${esc(l.tx||(l.im?'Фото':''))}</span>`}</span><span class="mu" style="font-size:13px;white-space:nowrap">${supDt(l.t)} ${op?'▾':'▸'}</span></button>
  ${op?`<div>${supMs(h.L,true)}<textarea rows="3" maxlength="${SUPMAX}" placeholder="Ваша відповідь" oninput="SUPR['${u}']=this.value;$('sup_b').disabled=!this.value.trim()&&!SPH['${u}']">${esc(SUPR[h.u]||'')}</textarea>${supAtt(h.u)}
  <button class="pri" id="sup_b" style="margin-top:8px" onclick="supReply('${u}')"${(SUPR[h.u]||'').trim()||SPH[h.u]?'':' disabled'}>Відповісти</button>${h.w.length?`<button class="sec sm" style="width:100%;margin-top:6px" onclick="supClose('${u}')">Закрити без відповіді</button>`:`<button class="${CF==='sup:'+h.u?'out':'sec'} sm" style="width:100%;margin-top:6px" onclick="supDel('${u}')">${CF==='sup:'+h.u?'Точно видалити? Чат зникне і в користувача':'Видалити чат'}</button>`}</div>`:''}</div>`}).join('')+supAllB(T)}
/* видалити всі чати разом — безповоротно, тому зі словом ПІДТВЕРДИТИ */
function supAllB(T){const n=T.length,w=T.filter(h=>h.w.length).length,op=WK==='supall';
 return`<button class="sec wide dng" onclick="wAsk('supall')">${op?'Скасувати':'Видалити всі чати'}</button>${op?wBox(`Видалити всі чати (${n})?`,`Листування й фото зникнуть і в редакторів, і в користувачів. Повернути їх не можна.${w?` <b>Без відповіді ще ${w} ${pl(w,'чат','чати','чатів')}.</b>`:''}`,'Видалити всі чати','supDelAll()'):''}`}
function supDelAll(){if(!canEdit()||!SUP||!SUP.length||!wDone('supall'))return;const upto=Math.max(...SUP.map(x=>x.t));R();
 window.CLOUD.supDelAll(upto).then(()=>{SUPO='';SUPR={};for(const k in SPH)delete SPH[k];toast('Усі чати видалено');R()}).catch(e=>{console.error(e);toast('Не вдалося видалити: '+(e&&(e.code||e.message)||'помилка'))})}
function supOpen(u){SUPO=SUPO===u?'':u;R()}
const supFail=e=>{console.error(e);toast('Не вдалося надіслати: '+(e&&e.code==='permission-denied'?'немає доступу':(e&&(e.code||e.message))||'помилка'))};
const supBlur=()=>{const e=document.activeElement;if(e&&e.blur)e.blur()};
function supSend(){const tx=SUPT.trim().slice(0,SUPMAX);const img=SPH[''];if((!tx&&!img)||ROLE!=='vw')return;SUPT='';delete SPH[''];supBlur();
 window.CLOUD.supSend(tx,{img}).then(()=>toast('Надіслано ✓')).catch(e=>{if(!SUPT)SUPT=tx;if(img)SPH['']=img;supFail(e);R()});R()}
function supReply(u){if(!canEdit())return;const tx=(SUPR[u]||'').trim().slice(0,SUPMAX);const img=SPH[u];if(!tx&&!img)return;delete SUPR[u];delete SPH[u];supBlur();
 window.CLOUD.supReply(u,tx,[],isOwn()?'':(meNm()||'Редактор').slice(0,100),img).then(()=>toast('Відповідь надіслано ✓')).catch(e=>{if(!SUPR[u])SUPR[u]=tx;if(img)SPH[u]=img;supFail(e);R()});R()}
function supClose(u){if(!canEdit())return;const h=supTh().find(x=>x.u===u);if(!h||!h.w.length)return;window.CLOUD.supReply(u,'',h.w).then(()=>toast('Звернення закрито')).catch(supFail)}
/* видалити можна лише вирішене: без звернень, що чекають відповіді */
function supDel(u){if(!canEdit())return;const h=supTh().find(x=>x.u===u);if(!h)return;if(h.w.length)return toast('Спершу дайте відповідь або закрийте звернення');if(!ask('sup:'+u))return;R();
 window.CLOUD.supDel(u,h.L[h.L.length-1].t).then(()=>{if(SUPO===u)SUPO='';delete SUPR[u];toast('Чат видалено');R()}).catch(e=>{console.error(e);toast('Не вдалося видалити: '+(e&&(e.code||e.message)||'помилка'))})}
/* заявки на перегляд */
let MELOCK=false;
/* хто я: для глядача береться з його заявки (пошта прив’язана до людини зі списку) */
window.onCloudMe=(pid,rec)=>{ME=String(pid||'');MELOCK=!!ME;MYR=rec||null;R()};
/* профіль: хто увійшов. Ім'я — із заявки (глядач) або зі списку редакторів; далі — людина зі списку, далі — ім'я акаунта Google */
let MYR=null,PFN='',PFO=false,PFB=false;
function meRec(){const C=window.CLOUD||{},em=String((C.email&&C.email())||'').toLowerCase(),r=(ROLE==='ed'?EDI.find(i=>i.email===em):MYR)||{},p=PP(r.pid||ME),n=accNm(r)||(p&&p.name)||'';return{r,n,g:n||(C.gname&&C.gname())||''}}
const meNm=()=>meRec().g;
function meHtml(){const{r,n,g}=meRec();
 const own=ROLE==='ed'&&isOwn(),form=own&&(PFO||!n),sub=[r.rank,r.grp&&'група '+r.grp].filter(Boolean).map(esc).join(' · ');
 return`${g?`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><span style="min-width:0"><b style="font-size:19px">${esc(g)}</b>${sub?`<br><span class="mu">${sub}</span>`:''}</span>${own&&n&&!PFO?`<button class="sec sm" onclick="PFO=true;PFN='${ejs([r.name,r.pat].filter(Boolean).join(' '))}';R()">Змінити</button>`:''}</div>`:''}${form?`<label class="fld" style="display:block"><span>Прізвище, ім’я та по батькові</span><input id="pf_n" style="width:100%" maxlength="140" autocomplete="name" value="${esc(PFN)}" oninput="PFN=this.value" onkeydown="if(event.key==='Enter')pfSave()"></label><div class="row" style="display:flex;gap:8px;margin:8px 0 12px"><button class="pri" style="flex:1" onclick="pfSave()"${PFB?' disabled':''}>Зберегти</button>${PFO?`<button class="sec" onclick="PFO=false;PFN='';R()">Скасувати</button>`:''}</div>`:''}`}
async function pfSave(){if(PFB||!canEdit()||!isOwn())return;const F=fioSplit(PFN);
 if(!F||F.pat.length<2)return toast('Вкажіть повністю: прізвище, ім’я та по батькові');
 if(F.name.length>100||F.pat.length>40)return toast('Занадто довге ім’я — перевірте, чи все правильно');
 PFB=true;R();
 try{await window.CLOUD.saveMyName(F.name,F.pat);PFO=false;PFN='';toast('Збережено ✓')}catch(e){console.error(e);toast('Не вдалося зберегти: '+(e.code||e.message))}
 PFB=false;R()}
let ACCT='req',EDL=[],EDI=[],EDE='',EDW='';
window.onCloudEditors=(l,i)=>{EDL=l||[];EDI=i||[];if(SH&&SH.t==='set')safeR()};
let CWAIT='',ACC=[],ACCCK=new Set(),ACCSEL={},RGK='cadet',RGN='',RGG='',RGGL=[],RGR='';
const RKC=['Солдат','Мол. сержант','Сержант','Ст. сержант','Гол. сержант'],RKO=['Молодший лейтенант','Лейтенант','Старший лейтенант','Капітан','Майор','Підполковник','Полковник'];
window.onCloudAccess=st=>{ROLE='vw';CST='wait';CWAIT=st;S=migrate(null);
 if(st==='new'&&window.CLOUD&&window.CLOUD.groups)window.CLOUD.groups().then(l=>{RGGL=l||[];if(CST==='wait'&&CWAIT==='new')R()}).catch(()=>{});R()};
window.onCloudAccessList=L=>{ACC=L||[];
 /* відхилені записи більше не зберігаємо — прибираємо старі, людина зможе подати заявку заново */
 if(canEdit())ACC.filter(x=>x.status==='denied').forEach(x=>window.CLOUD.delAccess(x.email).catch(()=>{}));ACC=ACC.filter(x=>x.status!=='denied');accBadge();if(SH&&SH.t==='set')safeR()};
function accBadge(){const b=document.querySelector('button[aria-label="Налаштування"]');if(!b)return;let d=b.querySelector('.accdot');const n=(ROLE==='ed'?ACC.filter(x=>x.status==='pending').length:0)+supN();
 if(n&&!d){b.style.position='relative';d=document.createElement('i');d.className='accdot';d.style.cssText='position:absolute;top:5px;right:5px;width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px var(--bg,#fff)';b.appendChild(d)}
 else if(!n&&d)d.remove()}
/* форма заявки (для нового користувача) */
function regHtml(){const em=(window.CLOUD&&window.CLOUD.email&&window.CLOUD.email())||'';
 return `<div class="card login"><b style="font-size:20px">Заявка на перегляд</b><div class="hint">Вкажіть, хто ви — адміністратор перевірить і підтвердить доступ.<br><b>${esc(em)}</b></div>
 <div class="seg"><button class="${RGK==='cadet'?'on':''}" onclick="RGK='cadet';RGR='';R()">Курсант</button><button class="${RGK==='officer'?'on':''}" onclick="RGK='officer';RGR='';R()">Офіцер</button></div>
 <select id="rg_r" onchange="RGR=this.value"><option value="">Військове звання</option>${(RGK==='cadet'?RKC:RKO).map(r=>`<option${RGR===r?' selected':''}>${esc(r)}</option>`).join('')}</select>
 ${RGK==='cadet'?(RGGL.length?`<select id="rg_g" onchange="RGG=this.value"><option value="">Оберіть групу</option>${RGGL.map(g=>`<option${RGG===g?' selected':''}>${esc(g)}</option>`).join('')}</select>`:`<input id="rg_g" inputmode="numeric" placeholder="Група" value="${esc(RGG)}" oninput="RGG=this.value">`):''}
 <input id="rg_n" placeholder="Прізвище, ім’я та по батькові" value="${esc(RGN)}" oninput="RGN=this.value" autocomplete="name" onkeydown="if(event.key==='Enter')regSend()">
 <button class="pri wide" id="rg_b" onclick="regSend()">Надіслати заявку</button><div class="hint" id="rg_e"></div><button class="wide out" onclick="logout()">Вийти</button></div>`}
/* «Прізвище Ім’я По батькові» → ім’я окремо, по батькові окремо (так зберігається заявка) */
function fioSplit(s){const w=String(s||'').trim().split(/\s+/).filter(Boolean);if(w.length<3)return null;const n=w.length>3&&/^(огли|оглу|кизи)$/i.test(w[w.length-1])?2:1;return{name:w.slice(0,-n).join(' '),pat:w.slice(-n).join(' ')}}
async function regSend(){const e=$('rg_e'),b=$('rg_b'),F=fioSplit(RGN);
 if(!F||F.pat.length<2){e.textContent='Вкажіть повністю: прізвище, ім’я та по батькові';return}
 if(F.name.length>100||F.pat.length>40){e.textContent='Занадто довге ім’я — перевірте, чи все правильно';return}
 if(!RGR){e.textContent='Оберіть військове звання';return}
 if(RGK==='cadet'&&!String(RGG).trim()){e.textContent='Оберіть групу';return}
 b.disabled=true;e.textContent='Надсилання…';
 try{await window.CLOUD.submitRequest({rank:RGR,kind:RGK,grp:RGK==='cadet'?String(RGG).trim():'',name:F.name,pat:F.pat})}
 catch(x){b.disabled=false;e.textContent='Не вдалося: '+(x.code||x.message)}}
/* перевірка прізвища за списком людей */
const nrm=s=>String(s||'').toLowerCase().replace(/[’ʼ`]/g,"'").replace(/\s+/g,' ').trim();
/* «Прізвище І.П.» з прізвища, імені й по батькові */
function accNm(x){const t=String(x.name||'').trim().split(/\s+/).filter(Boolean);if(!t.length)return'';const i=[t.slice(1).join(' ')[0],String(x.pat||'')[0]].filter(Boolean).map(c=>c.toUpperCase()+'.').join('');return t[0]+(i?' '+i:'')}
function accCand(x){const t=nrm(x.name).split(' ').filter(Boolean);if(!t.length)return[];
 return S.people.map(p=>{const pp=nrm(p.name).split(' ').filter(Boolean),sur=pp[0]||'';if(!sur||!t.includes(sur))return null;
  const rest=t.filter(w=>w!==sur),ini=(pp[1]||'').replace(/\./g,'')[0]||'';
  const iOk=!ini||!rest.length||rest.some(w=>w[0]===ini),gOk=!x.grp||String(p.g)===String(x.grp);
  return{p,ok:iOk&&gOk&&!p.gone}}).filter(Boolean).sort((a,b)=>(b.ok-a.ok))}
const accPl=p=>p.name+(p.g?' ('+p.g+')':'');
function accInfo(x){
 if(!x.kind||!String(x.name||'').trim())return{can:false,col:'#dc2626',msg:'✗ Заявка без даних (курсант/офіцер, прізвище) — відхиліть або видаліть, людина подасть нову',pid:'',sel:''};
 if(x.kind==='officer')return{can:true,col:'#6b7280',msg:'Офіцер — перевірте особисто',pid:'',sel:''};
 const C=accCand(x),oks=C.filter(c=>c.ok),pick=ACCSEL[x.email];
 let ch=pick?C.find(c=>c.p.id===pick):(oks.length===1?oks[0]:null);
 const sel=C.length>1||(C.length&&!ch)?`<br><select onchange="accPick('${ejs(x.email)}',this.value)" style="margin-top:4px"><option value="">Оберіть зі списку…</option>${C.map(c=>`<option value="${esc(c.p.id)}"${ch&&ch.p.id===c.p.id?' selected':''}>${esc(accPl(c.p))}</option>`).join('')}</select>`:'';
 if(!C.length)return{can:false,col:'#dc2626',msg:'✗ Такого прізвища немає в списку курсантів',pid:'',sel:''};
 if(!ch)return{can:false,col:'#b45309',msg:oks.length>1?'⚠ Кілька збігів — оберіть курсанта':'⚠ Прізвище є, але група чи ім’я не збігаються — перевірте',pid:'',sel};
 const dup=ACC.find(a=>a.email!==x.email&&a.pid&&a.pid===ch.p.id&&a.status==='approved');
 if(dup)return{can:false,col:'#dc2626',msg:'⚠ '+esc(accPl(ch.p))+' уже має пошту '+esc(dup.email),pid:ch.p.id,sel};
 const rk=x.rank&&RN[ch.p.r]&&x.rank!==RN[ch.p.r]?' · ⚠ у списку звання «'+esc(RN[ch.p.r])+'»':'';
 return{can:true,col:ch.ok&&!rk?'#16a34a':'#b45309',msg:(ch.ok?'✓ Є в списку: ':'⚠ Вибрано вручну: ')+esc(accPl(ch.p))+rk,pid:ch.p.id,sel}}
function accPick(e,id){ACCSEL[e]=id;R()}
function accTg(e,on){on?ACCCK.add(e):ACCCK.delete(e);R()}
const accGk=x=>x.kind==='officer'?'__off':(x.grp||'—');
function accGrp(k,on){ACC.filter(x=>x.status==='pending'&&accGk(x)===k).forEach(x=>{if(on&&accInfo(x).can)ACCCK.add(x.email);else ACCCK.delete(x.email)});R()}
function accF(v){const q=nrm(v);document.querySelectorAll('.accr').forEach(e=>e.hidden=!!q&&!e.dataset.n.includes(q))}
async function accSet(e,st){if(!canEdit())return;const x=ACC.find(a=>a.email===e);if(!x)return;const ex={};
 if(st==='approved'){const I=accInfo(x);if(!I.can)return toast('Спершу виберіть курсанта зі списку');ex.pid=I.pid;ex.kind=x.kind||'cadet'}else ex.pid='';
 try{if(st==='approved')await window.CLOUD.setAccess(e,st,ex);else await window.CLOUD.delAccess(e);ACCCK.delete(e);toast(st==='approved'?'Доступ до перегляду надано':'Заявку відхилено, доступ закрито')}catch(z){toast('Не вдалося: '+(z.code||z.message))}}
async function accBulk(st){if(!canEdit())return;const used=new Set(ACC.filter(a=>a.status==='approved'&&a.pid).map(a=>a.pid));let ok=0,skip=0;
 for(const e of [...ACCCK]){const x=ACC.find(a=>a.email===e);if(!x){continue}const ex={};
  if(st==='approved'){const I=accInfo(x);if(!I.can||(I.pid&&used.has(I.pid))){skip++;continue}if(I.pid)used.add(I.pid);ex.pid=I.pid;ex.kind=x.kind||'cadet'}else ex.pid='';
  try{if(st==='approved')await window.CLOUD.setAccess(e,st,ex);else await window.CLOUD.delAccess(e);ok++}catch(z){skip++}}
 ACCCK.clear();R();toast((st==='approved'?'Дозволено: ':'Відхилено: ')+ok+(skip?' · пропущено: '+skip:''))}
async function accDel(e){if(!canEdit())return;try{await window.CLOUD.delAccess(e);toast('Запис видалено')}catch(x){toast('Не вдалося: '+(x.code||x.message))}}
function accSec(){
 const L=ACC.slice().sort((a,b)=>(a.t||0)-(b.t||0)),by=s=>L.filter(x=>x.status===s),P=by('pending'),A=by('approved');
 const owners=(window.CLOUD&&window.CLOUD.owners)||[];
 let h='<div class="st">Заявки, глядачі, редактори</div>';
 const E=x=>esc(x.email),pn=x=>{const p=x.pid&&PP(x.pid);return p?esc(accPl(p)):(x.kind==='officer'?'Офіцер':'')};
 const btn=(c,f,t,dis)=>`<button class="${c} sm"${dis?' disabled':''} onclick="${f}">${t}</button>`;
 const who=(x,extra)=>`<b>${esc(accNm(x)||x.email)}</b>${x.rank?` · ${esc(x.rank)}`:''}<br><span class="mu">${E(x)}</span>${extra||''}`;
 const dn=x=>esc(nrm(x.name+' '+(x.pat||'')+' '+x.email));
 const grpOrd=(a,b)=>a==='__off'?1:b==='__off'?-1:String(a).localeCompare(String(b),'uk',{numeric:true});
 const gt=k=>k==='__off'?'Офіцери':'Група '+esc(k);
 const tb=(k,t,n)=>`<button class="${ACCT===k?'on':''}" onclick="ACCT='${k}';R()">${t}${n?' '+n:''}</button>`;
 h+=`<div class="seg">${tb('req','Заявки',P.length)}${tb('ok','Глядачі',A.length)}${tb('ed','Редактори',owners.length+EDL.length)}</div>`;
 const srch=`<input type="search" placeholder="🔍 Пошук за прізвищем чи поштою" oninput="accF(this.value)" style="margin:2px 0 6px">`;
 const grouped=(arr,rowf,head)=>{const G={};arr.forEach(x=>(G[accGk(x)]=G[accGk(x)]||[]).push(x));return Object.keys(G).sort(grpOrd).map(k=>head(k,G[k])+G[k].map(rowf).join('')).join('')};
 if(ACCT==='req'){
  h+=`<div class="hint">Курсант подає заявку зі званням, групою та ПІБ, офіцер — зі званням і ПІБ. Прізвище курсанта перевіряється за списком «Люди»; на одного курсанта — одна пошта.</div>`+srch;
  if(ACCCK.size)h+=`<div class="cf" style="position:sticky;top:0;z-index:2"><span><b>Вибрано: ${ACCCK.size}</b></span><span style="display:flex;gap:6px;flex-wrap:wrap">${btn('pri',"accBulk('approved')",'Дозволити вибраних')}${btn('sec',"accBulk('denied')",'Відхилити')}${btn('sec','ACCCK.clear();R()','Зняти вибір')}</span></div>`;
  const prow=x=>{const I=accInfo(x);return `<div class="cf accr" data-n="${dn(x)}" style="align-items:flex-start"><label class="chk" style="margin:0;flex:1;align-items:flex-start"><input type="checkbox"${ACCCK.has(x.email)?' checked':''}${I.can?'':' disabled'} onchange="accTg('${ejs(x.email)}',this.checked)"><span>${who(x,`<br><span style="color:${I.col}">${I.msg}</span>${I.sel}`)}</span></label><span style="display:flex;gap:6px;flex-wrap:wrap">${btn('pri',`accSet('${ejs(x.email)}','approved')`,'Дозволити',!I.can)}${btn('sec',`accSet('${ejs(x.email)}','denied')`,'Відхилити')}</span></div>`};
  h+=P.length?grouped(P,prow,(k,A2)=>{const sel=A2.filter(x=>accInfo(x).can),all=sel.length>0&&sel.every(x=>ACCCK.has(x.email));
   return `<div class="hint" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px"><b>${gt(k)} · ${A2.length}</b><label class="chk" style="margin:0"><input type="checkbox"${all?' checked':''}${sel.length?'':' disabled'} onchange="accGrp('${ejs(k)}',this.checked)"> вибрати всіх (${sel.length})</label></div>`}):`<div class="hint">Нових заявок немає.</div>`}
 else if(ACCT==='ok'){
  h+=`<div class="hint">Ці люди бачать графік (лише перегляд).</div>`+(A.length?srch+grouped(A,x=>`<div class="cf accr" data-n="${dn(x)}"><span>${who(x,pn(x)?'<br><span class="mu">'+pn(x)+'</span>':'')}</span><span style="display:flex;gap:6px;flex-wrap:wrap">${btn('sec',`accSet('${ejs(x.email)}','denied')`,'Відкликати')}</span></div>`,(k)=>`<div class="hint" style="margin-top:8px"><b>${gt(k)}</b></div>`):`<div class="hint">Поки нікому не надано доступ.</div>`)}
 else{
  h+=`<div class="hint">Редактор може змінювати графік і давати доступ глядачам. Додавати й прибирати редакторів можуть лише власники.</div>`;
  h+=owners.map((m,i)=>{const r=EDI.find(z=>z.email===m),n=r&&r.name?accNm(r):'';return`<div class="cf"><span><b>${esc(n||m)}</b><br><span class="mu">${n?esc(m)+' · ':''}власник — прибрати не можна</span></span></div>${!n&&isOwn()?`<div class="row2" style="align-items:center;margin:-2px 0 8px"><input type="text" id="own_${i}" maxlength="60" placeholder="Прізвище І. П." aria-label="Прізвище та ініціали власника"><button class="sec" onclick="ownNm(${i})">Зберегти</button></div>`:''}`}).join('');
  h+=EDL.filter(m=>!owners.includes(m)).map(m=>{const r=EDI.find(i=>i.email===m);return `<div class="cf"><span><b>${esc(r&&r.name?accNm(r):m)}</b><br><span class="mu">${r&&r.name?esc(m)+' · ':''}редактор</span></span>${isOwn()?`<span>${btn('sec',`edDel('${ejs(m)}')`,CF==='ed:'+m?'Точно прибрати?':'Прибрати')}</span>`:''}</div>`}).join('');
  if(isOwn())h+=`<div class="st" style="margin-top:12px">Дати доступ редактора</div><div class="hint">Вкажіть пошту акаунта Google. Щоб підтвердити, напишіть слово <b>ПІДТВЕРДИТИ</b> великими літерами.</div>
  <input type="email" id="ed_e" placeholder="Пошта (Gmail)" value="${esc(EDE)}" oninput="EDE=this.value;edIn()" autocomplete="off" autocapitalize="none" style="margin:4px 0">
  <input type="text" id="ed_w" placeholder="Напишіть: ПІДТВЕРДИТИ" value="${esc(EDW)}" oninput="EDW=this.value;edIn()" autocomplete="off" style="margin:4px 0">
  <button class="pri wide" id="ed_b" onclick="edAdd()"${edOk()?'':' disabled'}>Дати доступ редактора</button>`}
 return h}
/* додавати й прибирати редакторів можуть лише власники (те саме перевіряють правила бази) */
const isOwn=()=>{const C=window.CLOUD;return!!(C&&C.owners&&C.email&&C.owners.includes(String(C.email()||'').toLowerCase()))};
const edOk=()=>EDW==='ПІДТВЕРДИТИ'&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(EDE.trim());
function edIn(){const b=$('ed_b');if(b)b.disabled=!edOk()}
/* прізвище та ініціали власника зберігаються в базі, а не в коді: код сайту відкритий для всіх */
async function ownNm(i){if(!isOwn())return;const m=(window.CLOUD.owners||[])[i],t=(($('own_'+i)||{}).value||'').replace(/\./g,'. ').trim().split(/\s+/).filter(Boolean),c=s=>String(s||'').replace(/\./g,'');
 if(!m||t.length<2||!c(t[1]))return toast('Впишіть прізвище та ініціали, напр.: Шевченко Т. Г.');
 try{await window.CLOUD.saveMyName(t[0]+' '+c(t[1]),c(t[2]),m);toast('Збережено ✓')}catch(e){console.error(e);toast('Не вдалося зберегти: '+(e.code||e.message))}}
async function edAdd(){if(!canEdit())return;if(!isOwn())return toast('Додавати редакторів може лише власник');if(EDW!=='ПІДТВЕРДИТИ')return toast('Напишіть слово ПІДТВЕРДИТИ великими літерами');
 const m=EDE.trim().toLowerCase();if(!edOk())return toast('Вкажіть правильну пошту');
 const owners=(window.CLOUD&&window.CLOUD.owners)||[];if(owners.includes(m)||EDL.includes(m))return toast('Ця пошта вже має доступ редактора');
 /* стає редактором — зникає зі списку глядачів; дані заявки зберігаємо, щоб повернути, якщо доступ редактора заберуть */
 const ex=ACC.find(x=>x.email===m),info=EDI.filter(i=>i.email!==m);
 if(ex)info.push({email:m,name:ex.name||'',pat:ex.pat||'',kind:ex.kind||'',grp:ex.grp||'',rank:ex.rank||'',pid:ex.pid||''});
 try{await window.CLOUD.editorsChange({list:[...EDL,m],info,delAccess:ex?m:'',what:'+'+m});EDE='';EDW='';toast('Доступ редактора надано: '+m+(ex?' (прибрано зі списку глядачів)':''));R()}catch(x){toast('Не вдалося: '+(x.code||x.message))}}
async function edDel(m){if(!canEdit())return;if(!isOwn())return toast('Прибирати редакторів може лише власник');if(!ask('ed:'+m))return;
 /* перестає бути редактором — з’являється серед глядачів (перегляд) */
 const rec=EDI.find(i=>i.email===m)||{},by=(window.CLOUD&&window.CLOUD.email&&window.CLOUD.email())||'';
 const pid=rec.pid&&!ACC.some(a=>a.pid===rec.pid&&a.status==='approved')?rec.pid:'';
 const back={email:m,name:rec.name||'',pat:rec.pat||'',status:'approved',kind:rec.kind||'officer',grp:rec.grp||'',rank:rec.rank||'',pid,by,t:Date.now(),t2:Date.now()};
 try{await window.CLOUD.editorsChange({list:EDL.filter(v=>v!==m),info:EDI.filter(i=>i.email!==m),setAccess:back,what:'-'+m});toast('Доступ редактора прибрано, залишився перегляд: '+m)}catch(x){toast('Не вдалося: '+(x.code||x.message))}}
window.onCloudData=(M,MO)=>{try{cloudData(M,MO)}catch(e){console.error(e);CERR='Не вдалося прочитати дані зі спільної бази: '+e.message;CST='error';R()}};
/* глядач: дні, які відкрилися вже після останнього візиту редактора */
let AHD={},AHN=0,AHT='',AHL=null;
async function aheadLoad(){if(ROLE!=='vw'||!AHL||!window.CLOUD||!window.CLOUD.ahead)return;const n=++AHN,T=today(),vd=((AHL[0]&&AHL[0].set)||{}).vd|0,L=[];AHT=T;
 for(let i=0;i<vd;i++){const d=addD(T,i),m=AHL[1][d.slice(0,7)];if(!(m&&m.d&&m.d[d.slice(8)]))L.push(d)}
 const r=await Promise.all(L.map(d=>window.CLOUD.ahead(d)));if(n!==AHN||ROLE!=='vw'||!AHL)return;
 const A={};L.forEach((d,i)=>{const v=r[i]===undefined?AHD[d]:r[i];if(v)A[d]=v});if(JSON.stringify(A)===JSON.stringify(AHD))return;AHD=A;cloudData(AHL[0],AHL[1],true)}
function cloudData(M,MO,again){
 const days=ROLE==='vw'?{...AHD}:{};if(!again){AHL=[M,MO];if(ROLE==='vw')setTimeout(aheadLoad,0)}
 for(const m in MO){const dd=(MO[m]&&MO[m].d)||{};for(const k in dd)days[m+'-'+k]=dd[k]}
 CEMPTY=!M||!(M.people||M.types);
 S=migrate({people:Object.values((M&&M.people)||{}),types:Object.values((M&&M.types)||{}),conf:Object.values((M&&M.conf)||{}),set:(M&&M.set)||{},days});
 PREV=CEMPTY?{}:ents(S);LASTJ=CEMPTY?'':JSON.stringify(S);const first=CST!=='ready';CST='ready';
 if(!CEMPTY&&canEdit()){ensureDay(LASTJ);pubSync()}safeR();if(first&&!updBack()&&tab==='g')scrollToday()}
window.onCloudErr=e=>{console.error(e);const c=(e&&e.code)||'';
 CERR=c==='permission-denied'?'Немає доступу до бази. Перевірте правила (Rules) у Firebase.':'Помилка зʼєднання зі спільною базою: '+(c||e.message||e);
 if(CST!=='ready'){CST='error';R()}else toast(CERR)};
if(MODE==='cloud')setTimeout(()=>{if(CST==='boot'){CERR='Не вдалося завантажити модуль спільної бази. Перевірте інтернет і оновіть сторінку.';CST='error';R()}},20000);
function safeR(){const a=document.activeElement;
 if(a&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&!['checkbox','radio','file'].includes(a.type)))){PENDR=true;return}R()}
addEventListener('focusout',()=>setTimeout(()=>{if(PENDR){PENDR=false;R()}},0));

/* ---------- доступ до даних ---------- */
const PP=id=>S.people.find(p=>p.id===id);
const TY=id=>S.types.find(t=>t.id===id);
const active=()=>S.people.filter(p=>!p.gone);
const byName=(a,b)=>a.name.localeCompare(b.name,'uk');
const byK=k=>active().filter(p=>p.k===k);
const nm=id=>{const p=PP(id);return p?p.name:'?'};
const ND=()=>({s:{},ex:[]});
const mk=d=>S.days[d]||(S.days[d]=ND());
function slotOf(x,T){let sl=x.s[T.id];if(!sl)sl=x.s[T.id]={ids:[],pin:[]};const N=slN(sl,T);
 if(sl.ids.length<N)normSlot(sl,N);
 else if(sl.ids.length>N){const keep=Math.max(N,sl.ids.reduce((m,v,j)=>v?j+1:m,0));if(keep!==sl.ids.length)normSlot(sl,keep)}
 return sl}
const shownTypes=(d,x)=>S.types.filter(T=>(isOn(T,d,x)&&!isPR(T))||(x&&x.s[T.id]&&x.s[T.id].ids.some(Boolean)));
function isOn(T,d,x){const sl=x&&x.s[T.id];return sl&&typeof sl.on==='boolean'?sl.on:sched(T,d)}
/* черговий факультету (без гуртожитку). У дні, коли він заступає, допущені до ЧФ чи ПЧФ в інші наряди автоматично не ставляться */
const cfTs=()=>S.types.filter(T=>isCF(T)&&!isCG(T));
const cfRes=(p,d,x)=>cfTs().some(T=>isOn(T,d,x)&&(can(p,T)||canPF(p,T))&&!gNo(p,T,d));
const cfTx=(p,l)=>`${p.name} — у ${l} у день ЧФ (має допуск до ЧФ або ПЧФ)`;
/* постійні склади ЧФ + ПЧФ (S.set.cfp: a — ЧФ, b — ПЧФ): ці люди заступають у ЧФ лише разом.
   Нову пару можна скласти лише з тих, хто ще не в складі; склад, де хтось вибув, не діє */
const cpAll=()=>(S.set.cfp||[]).filter(z=>[z.a,z.b].every(i=>PP(i)&&!PP(i).gone));
const cpIn=id=>cpAll().some(z=>z.a===id||z.b===id),cpOk=(a,b)=>!(cpIn(a)||cpIn(b))||cpAll().some(z=>z.a===a&&z.b===b);
const cpTx=(a,b)=>`${a.name} і ${b.name} — не постійний склад ЧФ і ПЧФ`;
/* склад дня розбито: обидва місця зайняті, але ці двоє разом не заступають (обидва 📌 — свідомий вибір) */
function cpBad(x,T,IM){const s=isCF1(T)&&x.s[T.id];return!!(s&&s.ids[0]&&s.ids[1]&&PP(s.ids[0])&&PP(s.ids[1])&&!(s.pin[0]&&s.pin[1])&&!s.ids.some(i=>IM.has(i))&&!cpOk(s.ids[0],s.ids[1]))}
const activeTypes=(d,x)=>S.types.filter(T=>isOn(T,d,x));
/* усі місця дня: [ключ, індекс, id, рахується?, назва] */
function allSlots(x){const r=[];
 S.types.forEach(T=>{const sl=x.s[T.id];if(sl)sl.ids.forEach((v,j)=>r.push(['t:'+T.id,j,v,T.cnt,slLbl(T,sl,j)]))});
 for(const tid in x.s)if(!TY(tid))x.s[tid].ids.forEach((v,j)=>r.push(['t:'+tid,j,v,true,'видалений наряд']));
 x.ex.forEach((e,i)=>e.ids.forEach((v,j)=>r.push(['e:'+i,j,v,!exNc(e),e.n])));return r}
/* назва наряду для людини — без номера місця: «ДК», а не «ДК2» чи «ДК3» (будь-який днювальний — просто «ДК») */
const dutyLbl=z=>{const T=z[0].startsWith('t:')&&TY(z[0].slice(2));return!T||(T.lead&&z[1]===0)?z[4]:isCF(T)?(z[1]?pfS(T):T.short):isDK(T)?baseT(T).short:T.short};
const allIds=x=>allSlots(x).map(s=>s[2]).filter(Boolean);
const cntIds=x=>allSlots(x).filter(s=>s[3]&&s[2]).map(s=>s[2]);
function emptyCount(d,x){let n=0;activeTypes(d,x).forEach(T=>{if(T.man)return;const sl=x.s[T.id];n+=sl?sl.ids.filter(v=>!v).length:T.slots});x.ex.forEach(e=>n+=e.ids.filter(v=>!v).length);return n}
/* чи є хоч одна вільна цього дня людина для наряду (не відсутня, група заступає, ще не в наряді) */
function anyFor(d,T,x,pf){const u=new Set(x?allIds(x):[]);return active().some(p=>!u.has(p.id)&&(pf?canPF(p,T):can(p,T))&&av(p,d)&&!gNo(p,T,d))}
/* порожні місця, які було ким заповнити. Якщо заступити нікому (відпустка тощо) — це не зауваження */
function emptyReal(d,x){if(!emptyCount(d,x))return 0;let n=0;activeTypes(d,x).forEach(T=>{if(T.man)return;const sl=x.s[T.id],I=sl?sl.ids:Array(T.slots).fill('');
  if(isCF(T)){I.forEach((v,j)=>{if(!v&&anyFor(d,T,x,j>0))n++});return}
  const e=I.filter(v=>!v).length;if(e&&anyFor(d,T,x))n+=e});
 const e=x.ex.reduce((s,z)=>s+z.ids.filter(v=>!v).length,0);if(e){const u=new Set(allIds(x));if(active().some(p=>!u.has(p.id)&&av(p,d)))n+=e}
 return n}
function tidy(d){const x=S.days[d];if(!x)return;
 for(const tid in x.s){const sl=x.s[tid];if(!sl.ids.some(Boolean)&&typeof sl.on!=='boolean'&&!sl.comp)delete x.s[tid]}
 if(!Object.keys(x.s).length&&!x.ex.length&&!x.ok)delete S.days[d]}
function confMap(){const m={};S.conf.forEach(c=>{(m[c.a]||(m[c.a]=new Set())).add(c.b);(m[c.b]||(m[c.b]=new Set())).add(c.a)});return m}

/* ---------- облік (статистика) ---------- */
/* семестри: S.set.sem — дати початку. Відрізок {a,b}: a='' — від самого початку, b='' — триває */
function semList(){const D=(S.set.sem||[]).slice().sort();return['',...D].map((a,i)=>({a,b:D[i]?addD(D[i],-1):''}))}
const semOf=d=>semList().filter(r=>r.a<=d).pop();
const inSem=(r,d)=>d>=r.a&&(!r.b||d<=r.b);
/* M — місяць або день. «Всього», «у вихідні» й останній наряд рахуються за семестр цього дня (для поточного місяця — сьогоднішній семестр),
   а відстань між нарядами, тиждень і місяць — без огляду на семестр.
   sem — для «Підсумків»: лише цей семестр і лише наряди, що вже відбулися */
function stats(M,sem){const T0=today(),Q=sem||semOf(M.length>7?M:M===T0.slice(0,7)?T0:M+'-'+pad(dim(M))),sr=[Q.a?dnum(Q.a):0,Q.b?dnum(Q.b):9e9];M=M.slice(0,7);
 const t={};S.people.forEach(p=>t[p.id]={tot:0,we:0,mo:0,days:new Set(),last:0,cd:[],wd:[],sr});
 for(const d in S.days){const inS=inSem(Q,d);if(sem&&(d>=T0||(Q.b&&d>Q.b)))continue;const x=S.days[d],dn=dnum(d),w=dwe(d),inM=d.startsWith(M);
  if(sem&&!inS)continue;
  new Set(allIds(x)).forEach(i=>{const a=t[i];if(a)a.days.add(dn)});
  new Set(cntIds(x)).forEach(i=>{const a=t[i];if(!a)return;if(inS)a.tot++;a.cd.push(dn);if(w){if(inS)a.we++;a.wd.push(dn)}if(inM)a.mo++;if(inS&&dn>a.last)a.last=dn})}
 return t}
function unbump(t,id,d,counted){const a=t[id];if(!a)return;a.days.delete(dnum(d));if(counted){const dn=dnum(d),rm=L=>{const i=L.indexOf(dn);if(i>=0)L.splice(i,1)};a.tot--;rm(a.cd);if(dwe(d)){a.we--;rm(a.wd)}a.mo--}}
function bump(t,id,d,counted){const a=t[id];if(!a)return;const dn=dnum(d);a.days.add(dn);
 if(counted){a.tot++;a.cd.push(dn);if(dwe(d)){a.we++;a.wd.push(dn)}a.mo++;if(dn>a.last)a.last=dn}}
function gap(a,dn){for(let k=1;k<=6;k++)if(a.days.has(dn-k)||a.days.has(dn+k))return k;return 99}
/* межі періодів для дня dn: тиждень (пн–нд), місяць, півріччя, рік */
const PER={};function per(dn){if(PER[dn])return PER[dn];const D=new Date(dn*864e5),y=D.getUTCFullYear(),m=D.getUTCMonth(),U=(Y,M)=>Math.round(Date.UTC(Y,M,1)/864e5);
 const w0=dn-((D.getUTCDay()+6)%7);return PER[dn]={wk:[w0,w0+6],mo:[U(y,m),U(y,m+1)-1],hy:[U(y,m<6?0:6),U(y,m<6?6:12)-1],yr:[U(y,0),U(y+1,0)-1]}}
const inP=(L,r)=>{let n=0;for(const v of L)if(v>=r[0]&&v<=r[1])n++;return n};
/* скільки нарядів у людини за тиждень / місяць / півріччя / рік дня d */
function wins(a,d){const P=per(dnum(d));return{wk:inP(a.cd,P.wk),mo:inP(a.cd,P.mo),hy:inP(a.cd,P.hy),yr:inP(a.cd,P.yr),weY:inP(a.wd,P.yr)}}
/* «вартість» людини для дня: менше — раніше ставиться. Вирівнюємо за семестр (усі наряди, що рахуються, разом із ПР)
   (окремо за місяць не рахуємо: це заважало наздоганяти після відсутності), а також не частіше ніж раз на тиждень;
   у вихідні — хто менше ходив у вихідні за семестр (не за календарний рік: інакше 1 січня посеред семестру черга обнулялась би), і не ті, хто стояв цими ж або минулими/наступними вихідними */
/* новий семестр — усе з нуля: останній наряд, відпочинок, тиждень і сусідні вихідні беруться лише з нарядів цього семестру (a.sr),
   тож на його початку всі рівні й вибір випадковий. Через межу семестру діє тільки заборона «день у день» (gap у pick) */
function cost(a,w,dn){const[s0,s1]=a.sr,P=per(dn);let g=99;for(let k=1;k<=6;k++)if((dn-k>=s0&&a.days.has(dn-k))||(dn+k<=s1&&a.days.has(dn+k))){g=k;break}
 let c=a.tot*10+inP(a.cd,[Math.max(P.wk[0],s0),Math.min(P.wk[1],s1)])*40+(g<7?(7-g)*8:0)+a.last/1e7;
 if(w){c+=inP(a.wd,a.sr)*1000;for(const v of a.wd){if(v<s0||v>s1)continue;const k=Math.abs(v-dn);if(k>=1&&k<=2)c+=5000;else if(k>=5&&k<=9)c+=2000}}
 return c}
/* хто в цьому семестрі до дня d пропустив щонайменше 7 днів (відрядження, хвороба, група не заступала) */
const LAGX=2;
function awayD(p,d){const Q=semOf(d)||{a:''},m=dnum(d)-1,s0=Q.a?dnum(Q.a):0,D=new Set(),add=(a,b)=>{const y=Math.min(m,b?dnum(b):m);for(let k=Math.max(s0,a?dnum(a):y-30);k<=y&&D.size<7;k++)D.add(k)};
 (p.off||[]).forEach(o=>add(o.from,o.to));(S.set.goff||[]).forEach(r=>{if(!r.t&&r.g===(p.g||''))add(r.a,r.b)});return D.size>=7}
/* ліміт на місяць: хто відстав через відсутність, може взяти до LAGX нарядів понад ліміт, доки не наздожене
   людей із такими самими допусками; решті ліміт не змінюється */
const limW=(p,d)=>S.set.max+(awayD(p,d)?LAGX:0);
function limOf(p,st,d){const max=S.set.max,a=st[p.id];if(a.mo<max||a.mo>=max+LAGX||!awayD(p,d))return max;
 const k=z=>z.k+'|'+(z.t||[]).slice().sort().join(),me=k(p),L=active().filter(z=>z.id!==p.id&&k(z)===me&&!awayD(z,d)).map(z=>st[z.id].tot).sort((x,y)=>x-y);
 return L.length&&L[L.length>>1]-a.tot>=1?max+LAGX:max}
let CMAP={};
/* серед людей з однаковим навантаженням вибір випадковий, щоб повторне складання давало інший варіант:
   дата останнього наряду (вона вирішує лише між рівними) береться з розкидом JIT днів. 0 — без випадковості */
let JIT=10;
/* обирає до n людей по черзі (кожен наступний — з урахуванням уже обраних: конфлікти інтересів).
   Наряд день у день не ставиться ніколи (o.adj більше не послаблює це правило).
   Ліміт на місяць: спершу лише ті, в кого він не вичерпаний; понад ліміт — тільки якщо таких не лишилось */
function pick(c,st,d,n,u,o){const w=dwe(d),dn=dnum(d),uu=new Set(u),res=[];
 const ok=p=>!uu.has(p.id)&&av(p,d)&&gap(st[p.id],dn)>1&&!(CMAP[p.id]&&[...CMAP[p.id]].some(i=>uu.has(i)));
 const sorted=c.map(p=>[p,cost(st[p.id],w,dn)+(JIT?Math.random()*JIT/1e7:0)]).sort((a,b)=>a[1]-b[1]);
 for(const capOn of o.cap?[true,false]:[false])for(const e of sorted){if(res.length>=n)break;if(ok(e[0])&&(!capOn||st[e[0].id].mo<limOf(e[0],st,d))){res.push(e);uu.add(e[0].id)}}
 return res}

/* ---------- автоматичне складання ---------- */
function clearAuto(x,d){
 for(const tid in x.s){const sl=x.s[tid],T=TY(tid);
  sl.ids=sl.ids.map((v,j)=>sl.pin[j]?v:'');
  if(!T||(d&&!isOn(T,d,x)))if(!sl.pin.some(Boolean)&&typeof sl.on!=='boolean')delete x.s[tid]}
 x.ex.forEach(e=>{e.ids=e.ids.map((v,j)=>e.pin[j]?v:'')});
}
/* ЧФ із постійними складами. true — робити більше нічого; false — порожні місця заповнити тими, хто не в складах.
   Чергу між складами й рештою визначає навантаження обох людей разом */
function fillCP(x,d,st,T,u,sl){const P=cpAll(),w=dwe(d),dn=dnum(d);if(!P.length)return false;
 const may=(i,id,uu)=>{const p=PP(id);return p&&(i?canPF(p,T):can(p,T))&&!gNo(p,T,d)&&pick([p],st,d,1,uu,{cap:false}).length>0};
 const put=(i,id)=>{sl.ids[i]=id;sl.pin[i]=false;u.add(id);bump(st,id,d,T.cnt)};
 const val=L=>(T.cnt&&L.some(id=>st[id].mo>=limOf(PP(id),st,d))?1e9:0)+L.reduce((n,id)=>n+cost(st[id],w,dn),0)+Math.random()*JIT/1e7;
 const top=L=>L.map(z=>[z,val(z)]).sort((a,b)=>a[1]-b[1]).map(z=>z[0])[0];
 if(sl.ids[0]&&sl.ids[1])return true;
 const i0=sl.ids[0]?0:sl.ids[1]?1:-1;
 if(i0>=0){const h=sl.ids[i0],k=1-i0;if(!cpIn(h))return false;
  const m=top(P.filter(z=>(i0?z.b:z.a)===h).map(z=>[i0?z.a:z.b]).filter(z=>may(k,z[0],u)));if(m){put(k,m[0]);return true}
  /* напарник не може: поставленого вручну не чіпаємо (друге місце лишається порожнім), «авто» міняємо на інший склад */
  if(sl.pin[i0])return true;unbump(st,h,d,T.cnt);sl.ids[i0]='';u.delete(h)}
 const L=P.filter(z=>may(0,z.a,u)&&may(1,z.b,new Set([...u,z.a]))).map(z=>[z.a,z.b]);
 const F=active().filter(p=>!cpIn(p.id)&&!gNo(p,T,d)),c=pick(F.filter(p=>can(p,T)),st,d,1,u,{cap:T.cnt})[0];
 if(c){const Q=F.filter(p=>canPF(p,T)),u2=new Set([...u,c[0].id]),b=pick(Q.filter(p=>rnk(p)<=rnk(c[0])),st,d,1,u2,{cap:T.cnt})[0]||pick(Q,st,d,1,u2,{cap:T.cnt})[0];if(b)L.push([c[0].id,b[0].id])}
 const m=top(L);if(!m)return false;put(0,m[0]);put(1,m[1]);return true}
function fillType(x,d,st,T,u){if(T.man)return;
 const sl=slotOf(x,T),pool0=active().filter(p=>can(p,T)&&!gNo(p,T,d)&&(isCF1(T)||!cfRes(p,d,x)));let pool=pool0;
 /* ЧФ: черговий — з допущених до ЧФ, помічник — з допущених до ПЧФ (бажано не вищий за званням, ніж черговий) */
 if(isCF1(T)&&fillCP(x,d,st,T,u,sl))return;
 if(isCF(T)){sl.ids.forEach((v,i)=>{if(v)return;const P=active().filter(i?p=>canPF(p,T):p=>can(p,T)).filter(p=>!gNo(p,T,d)&&(isCF1(T)?!cpIn(p.id):!cfRes(p,d,x))),c0=i&&sl.ids[0]?PP(sl.ids[0]):null;
   let r=null;for(const Q of c0?[P.filter(p=>rnk(p)<=rnk(c0)),P]:[P])for(const adj of[false,true]){if(r)break;r=pick(Q,st,d,1,u,{cap:T.cnt,adj})[0]}
   if(r){sl.ids[i]=r[0].id;sl.pin[i]=false;u.add(r[0].id);bump(st,r[0].id,d,T.cnt)}});return}
 /* старший: на перше місце — сержантський склад, а якщо вільних немає — будь-хто допущений */
 if(T.lead&&!sl.ids[0]){let r=null;for(const P of[pool.filter(isLead),pool])for(const adj of[false,true]){if(r)break;r=pick(P,st,d,1,u,{cap:T.cnt,adj})[0]}
  if(r){sl.ids[0]=r[0].id;sl.pin[0]=false;u.add(r[0].id);bump(st,r[0].id,d,T.cnt)}}
 const free=sl.ids.map((v,i)=>v?-1:i).filter(i=>i>=0&&!(T.lead&&i===0));if(!free.length&&!T.lead)return;
 /* ЧП (крім старшого) і РЇ: сержантів — та сама частка, що серед днювальних (≈13,8%), рахуючи за місяць; решта — солдати.
    Не вистачає — ставить як може. Старший ЧП має бути найвищим за званням */
 if(T.lead||isRI(T)){const sk=!!T.lead,slots=sl.ids.map((v,i)=>i).filter(i=>!(sk&&i===0));
  const have=slots.filter(i=>sl.ids[i]&&isLead(PP(sl.ids[i]))).length,want=sgNeed(T,d,slots.length,sk);let put=have;
  free.forEach(i=>{let r=null;const sgt=put<want;
   const Ps=sgt?[pool.filter(isLead),pool]:[pool.filter(p=>!isLead(p)),pool];
   for(const P of Ps)for(const adj of[false,true]){if(r)break;r=pick(P,st,d,1,u,{cap:T.cnt,adj})[0]}
   if(r){sl.ids[i]=r[0].id;sl.pin[i]=false;u.add(r[0].id);bump(st,r[0].id,d,T.cnt);if(isLead(r[0]))put++}});
  return}
 const fixed=sl.ids.filter(Boolean).map(PP).filter(Boolean);
 const comp=sl.comp&&sl.comp.length===sl.ids.length?sl.comp:(T.comp&&T.comp.length===sl.ids.length?T.comp:'');let need=comp?comp.split(''):[];
 if(need.length)fixed.forEach(p=>{const i=need.indexOf(p.k);if(i>=0)need.splice(i,1);else need.pop()});
 const tryPick=(g,exact,adj)=>{const uu=new Set(u),res=[];let c=0;
  const P=pool.filter(p=>g==null||grp(p)===g),o={cap:T.cnt,adj};
  if(exact&&need.length){for(const k of CATS){const n=need.filter(z=>z===k).length;if(!n)continue;
    pick(P.filter(p=>p.k===k),st,d,n,uu,o).forEach(([p,cc])=>{res.push(p);uu.add(p.id);c+=cc})}}
  else pick(P,st,d,free.length,uu,o).forEach(([p,cc])=>{res.push(p);c+=cc});
  return{res,c}};
 const G=T.same?(fixed.length?[grp(fixed[0])]:[0,1]):[null];
 const steps=[[G,true],[G,false]];if(T.same)steps.push([[null],true],[[null],false]);
 /* порядок послаблень: склад → рівень → день у день */
 let best=null,part=null;
 const search=(stp)=>{outer:for(const adj of[false,true])for(const[gs,exact]of stp){
  for(const g of gs){const r=tryPick(g,exact,adj);
   if(r.res.length===free.length){if(!best||r.c<best.c)best=r}
   else if(!part||r.res.length>part.res.length)part=r}
  if(best)break outer}};
 /* ДК при ЧК-сержанті: зміна солдатів або зміна сержантів — обирається та, де в людей менше нарядів (рівномірність) */
 if(isDK(T)){let win=null,wpart=null;const O=dkOpts(x,d,fixed,T);
  /* у кожному варіанті (див. dkOpts) — спершу з потрібним складом дівчат/хлопців, потім без нього. Порівнюємо навантаження
     хлопців: дівчина є не в кожній зміні. Понад ліміт або не за складом, хоч потрібні люди є, — лише якщо інакше ніяк */
  let ws=0;const score=R=>{const M=R.filter(p=>p.k==='m'),L=M.length?M:R,g=R.length?grp(R[0]):0;
   return L.reduce((n,p)=>n+cost(st[p.id],dwe(d),dnum(d)),0)/(L.length||1)+(T.cnt&&R.some(p=>st[p.id].mo>=limOf(p,st,d))?1e6:0)
    +(CATS.some(k=>{const n=need.filter(z=>z===k).length;return n>R.filter(p=>p.k===k).length&&pool0.filter(p=>p.k===k&&grp(p)===g).length>=n})?1e5:0)};
  for(const f of O){best=null;part=null;pool=pool0.filter(f);search([[[null],true],[[null],false]]);
   if(best){const q=score(best.res);if(!win||q<ws){win=best;ws=q}}else if(part&&(!wpart||part.res.length>wpart.res.length))wpart=part}
  best=win;part=wpart;
  /* не вийшло дотримати ієрархію — ставить як може (день позначиться ⚠) */
  if(!best){pool=pool0;search(steps)}}
 else search(steps);
 const ord=k=>CATS.indexOf(k)===-1?9:['ch','f','m'].indexOf(k);
 const sel=(best||part||{res:[]}).res.slice().sort((a,b)=>ord(a.k)-ord(b.k));
 free.forEach((i,j)=>{const p=sel[j];if(p){sl.ids[i]=p.id;sl.pin[i]=false;u.add(p.id);bump(st,p.id,d,T.cnt)}});
}
function fillEx(x,d,st,e,u){const cnt=!exNc(e),pool=active().filter(p=>e.kd.includes(p.k)&&!cfRes(p,d,x));
 for(let j=0;j<e.c;j++){if(e.ids[j])continue;let r=null;
  for(const adj of[false,true]){r=pick(pool,st,d,1,u,{cap:cnt,adj})[0];if(r)break}
  if(r){e.ids[j]=r[0].id;e.pin[j]=false;u.add(r[0].id);bump(st,r[0].id,d,cnt)}}}
/* ЧК — завжди раніше за ДК (від ЧК залежить склад ДК), незалежно від порядку в «Налаштуваннях нарядів» */
/* ЧФ — найперший: людей із допуском мало, і їх не мають забрати інші наряди */
const isCF1=T=>isCF(T)&&!isCG(T),ordT=L=>[...L.filter(isCF1),...L.filter(isCH),...L.filter(T=>!isCH(T)&&!isCF1(T))];
function fillDay(x,d,st){CMAP=confMap();const u=new Set(allIds(x));
 ordT(activeTypes(d,x)).forEach(T=>{fillType(x,d,st,T,u);leadTop(x,T)});
 x.ex.forEach(e=>fillEx(x,d,st,e,u))}
/* заповнити лише вказані порожні місця [ключ, індекс]; інші порожні місця дня лишаються порожніми */
function refillAt(x,d,keys){if(!keys.length)return;const st=stats(d),u=new Set(allIds(x)),HOLD='\u0001';CMAP=confMap();
 const want=new Set(keys.map(([k,j])=>k+'|'+j)),held=[];
 allSlots(x).forEach(([k,j,i])=>{if(!i&&!want.has(k+'|'+j)){const s=k.startsWith('t:')?x.s[k.slice(2)]:x.ex[+k.slice(2)];s.ids[j]=HOLD;held.push([s,j])}});
 try{const ts=ordT([...new Set(keys.filter(([k])=>k.startsWith('t:')).map(([k])=>k.slice(2)))].map(TY).filter(Boolean));
 ts.forEach(T=>fillType(x,d,st,T,u));
 [...new Set(keys.filter(([k])=>k.startsWith('e:')).map(([k])=>+k.slice(2)))].forEach(i=>{if(x.ex[i])fillEx(x,d,st,x.ex[i],u)})}
 finally{held.forEach(([s,j])=>{s.ids[j]=''})}
 S.types.forEach(T=>leadTop(x,T))}
/* невідповідність ДК, яку редактор ще не дозволив для цього дня */
const dkOff=(x,D)=>[dkIssue(x,D),compIssue(x,D)].some(t=>t&&!okd(x,t));
/* ДК не відповідає ЧК за званнями або складом — перескладаємо «авто»-місця ДК цього дня (📌 лишаються).
   Якщо й так не виходить — повертаємо як було (лишиться зауваження) */
function fixDK(x,d,ex){if(d<today())return false;let ch=false;
 for(const D of dkList()){const sl=x.s[D.id];if(!sl||!dkOff(x,D))continue;
  if(!sl.ids.some((v,j)=>v&&!sl.pin[j]))continue;
  const old={ids:sl.ids.slice(),pin:sl.pin.slice()},st=stats(d);CMAP=confMap();
  sl.ids.forEach((v,j)=>{if(v&&!sl.pin[j]){unbump(st,v,d,D.cnt);sl.ids[j]=''}});
  fillType(x,d,st,D,new Set([...allIds(x),...(ex||[])]));
  if(dkIssue(x,D)||compIssue(x,D)||sl.ids.some(v=>!v)){sl.ids=old.ids;sl.pin=old.pin}else ch=true}
 return ch}
function monthDaysFrom(M){const T=today(),r=[];for(let k=1;k<=dim(M);k++){const d=M+'-'+pad(k);if(d>=T)r.push(d)}return r}
/* сьогоднішній наряд уже заступив — перескладаємо з завтра (сьогодні — лише якщо порожньо) */
function genDays(M){const T=today();return monthDaysFrom(M).filter(d=>d>T||!(S.days[d]&&allIds(S.days[d]).length))}
function refillDays(days){days.forEach(d=>{const x=S.days[d];if(!x)return;clearAuto(x,d);fillDay(x,d,stats(d));tidy(d)})}
let ODAY='';
/* вартова служба в дні: додати всі її наряди (порожні — люди ставляться вручну) / прибрати всі */
function vsAdd(d){if(!canEdit())return;snap();const x=mk(d);S.types.filter(isVS).forEach(T=>{const sl=slotOf(x,T);if(sched(T,d))delete sl.on;else sl.on=true;delete sl.n;normSlot(sl,T.slots)});save();R()}
function vsOff(d){if(!canEdit())return;snap();const x=mk(d);S.types.filter(isVS).forEach(T=>{const sl=slotOf(x,T);if(sched(T,d))sl.on=false;else delete sl.on;sl.ids=sl.ids.map(()=>'');sl.pin=sl.pin.map(()=>false)});tidy(d);save();R();toast('Вартову службу прибрано з дня',{l:'Скасувати',f:doUndo})}
/* створити вартову службу (один раз) */
function vsCreate(){if(!canEdit()||S.types.some(isVS))return;snap();
 const L=[['Варта','Помічник начальника варти','ПНВ',1,'m'],['Варта','Вартовий','Варта',3,'m'],['КПП','Черговий КПП','ЧКПП',1,''],['КПП','Помічник чергового КПП','ПЧКПП',2,''],['КТП','Днювальний парку','ДП',3,'m'],['Тех. територія','Черговий тех. території','ЧТТ',1,'m'],['Тех. територія','Днювальний тех. території','ДТТ',2,'m']];
 L.forEach(([sub,name,short,slots,sex])=>S.types.push(normType({id:uid('t'),grp:'vs',man:true,sub,name,short,slots,sex,cats:['m','f'],comp:'',same:false,cnt:true,wd:[],o:S.types.length},S.types.length)));
 save();R();toast('Вартову службу додано',{l:'Скасувати',f:doUndo})}
function delVS(){if(S.types.some(t=>isVS(t)&&t.fix)||!ask('dtvs'))return;snap();S.types.filter(isVS).map(t=>t.id).forEach(delT0);save();R();toast('Вартову службу видалено',{l:'Скасувати',f:doUndo})}
/* скласти / перескласти графік: одна кнопка, період — у двох датах над нею.
   Типово — усі дні відкритого місяця, що лишилися */
let REG={M:'',a:'',b:''};
const regDays=(a,b)=>{const T=today(),L=[];if(isDate(a)&&isDate(b)&&dnum(b)-dnum(a)<=366)for(let d=a;d<=b;d=addD(d,1))if(d>T||(d===T&&!(S.days[d]&&allIds(S.days[d]).length)))L.push(d);return L};
function regP(){const L=genDays(MONTH);return L.length?{a:L[0],b:L[L.length-1]}:null}
function regInit(){const P=regP();if(REG.M!==MONTH||!isDate(REG.a)||!isDate(REG.b)||(P&&REG.b<P.a&&REG.b<=today()))REG=P?{M:MONTH,...P}:{M:MONTH,a:'',b:''}}
function regLbl(){const L=regDays(REG.a,REG.b);if(!L.length)return'';const a=L[0],b=L[L.length-1],re=L.some(d=>S.days[d]&&allIds(S.days[d]).length);
 return(re?'Перескласти':'Скласти')+' графік · '+(a===b?fdl(a):a.slice(0,7)===b.slice(0,7)?+a.slice(8)+'–'+fdl(b):fdl(a)+' – '+fdl(b))}
function regBox(){regInit();const l=regLbl();
 return`<div class="row2" style="margin:0 0 10px"><label class="dl">з<input type="date" id="rga" value="${REG.a}" min="${today()}" onchange="regSet('a')"></label><label class="dl">по<input type="date" id="rgb2" value="${REG.b}" min="${today()}" onchange="regSet('b')"></label></div>
 <button class="pri" id="rgo" onclick="genRange()"${l?'':' disabled'}>${l||'Оберіть дати від сьогодні'}</button>
 ${dutTs().length?`<div class="hint">${(L=>L.length?'Позначено: '+L.map(([T,R])=>`${esc(dutN(T))} — <b>${R.map(cfP).join(', ')}</b>`).join('; ')+'.':'Днів для разових нарядів (ЧФ тощо) у цьому місяці не позначено.')(dutAll(MONTH))} <button class="sec sm" onclick="cfGo()">Дні нарядів</button></div>`:''}
 <div class="hint">Те, що ви поставили вручну (📌), не зміниться. Минулі дні й сьогоднішній наряд не чіпає.${Object.values(S.days).some(x=>x.ap)?' Затверджені дні, склад яких зміниться, треба буде затвердити ще раз.':''}</div>`}
/* дати змінюються без перемальовування полів — можна спокійно вводити з клавіатури */
function regSet(w){const A=$('rga'),B=$('rgb2');if(isDate(A.value)&&isDate(B.value)&&B.value<A.value){if(w==='a')B.value=A.value;else A.value=B.value}
 REG.a=A.value;REG.b=B.value;const l=regLbl(),g=$('rgo');g.disabled=!l;g.textContent=l||'Оберіть дати від сьогодні'}
function genRange(){if(!canEdit())return;const a=REG.a,b=REG.b;if(!isDate(a)||!isDate(b)||b<a)return toast('Оберіть дати: з якого по яке число');
 if(dnum(b)-dnum(a)>366)return toast('Не більше року за раз');if(!active().length||!S.types.length)return toast('Немає людей або видів нарядів');
 const days=regDays(a,b);if(!days.length)return toast('У цьому періоді немає днів для складання');
 const re=days.some(d=>S.days[d]&&allIds(S.days[d]).length)?'Перескладено':'Складено',per=days.length===1?fdl(days[0]):`з ${fdl(days[0])} по ${fdl(days[days.length-1])}`;
 snap();days.forEach(d=>{if(S.days[d])clearAuto(S.days[d],d)});const J0=JSON.stringify(days.map(d=>S.days[d]||null));
 const put=J=>JSON.parse(J).forEach((x,k)=>{if(x)S.days[days[k]]=x;else delete S.days[days[k]]});
 const run=j=>{put(J0);JIT=j;let emp=0;
  /* спершу ЧФ, далі ЧГ і ПЧЧ (допущених мало) на весь період: інакше ЧК чи ДК напередодні «день у день» забрали б потрібних там людей */
  CMAP=confMap();for(const f of[isCF1,T=>isCG(T)||isPV(T)])days.forEach(d=>{const x=S.days[d];if(x)activeTypes(d,x).filter(f).forEach(T=>fillType(x,d,stats(d),T,new Set(allIds(x))))});
  days.forEach(d=>{const x=mk(d);fillDay(x,d,stats(d));emp+=emptyCount(d,x);tidy(d)});
  const ix=index();return{emp,iss:days.reduce((n,d)=>n+(S.days[d]?issues0(d,S.days[d],ix).length:0),0),J:JSON.stringify(days.map(d=>S.days[d]||null))}};
 /* розрахунок без випадковості — мірка: випадковий варіант беремо, лише якщо в ньому не більше порожніх місць і зауважень */
 let emp=0;try{const b=run(0);let ok=null;for(let k=0;k<6&&!ok;k++){const r=run(10);if(r.emp<=b.emp&&r.iss<=b.iss)ok=r}if(!ok)put(b.J);emp=(ok||b).emp}finally{JIT=10}
 save();R();
 toast(emp?`${re} ${days.length} ${pl(days.length,'день','дні','днів')}; ${emp} ${pl(emp,'місце','місця','місць')} не заповнено — не вистачає вільних людей`:`${re} ${per} ✓`,{l:'Скасувати',f:doUndo})}
/* вибір людини в наряд — вікно з пошуком замість звичайного списку */
function pkOpen(ev,sid,lab){const sel=$(sid);if(!sel)return;ev.preventDefault();sel.blur();
 let o=$('pk');if(o)o.remove();o=document.createElement('div');o.id='pk';o.className='pk';
 const items=[];let grp='';for(const n of sel.children){if(n.tagName==='OPTGROUP'){for(const c of n.children)items.push({g:n.label,v:c.value,t:c.textContent,dis:c.disabled})}else if(n.value||!sid.startsWith('ad_'))items.push({g:'',v:n.value,t:n.textContent,dis:n.disabled})}
 o.innerHTML=`<div class="pkb" role="dialog" aria-label="${lab}"><div class="pkh"><b>${lab}</b><button class="sec sm" style="width:auto" onclick="pkClose()" aria-label="Закрити">✕</button></div><input type="search" id="pkq" placeholder="Пошук за прізвищем…" autocomplete="off"><div class="pkl" id="pkl"></div></div>`;
 document.body.appendChild(o);o.addEventListener('click',e=>{if(e.target===o)pkClose()});
 const draw=()=>{const q=($('pkq').value||'').trim().toLowerCase();let h='',g=null;
  items.filter(it=>!q||it.v===''||it.t.toLowerCase().includes(q)).forEach(it=>{if(q&&it.v==='')return;if(it.g!==g){g=it.g;if(g)h+=`<div class="pkg">${esc(g)}</div>`}
   h+=`<button class="pki${it.v===sel.value?' on':''}"${it.dis?' disabled':''} data-v="${esc(it.v)}">${esc(it.t)}</button>`});
  $('pkl').innerHTML=h||'<div class="hint" style="padding:10px">Нікого не знайдено</div>'};
 $('pkl').addEventListener('click',e=>{const b=e.target.closest('.pki');if(!b||b.disabled)return;const v=b.dataset.v;pkClose();if(v!==sel.value){sel.value=v;sel.dispatchEvent(new Event('change'))}});
 $('pkq').addEventListener('input',draw);$('pkq').addEventListener('keydown',e=>{if(e.key==='Escape')pkClose();if(e.key==='Enter'){const b=$('pkl').querySelector('.pki:not([disabled])'+(($('pkq').value||'').trim()?'':':not(.x)'));if(b&&($('pkq').value||'').trim())b.click()}});
 draw();pkFit();
 /* фокус — одразу, у самому натисканні: інакше телефон не відкриває клавіатуру і треба натискати ще раз */
 $('pkq').focus({preventScroll:true})}
/* вікно вибору тримається у видимій частині екрана — над клавіатурою телефона */
function pkFit(){const o=$('pk'),v=window.visualViewport;if(!o||!v)return;o.style.top=v.offsetTop+'px';o.style.height=v.height+'px';o.style.bottom='auto'}
if(window.visualViewport){visualViewport.addEventListener('resize',pkFit);visualViewport.addEventListener('scroll',pkFit)}
function pkClose(){const o=$('pk');if(o)o.remove()}
/* замінити одну людину в наряді іншою (за тими самими правилами); інші місця не змінюються.
   Повторні натискання йдуть по колу: кого вже показано на цьому місці (REOS), удруге не ставимо, доки є інші не гірші варіанти;
   коли підхожі скінчилися (далі лише понад ліміт чи з порушенням складу) — коло починається спочатку */
const REOS={};
function reOne(d,tid,i){if(!canEdit())return;const x=mk(d),T=TY(tid);if(!T)return;const sl=slotOf(x,T),old=sl.ids[i];if(!old)return;snap();
 const rk=d+'|'+tid+(T.lead?'':'|'+i),was=REOS[rk],seen=was&&Date.now()-was.t<6e5?was.L.slice():[];if(!seen.includes(old))seen.push(old);
 /* є постійні склади ЧФ — міняємо обох разом (крім того, кого закріплено 📌) */
 const k2=isCF1(T)&&cpAll().length&&!sl.pin[1-i]?1-i:-1,old2=k2>=0?sl.ids[k2]:'',pin0=sl.pin[i];if(k2>=0)sl.ids[k2]='';
 sl.ids[i]='';sl.pin[i]=false;
 const keep=sl.ids.map((v,j)=>j!==i&&v&&!sl.pin[j]);keep.forEach((k,j)=>{if(k)sl.pin[j]=true});
 CMAP=confMap();
 const go=L=>{sl.ids[i]='';if(k2>=0)sl.ids[k2]='';const st=stats(d);fillType(x,d,st,T,new Set([...allIds(x),...L]));const v=sl.ids[i];
  return{v,q:v&&(k2<0||sl.ids[k2])?(isDK(T)&&(dkIssue(x,T)||compIssue(x,T))?2:0)+(T.cnt&&st[v].mo>limW(PP(v),d)?1:0):9}};
 let r=go(seen),again=false;if(seen.length>1&&r.q){const r2=go([old]);if(r2.q<r.q)again=true;else r=go(seen)}
 REOS[rk]={t:Date.now(),L:again?[old,sl.ids[i]]:[...seen,sl.ids[i]].filter(Boolean)};
 keep.forEach((k,j)=>{if(k)sl.pin[j]=false});
 if(isCF1(T)&&cpAll().length&&r.q===9&&!(again&&sl.ids[i]&&(k2<0||sl.ids[k2]))){sl.ids[i]=old;sl.pin[i]=pin0;if(k2>=0){sl.ids[k2]=old2;sl.pin[k2]=false}tidy(d);R();return toast('Немає іншого складу ЧФ і ПЧФ, вільного цього дня')}
 /* новий ЧК іншого рівня — ДК перескладається під нього. Заміна одного днювального інших не чіпає:
    якщо склад не збігся, лишається зауваження */
 const dk=isCH(T)&&fixDK(x,d,[old]),bad=isDK(T)&&!!(dkIssue(x,T)||compIssue(x,T));
 const n=sl.ids[i];leadTop(x,T);tidy(d);save();R();
 toast(dk?`${nm(old)} → ${nm(n)} · ДК перескладено під нового ЧК`:n?`${nm(old)}${k2>=0&&old2?' + '+nm(old2):''} → ${nm(n)}${k2>=0&&sl.ids[k2]?' + '+nm(sl.ids[k2]):''}${bad?' · склад ДК не за правилами, перевірте зауваження':''}${again?` · показано всіх, хто підходить (${seen.length}), далі по колу`:''}`:'Немає кого поставити замість — місце порожнє',{l:'Скасувати',f:doUndo})}
/* чергова служба в дні: заповнити порожні місця ЧК і ДК (спершу ЧК — від нього залежить склад ДК); хто вже стоїть — лишається */
function csFill(d,c,k){if(!canEdit())return;const x=mk(d);snap();CMAP=confMap();const st=stats(d);
 for(const id of new Set([c,k]))fillType(x,d,st,TY(id),new Set(allIds(x)));const e=[...new Set([c,k])].reduce((n,id)=>n+slotOf(x,TY(id)).ids.filter(v=>!v).length,0);tidy(d);save();R();
 toast(c===k?(e?`«${TY(c).short}»: ${e} ${pl(e,'місце','місця','місць')} не заповнено — немає вільних людей`:`«${TY(c).short}» розставлено ✓`):e?`Чергова служба: ${e} ${pl(e,'місце','місця','місць')} не заповнено — немає вільних людей`:'Чергову службу розставлено ✓',{l:'Скасувати',f:doUndo})}
function csAdd(d,c,k){if(!canEdit())return;snap();const x=mk(d);CMAP=confMap();const st=stats(d);
 for(const id of[c,k]){const T=TY(id),sl=slotOf(x,T),q=d+'|'+id,n=id===k&&ADDN[q]?ADDN[q]:T.slots;delete ADDN[q];if(sched(T,d))delete sl.on;else sl.on=true;if(n===T.slots)delete sl.n;else sl.n=n;sl.ids=sl.ids.slice(0,n);sl.pin=sl.pin.slice(0,n);normSlot(sl,n);if(d>=today())fillType(x,d,st,T,new Set(allIds(x)))}
 tidy(d);save();R();const e=emptyCount(d,x);toast(e?`${csN(TY(c))}: ${e} ${pl(e,'місце','місця','місць')} не заповнено`:`${csN(TY(c))} додано ✓`,{l:'Скасувати',f:doUndo})}
function csOff(d,c,k){if(!canEdit())return;snap();const x=mk(d);for(const id of[c,k]){const T=TY(id),sl=slotOf(x,T),def=sched(T,d);if(def)sl.on=false;else delete sl.on;sl.ids=sl.ids.map(()=>'');sl.pin=sl.pin.map(()=>false)}tidy(d);save();R();toast('Чергову службу прибрано з дня',{l:'Скасувати',f:doUndo})}
/* разові наряди (ЧФ, ЧК2, ДК2 …) на кілька днів поспіль: з такого-то по таке-то число */
const rangeTypes=()=>S.types.filter(T=>!isPR(T)&&!T.wd.length&&!(isVS(T)&&T!==S.types.find(isVS))&&!(isDK(T)&&S.types.some(c=>isCH(c)&&c.id===T.pair&&!c.wd.length)));
/* наряд(и) для обраного пункту: для ЧК з парою — ЧК і його ДК разом */
const rangeSet0=T=>{if(isVS(T))return S.types.filter(isVS);const D=isCH(T)&&dkOf(T);return D&&!D.wd.length?[T,D]:[T]};
const rangeName=T=>{if(isVS(T))return'Вартова служба (вручну)';const L=rangeSet0(T);return L.length>1?csN(T):T.name+' ('+T.short+')'};
let RNG={ts:null,a:'',b:''};
function rngTg(id){RNG.ts=RNG.ts.includes(id)?RNG.ts.filter(x=>x!==id):[...RNG.ts,id];R()}
/* групи, що не заступають: яка група, в який наряд, з якого по яке число */
let GNT='';/* обраний наряд; '' — усі */
/* при кожному відкритті сайту всі розділи згорнуті (rng: true = згорнуто; решта: true = розгорнуто) */
let FOLD={rng:true};try{localStorage.removeItem('nar_fold')}catch(e){}
/* розділи всередині «Налаштування графіка»: відкритий лише один; значення — стан «згорнуто» */
const GSEC={cf:false,abs:false,brk:false,rng:true,hol:false,gm:false};
function foldTg(k){
 if(k==='gs'||(k in GSEC&&!!FOLD[k]===GSEC[k]))for(const q in GSEC)if(q!==k)FOLD[q]=GSEC[q];
 FOLD[k]=!FOLD[k];CF='';if(!FOLD.gs||!FOLD.abs)MS=null;R()}
/* один пункт на вкладці «Графік», у якому зібрано всі інші */
function gsBox(){const op=!!FOLD.gs;
 let h=`<button class="foldh" onclick="foldTg('gs')" aria-expanded="${op}"><span class="st" style="margin:0">⚙ Налаштування графіка</span><span class="mu" style="font-size:13px">${op?'сховати ▾':'показати ▸'}</span></button>`;
 if(!op)return h;
 return h+`<div class="gs">${[cfBox(),absBox(),brkBox(),rangeBox(),holBox(),gmBox(),`<button class="foldh" onclick="histOpen()"><span class="st" style="margin:0">Історія змін</span><span class="mu" style="font-size:13px">відкрити ▸</span></button>`,`<button class="foldh" onclick="openSh({t:'types'})"><span class="st" style="margin:0">Налаштування нарядів</span><span class="mu" style="font-size:13px">відкрити ▸</span></button>`].filter(Boolean).map(b=>`<div>${b}</div>`).join('')}</div>`}
const foldH=(k,t,note)=>`<button class="foldh" onclick="foldTg('${k}')" aria-expanded="${!FOLD[k]}"><span class="st" style="margin:0">${t}</span><span class="mu" style="font-size:13px">${note||''} ${FOLD[k]?'▸':'▾'}</span></button>`;
/* дні разових нарядів: редактор лише позначає, з якого по яке число заступає наряд (ЧФ, ЧГ, ПЧЧ, ЧК2 з ДК2, ЧП …);
   людей підбирає «Скласти графік». Щоденних (вони й так щодня) і тих, що складають лише вручну, тут немає */
let CFD={a:'',b:'',M:'',ts:null};
const dutTs=()=>{const L=S.types.filter(T=>!T.man&&T.wd.length<7&&!(isDK(T)&&S.types.some(c=>isCH(c)&&c.id===T.pair&&rangeSet0(c).includes(T))));return[...L.filter(isCF1),...L.filter(T=>!isCF1(T))]};
const dutN=T=>rangeSet0(T).length>1?csN(T):T.short;
/* дні, коли наряд заступає понад свій звичайний розклад (для ЧФ — усі його дні) */
const dutOn=(T,d)=>isOn(T,d,S.days[d])&&(isCF1(T)||!sched(T,d));
const dutAll=M=>dutTs().map(T=>[T,cfRuns(M,T)]).filter(z=>z[1].length);
function cfGo(){FOLD.gs=true;FOLD.cf=false;foldTg('cf');const e=document.querySelector('.gs');if(e)e.scrollIntoView({block:'center'})}
function cfRuns(M,D){const T=today(),R=[];for(let k=1;k<=dim(M);k++){const d=M+'-'+pad(k);if(d<T||!dutOn(D,d))continue;const l=R[R.length-1];if(l&&addD(l.b,1)===d)l.b=d;else R.push({a:d,b:d})}return R}
const cfP=r=>r.a===r.b?fdl(r.a):r.a.slice(0,7)===r.b.slice(0,7)?+r.a.slice(8)+'–'+fdl(r.b):fdl(r.a)+' – '+fdl(r.b);
function cfTg(id){CFD.ts=CFD.ts.includes(id)?CFD.ts.filter(v=>v!==id):[...CFD.ts,id];R()}
function cfBox(){const C=dutTs(),D=monthDaysFrom(MONTH);if(!C.length||!D.length)return'';const L=dutAll(MONTH),op=!!FOLD.cf;
 if(CFD.M!==MONTH||!isDate(CFD.a)||!isDate(CFD.b))CFD={a:D[0],b:D[0],M:MONTH,ts:CFD.ts};
 CFD.ts=(CFD.ts||[C[0].id]).filter(id=>C.some(T=>T.id===id));
 const hd=`<button class="foldh" onclick="foldTg('cf')" aria-expanded="${op}"><span class="st" style="margin:0">Дні разових нарядів (ЧФ та інші)</span><span class="mu" style="font-size:13px">${op?'сховати ▾':(L.length?L.map(([T,R])=>esc(dutN(T))+' '+R.map(cfP).join(', ')).join('; ')+' · ':'')+'показати ▸'}</span></button>`;
 if(!op)return hd;const F=cfTs(),n=active().filter(p=>F.some(T=>can(p,T))).length,m=active().filter(p=>F.some(T=>canPF(p,T))).length,sel=C.filter(T=>CFD.ts.includes(T.id));
 /* наряд, до якого нікого не допущено, лишився б порожнім */
 const no=sel.flatMap(rangeSet0).flatMap(T=>[active().some(p=>can(p,T))?'':T.short,isCF(T)&&!active().some(p=>canPF(p,T))?pfS(T):'']).filter(Boolean);
 return hd+`<div class="hint" style="margin-top:4px">Оберіть наряд (можна кілька) і позначте, з якого по яке число він заступає. Люди одразу не ставляться — їх підбере кнопка «Скласти графік».</div>
 ${L.map(([T,R])=>R.map(r=>`<div class="cf"><span><b>${esc(dutN(T))} · ${cfP(r)}</b><br><span class="mu">${dnum(r.b)-dnum(r.a)+1} ${pl(dnum(r.b)-dnum(r.a)+1,'день','дні','днів')}</span></span><button class="sec sm" onclick="cfMark('${r.a}','${r.b}',false,['${ejs(T.id)}'])">Прибрати</button></div>`).join('')).join('')||'<div class="hint">У цьому місяці днів ще не позначено.</div>'}
 <div class="chips" style="margin-top:8px">${C.map(T=>{const o=CFD.ts.includes(T.id);return`<button class="${o?'on':''}" onclick="cfTg('${ejs(T.id)}')" aria-pressed="${o}">${o?'✓ ':''}${esc(rangeName(T))}</button>`}).join('')}</div>
 <div class="row2" style="margin-top:8px"><label class="dl">з<input type="date" value="${CFD.a}" min="${today()}" onchange="CFD.a=this.value;if(CFD.b<CFD.a){CFD.b=CFD.a;R()}"></label><label class="dl">по<input type="date" value="${CFD.b}" min="${today()}" onchange="CFD.b=this.value"></label></div>
 <button class="pri" style="margin-top:8px" onclick="cfMark(CFD.a,CFD.b,true,CFD.ts)"${sel.length?'':' disabled'}>${sel.length?'Позначити дні: '+sel.map(T=>esc(dutN(T))).join(', '):'Оберіть наряд'}</button>
 ${no.length?`<div class="warnbox">Нікого не допущено: ${no.map(esc).join(', ')}. Дозвольте цей наряд потрібним людям у їхніх картках, інакше місця лишаться порожніми.</div>`:''}
 ${sel.some(isCF1)?`<div class="hint">У дні ЧФ люди з допуском до ЧФ чи ПЧФ заступають у ЧФ і ПЧФ, а в інші наряди (ЧК, ДК, ЧП тощо) автоматично не ставляться. В інші дні вони заступають, як усі. Допущено: ЧФ — ${n}, ПЧФ — ${m}.${n<2||m<2?' Для кількох днів поспіль треба щонайменше по двоє: день у день ніхто не заступає.':''}</div>`:''}`}
function cfMark(a,b,on,ts){if(!canEdit())return;const T0=today(),L=dutTs().filter(T=>(ts||cfTs().map(z=>z.id)).includes(T.id));if(!L.length)return toast('Оберіть хоча б один наряд');
 if(!isDate(a)||!isDate(b)||b<a)return toast('Оберіть дати: з якого по яке число');if(a<T0)return toast('Оберіть дати від сьогодні');
 const n=dnum(b)-dnum(a)+1;if(n>200)return toast('Не більше 200 днів за раз');snap();let re=false;const N=L.map(dutN).join(', ');
 for(let d=a;d<=b;d=addD(d,1)){const x=mk(d);for(const T of new Set(L.flatMap(rangeSet0))){const sl=slotOf(x,T),df=sched(T,d);
   if(on){if(df)delete sl.on;else sl.on=true}else{if(df)sl.on=false;else delete sl.on;sl.ids=sl.ids.map(()=>'');sl.pin=sl.pin.map(()=>false)}}
  if(allIds(x).length)re=true;tidy(d)}
 save();R();const p=cfP({a,b});toast((on?`Позначено ${N}: ${p}`:`Прибрано ${N}: ${p}`)+(on?` · тепер натисніть «${re?'Перескласти':'Скласти'} графік»`:''),{l:'Скасувати',f:doUndo})}
/* постійні склади ЧФ + ПЧФ — у картці ЧФ («Налаштування нарядів») */
let CPR={a:'',b:''};
const cpHas=id=>(S.set.cfp||[]).some(z=>z.a===id||z.b===id);
function cpBox(){const F=cfTs();if(!F.length)return'';const L=S.set.cfp||[];
 const hd=`<div class="st" style="margin-top:14px">Постійні склади ЧФ і ПЧФ${L.length?' · '+L.length:''}</div>`;
 /* хто вже в складі — вдруге не пропонується */
 const A0=active().filter(p=>F.some(T=>can(p,T))),B0=active().filter(p=>F.some(T=>canPF(p,T))),A=A0.filter(p=>!cpHas(p.id)),B=B0.filter(p=>!cpHas(p.id)),by=(x,y)=>x.name.localeCompare(y.name,'uk');A.sort(by);B.sort(by);
 if(!A.some(p=>p.id===CPR.a))CPR.a='';if(!B.some(p=>p.id===CPR.b))CPR.b='';
 const sel=(k,P,t)=>`<label class="fld"><span>${t}</span><select onchange="CPR.${k}=this.value;R()"><option value="">— оберіть —</option>${P.filter(p=>p.id!==CPR[k==='a'?'b':'a']).map(p=>`<option value="${esc(p.id)}"${CPR[k]===p.id?' selected':''}>${esc(p.name)} · ${RS[p.r]}</option>`).join('')}</select></label>`;
 const why=z=>{const a=PP(z.a),b=PP(z.b);if(!a||!b)return'людини немає у списку';return[a.gone&&a.name+' — вибув зі списку',b.gone&&b.name+' — вибув зі списку',!a.gone&&!F.some(T=>can(a,T))&&a.name+' — немає допуску до ЧФ',!b.gone&&!F.some(T=>canPF(b,T))&&b.name+' — немає допуску до ПЧФ'].filter(Boolean).join('; ')};
 const act=cpAll().length;
 return hd+`<div class="hint" style="margin-top:4px">Ці двоє заступають у ЧФ лише разом: якщо один не може, сайт поставить інший склад.</div>
 ${L.map(z=>{const w=why(z);return`<div class="cf"><span><b>${esc((PP(z.a)||{}).name||'?')}</b> <span class="mu">ЧФ</span> + <b>${esc((PP(z.b)||{}).name||'?')}</b> <span class="mu">ПЧФ</span>${w?`<br><span class="mu">⚠ ${esc(w)}</span>`:''}</span><button class="sec sm" onclick="cpDel('${ejs(z.id)}')" aria-label="Видалити склад">✕</button></div>`}).join('')||'<div class="hint">Складів ще немає — людей підбирає сайт.</div>'}
 ${sel('a',A,'Черговий (ЧФ)')}${sel('b',B,'Помічник (ПЧФ)')}
 <button class="pri" style="margin-top:8px" onclick="cpAdd()"${CPR.a&&CPR.b?'':' disabled'}>Додати склад</button>
 <div class="hint">У списках — лише люди з допуском до ЧФ чи ПЧФ (додайте їх вище, кнопкою «Додати людину»), які ще не в складі.${A.length&&B.length?'':` Вільних ${[A.length?'':'на ЧФ',B.length?'':'на ПЧФ'].filter(Boolean).join(' і ')} немає${A0.length+B0.length?' — усі допущені вже у складах':''}.`}${act===1?' Склад поки один: на кілька днів поспіль треба щонайменше два, бо день у день ніхто не заступає.':''} Хто не входить до жодного складу, заступає, як раніше.</div>`}
function cpAdd(){if(!canEdit())return;const{a,b}=CPR;if(!a||!b||a===b)return toast('Оберіть двох різних людей');{const w=[a,b].find(cpHas);if(w)return toast(`${nm(w)} уже в постійному складі — спершу видаліть той склад`)}
 if((confMap()[a]||new Set()).has(b))return toast('Між цими людьми вказано конфлікт інтересів — разом вони не заступають');
 snap();S.set.cfp=[...(S.set.cfp||[]),{id:uid('cp'),a,b}];CPR={a:'',b:''};save();R();
 const T0=today(),ds=Object.keys(S.days).filter(d=>d>=T0&&cfTs().some(T=>cpBad(S.days[d],T,new Set(S.days[d].imp||[])))).sort();
 toast(ds.length?`Склад додано · у графіку ${ds.length} ${pl(ds.length,'день','дні','днів')}, де ЧФ і ПЧФ стоять не складом`:'Склад додано ✓',ds.length?{l:'Виправити',f:()=>fixBtn(ds.join(','))}:{l:'Скасувати',f:doUndo})}
function cpDel(id){if(!canEdit())return;snap();S.set.cfp=(S.set.cfp||[]).filter(z=>z.id!==id);save();R();toast('Склад видалено',{l:'Скасувати',f:doUndo})}
/* період без нарядів: увесь курс не заступає (відпустка, навчання, виїзд) */
let BRK={a:'',b:'',n:''};
const brkN=r=>r.n||'Без нарядів',brkP=r=>r.a===r.b?fdl(r.a):fdl(r.a)+' – '+fdl(r.b);
function brkBox(){const T=today(),L=(S.set.brk||[]).filter(r=>r.b>=T),op=!!FOLD.brk,nx=L[0];if(!isDate(BRK.a))BRK.a=addD(T,1);if(!isDate(BRK.b)||BRK.b<BRK.a)BRK.b=BRK.a;
 const hd=`<button class="foldh" onclick="foldTg('brk')" aria-expanded="${op}"><span class="st" style="margin:0">Період без нарядів</span><span class="mu" style="font-size:13px">${op?'сховати ▾':(nx?brkP(nx)+' · ':'')+'показати ▸'}</span></button>`;
 if(!op)return hd;
 return hd+`<div class="hint" style="margin-top:4px">Коли ніхто не заступає: відпустка курсу, виїзд, канікули. У ці дні наряди не ставляться, і зауважень про порожні місця немає.</div>
 ${L.map(r=>`<div class="cf"><span><b>${brkP(r)}</b>${r.n?' · '+esc(r.n):''}<br><span class="mu">${dnum(r.b)-dnum(r.a)+1} ${pl(dnum(r.b)-dnum(r.a)+1,'день','дні','днів')}</span></span><button class="sec sm" onclick="brkDel('${ejs(r.id)}')" aria-label="Прибрати період">✕</button></div>`).join('')}
 <div class="row2" style="margin-top:8px"><label class="dl">з<input type="date" value="${BRK.a}" onchange="BRK.a=this.value;if(BRK.b<BRK.a){BRK.b=BRK.a;R()}"></label><label class="dl">по<input type="date" value="${BRK.b}" onchange="BRK.b=this.value"></label></div>
 <input type="text" style="width:100%;margin-top:8px" placeholder="Причина (напр., Відпустка) — її бачать і глядачі" maxlength="60" value="${esc(BRK.n)}" oninput="BRK.n=this.value">
 <button class="pri" style="margin-top:8px" onclick="brkAdd()">Не ставити наряди в ці дні</button>
 <div class="hint">Наряди «авто», що вже стоять у ці дні (від завтра), буде знято; поставлені вручну 📌 лишаться. Минулі дні й сьогоднішній наряд не змінюються. Якщо не заступає лише група чи кілька людей — це «Хто не заступає».</div>`}
function brkAdd(){if(!canEdit())return;const a=BRK.a,b=BRK.b,T=today();if(!isDate(a)||!isDate(b)||b<a)return toast('Оберіть дати: з якого по яке число');if(dnum(b)-dnum(a)>200)return toast('Не більше 200 днів за раз');
 const x0=(S.set.brk||[]).find(r=>r.a<=b&&r.b>=a);if(x0)return toast('Уже є період '+brkP(x0)+' — спершу приберіть його');
 snap();S.set.brk=[...(S.set.brk||[]),{id:uid('b'),a,b,n:BRK.n.trim().slice(0,60)}].sort((x,y)=>x.a<y.a?-1:1);let off=0,pin=0;
 Object.keys(S.days).filter(d=>d>T&&d>=a&&d<=b).forEach(d=>{const x=S.days[d],n0=allIds(x).length;clearAuto(x,d);
  for(const t in x.s){const sl=x.s[t];if(sl.ids.some(Boolean))delete sl.on;else delete x.s[t]}
  x.ex=x.ex.filter(e=>e.ids.some(Boolean));const n1=allIds(x).length;off+=n0-n1;pin+=n1;if(!n1)delete x.ok;tidy(d)});
 BRK={a:'',b:'',n:''};save();R();toast(`Без нарядів: ${a===b?fdl(a):fdl(a)+' – '+fdl(b)}${off?` · знято ${off} ${pl(off,'місце','місця','місць')}`:''}${pin?` · 📌 лишилося ${pin}`:''}`,{l:'Скасувати',f:doUndo})}
function brkDel(id){if(!canEdit())return;const r=(S.set.brk||[]).find(z=>z.id===id);if(!r)return;snap();S.set.brk=S.set.brk.filter(z=>z.id!==id);save();R();toast('Період прибрано. Щоб заповнити ці дні, складіть графік '+brkP(r),{l:'Скасувати',f:doUndo})}
/* додаткові вихідні (свята): у ці дні наряди розподіляються як у суботу/неділю */
let HOL={a:'',b:'',n:''};
function holBox(){const T=today(),L=(S.set.hol||[]).filter(h=>h.d>=T);if(!HOL.a||HOL.a<T)HOL.a=T;if(!HOL.b||HOL.b<HOL.a)HOL.b=HOL.a;
 if(!FOLD.hol)return`<button class="foldh" onclick="foldTg('hol')" aria-expanded="false"><span class="st" style="margin:0">Додати вихідний</span><span class="mu" style="font-size:13px">показати ▸</span></button>`;
 return`<button class="foldh" onclick="foldTg('hol')" aria-expanded="true"><span class="st" style="margin:0">Додати вихідний</span><span class="mu" style="font-size:13px">сховати ▾</span></button>
 ${L.length?L.map(h=>{const v=addD(h.d,-1);return`<div class="cf"><span><b>${fdl(h.d)}</b> ${WD[dow(h.d)]}${h.n?' · '+esc(h.n):''}${we(v)&&!offD(v)?`<br><span class="mu">і ${fdl(v)}, ${WD[dow(v)]}</span>`:''}</span><button class="sec sm" onclick="holDel('${h.id}')" aria-label="Видалити">✕</button></div>`}).join(''):'<div class="hint">Додаткових вихідних немає.</div>'}${(S.set.wrk||[]).filter(d=>d>=T).map(wrkRow).join('')}
 <div class="row2" style="margin-top:8px"><input type="date" value="${HOL.a}" onchange="HOL.a=this.value;if(HOL.b<HOL.a){HOL.b=HOL.a;R()}" aria-label="З якого числа"><input type="date" value="${HOL.b}" min="${HOL.a}" onchange="HOL.b=this.value" aria-label="По яке число"></div>
 <input type="text" style="width:100%;margin-top:8px" placeholder="Назва (напр., Різдво) — необов’язково" value="${esc(HOL.n)}" oninput="HOL.n=this.value">
 <button class="pri" style="margin-top:8px" onclick="holAdd()">Додати вихідний</button>
 <div class="hint">Вихідним стає і цей день, і попередній: додали середу — вихідні вівторок і середа. Наряди в ці дні розподіляються як у суботу й неділю: чергуються між людьми рівномірно. Дні позначено в графіку та статистиці. Коли вихідний мине, він перейде в «Минулі зміни вихідних», а в графіку й статистиці лишиться.</div>
 <div class="hint">Щоб зробити вихідний робочим, натисніть на цей день у графіку. Робоча неділя робить звичайною й суботу перед нею.</div>${holPast()}`}
function holAdd(){if(!canEdit())return;const a=HOL.a,b=HOL.b;if(!isDate(a)||!isDate(b)||b<a)return toast('Оберіть дати');if(dnum(b)-dnum(a)>60)return toast('Не більше 60 днів за раз');
 snap();const have=new Set((S.set.hol||[]).map(h=>h.d));let n=0;S.set.hol=S.set.hol||[];const a1=addD(a,-1);S.set.wrk=(S.set.wrk||[]).filter(d=>(d<a||d>b)&&(d!==a1||!dow(d)));for(let d=a;d<=b;d=addD(d,1))if(!have.has(d)){S.set.hol.push({id:uid('h'),d,n:HOL.n.trim().slice(0,60)});n++}
 S.set.hol.sort((x,y)=>x.d<y.d?-1:1);HOL.n='';save();R();toast(n?`Додано ${n} ${pl(n,'вихідний','вихідні','вихідних')}`:'Ці дні вже вихідні',{l:'Скасувати',f:doUndo})}
/* будні, зроблені робочими, забуваємо, коли вихідного після них уже немає */
function wrkFix(){S.set.wrk=(S.set.wrk||[]).filter(d=>wknd(d)||offD(addD(d,1)))}
function holDel(id){if(!canEdit())return;const h=(S.set.hol||[]).find(z=>z.id===id);if(!h)return;snap();S.set.hol=S.set.hol.filter(z=>z.id!==id);wrkFix();save();R();
 toast(we(h.d)?`${fdl(h.d)}: позначку прибрано, але день лишається вихідним: ${offD(h.d)?'це неділя':'наступний день вихідний'}`:`${fdl(h.d)} — тепер робочий день`,{l:'Скасувати',f:doUndo})}
/* зробити день робочим: прибирає доданий вихідний, а якщо день однаково вихідний — позначає робочим; dayRest — повертає вихідний */
function dayWork(d){if(!canEdit()||!isDate(d))return;snap();S.set.hol=(S.set.hol||[]).filter(h=>h.d!==d);if(we(d))S.set.wrk=[...new Set([...(S.set.wrk||[]),d])].sort();wrkFix();save();R();toast(`${fdl(d)} — тепер робочий день`,{l:'Скасувати',f:doUndo})}
function dayRest(d){if(!canEdit())return;snap();S.set.wrk=(S.set.wrk||[]).filter(z=>z!==d);save();R();toast(`${fdl(d)} — знову вихідний`,{l:'Скасувати',f:doUndo})}
const wrkRow=d=>`<div class="cf"><span><b>${fdl(d)}</b> ${WD[dow(d)]} · робочий день</span><button class="sec sm" onclick="dayRest('${d}')">Повернути вихідний</button></div>`;
/* минулі додані вихідні й робочі суботи та неділі: згорнутий список, щоб не захаращував розділ */
let HOLP=false;
function holPast(){const T=today(),L=[...(S.set.hol||[]).filter(h=>h.d<T),...(S.set.wrk||[]).filter(d=>d<T).map(d=>({d,w:1}))].sort((a,b)=>a.d<b.d?1:-1);if(!L.length)return'';
 return`<button class="sec sm" style="width:100%;margin-top:8px" onclick="HOLP=!HOLP;R()" aria-expanded="${HOLP}">Минулі зміни вихідних · ${L.length} ${HOLP?'▾':'▸'}</button>`+(HOLP?L.map(h=>h.w?wrkRow(h.d):`<div class="cf"><span><b>${fdl(h.d)}</b> ${WD[dow(h.d)]}${h.n?' · '+esc(h.n):''}</span><button class="sec sm" onclick="dayWork('${h.d}')">Зробити робочим</button></div>`).join('')+'<div class="hint">Наряди робочого дня лишаються, але в статистиці й черзі рахуються як у будній день.</div>':'')}
/* прибрати людей з нарядів і підібрати інших на ці дні */
function swapBusy(busy){snap();const ds=[...new Set(busy.map(z=>z.d))];busy.forEach(z=>S.days[z.d]&&removeFrom(S.days[z.d],z.id));refillDays(ds);save();R();const e=ds.reduce((n,d)=>n+(S.days[d]?emptyCount(d,S.days[d]):0),0);toast(e?`Замінено, але ${e} ${pl(e,'місце','місця','місць')} не заповнено`:'Замінено ✓',{l:'Скасувати',f:doUndo})}
function goffDel(id){if(!canEdit())return;snap();S.set.goff=(S.set.goff||[]).filter(r=>r.id!==id);save();R();toast('Група знову заступає',{l:'Скасувати',f:doUndo})}
function goffOld(){if(!canEdit())return;snap();const T=today();S.set.goff=(S.set.goff||[]).filter(r=>!r.b||r.b>=T);save();R();toast('Минулі записи груп прибрано',{l:'Скасувати',f:doUndo})}
function rangeBox(){const L=rangeTypes();if(!L.length)return'';const T=today();if(!RNG.ts)RNG.ts=[];RNG.ts=RNG.ts.filter(id=>L.some(t=>t.id===id));if(!RNG.a)RNG.a=T;if(!RNG.b)RNG.b=RNG.a;
 if(FOLD.rng)return foldH('rng','Наряд на кілька днів','показати');
 return foldH('rng','Наряд на кілька днів','сховати')+`
 <div class="hint" style="margin:4px 0 0">Наряди (можна кілька):</div><div class="chips">${L.map(t=>`<button class="${RNG.ts.includes(t.id)?'on':''}" onclick="rngTg('${t.id}')" aria-pressed="${RNG.ts.includes(t.id)}">${RNG.ts.includes(t.id)?'✓ ':''}${esc(rangeName(t))}</button>`).join('')}</div>
 <div class="row2"><input type="date" value="${RNG.a}" onchange="RNG.a=this.value;if(RNG.b<RNG.a){RNG.b=RNG.a;R()}" aria-label="З якого числа"><input type="date" value="${RNG.b}" min="${RNG.a}" onchange="RNG.b=this.value" aria-label="По яке число"></div>
 <div class="row2"><button class="sec sm" onclick="rangeSet(true)">Поставити</button><button class="sec sm" onclick="rangeSet(false)">Прибрати</button></div>
 <div class="hint">Наряд з’явиться в кожен день із першої дати по другу включно, і в нього одразу підберуться люди. «Прибрати» — забирає його з цих днів (поставлені вручну 📌 теж).</div>`}
function rangeSet(on){if(!canEdit())return;const T0s=(RNG.ts||[]).map(TY).filter(Boolean),a=RNG.a,b=RNG.b;if(!T0s.length)return toast('Оберіть хоча б один наряд');if(!isDate(a)||!isDate(b)||b<a)return toast('Оберіть дати: з якого по яке число');
 const n=dnum(b)-dnum(a)+1;if(n>366)return toast('Не більше року за раз');snap();CMAP=confMap();let e=0;const L=[...new Set(T0s.flatMap(rangeSet0))],nm0=T0s.map(T0=>isVS(T0)?'Вартова служба':rangeSet0(T0).length>1?csN(T0):T0.short).join(', ');
 for(let d=a;d<=b;d=addD(d,1)){const x=mk(d);
  for(const T of L){const sl=slotOf(x,T);
   if(on){if(sched(T,d))delete sl.on;else sl.on=true;if(d>=today()){const st=stats(d);sl.ids.forEach((v,j)=>{if(v&&!sl.pin[j]){unbump(st,v,d,T.cnt);sl.ids[j]=''}});fillType(x,d,st,T,new Set(allIds(x)));leadTop(x,T);if(!T.man)e+=sl.ids.filter(v=>!v).length}}
   else{if(!sched(T,d))delete sl.on;else sl.on=false;sl.ids=sl.ids.map(()=>'');sl.pin=sl.pin.map(()=>false)}}
  tidy(d)}
 save();R();toast(on?`«${nm0}» поставлено на ${n} ${pl(n,'день','дні','днів')}${e?` · ${e} ${pl(e,'місце','місця','місць')} не заповнено`:' ✓'}`:`«${nm0}» прибрано з ${n} ${pl(n,'дня','днів','днів')}`,{l:'Скасувати',f:doUndo})}
/* розставити лише один наряд цього дня: ручні (📌) лишаються, інші наряди дня не змінюються */
function fillOne(d,tid){if(!canEdit())return;const x=mk(d),T=TY(tid);if(!T)return;snap();const sl=slotOf(x,T),st=stats(d),had=sl.ids.some(Boolean);
 sl.ids.forEach((v,j)=>{if(v&&!sl.pin[j]){unbump(st,v,d,T.cnt);sl.ids[j]=''}});
 CMAP=confMap();fillType(x,d,st,T,new Set(allIds(x)));leadTop(x,T);tidy(d);save();R();
 const e=sl.ids.filter(v=>!v).length;toast(e?`«${T.short}»: ${e} ${pl(e,'місце','місця','місць')} не заповнено — немає вільних людей`:`«${T.short}» ${had?'змінено':'розставлено'} ✓`,{l:'Скасувати',f:doUndo})}
function oneDay(){const e=$('od'),d=e&&e.value;if(!d||!isDate(d))return toast('Оберіть день');ODAY=d;autoDay(d);openDay(d)}
function autoDay(d,quiet){if(brkOf(d)&&!emptyCount(d,S.days[d]||ND())&&!allIds(S.days[d]||ND()).length)return toast('Цього дня — період без нарядів. Спершу додайте потрібний наряд');if(!quiet)snap();const x=mk(d);clearAuto(x,d);fillDay(x,d,stats(d));const e=emptyCount(d,x);tidy(d);save();R();
 toast(e?`Підібрано, але ${e} ${pl(e,'місце','місця','місць')} не заповнено — немає вільних людей.`:'Підібрано ✓',quiet?null:{l:'Скасувати',f:doUndo})}

/* ---------- перевірка (зауваження) ---------- */
function index(){const days={},mc={},ord={};
 Object.keys(S.days).sort().forEach(d=>{const x=S.days[d],dn=dnum(d),M=d.slice(0,7);
  new Set(allIds(x)).forEach(i=>{(days[i]||(days[i]=new Set())).add(dn)});
  new Set(cntIds(x)).forEach(i=>{const k=i+'|'+M;mc[k]=(mc[k]||0)+1;ord[i+'|'+d]=mc[k]})});
 return{days,mc,ord}}
/* x.imp — хто з цього дня внесений з тексту (документа): для них зауважень не показуємо.
   Інші дні (у т. ч. наступні) перевіряються як завжди, з урахуванням цих нарядів */
/* x.ok — зауваження, які редактор дозволив лише для цього дня. Зберігаємо не текст, а його код: у тексті бувають причини відсутності.
   Зміниться людина чи причина — код інший, і зауваження з'явиться знову */
const okK=t=>{let h=5381;for(const c of String(t).replace(/\d+(?=-й наряд за місяць)/,''))h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const offTx1=(p,o)=>`${p.name} — недоступний${o.note?' ('+o.note+')':''}`;
const confTx=c=>`${nm(c.a)} і ${nm(c.b)} — конфлікт інтересів${c.note?' ('+c.note+')':''}`;
const okd=(x,t)=>!!(x&&Array.isArray(x.ok)&&x.ok.includes(okK(t)));
const issues=(d,x,ix)=>issues0(d,x,ix).filter(t=>!okd(x,t));
function dayOk(d,k,on){if(!canEdit())return;snap();const x=mk(d),L=(x.ok||[]).filter(z=>z!==k);if(on)L.push(k);if(L.length)x.ok=L;else delete x.ok;tidy(d);save();R();
 toast(on?'Дозволено лише '+fdl(d):'Зауваження повернуто',{l:'Скасувати',f:doUndo})}
/* дозволити всі зауваження дня разом (список угорі графіка); ks — коди саме тих, що були на екрані */
function dayOkAll(d,ks){if(!canEdit())return;snap();const x=mk(d);x.ok=[...new Set([...(x.ok||[]),...ks.split(',')])];save();R();toast('Дозволено лише '+fdl(d),{l:'Скасувати',f:doUndo})}
let WALL=false;
function warnDays(L){if(!L.length)return'';const N=4,V=WALL?L:L.slice(0,N);
 return`<div class="warnbox"><b>Зауваження по днях</b>${V.map(([d,I])=>`<div class="wnd"><button class="wndd" onclick="openDay('${d}')">${fdl(d)}, ${WD[dow(d)]} ›</button><ul>${I.map(s=>`<li>${esc(s)}</li>`).join('')}</ul><button class="sec sm okb" onclick="dayOkAll('${d}','${I.map(okK).join(',')}')">Дозволити для цього дня</button></div>`).join('')}${L.length>N?`<button class="sec sm" style="width:100%;margin-top:8px" onclick="WALL=!WALL;R()">${WALL?'Згорнути':`Показати ще ${L.length-N} ${pl(L.length-N,'день','дні','днів')}`}</button>`:''}</div>`}
function issues0(d,x,ix){const out=[],dn=dnum(d),seen={},ids=new Set(),IM=new Set(Array.isArray(x.imp)?x.imp:[]);
 const all=allIds(x);if(all.length&&all.every(i=>IM.has(i)))return out;
 allSlots(x).forEach(([key,j,i,cnt,lab])=>{if(!i)return;const p=PP(i);if(!p)return;
  if(IM.has(i)){ids.add(i);if(!seen[i])seen[i]=lab;return}
  if(seen[i]){out.push(`${p.name} стоїть двічі (${seen[i]} і ${lab})`);return}
  seen[i]=lab;ids.add(i);
  /* без допуску, але поставлений вручну (📌, «Інші курсанти») — це свідомий вибір, зауваження не показуємо */
  if(key.startsWith('t:')){const T=TY(key.slice(2)),pf=T&&isCF(T)&&j>0;if(T&&!pinAt(x,key,j)&&!(pf?canPF(p,T):can(p,T)))out.push(`${p.name} — не допущений до «${pf?pfS(T):T.short}»`)}
  if(d>=today()&&!pinAt(x,key,j)&&cfRes(p,d,x)){const T=key.startsWith('t:')&&TY(key.slice(2));if(!T||!isCF1(T))out.push(cfTx(p,T?T.short:lab))}
  const o=offOn(p,d);if(o)out.push(offTx1(p,o));
  const st=ix.days[i];if(st&&(st.has(dn-1)||st.has(dn+1)))out.push(`${p.name} — наряд день у день`);
  const n=ix.ord[i+'|'+d];if(n>S.set.max&&n>limW(p,d))out.push(`${p.name} — ${n}-й наряд за місяць (ліміт ${S.set.max})`);
  if(p.gone)out.push(`${p.name} — вибув зі списку`)});
 {const b=dkBad(x);if(b)out.push(b)}
 /* склад (дівчата / хлопці), якщо в наряді немає людей, внесених із документа */
 S.types.forEach(T=>{const sl=x.s[T.id];if(!sl||sl.ids.some(i=>IM.has(i)))return;const m=compIssue(x,T);if(m)out.push(m)});
 if(d>=today())cfTs().forEach(T=>{if(cpBad(x,T,IM))out.push(cpTx(PP(x.s[T.id].ids[0]),PP(x.s[T.id].ids[1])))});
 S.types.forEach(T=>{if(!T.same)return;const sl=x.s[T.id];if(!sl)return;const K=sl.ids.map(PP).filter(Boolean);
  if(K.length>1&&new Set(K.map(grp)).size>1)out.push(`${T.short}: різного рівня (сержанти разом із солдатами)`)});
 S.types.forEach(T=>{const sl=x.s[T.id];if(sl&&sl.ids.some(Boolean)&&!isOn(T,d,x)&&!brkOf(d))out.push(`«${T.short}» цього дня не передбачено, але там стоять люди`)});
 S.conf.forEach(c=>{if(ids.has(c.a)&&ids.has(c.b)&&!(IM.has(c.a)&&IM.has(c.b)))out.push(confTx(c))});
 return out}

/* порожні місця — зауваження лише для днів, що вже минули (після першого дня з даними).
   Сьогодні й попереду це звичайний стан: графік ще складається */
function pastEmpty(d,x,raw){if(d>=today())return 0;const F=Object.keys(S.days).sort()[0],n=F&&d>=F?emptyReal(d,x||ND()):0;return n&&!(!raw&&okd(x,emptyTx(n)))?n:0}
const emptyTx=n=>`${n} ${pl(n,'місце не заповнено','місця не заповнено','місць не заповнено')}`;

/* ---------- виправлення зауважень дня ----------
   Кого зняти з місця: недоступних, вибулих, тих, хто стоїть двічі, без допуску (якщо не 📌),
   день у день (міняємо там, де людина стоїть «авто» і день ще не минув), один із пари з конфліктом інтересів.
   На звільнені місця ставимо інших за звичайними правилами; решта дня не змінюється */
function fixPlan(d,x,ix){const dn=dnum(d),T0=today(),IM=new Set(Array.isArray(x.imp)?x.imp:[]),rm=[],ext=[],seen=new Set(),gone=new Set();
 const first=id=>allSlots(x).find(z=>z[2]===id),OKT=x.ok?issues0(d,x,ix).filter(t=>okd(x,t)):[],okP=(p,f)=>OKT.some(t=>t.startsWith(p.name+' ')&&t.includes(f));
 const drop=(key,j,i)=>{if(!rm.some(r=>r[0]===key&&r[1]===j))rm.push([key,j]);gone.add(i)};
 allSlots(x).forEach(([key,j,i])=>{if(!i||IM.has(i))return;const p=PP(i);if(!p)return;const pin=pinAt(x,key,j);
  if(seen.has(i)){if(!okP(p,'стоїть двічі'))drop(key,j,i);return}seen.add(i);
  if((p.gone&&!okP(p,'вибув зі списку'))||(offOn(p,d)&&!okP(p,'— недоступний'))){drop(key,j,i);return}
  if(key.startsWith('t:')){const T=TY(key.slice(2)),pf=T&&isCF(T)&&j>0;if(T&&!pin&&!(pf?canPF(p,T):can(p,T))&&!okP(p,'— не допущений')){drop(key,j,i);return}}
  if(!pin&&d>=T0&&cfRes(p,d,x)&&!(key.startsWith('t:')&&isCF1(TY(key.slice(2))))&&!okP(p,'у день ЧФ')){drop(key,j,i);return}
  if(okP(p,'наряд день у день'))return;const st=ix.days[i];
  for(const k of[-1,1]){if(!(st&&st.has(dn+k))||gone.has(i))continue;const nd=addD(d,k),nx=S.days[nd];
   const nAuto=nx&&nd>=T0?autoOf(nx,i):[];
   if(pin&&nAuto.length)ext.push([nd,i]);else drop(key,j,i)}});
 if(d>=T0)cfTs().forEach(T=>{if(!cpBad(x,T,IM))return;const s=x.s[T.id];if(okd(x,cpTx(PP(s.ids[0]),PP(s.ids[1])))||s.ids.some(i=>gone.has(i)))return;s.ids.forEach((i,j)=>{if(!s.pin[j])drop('t:'+T.id,j,i)})});
 S.conf.forEach(c=>{if(gone.has(c.a)||gone.has(c.b)||okd(x,confTx(c)))return;const A=first(c.a),B=first(c.b);if(!A||!B||(IM.has(c.a)&&IM.has(c.b)))return;
  const z=pinAt(x,B[0],B[1])&&!pinAt(x,A[0],A[1])?A:B;drop(z[0],z[1],z[2])});
 return{rm,ext}}
function fixDays(ds){const T0=today(),K={},B=JSON.parse(JSON.stringify(S.days));let n=0;const add=(d,k)=>{(K[d]=K[d]||[]).push(k)};
 /* index() — після кожного дня заново, щоб пару «день у день» не міняти двічі */
 ds.forEach(d=>{const x=S.days[d];if(!x||d<T0)return;const P=fixPlan(d,x,index());
  P.rm.forEach(([key,j])=>{clearSlot(x,key,j);add(d,[key,j]);n++});
  P.ext.forEach(([nd,id])=>{const nx=S.days[nd];autoOf(nx,id).forEach(([key,j])=>{clearSlot(nx,key,j);add(nd,[key,j]);n++})})});
 /* заповнюємо лише звільнені місця; ДК, що після цього не відповідає ЧК, — перескладаємо цілим */
 [...new Set([...Object.keys(K),...ds])].sort().forEach(d=>{const x=S.days[d];if(!x||d<T0)return;if(K[d])refillAt(x,d,K[d]);fixDK(x,d);tidy(d)});
 /* скільки місць змінилося насправді */
 n=0;Object.keys(S.days).filter(d=>d>=T0).forEach(d=>{const o=B[d]?allSlots(B[d]):[],m={};o.forEach(([k,j,i])=>m[k+'|'+j]=i||'');allSlots(S.days[d]).forEach(([k,j,i])=>{if(i&&m[k+'|'+j]!==i)n++})});
 return n}
function fixBtn(ds){if(!canEdit())return;ds=ds.split(',');snap();const n=fixDays(ds),ix=index();
 const left=ds.filter(d=>S.days[d]&&issues(d,S.days[d],ix).length).length;save();R();
 toast(n?`Замінено ${n} ${pl(n,'людину','людини','людей')}`+(left?` · ще ${left} ${pl(left,'день','дні','днів')} із зауваженнями — змініть вручну`:' ✓'):'Автоматично виправити нічого — змініть вручну',n?{l:'Скасувати',f:doUndo}:null)}
/* дні з сьогодні з зауваженнями, які можна виправити */
function fixable(M){const ix=index(),T0=today();return Object.keys(S.days).filter(d=>d>=T0&&(!M||d.startsWith(M))).sort().filter(d=>{const P=fixPlan(d,S.days[d],ix);return P.rm.length||P.ext.length||dkFixable(S.days[d],d)})}
/* ДК не відповідає ЧК (звання / склад), і в ньому є «авто»-місця, які можна перескласти */
function dkFixable(x,d){return d>=today()&&dkList().some(D=>{const sl=x.s[D.id];return sl&&dkOff(x,D)&&sl.ids.some((v,j)=>v&&!sl.pin[j])})}

/* ---------- стан інтерфейсу ---------- */
let tab='g',SH=null,SHF=false,CF='',XO=0,UNDO=null,TT=0,TA=null;
let X={n:'',c:1,nc:false,kd:SEX.slice()};
const ADD={tx:'',k:'m',r:'sol',g:'',t:[]};
/* ---------- оформлення (теми) ----------
   SKIN — вибір цього пристрою: std, season (за порою року) або конкретна тема. Кольори — у index.html ([data-skin]),
   тут — малюнок угорі сторінки. Малюнок бере кольори з тих самих змінних, тому має і денний, і нічний вигляд */
const LS_SKIN='nar_skin',SKN={std:'Звичайна',season:'За порою року',winter:'Зима',spring:'Весна',summer:'Літо',autumn:'Осінь',ny:'Новорічна',nadpsu:'НАДПСУ',velyk:'Великдень',love:'День закоханих',filolog:'Філологи',psykh:'Психологи',inzhener:'Інженери',zviazok:'Зв’язківці',arena:'Воїни'};
const SKG=[['Основні',['nadpsu','std','arena']],['Свята',['ny','velyk','love']],['Пори року',['winter','spring','summer','autumn']],['Спеціальності',['filolog','psykh','inzhener','zviazok']]];
let SKIN=localStorage.getItem(LS_SKIN)||'nadpsu';{const o={pole:'winter',lviv:'autumn',iceberg:'winter',avia:'summer',med:'autumn',deep:'summer',arcade:'zviazok',vino:'love',vyshnia:'love',desert:'autumn',flamingo:'summer',forest:'nadpsu',cats:'autumn',sea:'winter',tropic:'summer',rainbow:'summer',kordon:'winter',vyshyv:'love',petryk:'summer',kyiv:'zviazok',karpaty:'nadpsu',lavanda:'zviazok',rain:'winter',aurora:'zviazok',sakura:'spring',limon:'summer',mint:'summer',papir:'std',graphite:'std',mandry:'autumn',mrii:'love',kuli:'summer',bdzhilka:'autumn',rudyi:'autumn',solodke:'love',shakhy:'std',zorepad:'zviazok',spokij:'autumn',disko:'psykh',space:'zviazok',neon:'psykh',sunset:'summer',bagattia:'autumn',cozy:'autumn',knyhy:'filolog',terminal:'inzhener',noir:'std',camo:'nadpsu'}[SKIN];if(o){SKIN=o;localStorage.setItem(LS_SKIN,o)}}if(!SKN[SKIN])SKIN='std';
/* «за порою року»: з 20 грудня по 14 січня — новорічна */
function skinOf(k){if(k!=='season')return k;const d=today().slice(5);return d>='12-20'||d<='01-14'?'ny':['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][+d.slice(0,2)-1]}
const scFir=(x,y,h,c,sn)=>{const w=h*.3;let s=`<path d="M${x-h*.03} ${y}h${h*.06}v${-h*.14}h${-h*.06}z" fill="#5b3d28"/>`;
 for(const[a,b,k]of[[.1,.52,1],[.34,.75,.76],[.58,1,.52]])s+=`<path d="M${x-w*k} ${y-h*a}Q${x} ${y-h*a+h*.05} ${x+w*k} ${y-h*a}L${x} ${y-h*b}z" fill="${c}"/>`+(sn?`<path d="M${x-w*k*.42} ${y-h*(a+(b-a)*.58)}Q${x-w*k*.1} ${y-h*(a+(b-a)*.42)} ${x+w*k*.42} ${y-h*(a+(b-a)*.58)}L${x} ${y-h*b}z" fill="#fff" opacity=".9"/>`:'');return s};
const scTree=(x,y,h,c,c2)=>`<path d="M${x-h*.045} ${y}Q${x-h*.02} ${y-h*.3} ${x-h*.02} ${y-h*.5}h${h*.04}Q${x+h*.02} ${y-h*.3} ${x+h*.045} ${y}z" fill="#5b3d28"/><g fill="${c}"><circle cx="${x-h*.2}" cy="${y-h*.55}" r="${h*.2}"/><circle cx="${x+h*.2}" cy="${y-h*.55}" r="${h*.2}"/><circle cx="${x}" cy="${y-h*.72}" r="${h*.27}"/></g><g fill="${c2}"><circle cx="${x-h*.09}" cy="${y-h*.8}" r="${h*.14}"/><circle cx="${x-h*.24}" cy="${y-h*.6}" r="${h*.1}"/><circle cx="${x+h*.12}" cy="${y-h*.62}" r="${h*.1}"/></g>`;
const scFall=(n,f)=>Array.from({length:n},(_,i)=>`<g class="fl" style="animation-duration:${7+i*37%6}s;animation-delay:-${i*53%13}s">${f((i*1200/n+i*71%60)|0,i)}</g>`).join('');
const scStar=(n)=>Array.from({length:n},(_,i)=>`<circle${i%3?'':' class="tw"'} style="animation-delay:-${i%7*.6}s" cx="${i*197%1200}" cy="${6+i*43%80}" r="${1+i%3*.5}" fill="#fff" opacity="${.5+i%4*.15}"/>`).join('');
const scFlower=(x,y,h)=>`<path d="M${x} ${y}V${y-h}" stroke="#3f7a2c" stroke-width="4"/><path d="M${x} ${y-h*.4}q14 -14 22 -4q-10 12 -22 4M${x} ${y-h*.55}q-14 -14 -22 -4q10 12 22 4" fill="#4f8f36"/>${Array.from({length:12},(_,i)=>`<ellipse cx="${x}" cy="${y-h-14}" rx="4.5" ry="9" fill="${i%2?'#f6b915':'#ffd034'}" transform="rotate(${i*30} ${x} ${y-h})"/>`).join('')}<circle cx="${x}" cy="${y-h}" r="9" fill="#5a3516"/>`;
const scPost=(x,y,h)=>{const w=h*.2,b=h*.155;let s='';for(let i=0;i<6;i++)s+=`<path d="M${x-w/2} ${y-b*i}l${w} ${-b*.45}v${-b}l${-w} ${b*.45}z" fill="${i%2?'#ffd21f':'#1f62c4'}"/>`;return s+`<path d="M${x+w*.2} ${y-w*.18}h${w*.3}V${y-b*6-w*.3}h${-w*.3}z" fill="#000" opacity=".16"/><path d="M${x-w*.62} ${y-b*6-w*.1}L${x} ${y-b*6-w*.85}L${x+w*.62} ${y-b*6-w*.5}v${w*.2}z" fill="#c4262e"/>`};
const scHouse=(x,y,w,c)=>`<path d="M${x} ${y}h${w}v${-w*.5}h${-w}z" fill="${c}"/><path d="M${x-w*.1} ${y-w*.48}L${x+w/2} ${y-w}L${x+w*1.1} ${y-w*.48}z" fill="#fff"/><path d="M${x+w*.16} ${y-w*.14}h${w*.22}v${-w*.22}h${-w*.22}zM${x+w*.6} ${y-w*.14}h${w*.22}v${-w*.22}h${-w*.22}z" fill="#ffd873"/>`;
/* новорічне: санчата з оленями, сніговик, подарунки, відлік і сніг по сторінці */
const scDeer=(x,y,n)=>`<g transform="translate(${x} ${y})"><path d="M-9 3l-5 9M-6 4l1 10M7 4l6 8M9 3l9 5" stroke="#a87348" stroke-width="2" stroke-linecap="round" fill="none"/><ellipse rx="12" ry="5.6" fill="#c08a5a"/><path d="M8 -1L15 -13l5 2L13 3z" fill="#c08a5a"/><ellipse cx="20" cy="-13" rx="6" ry="3.4" fill="#c08a5a"/><path d="M16 -15l-3 -9M14.500 -20l-5 -3M18 -16l2 -9M19 -21l5 -3" stroke="#e8cfa6" stroke-width="1.5" stroke-linecap="round" fill="none"/><circle cx="26" cy="-13" r="${n?2.4:1.4}" fill="${n?'#ff3b3b':'#4a2f1d'}"/><path d="M-12 -2l-4 -3" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/></g>`;
const scSled=`<g class="sn"><path d="M-8 50Q-24 46 -34 50" stroke="#e8c15a" stroke-width="1.300" fill="none"/><g transform="scale(-1 1)"><path d="M34 38h150l-8 12l8 12h-150z" fill="#fff4d6"/><path d="M34 38h150l-8 12l8 12h-150z" fill="none" stroke="#d1273a" stroke-width="2"/><text x="106" y="55.500" text-anchor="middle" font-size="14" font-weight="800" fill="#d1273a" font-family="system-ui,Segoe UI,Roboto,sans-serif">З НОВИМ РОКОМ!</text></g><path d="M44 58Q110 50 206 48" stroke="#e8c15a" stroke-width="1.3" fill="none"/>${scDeer(92,58)}${scDeer(140,54)}${scDeer(188,50,1)}<path d="M-6 44q-3 24 14 26h30q14 0 13 -16q-7 5 -16 3h-20q-10 0 -11 -13z" fill="#d1273a"/><path d="M-10 78h58q12 -1 12 -10M6 70v8M34 70v8" stroke="#f0c552" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M-4 52q-8 -20 8 -22q12 2 10 24z" fill="#8a5a2b"/><path d="M4 30l-4 -5M4 30l5 -5" stroke="#f0c552" stroke-width="2" stroke-linecap="round"/><path d="M18 58q-2 -20 9 -21q12 1 11 21z" fill="#e63946"/><circle cx="29" cy="32" r="6.500" fill="#ffd9bd"/><path d="M23 33q1 13 7 12q7 -1 6 -11q-3 3 -6 2t-7 -3z" fill="#fff"/><path d="M22 29q3 -12 13 -8q-8 0 -5 0l6 8z" fill="#e63946"/><path d="M21.500 29h15" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/><circle cx="20" cy="22" r="2.600" fill="#fff"/><path d="M22 29q-3 -6 -2 -7q6 -5 12 -1z" fill="#e63946"/><path d="M34 46l10 5" stroke="#e63946" stroke-width="5" stroke-linecap="round"/></g>`;
const scSnowman=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-15 -31l-17 -10M-27 -38l-2 -7M15 -31l16 -12" stroke="#6b4a30" stroke-width="2.400" stroke-linecap="round"/><g fill="#fff" stroke="#b9cfe2" stroke-width="1"><circle cy="-14" r="17"/><circle cy="-36" r="12.500"/><circle cy="-54" r="9.500"/></g><path d="M-10 -46q10 6 20 0l1 5q-4 2 -6 2l3 13l-6 1l-2 -13q-6 0 -11 -3z" fill="#e63946"/><circle cx="-3.500" cy="-56" r="1.500" fill="#1d2b3a"/><circle cx="3.500" cy="-56" r="1.500" fill="#1d2b3a"/><path d="M0 -53l11 2.500l-11 1.500z" fill="#ff8a2b"/><path d="M-11 -61h22v-3h-4v-12h-14v12h-4z" fill="#22344a"/><path d="M-7 -67h14v3h-14z" fill="#e63946"/><circle cy="-34" r="1.500" fill="#1d2b3a"/><circle cy="-15" r="1.700" fill="#1d2b3a"/><circle cy="-21" r="1.700" fill="#1d2b3a"/></g>`;
const scGift=(x,y,w,h,c,r)=>`<path d="M${x} ${y}h${w}v${-h}h${-w}z" fill="${c}"/><path d="M${x+w*.4} ${y}h${w*.2}v${-h}h${-w*.2}zM${x-1.5} ${y-h}h${w+3}v${-h*.24}h${-w-3}z" fill="${r}"/><path d="M${x+w/2} ${y-h*1.24}q-9 -9 -9 -2q1 3 9 2q9 -9 9 -2q-1 3 -9 2" fill="none" stroke="${r}" stroke-width="2.200"/>`;
/* салют, кулі на гірлянді, димар із димом, колядницька зірка */
const scBoom=(x,y,r,c,d)=>`<g transform="translate(${x} ${y})"><g class="fw" style="animation-delay:-${d}s">${Array.from({length:12},(_,i)=>`<path d="M0 ${-r*.35}V${-r*(i%2?.75:1)}" stroke="${i%2?'#fff3c4':c}" stroke-width="2" stroke-linecap="round" transform="rotate(${i*30})"/>`).join('')}</g></g>`;
const scBall=(x,l,c,d)=>`<g transform="translate(${x} 3)"><g class="sw" style="animation-delay:-${d}s"><path d="M0 0V${l}" stroke="#c9d6ea" stroke-width="1.200"/><path d="M-3 ${l-1}h6v4h-6z" fill="#f0c552"/><circle cy="${l+11}" r="9" fill="${c}"/><path d="M-8.500 ${l+9}q8.500 5 17 0v4q-8.500 5 -17 0z" fill="#fff" opacity=".55"/><circle cx="-3" cy="${l+6}" r="2" fill="#fff" opacity=".8"/></g></g>`;
const scSmoke=(x,y)=>`<path d="M${x-5} ${y+16}v-16h10v16z" fill="#6b4334"/><path d="M${x-7} ${y-3}h14v4h-14z" fill="#fff"/>${[0,1,2].map(i=>`<circle class="smk" style="animation-delay:-${i*1.6}s" cx="${x}" cy="${y-6}" r="4" fill="#dbe6f2"/>`).join('')}`;
const scKol=(x,y)=>`<path d="M${x} ${y}v-46" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/><g transform="translate(${x} ${y-58})">${Array.from({length:8},(_,i)=>`<path d="M-5 -7L0 -20L5 -7z" fill="${i%2?'#e63946':'#ffd34d'}" transform="rotate(${i*45})"/>`).join('')}<circle r="8.500" fill="#2f6fd0"/><circle r="4" fill="#ffd34d"/><path d="M-3 14l-3 12M3 14l3 12" stroke="#e63946" stroke-width="2.400" stroke-linecap="round"/></g>`;
/* живність і забавки для сезонних малюнків */
const scBf=(x,y,c,d)=>`<g transform="translate(${x} ${y})"><g class="bfm" style="animation-delay:-${d}s"><g class="bfw"><path d="M0 0C-12 -14 -18 -2 -10 4C-16 10 -6 14 0 3zM0 0C12 -14 18 -2 10 4C16 10 6 14 0 3z" fill="${c}"/><circle cx="-8" cy="-3" r="2" fill="#fff" opacity=".7"/><circle cx="8" cy="-3" r="2" fill="#fff" opacity=".7"/></g><path d="M0 -4v10" stroke="#3a2a1a" stroke-width="2" stroke-linecap="round"/></g></g>`;
const scBird=(x,y,s,d,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="brd" style="animation-delay:-${d}s"><path d="M-14 -2Q-7 -9 0 0Q7 -9 14 -2" stroke="${c||'var(--brd,#2b3a4a)'}" stroke-width="2.600" fill="none" stroke-linecap="round"/></g></g>`;
const scFinch=(x,y)=>`<g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="10" ry="8" fill="#3b4652"/><ellipse cx="2" cy="3" rx="8" ry="6" fill="#e8473c"/><circle cx="-7" cy="-6" r="6" fill="#20262d"/><path d="M-13 -6l-4 1.500l4 1.500z" fill="#20262d"/><circle cx="-8" cy="-7" r="1.200" fill="#fff"/><path d="M8 -2l10 -4v4z" fill="#20262d"/><path d="M-1 8v4M3 8v4" stroke="#20262d" stroke-width="1.300"/></g>`;
const scKite=(x,y)=>`<g class="kt" style="transform-origin:${x}px ${y+60}px"><path d="M${x} ${y-24}L${x+18} ${y}L${x} ${y+28}L${x-18} ${y}z" fill="#e8473c"/><path d="M${x} ${y-24}L${x+18} ${y}L${x} ${y}zM${x} ${y}L${x-18} ${y}L${x} ${y+28}z" fill="#ffd440"/><path d="M${x} ${y+28}q8 10 -2 18t2 18t-2 18" stroke="#fff" stroke-width="1.600" fill="none"/>${[0,1,2].map(i=>`<path d="M${x-5} ${y+40+i*16}l5 3l5 -3l-5 -3z" fill="${['#2f6fd0','#e8473c','#5fdc8c'][i]}"/>`).join('')}<path d="M${x} ${y+28}Q${x-40} ${y+90} ${x-90} ${y+150}" stroke="#fff" stroke-width="1" opacity=".7" fill="none"/></g>`;
const scHog=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-20 0Q-22 -22 0 -24Q22 -22 20 0z" fill="#6b4a2e"/>${Array.from({length:9},(_,i)=>`<path d="M${-16+i*4} ${-18+Math.abs(4-i)*2.400}l-3 -8l5 4z" fill="#4a321e"/>`).join('')}<path d="M18 -2Q30 -4 34 -8Q30 -14 16 -14z" fill="#d9b48a"/><circle cx="34" cy="-8" r="2.200" fill="#20262d"/><circle cx="23" cy="-10" r="1.500" fill="#20262d"/><circle cx="-6" cy="-29" r="7" fill="#d93a2a"/><path d="M-6 -36q1 -4 4 -5" stroke="#5b3d28" stroke-width="1.600" fill="none"/><path d="M-2 -38q5 -3 7 0q-4 2 -7 0" fill="#4f8f36"/></g>`;
const scShroom=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0V-12h8V0z" fill="#f3e6cc"/><path d="M-14 -11Q0 -30 14 -11z" fill="#c8321e"/><circle cx="-5" cy="-17" r="2.200" fill="#fff"/><circle cx="5" cy="-15" r="1.800" fill="#fff"/><circle cx="0" cy="-22" r="1.500" fill="#fff"/></g>`;
const scPump=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-7" cy="-11" rx="9" ry="11" fill="#e07a1f"/><ellipse cx="7" cy="-11" rx="9" ry="11" fill="#e07a1f"/><ellipse cx="0" cy="-11" rx="8" ry="12" fill="#f0952f"/><path d="M0 -22q1 -6 5 -8" stroke="#4f6f2a" stroke-width="2.600" fill="none" stroke-linecap="round"/></g>`;
/* ---------- малюнки нових тем ---------- */
const scR=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const scCloud=(x,y,s,o)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 0a14 14 0 0 1 26-6a18 18 0 0 1 34 4a12 12 0 0 1 4 24h-62a11 11 0 0 1-2-22z" fill="#fff" opacity="${o||.85}"/>`;
const scBoat=(x,y,c,d)=>`<g class="bob" style="animation-delay:-${d}s"><path d="M${x-26} ${y}h52l-9 11h-34z" fill="#7a4a2a"/><path d="M${x} ${y-2}V${y-46}" stroke="#5b3d28" stroke-width="2"/><path d="M${x+2} ${y-44}L${x+24} ${y-6}H${x+2}z" fill="#fff"/><path d="M${x-2} ${y-38}L${x-20} ${y-6}H${x-2}z" fill="${c}"/><path d="M${x} ${y-46}l10 3l-10 3z" fill="#e8473c"/></g>`;
const scLhouse=(x,y)=>`<path class="bm" d="M${x} ${y-72}L${x-190} ${y-100}V${y-44}z" fill="#fff6b0" opacity=".3"/><path d="M${x-38} ${y+4}q10 -22 38 -24q28 2 38 24z" fill="#55606b"/>${[0,1,2,3].map(i=>`<path d="M${x-11+i*1.500} ${y-4-i*15}h${22-i*3}l-1.500 -15h${-19+i*3}z" fill="${i%2?'#fff':'#d1273a'}"/>`).join('')}<path d="M${x-9} ${y-64}h18v-12h-18z" fill="#ffd34d"/><path d="M${x-9} ${y-64}h18M${x-3} ${y-76}v12M${x+3} ${y-76}v12" stroke="#3a3f46" stroke-width="1.500"/><path d="M${x-12} ${y-76}h24l-12 -10z" fill="#d1273a"/><path d="M${x-13} ${y-64}h26" stroke="#3a3f46" stroke-width="2"/>`;
const scDolph=(x,y)=>`<g class="jmp" style="transform-origin:${x}px ${y+46}px"><path d="M${x-30} ${y+10}Q${x-8} ${y-24} ${x+24} ${y-6}q6 2 12 0q-4 6 -12 6Q${x-4} ${y-8} ${x-20} ${y+14}l-10 8l-2 -10l-10 -4z" fill="#5d86a6"/><path d="M${x-4} ${y-12}l-4 -10l12 8z" fill="#5d86a6"/><circle cx="${x+20}" cy="${y-6}" r="1.400" fill="#1d2b3a"/></g>`;
const scWaves=(y,o)=>`<path d="M-2 ${y}${'q15 -6 30 0t30 0'.repeat(21)}" stroke="#fff" stroke-width="1.600" fill="none" opacity="${o}"/>`;
const scSheep=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-8 4v7M6 4v7" stroke="#3a3a3a" stroke-width="2"/><g fill="#f4f1ea"><circle cx="-6" cy="0" r="6"/><circle cx="2" cy="-2" r="7"/><circle cx="8" cy="1" r="5"/><circle cx="-1" cy="3" r="6"/></g><ellipse cx="13" cy="-2" rx="4" ry="3.400" fill="#3a3a3a"/></g>`;
const scKoliba=(x,y)=>`<path d="M${x} ${y}h70v-30h-70z" fill="#8a5a33"/>${scR(5,i=>`<path d="M${x} ${y-3-i*6}h70" stroke="#6b4426" stroke-width="1.300"/>`)}<path d="M${x-8} ${y-28}L${x+35} ${y-58}L${x+78} ${y-28}z" fill="#4a3a30"/><path d="M${x+28} ${y}v-17h14v17z" fill="#4a2c16"/><path d="M${x+8} ${y-20}h12v-9h-12zM${x+50} ${y-20}h12v-9h-12z" fill="#ffd873"/>${scSmoke(x+56,y-58)}`;
const scBld=(x,w,h,c,s)=>{const cols=Math.floor((w-6)/11),rows=Math.floor((h-10)/13);return`<path d="M${x} 170V${170-h}h${w}V170z" fill="${c}"/>`+scR(cols*rows,i=>(i*7+s*3+(i/cols|0)*5)%9<3?`<path d="M${x+5+i%cols*11} ${176-h+(i/cols|0)*13}h5v6h-5z" fill="#ffd873" opacity=".9"/>`:'')};
const scLavra=(x)=>`<path d="M${x-20} 170V104h40V170z" fill="#e8e2d0"/><path d="M${x-15} 104V76h30v28z" fill="#efe9d8"/><path d="M${x-11} 76V56h22v20z" fill="#f4efe0"/><path d="M${x-7} 56V44h14v12z" fill="#f4efe0"/><path d="M${x-8} 44q8 -20 16 0z" fill="#e8b93a"/><path d="M${x} 24v-12M${x-4} 17h8" stroke="#e8b93a" stroke-width="1.800"/>${[[118,6],[90,5],[66,4]].map(([y,w])=>`<path d="M${x-w} ${y}v-8a${w} ${w} 0 0 1 ${w*2} 0v8z" fill="#3a4060"/>`).join('')}<path d="M${x-20} 104h40M${x-15} 76h30M${x-11} 56h22" stroke="#cbbf9a" stroke-width="2"/>`;
const scSophia=(x)=>`<path d="M${x-46} 170V128h92V170z" fill="#dfe9e2"/><path d="M${x-46} 128h92" stroke="#b9c9bd" stroke-width="2"/>${[[-30,118,7],[30,118,7],[-15,112,8],[15,112,8],[0,100,12]].map(([dx,y,r])=>`<path d="M${x+dx-r} ${y+10}v-${r*.4}h${r*2}v${r*.4}z" fill="#dfe9e2"/><path d="M${x+dx-r} ${y-r*.4+10}q${r} ${-r*2.200} ${r*2} 0z" fill="#e8b93a"/><path d="M${x+dx} ${y-r*1.700+10}v-6" stroke="#e8b93a" stroke-width="1.400"/>`).join('')}${scR(6,i=>`<path d="M${x-38+i*15} 162v-14a3 3 0 0 1 6 0v14z" fill="#3a4060"/>`)}`;
const scRocket=(x,y)=>`<g class="rk" style="transform-origin:${x}px ${y}px"><g transform="rotate(35 ${x} ${y})"><path d="M${x-5} ${y+22}q5 18 10 0z" fill="#ffb02e" class="fl2"/><path d="M${x-9} ${y+22}V${y-6}q9 -26 18 0V${y+22}z" fill="#eef1f6"/><circle cx="${x}" cy="${y}" r="4.500" fill="#5db7ff" stroke="#3a4a5a" stroke-width="1.500"/><path d="M${x-9} ${y+8}l-9 16h9zM${x+9} ${y+8}l9 16h-9z" fill="#e8473c"/><path d="M${x-6} ${y-14}q6 -12 12 0z" fill="#e8473c"/></g></g>`;
const scPlanet=(x,y,r)=>`<ellipse cx="${x}" cy="${y}" rx="${r*2}" ry="${r*.5}" fill="none" stroke="#e8c47a" stroke-width="4" opacity=".8" transform="rotate(-16 ${x} ${y})"/><circle cx="${x}" cy="${y}" r="${r}" fill="#c9783f"/><path d="M${x-r*.9} ${y-r*.3}h${r*1.800}M${x-r} ${y+r*.15}h${r*2}" stroke="#e8a25f" stroke-width="${r*.18}" opacity=".7"/><path d="M${x-r*2} ${y+r*.6}A${r*2} ${r*.5} 0 0 0 ${x+r*2} ${y-r*.6}" fill="none" stroke="#e8c47a" stroke-width="4" opacity=".8" transform="rotate(-16 ${x} ${y})" />`;
const scSat=(x,y)=>`<g transform="translate(${x} ${y}) rotate(-20)"><path d="M-30 -5h20v10h-20zM10 -5h20v10h-20z" fill="#3a6fc4"/><path d="M-30 0h60" stroke="#9aa6b8"/><path d="M-8 -8h16v16h-16z" fill="#d8dde6"/><path d="M0 -8v-8" stroke="#9aa6b8"/><circle cy="-17" r="2" fill="#ff5d6c"/></g>`;
const scPalm=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#140620"><path d="M-3 0q4 -30 -2 -62h4q8 32 4 62z"/><path d="M0 -62q-30 -10 -44 6q20 -14 44 -4zM0 -62q30 -10 44 6q-20 -14 -44 -4zM0 -62q-16 -22 -40 -20q26 4 40 22zM0 -62q16 -22 40 -20q-26 4 -40 22zM0 -62q-4 -24 6 -36q-2 16 -4 36z"/></g>`;
const scCat=(x,y)=>`<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-10" rx="26" ry="12" fill="#e89a4a"/><circle cx="20" cy="-14" r="10" fill="#e89a4a"/><path d="M13 -22l2 -9l6 6zM22 -23l5 -8l3 8z" fill="#e89a4a"/><path d="M16 -14q2 2 4 0M23 -14q2 2 4 0" stroke="#5a3418" stroke-width="1.300" fill="none"/><path d="M-26 -6q-10 4 -2 6q16 2 30 0" stroke="#e89a4a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M-12 -18q4 -2 8 0M-4 -21q4 -2 8 0M-18 -12q4 -2 8 0" stroke="#c4782f" stroke-width="2" fill="none"/></g>`;
const scMug=(x,y)=>`<path d="M${x-14} ${y}v-28h28v28q0 4 -4 4h-20q-4 0 -4 -4z" fill="#d1473c"/><path d="M${x+14} ${y-22}q12 0 12 9q0 9 -12 9" stroke="#d1473c" stroke-width="4" fill="none"/><path d="M${x-14} ${y-14}h28" stroke="#fff" stroke-width="3" opacity=".7"/>${[0,1].map(i=>`<path class="stm" style="animation-delay:-${i*1.300}s" d="M${x-5+i*9} ${y-34}q-6 -8 0 -14q6 -6 0 -14" stroke="#fff" stroke-width="2.400" fill="none" opacity=".75"/>`).join('')}`;
const scCandle=(x,y)=>`<circle cx="${x}" cy="${y-46}" r="18" fill="#ffd873" opacity=".25" class="flk"/><path d="M${x-8} ${y}v-34h16v34z" fill="#f6ead2"/><path d="M${x} ${y-34}v-4" stroke="#3a2a1a" stroke-width="1.500"/><path class="flk" d="M${x} ${y-50}q6 8 0 12q-6 -4 0 -12z" fill="#ffb02e"/>`;
const scBooks=(x,y)=>[[0,46,'#3d6ea8'],[10,40,'#c8452f'],[20,50,'#4f8f5a'],[31,36,'#e0a42a'],[41,44,'#7d4fa8']].map(([dx,h,c])=>`<path d="M${x+dx} ${y}v-${h}h9v${h}z" fill="${c}"/><path d="M${x+dx+2} ${y-h+6}h5M${x+dx+2} ${y-10}h5" stroke="#fff" stroke-width="1.500" opacity=".6"/>`).join('');
const scPlant=(x,y)=>`<path d="M${x-14} ${y}l-3 -22h34l-3 22z" fill="#c8693c"/>${[[-40,-1],[-20,-1],[0,1],[20,1],[40,1]].map(([r,s])=>`<path d="M${x} ${y-22}q${s*4} -22 ${r*.5} -38q${-s*10} 14 ${-r*.4} 38z" fill="#4f9a52" />`).join('')}`;
const scAurora=()=>`<defs><linearGradient id="auG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cffc4" stop-opacity="0"/><stop offset=".5" stop-color="#5ff0b0" stop-opacity=".75"/><stop offset="1" stop-color="#8a6bff" stop-opacity="0"/></linearGradient></defs>${[[0,0],[1,24],[2,-14]].map(([i,dy])=>`<path class="au" style="animation-delay:-${i*2.300}s" d="M${100+i*40} ${70+dy}C${300} ${10+dy} ${480} ${110+dy} ${640} ${50+dy}S${980} ${20+dy} ${1120} ${80+dy}v38C${980} ${60+dy} ${820} ${100+dy} ${640} ${92+dy}S${300} ${50+dy} ${100+i*40} ${108+dy}z" fill="url(#auG)"/>`).join('')}`;
const scDeerS=(x,y,c)=>`<path transform="translate(${x} ${y})" d="M-22 -22q-2 -10 6 -12h26l8 -14l-2 -8l4 -1l2 6l4 -8l3 1l-4 10l5 -4l2 2l-8 8l2 6q4 2 0 6l-8 -2l-6 8h-6v20h-4l-1 -14h-14l-3 14h-4z" fill="${c}"/>`;
const scFox=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-18 0q-2 -18 14 -20q16 0 18 12l10 -12l2 8l-4 6q2 8 -6 8z" fill="#e0782a"/><path d="M-18 -4q-22 -6 -26 -20q14 12 30 10z" fill="#e0782a"/><path d="M-44 -24l6 6" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M22 -4l6 2l-6 2z" fill="#2a1a10"/><path d="M-10 0v6M4 0v6" stroke="#2a1a10" stroke-width="2.600"/></g>`;
const scFern=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#3f8a3a">${[-1,1].map(d=>`<path d="M0 0Q${d*10} -20 ${d*26} -30Q${d*14} -16 0 0z"/>`).join('')}<path d="M0 0Q-2 -24 4 -40Q4 -20 0 0z"/></g>`;
const scBeam=(x,w)=>`<path d="M${x} -10h${w}L${x+w*2.600} 170H${x+w*1.200}z" fill="#fff6c4" opacity=".16"/>`;
const scStork=(x,y)=>`<path d="M${x} ${y+60}V${y}" stroke="#7a5a3a" stroke-width="5"/><path d="M${x-26} ${y}q26 10 52 0l-6 -10h-40z" fill="#8a6a42"/><path d="M${x-22} ${y-4}l10 -4M${x+4} ${y-8}l14 4M${x-10} ${y-2}l16 -3" stroke="#6b4e2e" stroke-width="2"/><g transform="translate(${x+2} ${y-10})"><ellipse cx="0" cy="-8" rx="13" ry="7" fill="#fff"/><path d="M-12 -8q-4 6 8 8l12 -4z" fill="#20262d"/><path d="M8 -12q6 -12 4 -20" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="12" cy="-33" r="4.500" fill="#fff"/><path d="M15 -33l14 4l-14 -1z" fill="#e8473c"/></g>`;
const scMill=(x,y)=>`<path d="M${x-14} ${y}l6 -54h16l6 54z" fill="#f3ead8"/><path d="M${x-12} ${y-54}l12 -12l12 12z" fill="#b5532e"/><path d="M${x-4} ${y}v-14h8v14z" fill="#7a4a2a"/><g class="mill" style="transform-origin:${x}px ${y-54}px">${[0,90,180,270].map(r=>`<path d="M${x} ${y-54}l-5 -38h10z" fill="#fff" stroke="#c9b9a0" transform="rotate(${r+20} ${x} ${y-54})"/>`).join('')}<circle cx="${x}" cy="${y-54}" r="3.500" fill="#7a4a2a"/></g>`;
const scHay=(x,y,s)=>`<path d="M${x-30*s} ${y}q${30*s} ${-62*s} ${60*s} 0z" fill="#e7b949"/><path d="M${x-22*s} ${y-10*s}q${22*s} -8 ${44*s} 0M${x-14*s} ${y-26*s}q${14*s} -6 ${28*s} 0" stroke="#c9952a" stroke-width="2" fill="none"/>`;
const scPond=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="78" ry="12" fill="#cfe6f7" stroke="#a6c8e2" stroke-width="2"/><path d="M${x-40} ${y-2}h22M${x+12} ${y+3}h30M${x-10} ${y+6}h14" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
const scBasket=(x,y)=>`${[[-12,-14],[0,-17],[12,-14],[-6,-21],[6,-21]].map(([dx,dy])=>`<circle cx="${x+dx}" cy="${y+dy}" r="6.500" fill="${dx%12?'#e0b13a':'#d93a2a'}"/>`).join('')}<path d="M${x-22} ${y-14}h44l-5 16h-34z" fill="#a8743a"/><path d="M${x-20} ${y-8}h40M${x-18} ${y-2}h36" stroke="#7d5428" stroke-width="1.500"/><path d="M${x-18} ${y-14}q18 -26 36 0" stroke="#7d5428" stroke-width="2.400" fill="none"/>`;
const scLamp=(x,y)=>`<circle cx="${x}" cy="${y-64}" r="26" fill="#fff2b0" opacity=".28" class="flk"/><path d="M${x-2} ${y}v-58h4v58z" fill="#2b3440"/><path d="M${x-8} ${y}h16v-5h-16z" fill="#2b3440"/><path d="M${x-8} ${y-58}h16l-3 -12h-10z" fill="#ffe08a" stroke="#2b3440" stroke-width="2"/><path d="M${x-10} ${y-70}h20l-10 -6z" fill="#2b3440"/><path d="M${x-12} ${y-50}q12 -6 24 0" stroke="#2f9e6f" stroke-width="4" fill="none"/><circle cx="${x}" cy="${y-48}" r="3" fill="#d1273a"/>`;
const scWreath=(x,y)=>`<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#2f7d4f" stroke-width="4.500"/>${scR(6,i=>`<circle cx="${x+7*Math.cos(i*1.05)}" cy="${y+7*Math.sin(i*1.05)}" r="1.400" fill="#e8473c"/>`)}<path d="M${x-4} ${y+7}l4 -3l4 3l-4 2z" fill="#d1273a"/>`;
const scCane=(x,y)=>`<path d="M${x} ${y}V${y-26}q0 -10 8 -10q8 0 8 8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M${x} ${y}V${y-26}q0 -10 8 -10q8 0 8 8" fill="none" stroke="#d1273a" stroke-width="5" stroke-dasharray="4 4" stroke-linecap="butt"/>`;
const scGing=(x,y)=>`<g transform="translate(${x} ${y})" fill="#b8733a"><circle cy="-30" r="7"/><path d="M-6 -24h12l10 4l-2 5l-8 -2l2 12l6 9l-5 3l-7 -8l-7 8l-5 -3l6 -9l2 -12l-8 2l-2 -5z"/><path d="M-3 -31h.1M3 -31h.1M-3 -27q3 2 6 0M-8 -17h3M5 -17h3M0 -18v.1M0 -12v.1" stroke="#fff" stroke-width="1.600" stroke-linecap="round" fill="none"/></g>`;
const scDid=(x,y)=>`<g transform="translate(${x} ${y})">${scR(11,i=>`<path d="M${-3+i*.6} 0Q${(i-5)*1.500} -30 ${(i-5)*5} -54" stroke="${i%2?'#e0b13a':'#c99a28'}" stroke-width="2" fill="none"/>`)}${scR(9,i=>`<path d="M${(i-4)*5.400} -54l${(i-4)*.8} -6" stroke="#e8c24a" stroke-width="3" stroke-linecap="round"/>`)}<path d="M-5 -22h10" stroke="#d1273a" stroke-width="4"/><path d="M-7 0h14" stroke="#8a6a2a" stroke-width="3"/></g>`;
/* вишиванка: хрестик із рядків (r — червоний, k — чорний) */
function scStitch(x0,y0,rows,s,P){rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const c=row[x];if(c!=='.')P[c]+=`M${x0+x*s} ${y0+y*s}h${s-.6}v${s-.6}h${-(s-.6)}z`}});return P}
const VS_STAR=['....r....','...rkr...','..rkrkr..','.rkr.rkr.','rkr.r.rkr','.rkr.rkr.','..rkrkr..','...rkr...','....r....'];
const VS_ROSE=['......r......','.....rrr.....','..r..rkr..r..','.rrr.rkr.rrr.','..rrrkkkrrr..','...rk...kr...','rrrkk.r.kkrrr','...rk...kr...','..rrrkkkrrr..','.rrr.rkr.rrr.','..r..rkr..r..','.....rrr.....','......r......'];
function scVysh(part){const P={r:'',k:''},s=6;if(part==='rose')scStitch(600-39,46,VS_ROSE,s,P);else{const band=y=>{for(let x=0;x<200;x++){const h=[0,1,2,1][x%4];P[(x%8<4)?'r':'k']+=`M${x*s} ${y+h*s}h${s-.6}v${s-.6}h${-(s-.6)}z`}};band(6);band(146);for(const x0 of [60,180,300,420,720,840,960,1080])scStitch(x0,58,VS_STAR,s,P)}
 return`<path d="${P.r}" fill="var(--vr)"/><path d="${P.k}" fill="var(--vk)"/>`}

/* ---------- малюнки тем, версія 225 ---------- */
const scEgg=(x,y,s,c,c2)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="-13" rx="10" ry="13" fill="${c}"/><path d="M-9.900 -15h19.800M-9.400 -8h18.800" stroke="${c2}" stroke-width="1.800"/><path d="M-9.600 -11.500l3.200 -2.400l3.200 2.400l3.200 -2.400l3.200 2.400l3.200 -2.400l3.200 2.400" stroke="#fff" stroke-width="1.200" fill="none"/><circle cy="-21" r="2" fill="${c2}"/><circle cx="-4" cy="-3.500" r="1.300" fill="#fff"/><circle cx="4" cy="-3.500" r="1.300" fill="#fff"/><ellipse cx="-4" cy="-19" rx="2" ry="4" fill="#fff" opacity=".35"/></g>`;
const scKul=(x,y)=>`<path d="M${x-16} ${y}v-26h32v26z" fill="#c98a3a"/><path d="M${x-16} ${y-6}h32" stroke="#a86a2a" stroke-width="2"/><path d="M${x-17} ${y-26}q0 -16 17 -18q17 2 17 18${'q-2.800 7 -5.600 0'.repeat(6)}z" fill="#fffaf0"/>${[[-9,-33,'#e8473c'],[-3,-38,'#2f6fd0'],[5,-35,'#ffd500'],[10,-30,'#3fae4a'],[0,-30,'#ff8fc8'],[-12,-28,'#ffd500']].map(([dx,dy,c])=>`<circle cx="${x+dx}" cy="${y+dy}" r="1.500" fill="${c}"/>`).join('')}<path d="M${x-2} ${y-43}v-14h4v14z" fill="#f6e3b0"/><path class="flk" d="M${x} ${y-66}q5 6 0 9q-5 -3 0 -9z" fill="#ffb02e"/>`;
const scVerba=(x,dx)=>`<path d="M${x} -4L${x+dx} 84" stroke="#6b4a32" stroke-width="2.200"/>${scR(8,i=>{const t=(i+1)/9,px=x+dx*t,py=-4+88*t,s=i%2?1:-1;return`<path d="M${px} ${py}l${s*7} 4" stroke="#6b4a32" stroke-width="1.300"/><ellipse cx="${px+s*9}" cy="${py+5}" rx="3.400" ry="5" fill="#e6e2da" transform="rotate(${s*-30} ${px+s*9} ${py+5})"/>`})}`;
const scChick=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f||1} 1)"><ellipse cy="-7" rx="8" ry="7" fill="#ffd84d"/><circle cx="5" cy="-15" r="5.500" fill="#ffd84d"/><path d="M10 -16l5 1.500l-5 1.500z" fill="#f08a1a"/><circle cx="6.500" cy="-16.500" r="1.100" fill="#2a1a10"/><path d="M-6 -8q3 -5 7 -1" stroke="#e8b830" stroke-width="1.500" fill="none"/></g>`;
const scHeart=(x,y,s,c,cl,d)=>`<path${cl?` class="${cl}" style="animation-delay:-${d||0}s"`:''} transform="translate(${x} ${y}) scale(${s})" d="M0 6C-14 -4 -9 -16 0 -9C9 -16 14 -4 0 6z" fill="${c}"/>`;
const scHBal=(x,y,s,c,d)=>`<g class="bob" style="animation-delay:-${d}s"><path d="M${x} ${y+6*s}q-6 20 2 40q6 18 -2 34" stroke="#8a6a7a" stroke-width="1.200" fill="none"/>${scHeart(x,y,s,c)}<ellipse cx="${x-4*s}" cy="${y-6*s}" rx="${1.600*s}" ry="${2.600*s}" fill="#fff" opacity=".5"/></g>`;
const scBench=(x,y)=>`<path d="M${x-34} ${y}v-12M${x+34} ${y}v-12M${x-30} ${y-12}v-22M${x+30} ${y-12}v-22" stroke="#3a3a3a" stroke-width="3"/><path d="M${x-38} ${y-14}h76M${x-38} ${y-18}h76M${x-34} ${y-26}h68M${x-34} ${y-32}h68" stroke="#a8743a" stroke-width="4"/>`;
const scBPost=(x,y)=>`${scR(7,i=>`<path d="M${x-5} ${y-10-i*10}h10v10h-10z" fill="${i%2?'#ffd500':'#2f6fd0'}"/>`)}<path d="M${x-6} ${y-70}h12l-6 -6z" fill="#2f6fd0"/><path d="M${x-9} ${y-58}h18v15h-18z" fill="#2f6fd0" stroke="#ffd500" stroke-width="1.400"/><path d="M${x-4} ${y-55}v7q4 3 8 0v-7M${x} ${y-56}v10" stroke="#ffd500" stroke-width="1.300" fill="none"/>`;
const scTower=(x,y)=>`<path d="M${x-18} ${y}L${x-10} ${y-70}M${x+18} ${y}L${x+10} ${y-70}M${x-15} ${y-22}h30M${x-12} ${y-46}h24M${x-15} ${y-22}L${x+12} ${y-46}M${x+15} ${y-22}L${x-12} ${y-46}" stroke="#6b4a32" stroke-width="3"/><path d="M${x-16} ${y-70}h32v-20h-32z" fill="#8a6a42"/><path d="M${x-12} ${y-86}h24v9h-24z" fill="#2a3a4a"/><path d="M${x-22} ${y-90}l22 -14l22 14z" fill="#4a3a30"/><path d="M${x} ${y-104}v-22" stroke="#4a3a30" stroke-width="1.600"/><path d="M${x+1} ${y-126}h18v6h-18z" fill="#2f6fd0"/><path d="M${x+1} ${y-120}h18v6h-18z" fill="#ffd500"/>`;
const scDog=(x,y,c)=>`<path transform="translate(${x} ${y})" d="M-22 0l2 -16q-8 -2 -10 -10q6 6 12 4q4 -4 12 -4h16l4 -8l-2 -8l4 -2l4 6l5 1l7 5l-2 4h-7l-3 6q-1 6 -4 8l2 14h-4l-3 -12h-13l-3 12h-4l-1 -12q-4 2 -6 0l-2 12z" fill="${c}"/>`;
const scFence=(y,c)=>`${scR(41,i=>`<path d="M${i*30} ${y}v-26" stroke="${c}" stroke-width="3"/>`)}<path d="M-2 ${y-22}H1202M-2 ${y-14}H1202M-2 ${y-6}H1202" stroke="${c}" stroke-width="1.200" stroke-dasharray="6 2 1 2"/>`;
const scPetF=(x,y,s,c,c2,r)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(${r||0})">${[0,72,144,216,288].map(q=>`<g transform="rotate(${q})"><path d="M0 0C-9 -6 -7 -21 0 -25C7 -21 9 -6 0 0z" fill="${c}"/><path d="M0 -5C-3 -9 -2.500 -16 0 -20M-4 -8q-1 -4 0 -8M4 -8q1 -4 0 -8" stroke="${c2}" stroke-width="1.500" fill="none" stroke-linecap="round"/></g>`).join('')}<circle r="6.500" fill="${c2}"/><circle r="3" fill="#ffd34d"/>${scR(8,i=>`<circle cx="${9*Math.cos(i*.785)}" cy="${9*Math.sin(i*.785)}" r="1.100" fill="#ffd34d"/>`)}</g>`;
const scPetL=(x,y,r,s)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C8 -10 24 -10 32 0C24 -4 12 -3 0 0z" fill="#2f7d3a"/><path d="M8 -3.500l2 -3.500M14 -4.500l2 -3.500M20 -4.500l2 -3.500M26 -3l1.500 -3" stroke="#e8d26a" stroke-width="1.300" stroke-linecap="round"/></g>`;
const scFac=(x,w,h,c,i)=>{const y=170-h,cols=Math.max(1,Math.floor((w-6)/13)),rows=Math.floor((h-34)/19);let s=`<path d="M${x} 170V${y}h${w}V170z" fill="${c}"/>`;
 s+=i%3===0?`<path d="M${x-2} ${y}h${w+4}L${x+w/2} ${y-18}z" fill="#8a3e2a"/>`:i%3===1?`<path d="M${x+5} ${y}v-6q${w/2-5} -16 ${w-10} 0v6z" fill="${c}"/><circle cx="${x+w/2}" cy="${y-6}" r="3" fill="#fff" opacity=".7"/>`:`<path d="M${x-2} ${y}h${w+4}v-5h${-w-4}z" fill="#f4efe6"/>`;
 s+=`<path d="M${x} ${y+4}h${w}" stroke="#fff" stroke-opacity=".5" stroke-width="1.500"/>`;
 for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){const wx=x+(w-cols*13+5)/2+k*13,wy=y+12+r*19;s+=`<path d="M${wx} ${wy+12}v-8a4 4 0 0 1 8 0v8z" fill="${(i+r+k)%4?'#2f3a4a':'#ffe39a'}"/>`}
 return s+`<path d="M${x+w/2-5} 170v-12a5 5 0 0 1 10 0v12z" fill="#4a2c16"/>`};
const scEar=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0q1 -14 0 -26" stroke="#c8952a" stroke-width="1.300" fill="none"/>${scR(5,i=>`<ellipse cx="${i%2?2:-2}" cy="${-26-i*4}" rx="2" ry="3.400" fill="#e8b93a" transform="rotate(${i%2?25:-25} ${i%2?2:-2} ${-26-i*4})"/>`)}<path d="M0 -46v-8M-2 -40l-4 -8M2 -38l4 -8" stroke="#d9a92a" stroke-width=".8"/></g>`;
const scFish=(x,y,s,c,d,f)=>`<g class="swm" style="animation-delay:-${d}s"><g transform="translate(${x} ${y}) scale(${s*(f||1)} ${s})"><path d="M-14 0q14 -12 26 0q-12 12 -26 0zM-14 0l-9 -8v16z" fill="${c}"/><path d="M-3 -7.500v15M4 -6v12" stroke="#fff" stroke-width="2" opacity=".55"/><circle cx="7" cy="-1.500" r="1.600" fill="#1d2b3a"/></g></g>`;
const scJelly=(x,y,d)=>`<g class="bob" style="animation-delay:-${d}s"><path d="M${x-13} ${y}q13 -28 26 0q-3 3 -6.500 0q-3 3 -6.500 0q-3 3 -6.500 0q-3 3 -6.500 0z" fill="#f2a6e6" opacity=".85"/>${[-8,-3,3,8].map(t=>`<path d="M${x+t} ${y}q-3 8 0 14q3 7 0 14" stroke="#f2a6e6" stroke-width="1.400" fill="none" opacity=".7"/>`).join('')}</g>`;
const scWeed=(x,h,c,d)=>`<path class="swy" style="transform-origin:${x}px 170px;animation-delay:-${d}s" d="M${x} 170q-9 ${-h*.25} 0 ${-h*.5}q8 ${-h*.25} 0 ${-h*.5}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
const scCoral=(x,y,c)=>`<path d="M${x} ${y}v-22l-9 -10M${x} ${y-16}l9 -12v-9M${x+5} ${y-24}l7 -4M${x-6} ${y-28}l-2 -8" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
const scTurtle=(x,y)=>`<g class="swm" style="animation-delay:-3s"><path d="M${x+20} ${y}q8 -3 10 1q-2 5 -10 2z" fill="#7fb06a"/><path d="M${x-10} ${y+6}l-10 10l8 -2zM${x+10} ${y+6}l8 12l-2 -10zM${x-6} ${y-8}l-10 -10l4 10zM${x+10} ${y-8}l10 -8l-4 9z" fill="#7fb06a"/><ellipse cx="${x}" cy="${y}" rx="22" ry="12" fill="#4f8a3f"/><path d="M${x-12} ${y}l6 -7h12l6 7l-6 7h-12z" fill="none" stroke="#3a6a2f" stroke-width="1.600"/></g>`;
const scPalmC=(x,y,s,c,t,f)=>`<g transform="translate(${x} ${y}) scale(${s*(f||1)} ${s})"><path d="M-3 0q4 -30 -2 -62h4q8 32 4 62z" fill="${t}"/><path d="M-1 -10h5M-1 -22h5M-2 -34h5M-2 -46h5" stroke="#000" stroke-opacity=".18" stroke-width="1.500"/><g fill="${c}"><path d="M0 -62q-30 -10 -44 6q20 -14 44 -4zM0 -62q30 -10 44 6q-20 -14 -44 -4zM0 -62q-16 -22 -40 -20q26 4 40 22zM0 -62q16 -22 40 -20q-26 4 -40 22zM0 -62q-4 -24 6 -36q-2 16 -4 36z"/></g><circle cx="-3" cy="-59" r="3.400" fill="#6b4426"/><circle cx="3" cy="-58" r="3.400" fill="#7a4e2c"/></g>`;
const scCactus=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#3f8a4a"><path d="M-6 0v-50a6 6 0 0 1 12 0v50z"/><path d="M-6 -22h-8a5 5 0 0 1 -5 -5v-12a4 4 0 0 1 8 0v9h5zM6 -30h7v-10a4 4 0 0 1 8 0v13a5 5 0 0 1 -5 5h-10z"/><path d="M-2 -52v50M2 -52v50" stroke="#2f6a3a" stroke-width="1"/><circle cx="0" cy="-56" r="3" fill="#ff7aa8"/></g>`;
const scCamel=(x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M-24 0l1 -18q-6 -3 -5 -10q3 -9 11 -11q6 -9 12 -2q6 -8 12 2l4 5l6 -13l5 -2l6 2l-2 4h-4l-6 16q-2 8 -7 10l2 18h-3l-3 -16h-16l-2 16h-3l-1 -18q-3 0 -5 -2l-1 20z" fill="${c}"/>`;
const scBridge=(x,y)=>`<path d="M${x-62} ${y}q62 -44 124 0" stroke="#c8352a" stroke-width="6" fill="none"/>${[-48,-28,-8,12,32,52].map(t=>`<path d="M${x+t} ${y-22+Math.abs(t)*Math.abs(t)/120}v-12" stroke="#c8352a" stroke-width="2.600"/>`).join('')}<path d="M${x-56} ${y-14}q56 -44 112 0" stroke="#c8352a" stroke-width="2.600" fill="none"/>`;
const scLantern=(x,y)=>`<g fill="#9a9a94"><path d="M${x-12} ${y}h24v-5h-24zM${x-4} ${y-5}v-16h8v16z"/><path d="M${x-14} ${y-21}h28v-4h-28z"/><path d="M${x-8} ${y-25}v-12h16v12z"/><path d="M${x-16} ${y-37}l16 -10l16 10z"/></g><path d="M${x-5} ${y-27}h10v-8h-10z" fill="#ffe39a" class="flk"/>`;
const scBrolly=(x,y,c)=>`<path d="M${x-1.500} ${y}v-22h3v22z" fill="#2a2f3a"/><circle cx="${x}" cy="${y-28}" r="6" fill="#2a2f3a"/><path d="M${x} ${y-34}v-6" stroke="#3a3a3a" stroke-width="1.500"/><path d="M${x-24} ${y-40}q24 -26 48 0q-6 -4 -12 0q-6 -4 -12 0q-6 -4 -12 0q-6 -4 -12 0z" fill="${c}"/><path d="M${x+2} ${y-40}v18q0 4 4 4" stroke="#3a3a3a" stroke-width="1.500" fill="none"/>`;
const scPlane=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 -1h-260M-46 3h-200" stroke="#fff" stroke-width="2.400" opacity=".55"/><path d="M-4 -2l-14 -24h8l22 24z" fill="#cfd8e4"/><path d="M-42 0q0 -6 8 -6h58q14 0 18 6q-4 6 -18 6h-58q-8 0 -8 -6z" fill="#fff"/><path d="M-40 -4l-6 -14h6l12 14z" fill="#2f6fd0"/><path d="M-4 2l-10 16h7l18 -16z" fill="#b8c4d2"/>${scR(7,i=>`<circle cx="${-24+i*6}" cy="-1.500" r="1.300" fill="#5d86a6"/>`)}<path d="M34 -3h6" stroke="#2a3a4a" stroke-width="2.400"/></g>`;
const scBalloon=(x,y,s,c,c2,d)=>`<g class="bob" style="animation-delay:-${d}s"><g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -40c-20 0 -26 22 -16 34l10 12h12l10 -12c10 -12 4 -34 -16 -34z" fill="${c}"/><path d="M0 -40c-8 0 -10 22 -6 34l2 12h8l2 -12c4 -12 2 -34 -6 -34z" fill="${c2}"/><path d="M-6 6l2 8M6 6l-2 8" stroke="#5a4636" stroke-width="1"/><path d="M-5 14h10v7h-10z" fill="#8a5a33"/></g></g>`;
const scPix=(x,y,s,rows,P)=>rows.map((r,j)=>[...r].map((c,i)=>c==='.'?'':`<rect x="${x+i*s}" y="${y+j*s}" width="${s}" height="${s}" fill="${P[c]}"/>`).join('')).join('');
const scCatSit=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M8 -2q16 2 11 -14q-2 -6 2 -9" stroke="${c}" stroke-width="3.400" fill="none" stroke-linecap="round"/><path d="M-11 0q-5 -16 2 -24q-3 -6 -1 -13l5 5h8l5 -5q2 7 -1 13q7 8 2 24z" fill="${c}"/><ellipse cx="-3.500" cy="-27" rx="1.500" ry="1.200" fill="#ffd34d"/><ellipse cx="3.500" cy="-27" rx="1.500" ry="1.200" fill="#ffd34d"/></g>`;
const scRbw=(x,y,r)=>['#e8473c','#f08a1a','#f6c62a','#5cb85c','#3a8fd9','#3a4ab0','#8a4ab0'].map((c,i)=>`<path d="M${x-r+i*8} ${y}a${r-i*8} ${r-i*8} 0 0 1 ${2*(r-i*8)} 0" stroke="${c}" stroke-width="8.400" fill="none" opacity=".85"/>`).join('');
const scHut=(x,y,w)=>`<path d="M${x} ${y}h${w}v${-w*.5}h${-w}z" fill="#f6f1e4"/><path d="M${x-w*.14} ${y-w*.46}Q${x+w/2} ${y-w*1.100} ${x+w*1.140} ${y-w*.46}z" fill="#c9a24a"/><path d="M${x-w*.1} ${y-w*.5}Q${x+w/2} ${y-w*1.020} ${x+w*1.100} ${y-w*.5}" stroke="#a8842a" stroke-width="1.500" fill="none"/><path d="M${x+w*.14} ${y-w*.14}h${w*.22}v${-w*.2}h${-w*.22}z" fill="#3d6ea8" stroke="#2f6fd0"/><path d="M${x+w*.62} ${y}v${-w*.32}h${w*.18}v${w*.32}z" fill="#7a4a2a"/><path d="M${x} ${y-2}h${w}" stroke="#2f6fd0" stroke-width="2"/>`;

/* ---------- малюнки, версія 226 ---------- */
const scHare=(x,y,f,c)=>`<g transform="translate(${x} ${y}) scale(${f} 1)" fill="${c||'#f4f6fa'}"><ellipse cy="-8" rx="10" ry="8"/><circle cx="8" cy="-16" r="5.500"/><ellipse cx="6" cy="-27" rx="2.200" ry="7.500" transform="rotate(-12 6 -27)"/><ellipse cx="10.500" cy="-26" rx="2.200" ry="7.500" transform="rotate(14 10.500 -26)"/><circle cx="-10" cy="-9" r="3.400"/><circle cx="10.500" cy="-17" r="1.100" fill="#2a2a2a"/><path d="M-4 0h10" stroke="#000" stroke-opacity=".12" stroke-width="2"/></g>`;
const scSkater=(x,y,c)=>`<g transform="translate(${x} ${y})"><path d="M-6 -24l-11 5M6 -24l11 -6" stroke="${c}" stroke-width="2.600" stroke-linecap="round"/><path d="M-4 -26h8l3 12h-14z" fill="${c}"/><path d="M-3 -14l-5 12M3 -14l9 7" stroke="#2a3a5a" stroke-width="3" stroke-linecap="round"/><path d="M-12 -1h9M8 -8l6 4" stroke="#9aa6b8" stroke-width="1.600"/><circle cy="-30" r="4.200" fill="#f2d0b0"/><path d="M-4.500 -31q4.500 -8 9 0z" fill="#2f6fd0"/><circle cy="-36" r="1.600" fill="#fff"/><path d="M-4 -26q-4 2 -6 8" stroke="#fff" stroke-width="2" fill="none"/></g>`;
const scBhouse=(x,y)=>`<path d="M${x} ${y}v-44" stroke="#6b4a32" stroke-width="3"/><path d="M${x-10} ${y-44}h20v-20h-20z" fill="#c98a4a"/><path d="M${x-14} ${y-64}l14 -10l14 10z" fill="#8a3e2a"/><circle cx="${x}" cy="${y-56}" r="3.400" fill="#3a2a1a"/><path d="M${x-3} ${y-49}h6" stroke="#6b4a32" stroke-width="1.600"/>`;
const scTulip=(x,y,c)=>`<path d="M${x} ${y}v-16" stroke="#3f8a3a" stroke-width="2"/><path d="M${x} ${y-5}q-8 -4 -7 -12q5 3 7 8" fill="#4f9a3a"/><path d="M${x-5} ${y-16}q-1 -9 2 -10l3 4l3 -4q3 1 2 10q-5 4 -10 0z" fill="${c}"/>`;
const scLbug=(x,y)=>`<circle cx="${x+5}" cy="${y}" r="2.400" fill="#2a2a2a"/><circle cx="${x}" cy="${y}" r="4.500" fill="#e8473c"/><path d="M${x} ${y-4.500}v9" stroke="#2a2a2a"/><circle cx="${x-2}" cy="${y-1.500}" r="1" fill="#2a2a2a"/><circle cx="${x+2}" cy="${y+1.500}" r="1" fill="#2a2a2a"/>`;
const scMelon=(x,y)=>`<path d="M${x-40} ${y}h80l-6 -12h-68z" fill="#f2f2f2"/>${scR(5,i=>`<path d="M${x-38+i*16} ${y}l2 -12h8l-2 12z" fill="#e8473c" opacity=".8"/>`)}<path d="M${x-14} ${y-8}a10 10 0 0 1 20 0z" fill="#3f8a3a"/><path d="M${x-12} ${y-8}a8 8 0 0 1 16 0z" fill="#e8473c"/>${[[-8,-11],[-4,-13],[1,-11]].map(([dx,dy])=>`<circle cx="${x+dx}" cy="${y+dy}" r=".9" fill="#2a2a2a"/>`).join('')}<path d="M${x+12} ${y-8}a7 7 0 0 1 14 0z" fill="#3f8a3a"/><path d="M${x+13.500} ${y-8}a5.500 5.500 0 0 1 11 0z" fill="#ff7a6a"/>`;
const scDfly=(x,y,c,d)=>`<g class="bee" style="animation-delay:-${d||0}s"><path d="M${x} ${y}h22" stroke="${c}" stroke-width="2.400" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2.400" fill="${c}"/><g fill="#d8eef8" opacity=".75"><ellipse cx="${x+6}" cy="${y-5}" rx="3" ry="7" transform="rotate(-20 ${x+6} ${y-5})"/><ellipse cx="${x+10}" cy="${y-5}" rx="3" ry="7" transform="rotate(20 ${x+10} ${y-5})"/></g></g>`;
const scScare=(x,y)=>`<path d="M${x} ${y}v-58M${x-26} ${y-40}h52" stroke="#7a5a3a" stroke-width="3"/><path d="M${x-14} ${y-44}h28l4 26h-36z" fill="#3d6ea8"/><path d="M${x-14} ${y-44}l-12 6v4l12 -2zM${x+14} ${y-44}l12 6v4l-12 -2z" fill="#3d6ea8"/><path d="M${x-8} ${y-36}h6v6h-6z" fill="#e8473c"/><path d="M${x-4} ${y-18}l-6 14M${x+4} ${y-18}l6 14" stroke="#e0b13a" stroke-width="2"/><circle cx="${x}" cy="${y-52}" r="8" fill="#e8d2a8"/><path d="M${x-14} ${y-56}h28l-6 -4h-16z" fill="#c9a24a"/><path d="M${x-8} ${y-60}q8 -10 16 0z" fill="#c9a24a"/><path d="M${x-3} ${y-52}h.1M${x+3} ${y-52}h.1M${x-3} ${y-48}q3 2 6 0" stroke="#3a2a1a" stroke-width="1.600" stroke-linecap="round" fill="none"/>`;
const scCrow=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f||1} 1)" fill="#22232a"><ellipse cx="0" cy="-5" rx="7" ry="5"/><circle cx="6" cy="-10" r="3.600"/><path d="M9 -11l5 1.500l-5 1zM-6 -5l-8 3l7 1z"/><path d="M-1 0v3M2 0v3" stroke="#22232a"/><circle cx="7" cy="-11" r=".8" fill="#fff"/></g>`;
const scFlake=(x,y,r,d)=>`<g class="rot" style="transform-origin:${x}px ${y}px;animation-delay:-${d||0}s" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9">${[0,60,120].map(q=>`<path transform="rotate(${q} ${x} ${y})" d="M${x} ${y-r}V${y+r}M${x-r*.3} ${y-r*.75}L${x} ${y-r*.5}L${x+r*.3} ${y-r*.75}M${x-r*.3} ${y+r*.75}L${x} ${y+r*.5}L${x+r*.3} ${y+r*.75}"/>`).join('')}</g>`;
const scTrain=(x,y)=>`<path d="M${x} ${y-4}h-34v-20h10v-8h8v8h16z" fill="#d1273a"/><path d="M${x-30} ${y-32}h-4v-8h12v8z" fill="#2b3440"/><path d="M${x-12} ${y-20}h8v-8h-8z" fill="#cfe6f7"/>${[0,1].map(i=>`<path d="M${x+6+i*40} ${y-4}h34v-16h-34z" fill="${i?'#2f7d4f':'#2f6fd0'}"/>${scGift(x+11+i*40,y-20,11,11,'#ffd34d','#d1273a')}${scGift(x+24+i*40,y-20,10,14,'#fff','#2f7d4f')}`).join('')}${[-28,-12,12,30,52,70].map(t=>`<circle cx="${x+t}" cy="${y-2}" r="4" fill="#2b3440"/><circle cx="${x+t}" cy="${y-2}" r="1.400" fill="#ffd34d"/>`).join('')}<path class="smk" d="M${x-30} ${y-42}q-6 -8 0 -14" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/>`;
const VB=['....rr...','...rkkr..','..rkrrkr.','.rkkkkkr.','rkrrrrkr.','.rrkkrr..','...k..k..'];
function scVbird(x0,y0,f){let r='',k='';const s=5;VB.forEach((row,y)=>{for(let x=0;x<row.length;x++){const c=row[x];if(c==='.')continue;const px=f<0?x0+(row.length-1-x)*s:x0+x*s;const p=`M${px} ${y0+y*s}h${s-.5}v${s-.5}h${-(s-.5)}z`;if(c==='r')r+=p;else k+=p}});return`<path d="${r}" fill="var(--vr)"/><path d="${k}" fill="var(--vk)"/>`}
const scChest=(x,y,h)=>`<path d="M${x-2} ${y}v${-h*.45}h4v${h*.45}z" fill="#3a2a1a"/>${[[0,-.62,.32],[-.22,-.5,.24],[.22,-.5,.24],[-.1,-.78,.22],[.12,-.76,.2]].map(([dx,dy,r])=>`<circle cx="${x+dx*h}" cy="${y+dy*h}" r="${r*h}" fill="var(--h2)"/>`).join('')}${scR(5,i=>`<path d="M${x-h*.2+i*h*.1} ${y-h*.7+i%2*h*.2}l3 -9l3 9z" fill="#fff2b0" opacity=".85"/>`)}`;
const scEagle=(x,y,s)=>`<g class="kt" style="transform-origin:${x}px ${y}px"><path transform="translate(${x} ${y}) scale(${s})" d="M0 0q-14 -8 -34 -4q-8 4 -14 2q18 -14 40 -6l6 -4l4 2l-2 4q24 -10 44 4q-8 0 -14 -2q-18 -4 -30 4l-2 6z" fill="#3a2a22"/></g>`;
const scTrem=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-6 0l2 -24h8l2 24z" fill="#2a2a2a"/><path d="M-7 -24h14l-2 -16h-10z" fill="#f4efe0"/><path d="M-7 -30h14" stroke="#d1273a" stroke-width="2"/><path d="M-7 -36l-10 10M7 -36l3 6" stroke="#f4efe0" stroke-width="3" stroke-linecap="round"/><circle cy="-45" r="5" fill="#f2d0b0"/><path d="M-6 -48h12l-2 -6h-8z" fill="#2a2a2a"/><path d="M-3 -44L-70 -100" stroke="#a8743a" stroke-width="3" stroke-linecap="round"/><path d="M-70 -100l-4 -3" stroke="#3a2a1a" stroke-width="5"/></g>`;
const scPatch=(x,y,s,i)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-26 -30h52a6 6 0 0 1 6 6v48a6 6 0 0 1 -6 6h-52a6 6 0 0 1 -6 -6v-48a6 6 0 0 1 6 -6z" fill="#3a3f26" stroke="#d8d2a6" stroke-width="2" stroke-dasharray="4 3"/>${i===0?`<path d="M-16 -14l16 -10l16 10v8l-16 -10l-16 10zM-16 2l16 -10l16 10v8l-16 -10l-16 10z" fill="#d8d2a6"/>`:i===1?`<path d="M0 -22v40M-14 -12v18q0 12 14 12q14 0 14 -12v-18M-7 -8v18M7 -8v18M0 18l-4 6h8z" stroke="#d8d2a6" stroke-width="3" fill="none" stroke-linejoin="round"/>`:`<circle r="17" fill="none" stroke="#d8d2a6" stroke-width="2"/><path d="M0 -15l4 15l-4 15l-4 -15z" fill="#d8d2a6"/><path d="M0 -15l4 15h-8z" fill="#e8473c"/><path d="M-22 0h6M16 0h6M0 -22v-2" stroke="#d8d2a6" stroke-width="2"/>`}</g>`;
const scCrab=(x,y)=>`<g transform="translate(${x} ${y})" fill="#e8573c"><ellipse cy="-5" rx="9" ry="6"/><path d="M-8 -6l-6 -6l-3 2l2 -6l5 2zM8 -6l6 -6l3 2l-2 -6l-5 2z"/><path d="M-6 -2l-6 4M-5 0l-4 5M6 -2l6 4M5 0l4 5" stroke="#e8573c" stroke-width="1.600"/><path d="M-3 -11v-3M3 -11v-3" stroke="#e8573c" stroke-width="1.400"/><circle cx="-3" cy="-14.500" r="1.400" fill="#fff"/><circle cx="3" cy="-14.500" r="1.400" fill="#fff"/></g>`;
const scCastle=(x,y)=>`<path d="M${x-26} ${y}v-18h10v-6h6v6h20v-6h6v6h10v18z" fill="#e8c88a"/><path d="M${x-8} ${y-24}v-14h16v14z" fill="#dcb878"/><path d="M${x-9} ${y-38}h4v-4h4v4h2v-4h4v4h4" fill="#dcb878"/><path d="M${x} ${y-42}v-12" stroke="#7a5a3a" stroke-width="1.200"/><path d="M${x} ${y-54}l10 3l-10 3z" fill="#e8473c"/><path d="M${x-4} ${y}v-8a4 4 0 0 1 8 0v8z" fill="#a8844a"/>`;
const scUmb=(x,y,c)=>`<path d="M${x} ${y}l4 -46" stroke="#f4efe6" stroke-width="2.400"/><path d="M${x-30} ${y-40}q34 -30 68 -10z" fill="${c}"/><path d="M${x-8} ${y-56}q8 6 10 24M${x+16} ${y-54}q0 10 -6 22" stroke="#fff" stroke-width="5" fill="none" opacity=".75"/>`;
const scOwl=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-16 4h32" stroke="#5b3d28" stroke-width="4" stroke-linecap="round"/><ellipse cy="-10" rx="10" ry="13" fill="#8a6a4a"/><ellipse cy="-6" rx="6" ry="8" fill="#d8c0a0"/><path d="M-9 -20l-2 -8l6 4zM9 -20l2 -8l-6 4z" fill="#8a6a4a"/><circle cx="-4.500" cy="-16" r="4" fill="#fff"/><circle cx="4.500" cy="-16" r="4" fill="#fff"/><circle cx="-4.500" cy="-16" r="2" fill="#2a1a10"/><circle cx="4.500" cy="-16" r="2" fill="#2a1a10"/><path d="M-1.500 -12h3l-1.500 3z" fill="#e8a02a"/></g>`;
const scSquir=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f||1} 1)" fill="#c8602a"><path d="M-6 0q-20 -2 -16 -22q4 -12 12 -8q-10 6 -2 16q6 6 6 14z"/><ellipse cx="2" cy="-7" rx="7" ry="8"/><circle cx="6" cy="-16" r="5"/><path d="M4 -20l1 -6l3 5z"/><circle cx="8" cy="-17" r="1" fill="#2a1a10"/><circle cx="9" cy="-6" r="3" fill="#8a5a2a"/></g>`;
const scWolf=(x,y,c)=>`<path transform="translate(${x} ${y})" d="M-20 0l2 -14q-6 -4 -8 -12q6 6 10 6q2 -8 10 -10l6 -16l3 -2l2 6l4 2l3 -6l2 2l-2 10l4 4l-6 2l-2 8l2 20h-4l-3 -14h-10l-3 14h-4l-1 -12z" fill="${c}"/>`;
const scShoot=(x,y)=>`<g class="shoot"><path d="M${x} ${y}l-70 22" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="${x}" cy="${y}" r="2.400" fill="#fff"/></g>`;
const scAstro=(x,y)=>`<g class="bob" style="animation-delay:-1s"><g transform="translate(${x} ${y}) rotate(-18)"><path d="M-8 6h16v14h-16zM-12 8l-8 10M12 8l8 -6M-5 20l-3 12M5 20l4 12" stroke="#eef1f6" stroke-width="6" stroke-linecap="round"/><path d="M-9 4h18v18h-18z" fill="#eef1f6"/><path d="M-4 10h8v5h-8z" fill="#e8473c"/><circle r="9" fill="#eef1f6"/><circle r="6" fill="#3a5f8a"/><path d="M-3 -3q2 -2 5 -1" stroke="#fff" stroke-width="1.500" fill="none"/></g><path d="M${x+14} ${y+16}q40 20 70 -6" stroke="#9aa6b8" stroke-width="1.200" fill="none" stroke-dasharray="3 3"/></g>`;
const scRover=(x,y)=>`<path d="M${x-22} ${y-8}h44v-10h-44z" fill="#d8dde6"/><path d="M${x-18} ${y-18}h36v-4h-36z" fill="#3a6fc4"/><path d="M${x+14} ${y-18}v-12M${x+10} ${y-30}h8" stroke="#9aa6b8" stroke-width="2"/>${[-16,0,16].map(t=>`<circle cx="${x+t}" cy="${y-4}" r="5" fill="#3a3f4a"/>`).join('')}`;
const scCar=(x,y)=>`<path d="M${x-40} ${y}v-12l10 -4l12 -10h30l14 10l14 2v14z" fill="#1a0430" stroke="#36e6ff" stroke-width="2"/><path d="M${x-14} ${y-24}l-6 8h18v-8zM${x+4} ${y-24}v8h16l-8 -8z" fill="#ff4fd8" opacity=".6"/><circle cx="${x-24}" cy="${y}" r="7" fill="#1a0430" stroke="#36e6ff" stroke-width="2"/><circle cx="${x+22}" cy="${y}" r="7" fill="#1a0430" stroke="#36e6ff" stroke-width="2"/><path d="M${x+40} ${y-8}h4" stroke="#ffe45e" stroke-width="3"/><path d="M${x-42} ${y-8}h-30M${x-42} ${y-4}h-20" stroke="#ff4fd8" stroke-width="1.500" opacity=".7"/>`;
const scClock=(x,y)=>`<circle cx="${x}" cy="${y}" r="16" fill="#f6ead2" stroke="#8a5a33" stroke-width="4"/>${scR(12,i=>`<circle cx="${x+12*Math.cos(i*.5236)}" cy="${y+12*Math.sin(i*.5236)}" r=".9" fill="#5a3a1a"/>`)}<path d="M${x} ${y}v-9M${x} ${y}l6 3" stroke="#3a2a1a" stroke-width="1.800" stroke-linecap="round"/><path d="M${x} ${y+16}v18" stroke="#8a5a33" stroke-width="1.500"/><circle class="sw" style="transform-origin:${x}px ${y+16}px" cx="${x}" cy="${y+36}" r="4" fill="#e0a42a"/>`;
const scYarn=(x,y)=>`<path d="M${x-22} ${y}l-3 -20h50l-3 20z" fill="#b5824a"/><path d="M${x-24} ${y-12}h48M${x-23} ${y-6}h46" stroke="#8a5a2a" stroke-width="1.300"/><circle cx="${x-8}" cy="${y-24}" r="9" fill="#5a8ad9"/><circle cx="${x+8}" cy="${y-22}" r="8" fill="#e8735a"/><path d="M${x-14} ${y-28}q6 6 12 -2M${x+3} ${y-26}q5 6 10 -2" stroke="#fff" stroke-opacity=".5" fill="none"/><path d="M${x+2} ${y-34}l14 -18M${x+6} ${y-34}l8 -20" stroke="#c8c8c8" stroke-width="1.600"/><path d="M${x+22} ${y-14}q20 6 18 14" stroke="#e8735a" stroke-width="1.300" fill="none"/>`;
const scCookie=(x,y)=>`<ellipse cx="${x}" cy="${y-2}" rx="24" ry="5" fill="#fff"/>${[[-10,-7],[2,-8],[12,-6],[-3,-12]].map(([dx,dy])=>`<circle cx="${x+dx}" cy="${y+dy}" r="6" fill="#c8893a"/><circle cx="${x+dx-2}" cy="${y+dy-1}" r="1.100" fill="#4a2a10"/><circle cx="${x+dx+2}" cy="${y+dy+1}" r="1.100" fill="#4a2a10"/>`).join('')}`;
const scDove=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f} 1)" fill="#fff"><path d="M-14 0q4 -10 16 -8l6 -4q4 0 4 4l4 1l-4 2q0 6 -8 8h-14z"/><path d="M-4 -6q-6 -14 6 -18q-2 8 4 14z" fill="#eef1f6"/><circle cx="10" cy="-9" r=".9" fill="#2a2a2a"/></g>`;
const scCake=(x,y)=>`<path d="M${x-24} ${y}v-16h48v16z" fill="#f7c6d8"/><path d="M${x-16} ${y-16}v-12h32v12z" fill="#fbe0ea"/><path d="M${x-24} ${y-16}${'q4 6 8 0'.repeat(6)}M${x-16} ${y-28}${'q4 5 8 0'.repeat(4)}" stroke="#fff" stroke-width="2.400" fill="none"/>${scHeart(x,y-32,.5,'#e8335a')}${[-12,12].map(t=>`<path d="M${x+t} ${y-28}v-8" stroke="#ffd34d" stroke-width="2"/><path class="flk" d="M${x+t} ${y-42}q3 4 0 6q-3 -2 0 -6z" fill="#ffb02e"/>`).join('')}`;
const scBarrier=(x,y)=>`<path d="M${x-8} ${y}v-26h16v26z" fill="#5a6676"/><path d="M${x} ${y-20}h110" stroke="#fff" stroke-width="6"/><path d="M${x} ${y-20}h110" stroke="#d1273a" stroke-width="6" stroke-dasharray="11 11"/><circle cx="${x}" cy="${y-20}" r="5" fill="#2b3440"/><path d="M${x+40} ${y}v-48h30v48z" fill="#e8e2d0"/><path d="M${x+36} ${y-48}h38l-4 -8h-30z" fill="#2f6fd0"/><path d="M${x+46} ${y-40}h18v-10h-18z" fill="#cfe6f7"/><path d="M${x+40} ${y-24}h30" stroke="#ffd500" stroke-width="3"/>`;
const scJeep=(x,y)=>`<path d="M${x-30} ${y-6}v-14l8 -2l6 -12h26l4 12h12v16z" fill="#4a5a2c"/><path d="M${x-12} ${y-30}l-4 8h14v-8zM${x+4} ${y-30}v8h10l-3 -8z" fill="#cfe6f7"/><circle cx="${x-18}" cy="${y-4}" r="6.500" fill="#2a2a2a"/><circle cx="${x+18}" cy="${y-4}" r="6.500" fill="#2a2a2a"/><circle cx="${x-18}" cy="${y-4}" r="2.400" fill="#9aa6b8"/><circle cx="${x+18}" cy="${y-4}" r="2.400" fill="#9aa6b8"/><path d="M${x-4} ${y-18}h10v6h-10z" fill="#2f6fd0"/><path d="M${x-4} ${y-15}h10" stroke="#ffd500" stroke-width="3"/>`;
const scPbird=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f} 1)"><path d="M-6 0q-16 -6 -26 -22q8 2 14 10q-4 -12 0 -20q4 10 12 16z" fill="#2f6fd0"/><path d="M-10 -2q6 -16 20 -12q8 2 10 8l6 1l-6 3q-4 10 -18 10q-8 0 -12 -10z" fill="#f08a1a"/><path d="M-4 -4q6 -8 14 -4q-6 6 -14 4z" fill="#d1273a"/><circle cx="12" cy="-8" r="1.300" fill="#2a1a10"/><path d="M0 4l-2 6M4 4l1 6" stroke="#2a1a10" stroke-width="1.500"/>${scR(4,i=>`<circle cx="${-2+i*4}" cy="${-1+i%2*2}" r=".9" fill="#ffd34d"/>`)}</g>`;
const scPigeon=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f||1} 1)"><path d="M-10 -2q2 -8 12 -8q6 -6 10 0l4 2l-4 1q0 9 -10 10h-8z" fill="#8a94a6"/><path d="M-10 -2l-6 -3l2 5z" fill="#5a6476"/><path d="M4 -7q3 -1 6 2" stroke="#5aa88a" stroke-width="2" fill="none"/><circle cx="10" cy="-6" r=".8" fill="#e8573c"/><path d="M-2 3v3M2 3v3" stroke="#e8573c"/></g>`;
const scCafe=(x,y)=>`<path d="M${x} ${y}v-42" stroke="#5a4636" stroke-width="2"/><path d="M${x-28} ${y-40}l28 -12l28 12z" fill="#fff"/><path d="M${x-28} ${y-40}l14 -6l4 6zM${x-6} ${y-50}l6 -2l6 2l-2 10h-8zM${x+10} ${y-46}l14 6h-10z" fill="#d1273a"/><path d="M${x-18} ${y-12}h36" stroke="#5a4636" stroke-width="3"/><path d="M${x-14} ${y-12}l-2 12M${x+14} ${y-12}l2 12" stroke="#5a4636" stroke-width="2"/><path d="M${x-8} ${y-14}h7v-5h-7z" fill="#fff"/><path class="stm" d="M${x-5} ${y-20}q-3 -4 0 -8" stroke="#fff" stroke-width="1.500" fill="none"/>`;
const scTractor=(x,y)=>`<path d="M${x-26} ${y-10}v-14h24v-12h18l4 14h10v12z" fill="#2f7d3a"/><path d="M${x} ${y-34}h12l3 10h-15z" fill="#cfe6f7"/><path d="M${x-20} ${y-24}v-8" stroke="#3a3a3a" stroke-width="3"/><circle cx="${x+18}" cy="${y-8}" r="8" fill="#2a2a2a"/><circle cx="${x+18}" cy="${y-8}" r="3.400" fill="#e8b93a"/><circle cx="${x-14}" cy="${y-12}" r="12" fill="#2a2a2a"/><circle cx="${x-14}" cy="${y-12}" r="5" fill="#e8b93a"/><path class="smk" d="M${x-20} ${y-34}q-6 -8 0 -14" stroke="#cfd3da" stroke-width="3" fill="none" opacity=".7"/>`;
const scOcto=(x,y)=>`<g transform="translate(${x} ${y})" fill="#c8508a"><path d="M-14 -14q0 -20 14 -20q14 0 14 20z"/>${[-12,-6,0,6,12].map((t,i)=>`<path d="M${t} -14q${i%2?-6:6} 8 ${i%2?2:-2} 12q${i%2?6:-6} 4 ${i%2?-4:4} 2" stroke="#c8508a" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')}<circle cx="-5" cy="-22" r="3" fill="#fff"/><circle cx="5" cy="-22" r="3" fill="#fff"/><circle cx="-5" cy="-22" r="1.400" fill="#2a1a2a"/><circle cx="5" cy="-22" r="1.400" fill="#2a1a2a"/><circle cx="-6" cy="-29" r="1.600" fill="#e88ab8"/><circle cx="4" cy="-30" r="1.300" fill="#e88ab8"/></g>`;
const scAnchor=(x,y)=>`<g stroke="#5a6676" stroke-width="3.400" fill="none" stroke-linecap="round"><path d="M${x} ${y}v-30M${x-8} ${y-24}h16M${x-14} ${y-10}q14 16 28 0"/><circle cx="${x}" cy="${y-34}" r="4"/></g><path d="M${x} ${y-38}q30 -20 40 -70" stroke="#8a7a5a" stroke-width="1.600" fill="none"/>`;
const scWhale=(x,y)=>`<path d="M${x-50} ${y}q10 -22 50 -20q30 0 40 14l12 -10l2 6l-6 8l8 4l-12 2q-14 10 -44 8q-40 -2 -50 -12z" fill="#1d4a6a" opacity=".6"/><circle cx="${x-34}" cy="${y-4}" r="1.400" fill="#fff" opacity=".6"/>`;
const scVolc=(x,y)=>`<path d="M${x-60} ${y}l40 -34h40l40 34z" fill="#6a7a5a"/><path d="M${x-20} ${y-34}l6 -4h28l6 4z" fill="#8a5a3a"/><path d="M${x-40} ${y-16}l14 -4l8 6l12 -8l16 6" stroke="#3a8a4a" stroke-width="5" fill="none" stroke-linecap="round"/><path class="smk" d="M${x} ${y-40}q-10 -10 0 -20q10 -10 0 -20" stroke="#fff" stroke-width="6" fill="none" opacity=".55"/>`;
const scDrink=(x,y)=>`<path d="M${x-12} ${y}q-4 -18 12 -18q16 0 12 18z" fill="#8a5a33"/><path d="M${x-10} ${y-14}q10 -6 20 0" fill="#fff"/><path d="M${x+2} ${y-16}l10 -22" stroke="#ff6a9a" stroke-width="2.400"/><path d="M${x-8} ${y-20}l-10 -6l2 -6l8 8z" fill="#ff6a9a"/><circle cx="${x-14}" cy="${y-28}" r="3" fill="#ffd34d"/>`;
const scLizard=(x,y)=>`<path transform="translate(${x} ${y})" d="M-30 -2q10 4 20 0q6 -4 14 -4q8 0 14 -4l4 1l-2 4q-6 6 -16 6q-10 2 -18 6q-8 2 -16 -9zM-6 -4l-4 6M2 -4l4 6M-12 -2l-6 -4M6 -4l4 -6" fill="#6a8a3a" stroke="#6a8a3a" stroke-width="1.600"/>`;
const scTumble=(x,y)=>`<g class="roll" style="transform-origin:${x}px ${y-10}px"><circle cx="${x}" cy="${y-10}" r="10" fill="none" stroke="#a8743a" stroke-width="1.300" stroke-dasharray="4 2"/><path d="M${x-8} ${y-14}q8 10 16 -2M${x-6} ${y-4}q4 -12 12 -12M${x-9} ${y-9}q9 -4 18 3" stroke="#a8743a" stroke-width="1.200" fill="none"/></g>`;
const scPagoda=(x,y)=>`<g fill="#a8344a">${[0,1,2,3].map(i=>`<path d="M${x-26+i*4} ${y-i*18}h${52-i*8}v-10h${-52+i*8}z" fill="#e8d0c0"/><path d="M${x-36+i*5} ${y-10-i*18}q${36-i*5} -10 ${72-i*10} 0l-6 -5h${-60+i*10}z"/>`).join('')}<path d="M${x} ${y-82}v-14" stroke="#a8344a" stroke-width="2"/></g>`;
const scCrane=(x,y,f)=>`<g class="kt" style="transform-origin:${x}px ${y}px"><g transform="translate(${x} ${y}) scale(${f} 1)"><path d="M-20 0q10 -4 26 -2l10 -2l6 -2l-6 4l-10 4q-16 4 -26 -2z" fill="#fff"/><path d="M-4 -2l-12 -16l16 12zM2 0l-10 14l14 -12z" fill="#fff"/><path d="M-16 -18l3 -1l-1 4zM-8 14l3 1l-2 -4z" fill="#2a2a2a"/><path d="M-20 0l-14 2" stroke="#2a2a2a" stroke-width="1.200"/><circle cx="20" cy="-6" r="1.600" fill="#d1273a"/></g></g>`;
const scBolt=(x,y)=>`<path class="lgt" d="M${x} ${y}l-14 30h10l-10 28l26 -38h-11l9 -20z" fill="#fff6a8"/>`;
const scHeli=(x,y)=>`<g class="bob"><path d="M${x-22} ${y}q0 -14 18 -14h10q16 0 16 14q0 8 -16 8h-12q-16 0 -16 -8z" fill="#d1273a"/><path d="M${x+20} ${y-2}h34l4 -8h4l-2 12h-40z" fill="#d1273a"/><path d="M${x-14} ${y-8}q0 -6 8 -6v10h-8z" fill="#cfe6f7"/><path d="M${x-12} ${y+10}h28M${x-6} ${y+8}v2M${x+10} ${y+8}v2" stroke="#3a3a3a" stroke-width="2"/><path d="M${x+2} ${y-14}v-4" stroke="#3a3a3a" stroke-width="2"/><g class="fly" style="transform-origin:${x+2}px ${y-18}px"><path d="M${x-40} ${y-18}h84" stroke="#3a3a3a" stroke-width="2.400"/></g><circle cx="${x+58}" cy="${y-6}" r="5" fill="none" stroke="#3a3a3a" stroke-width="1.400"/></g>`;
const scChute=(x,y,c)=>`<g class="bob" style="animation-delay:-2s"><path d="M${x-26} ${y}q26 -30 52 0q-6 -4 -13 0q-6 -4 -13 0q-6 -4 -13 0q-6 -4 -13 0z" fill="${c}"/><path d="M${x-13} ${y}q0 -22 13 -26q13 4 13 26" stroke="#fff" stroke-opacity=".6" fill="none"/><path d="M${x-26} ${y}l24 30M${x+26} ${y}l-22 30M${x} ${y}v30" stroke="#5a6676" stroke-width=".8"/><path d="M${x-3} ${y+30}h6v10h-6zM${x-3} ${y+40}l-3 8M${x+3} ${y+40}l3 8" fill="#3a4a5a" stroke="#3a4a5a" stroke-width="2"/><circle cx="${x}" cy="${y+27}" r="3" fill="#f2d0b0"/></g>`;
const scMouse=(x,y)=>`<g transform="translate(${x} ${y})" fill="#9a9aa6"><ellipse cy="-5" rx="8" ry="5"/><circle cx="7" cy="-7" r="4"/><circle cx="6" cy="-11" r="3" fill="#b8b8c4"/><path d="M-8 -4q-10 2 -14 -6" stroke="#9aa6b8" stroke-width="1.200" fill="none"/><circle cx="9" cy="-8" r=".9" fill="#2a2a2a"/></g>`;
const scBone=(x,y)=>`<path d="M${x-12} ${y}h22M${x-6} ${y-5}v10M${x} ${y-5}v10M${x+5} ${y-4}v8" stroke="#e6e2da" stroke-width="1.600"/><path d="M${x+10} ${y}l6 -5v10z" fill="#e6e2da"/><circle cx="${x-15}" cy="${y}" r="3.400" fill="#e6e2da"/>`;
const scBee=(x,y,d)=>`<g class="bee" style="animation-delay:-${d}s"><ellipse cx="${x}" cy="${y}" rx="6" ry="4.500" fill="#ffd23a"/><path d="M${x-2} ${y-4.500}v9M${x+2} ${y-4.200}v8.400" stroke="#2a2010" stroke-width="1.800"/><circle cx="${x+6}" cy="${y-1}" r="2.400" fill="#2a2010"/><ellipse cx="${x-1}" cy="${y-6}" rx="3.400" ry="2.400" fill="#fff" opacity=".8"/><ellipse cx="${x+3}" cy="${y-6.500}" rx="3" ry="2" fill="#fff" opacity=".7"/></g>`;
const scHive=(x,y,c)=>`<path d="M${x-14} ${y}v-8M${x+14} ${y}v-8" stroke="#5b3d28" stroke-width="3"/><path d="M${x-18} ${y-8}v-30h36v30z" fill="${c}"/><path d="M${x-18} ${y-18}h36M${x-18} ${y-28}h36" stroke="#000" stroke-opacity=".14" stroke-width="1.500"/><path d="M${x-22} ${y-38}l22 -12l22 12z" fill="#7a4a2a"/><path d="M${x-6} ${y-12}h12" stroke="#2a1a10" stroke-width="3"/>`;
const scSkep=(x,y)=>`<path d="M${x-24} ${y}q0 -44 24 -44q24 0 24 44z" fill="#d9a92a"/>${scR(5,i=>`<path d="M${x-22+i*2} ${y-6-i*8}q${22-i*2} -6 ${44-i*4} 0" stroke="#b5821a" stroke-width="1.600" fill="none"/>`)}<path d="M${x-5} ${y}v-6a5 5 0 0 1 10 0v6z" fill="#3a2a10"/>`;
const scJar=(x,y)=>`<path d="M${x-14} ${y}v-24q0 -4 4 -4h20q4 0 4 4v24q0 4 -4 4h-20q-4 0 -4 -4z" fill="#e8a020" opacity=".92"/><path d="M${x-10} ${y-14}h6v10h-6z" fill="#fff" opacity=".35"/><path d="M${x-15} ${y-28}h30l-3 -6h-24z" fill="#d1273a"/><path d="M${x-12} ${y-31}h4M${x-2} ${y-31}h4M${x+8} ${y-31}h4" stroke="#fff" stroke-width="2"/><path d="M${x+18} ${y-6}l10 -30" stroke="#a8743a" stroke-width="2.400"/><ellipse cx="${x+29}" cy="${y-40}" rx="4" ry="6" fill="#c9a24a"/><path d="M${x-14} ${y-20}q4 6 2 12" stroke="#c88a10" stroke-width="3" fill="none"/>`;
const scSunF=(x,y,h)=>`<path d="M${x} ${y}V${y-h}" stroke="#3f8a3a" stroke-width="2.400"/><path d="M${x} ${y-h*.4}q-12 -6 -14 2q8 4 14 -2zM${x} ${y-h*.6}q12 -6 14 2q-8 4 -14 -2z" fill="#4f9a3a"/>${scR(12,i=>`<ellipse cx="${x+9*Math.cos(i*.5236)}" cy="${y-h+9*Math.sin(i*.5236)}" rx="5" ry="2.400" fill="#f6c62a" transform="rotate(${i*30} ${x+9*Math.cos(i*.5236)} ${y-h+9*Math.sin(i*.5236)})"/>`)}<circle cx="${x}" cy="${y-h}" r="6.500" fill="#6a3a1a"/>`;
const scLemon=(x,y,s)=>`<ellipse cx="${x}" cy="${y}" rx="${7*s}" ry="${5*s}" fill="#ffe02a"/><circle cx="${x+7*s}" cy="${y}" r="${1.400*s}" fill="#e8c010"/>`;
const scTable=(x,y)=>`<path d="M${x-60} ${y-30}h120v-5h-120z" fill="#fff"/><path d="M${x-60} ${y-30}${'l7.500 6l7.500 -6'.repeat(8)}" fill="#ffe02a"/><path d="M${x-50} ${y-24}v24M${x+50} ${y-24}v24" stroke="#8a5a33" stroke-width="3"/><path d="M${x-30} ${y-35}l-2 -32h24l-2 32z" fill="#fff8b0" opacity=".9" stroke="#cfe6f7" stroke-width="1.600"/><path d="M${x-8} ${y-60}q10 0 10 10q0 10 -10 10" stroke="#cfe6f7" stroke-width="2" fill="none"/><path d="M${x-30} ${y-50}h-1M${x-26} ${y-56}h6v6h-6zM${x-18} ${y-46}h6v6h-6z" fill="#e6f4ff" stroke="#cfe6f7"/><circle cx="${x-20}" cy="${y-62}" r="6" fill="#ffe02a"/><circle cx="${x-20}" cy="${y-62}" r="4.500" fill="#fff8b0"/>${[14,40].map(t=>`<path d="M${x+t-7} ${y-35}l-1 -18h16l-1 18z" fill="#fff8b0" stroke="#cfe6f7" stroke-width="1.400"/><path d="M${x+t+2} ${y-50}l6 -16" stroke="#e8473c" stroke-width="2"/>`).join('')}`;
const scCone=(x,y,s,c1,c2)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 -20l9 26l9 -26z" fill="#e0b070"/><path d="M-6 -14l10 8M-3 -6l6 4M6 -14l-10 8" stroke="#b8843a" stroke-width="1.200"/><circle cy="-24" r="10" fill="${c1}"/><circle cy="-36" r="8" fill="${c2}"/><path d="M-10 -22q5 4 10 0q5 4 10 0" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/><circle cx="1" cy="-45" r="3" fill="#d1273a"/></g>`;
const scCart=(x,y)=>`<path d="M${x-40} ${y-10}v-36h80v36z" fill="#fff"/><path d="M${x-40} ${y-36}h80" stroke="#ff9ac0" stroke-width="8"/><path d="M${x-40} ${y-20}h80" stroke="#7fd8b8" stroke-width="4"/><circle cx="${x-24}" cy="${y-6}" r="7" fill="#5a6676"/><circle cx="${x+24}" cy="${y-6}" r="7" fill="#5a6676"/><path d="M${x+40} ${y-30}h14" stroke="#5a6676" stroke-width="3"/><path d="M${x} ${y-46}v-26" stroke="#5a6676" stroke-width="2"/><path d="M${x-44} ${y-68}q44 -30 88 0z" fill="#ff9ac0"/><path d="M${x-22} ${y-78}q22 -18 22 -12v10zM${x+22} ${y-78}q-22 -18 -22 -12v10z" fill="#fff"/>${scCone(x-22,y-46,.6,'#ffb8d0','#fff2c0')}${scCone(x,y-46,.6,'#7fd8b8','#c88a5a')}${scCone(x+22,y-46,.6,'#fff2c0','#ffb8d0')}`;
const scBike=(x,y)=>`<g stroke="#2a4a6a" stroke-width="2.200" fill="none"><circle cx="${x-20}" cy="${y-12}" r="11"/><circle cx="${x+22}" cy="${y-12}" r="11"/><path d="M${x-20} ${y-12}l12 -18h22l8 18M${x-8} ${y-30}l8 18l18 -18M${x+14} ${y-30}l-2 -8h-6M${x-10} ${y-32}h8"/></g><path d="M${x+18} ${y-38}h20l-3 10h-14z" fill="#b5824a"/>${scR(7,i=>`<path d="M${x+21+i*2.400} ${y-38}l${i-3} -12" stroke="#7d5ab8" stroke-width="2.400" stroke-linecap="round"/>`)}`;
const scFlam=(x,y,f)=>`<g transform="translate(${x} ${y}) scale(${f} 1)"><path d="M0 0v-30M2 -30l6 -12l-6 -2" stroke="#e8708a" stroke-width="1.800" fill="none"/><path d="M-14 -36q2 -12 16 -12q12 0 14 8q-4 8 -16 8q-10 0 -14 -4z" fill="#ff8aa0"/><path d="M-8 -44q4 -4 10 -2q-6 6 -10 2z" fill="#ff6a88"/><path d="M12 -42q6 -10 2 -22q-4 -12 4 -16" stroke="#ff8aa0" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="18" cy="-80" r="4.500" fill="#ff8aa0"/><path d="M21 -80q6 0 6 6l-3 2q0 -4 -3 -5z" fill="#2a2a2a"/><path d="M21 -80q4 -1 5 2" stroke="#fff" stroke-width="1.600" fill="none"/></g>`;
const scReed=(x,y)=>`${[-6,0,6].map((t,i)=>`<path d="M${x+t} ${y}q${i-1} -20 ${(i-1)*4} -${34+i*6}" stroke="#4a7a3a" stroke-width="2" fill="none"/>`).join('')}<path d="M${x-2} ${y-34}v-10" stroke="#7a4a2a" stroke-width="4.500" stroke-linecap="round"/>`;
const scVine=(x,y,w)=>`<path d="M${x} ${y}h${w}" stroke="#7a5a3a" stroke-width="1.200"/>${scR(Math.floor(w/60)+1,i=>`<path d="M${x+i*60} ${y+10}v-22" stroke="#7a5a3a" stroke-width="2.400"/>`)}${scR(Math.floor(w/22),i=>`<circle cx="${x+10+i*22}" cy="${y-4+i%2*3}" r="${7+i%3}" fill="${i%2?'#5e8a3a':'#4a7a2a'}"/>${i%3===1?scR(6,j=>`<circle cx="${x+10+i*22-3+(j%3)*3}" cy="${y+4+(j/3|0)*3.400+(j%3===1?1:0)}" r="2" fill="#5a2a5a"/>`):''}`)}`;
const scBarrel=(x,y)=>`<path d="M${x-18} ${y}q-6 -18 0 -36h36q6 18 0 36z" fill="#8a5a33"/><path d="M${x-20} ${y-8}h40M${x-20} ${y-28}h40" stroke="#4a3a2a" stroke-width="3"/><path d="M${x-8} ${y}q-3 -18 0 -36M${x+8} ${y}q3 -18 0 -36" stroke="#6b4426" stroke-width="1.200" fill="none"/>`;
const scPeng=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s*(f||1)} ${s})"><ellipse cy="-14" rx="8" ry="14" fill="#1d2430"/><ellipse cx="2" cy="-12" rx="5" ry="11" fill="#fff"/><circle cx="2" cy="-26" r="6" fill="#1d2430"/><circle cx="4" cy="-27" r="1.200" fill="#fff"/><path d="M7 -26l5 1.500l-5 1.500z" fill="#f08a1a"/><path d="M-2 0h5M3 0h5" stroke="#f08a1a" stroke-width="2"/><path d="M-8 -16l-4 10" stroke="#1d2430" stroke-width="3.400" stroke-linecap="round"/></g>`;
const scBerg=(x,y,w,h)=>`<path d="M${x-w/2} ${y}l${w*.15} ${-h*.7}l${w*.15} ${-h*.3}l${w*.2} ${h*.18}l${w*.2} ${-h*.08}l${w*.3} ${h}z" fill="var(--h2)"/><path d="M${x-w*.05} ${y-h}l${w*.2} ${h*.18}l-${w*.08} ${h*.82}h-${w*.2}z" fill="#bfe6f0" opacity=".8"/><path d="M${x-w/2+4} ${y+2}l${w*.3} ${h*.5}h${w*.5}l${w*.15} -${h*.5}z" fill="#bfe6f0" opacity=".35"/>`;
const scSeal=(x,y)=>`<path transform="translate(${x} ${y})" d="M-26 0q4 -12 22 -12q10 -10 18 -2l4 2l-4 2q2 6 -4 10zM-26 0l-8 -4l2 6z" fill="#7a8a9a"/><circle cx="${x+12}" cy="${y-17}" r="1" fill="#1d2430"/>`;
const scPcrane=(x,y,c,d)=>`<g class="bob" style="animation-delay:-${d}s"><path d="M${x} -2V${y-8}" stroke="#9a9488" stroke-width=".8"/><path d="M${x-20} ${y}l14 -10l6 -14l6 14l14 10l-14 -4h-12z" fill="${c}"/><path d="M${x-6} ${y-10}l6 -14l6 14z" fill="#000" opacity=".08"/><path d="M${x-20} ${y}l-6 -12l4 0z" fill="${c}"/></g>`;
const scPboat=(x,y)=>`<g class="bob"><path d="M${x-26} ${y-10}h52l-10 10h-32z" fill="#fff"/><path d="M${x-26} ${y-10}l26 -4l26 4" fill="#ece8e0"/><path d="M${x-12} ${y-10}l12 -22l12 22z" fill="#fff"/><path d="M${x} ${y-32}l12 22h-12z" fill="#000" opacity=".07"/></g>`;
const scCherry=(x,y,h)=>`<path d="M${x-3} ${y}q-2 ${-h*.3} 0 ${-h*.5}h6q2 ${h*.2} 0 ${h*.5}z" fill="#5b3d28"/>${[[0,-.62,.3],[-.24,-.5,.24],[.24,-.5,.24],[-.1,-.8,.2],[.14,-.78,.2]].map(([dx,dy,r])=>`<circle cx="${x+dx*h}" cy="${y+dy*h}" r="${r*h}" fill="var(--h2)"/>`).join('')}${scR(12,i=>`<circle cx="${x+(i*37%100-50)/100*h*.7}" cy="${y-h*.4-(i*53%100)/100*h*.5}" r="2.400" fill="#c01f3a"/>`)}`;
const scTyn=(x,y,w)=>`${scR(Math.floor(w/22)+1,i=>`<path d="M${x+i*22} ${y}v-30" stroke="#7a5a3a" stroke-width="3"/>`)}${[0,1,2].map(r=>`<path d="M${x} ${y-8-r*8}${'q5.500 -4 11 0t11 0'.repeat(Math.floor(w/22))}" stroke="#a8844a" stroke-width="3" fill="none"/>`).join('')}${scR(Math.floor(w/44),i=>`<path d="M${x+i*44-7} ${y-30}q0 -14 7 -14q7 0 7 14z" fill="${i%2?'#b5532e':'#8a5a33'}"/>`)}`;
const scZhur=(x,y)=>`<path d="M${x} ${y}v-56" stroke="#6b4a32" stroke-width="4"/><path d="M${x-50} ${y-70}L${x+40} ${y-46}" stroke="#7a5a3a" stroke-width="3"/><path d="M${x-50} ${y-70}v40" stroke="#7a5a3a" stroke-width="1.200"/><path d="M${x-56} ${y-30}h12v8h-12z" fill="#6b4a32"/><path d="M${x-62} ${y}v-14h28v14z" fill="#9a9a94"/><path d="M${x+40} ${y-46}l-4 10h8z" fill="#5b3d28"/>`;
const scStar5=(x,y,r,c,cl)=>`<path${cl?` class="${cl}"`:''} transform="translate(${x} ${y}) scale(${r/10})" d="M0 -10l2.900 6.100 6.600 .8 -4.900 4.600 1.300 6.600L0 4.800l-5.900 3.300 1.300 -6.600 -4.900 -4.600 6.600 -.8z" fill="${c}"/>`;

/* ---------- малюнки, версія 227 ---------- */
const scMoonF=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0a22 22 0 1 0 24 30a18 18 0 1 1 -24 -30z" fill="#fff3c4"/><path d="M1 1q-14 -6 -24 8l7 1q8 -8 17 -7z" fill="#ff8ab0"/><circle cx="-23" cy="9" r="3.400" fill="#fff"/><path d="M-6 20q3 3 7 0M-2 30q3 2 6 -1" stroke="#a8845a" stroke-width="1.300" fill="none" stroke-linecap="round"/><circle cx="-6" cy="27" r="2.400" fill="#ffb0c8" opacity=".6"/></g>`;
const scHeron=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-2 0v-24M3 0l-1 -24" stroke="#5a6470" stroke-width="1.600"/><path d="M-16 -34q4 -10 18 -8q12 2 14 8q-6 6 -18 6q-10 0 -14 -6z" fill="#a8b4be"/><path d="M-16 -34l-10 4l8 2z" fill="#7a8690"/><path d="M12 -38q8 -10 2 -22q-2 -8 6 -10" stroke="#a8b4be" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="21" cy="-70" r="4" fill="#a8b4be"/><path d="M24 -71l15 2l-15 2z" fill="#e0b13a"/><path d="M19 -72l-11 -3" stroke="#2a2f36" stroke-width="1.400"/><circle cx="22" cy="-71" r=".9" fill="#2a2f36"/></g>`;
const scCairn=(x,y)=>[[16,6,'#8a8f94'],[12,5,'#a3a8ad'],[9,4,'#7a7f84'],[6,3,'#b8bcc0']].map(([rx,ry,c],i)=>`<ellipse cx="${x+(i%2?2:-1)}" cy="${y-ry-[0,11,20,27][i]}" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('');
const scLotus=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="15" ry="3.600" fill="#5e8a4a"/><path d="M${x-8} ${y-1}q2 -10 8 -12q6 2 8 12zM${x-12} ${y}q2 -6 7 -7l2 7zM${x+12} ${y}q-2 -6 -7 -7l-2 7z" fill="#f4a6c4"/><path d="M${x} ${y-13}q3 6 0 12" stroke="#e080a8" fill="none"/>`;
const scShelf=(x0,x1,y,s)=>{const C=['#7a2a24','#2f5a8a','#3f7a4a','#c8952a','#5a3a6a','#a8543a','#2a4a4a','#8a6a3a','#b8b0a0','#4a2a4a'];let o='',x=x0,i=s;while(x<x1){const w=9+(i*7)%8,hh=26+(i*13)%20,c=C[i%10];if(i%11===6){o+=`<g transform="rotate(-14 ${x+w} ${y})"><path d="M${x} ${y}v-${hh}h${w}v${hh}z" fill="${c}"/></g>`;x+=w+6}else{o+=`<path d="M${x} ${y}v-${hh}h${w}v${hh}z" fill="${c}"/><path d="M${x+1.500} ${y-hh+5}h${w-3}M${x+1.500} ${y-8}h${w-3}" stroke="#e8c870" stroke-width="1.200" opacity=".8"/>`;x+=w+.5}if(i%17===9)x+=26;i++}return o+`<path d="M${x0-6} ${y}h${x1-x0+12}v6h-${x1-x0+12}z" fill="var(--h1)"/><path d="M${x0-6} ${y+6}h${x1-x0+12}" stroke="#000" stroke-opacity=".25" stroke-width="2"/>`};
const scGlobe=(x,y)=>`<path d="M${x-10} ${y}h20l-3 -5h-14z" fill="#8a6a3a"/><path d="M${x} ${y-5}v-4" stroke="#8a6a3a" stroke-width="2"/><circle cx="${x}" cy="${y-24}" r="15" fill="#4a8ac8"/><path d="M${x-10} ${y-32}q6 -4 10 2q-2 6 -8 4zM${x+2} ${y-22}q8 -2 10 4q-4 8 -10 2zM${x-8} ${y-18}q4 2 2 6" fill="#5aa85a"/><path d="M${x-19} ${y-28}a19 19 0 0 0 26 22" stroke="#c9a24a" stroke-width="2" fill="none"/>`;
const scBlamp=(x,y)=>`<circle cx="${x}" cy="${y-28}" r="30" fill="#fff2b0" opacity=".18" class="flk"/><path d="M${x-12} ${y}h24v-4h-24z" fill="#c9a24a"/><path d="M${x} ${y-4}v-20" stroke="#c9a24a" stroke-width="2.400"/><path d="M${x-20} ${y-24}q20 -14 40 0z" fill="#2f7d4f"/><path d="M${x-14} ${y-24}h28" stroke="#fff2b0" stroke-width="2"/>`;
const scPin=(x,y,c)=>`<path d="M${x} ${y}q-8 -10 -8 -16a8 8 0 0 1 16 0q0 6 -8 16z" fill="${c}"/><circle cx="${x}" cy="${y-16}" r="3" fill="#fff"/>`;
const scCompass=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#7a5a2a" stroke-width="1.600" opacity=".7"/><g class="rot" style="transform-origin:${x}px ${y}px;animation-duration:30s">${[0,90,180,270].map(q=>`<path transform="rotate(${q} ${x} ${y})" d="M${x} ${y-r+3}l4 ${r-3}h-8z" fill="${q?'#7a5a2a':'#d1273a'}"/>`).join('')}</g><text x="${x}" y="${y-r-3}" font-size="9" font-weight="700" fill="#7a5a2a" text-anchor="middle">Пн</text>`;
const scSign=(x,y)=>`<path d="M${x} ${y}v-70" stroke="#6b4a32" stroke-width="4"/>${[['КИЇВ 0',-62,1],['ЛЬВІВ 540',-46,-1],['ОДЕСА 475',-30,1]].map(([t,dy,d])=>`<path d="M${x} ${y+dy-6}h${d*56}l${d*8} 6l${-d*8} 6h${-d*56}z" fill="#a8743a"/><text x="${x+d*30}" y="${y+dy+3}" font-size="8.500" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>`).join('')}`;
const scCase=(x,y)=>`<path d="M${x-26} ${y}v-30q0 -4 4 -4h44q4 0 4 4v30z" fill="#a8543a"/><path d="M${x-8} ${y-34}v-6h16v6" stroke="#5a3a2a" stroke-width="3" fill="none"/><path d="M${x-14} ${y}v-34M${x+14} ${y}v-34" stroke="#7a3a24" stroke-width="2"/><circle cx="${x-4}" cy="${y-16}" r="6" fill="#ffd34d"/><path d="M${x+4} ${y-26}h12v8h-12z" fill="#5a8ad9"/><path d="M${x-22} ${y-10}h10v6h-10z" fill="#e8e2d0"/>`;
const scPack=(x,y)=>`<path d="M${x-14} ${y}v-28q0 -10 14 -10q14 0 14 10v28z" fill="#3f7a4a"/><path d="M${x-10} ${y-14}h20v12h-20z" fill="#2f6a3a"/><path d="M${x-6} ${y-38}q6 -8 12 0" stroke="#2f5a3a" stroke-width="2.400" fill="none"/><path d="M${x-14} ${y-2}h28" stroke="#c9a24a" stroke-width="3"/>`;
const scScope=(x,y)=>`<path d="M${x} ${y}l-10 -2M${x} ${y-22}l-12 22M${x} ${y-22}l12 22M${x} ${y-22}v22" stroke="#9aa6b8" stroke-width="1.800"/><g transform="rotate(-34 ${x} ${y-24})"><path d="M${x-22} ${y-29}h40v10h-40z" fill="#d8dde6"/><path d="M${x+18} ${y-31}h6v14h-6z" fill="#3a5f8a"/><path d="M${x-26} ${y-27}h4v6h-4z" fill="#3a3f4a"/></g>`;
const scKid=(x,y)=>`<g transform="translate(${x} ${y})" fill="var(--t1)"><circle cx="0" cy="-26" r="6"/><path d="M-7 -19h12l4 14h10v5h-28z"/><path d="M5 -16l10 -10" stroke="var(--t1)" stroke-width="3" stroke-linecap="round"/></g>`;
const scTent=(x,y)=>`<path d="M${x-34} ${y}l34 -44l34 44z" fill="#c8602a"/><path d="M${x-12} ${y}l12 -30l12 30z" fill="#ffc870" class="flk"/><path d="M${x} ${y-44}l-6 -6M${x} ${y-44}l6 -6" stroke="#5a3a1a" stroke-width="2"/><path d="M${x-34} ${y}h68" stroke="#5a3a1a" stroke-width="2"/>`;
const scFire=(x,y)=>`<circle cx="${x}" cy="${y-16}" r="60" fill="url(#bgG)" class="flk"/><path d="M${x-26} ${y}l52 -10M${x-26} ${y-10}l52 10" stroke="#6b4426" stroke-width="7" stroke-linecap="round"/><path class="flk" d="M${x-16} ${y-6}q-4 -22 10 -34q-2 14 8 18q2 -16 10 -24q8 18 0 40z" fill="#e8473c"/><path class="flk" style="animation-delay:-.6s" d="M${x-10} ${y-6}q-2 -16 8 -24q0 10 6 12q2 -8 6 -12q4 14 -2 24z" fill="#ff9a2e"/><path class="flk" style="animation-delay:-.3s" d="M${x-5} ${y-6}q0 -10 5 -14q2 6 4 6q2 -4 2 -6q3 8 -1 14z" fill="#ffe28a"/>${scR(10,i=>`<circle class="bub" style="animation-delay:-${i*.6}s" cx="${x-14+i*3.200}" cy="${y-30-i%3*6}" r="1.400" fill="#ffb050"/>`)}`;
const scGuitar=(x,y)=>`<g transform="rotate(-18 ${x} ${y})"><path d="M${x-3} ${y-30}v-40h6v40z" fill="#5a3a1a"/><path d="M${x-5} ${y-70}h10v-10h-10z" fill="#3a2410"/><circle cx="${x}" cy="${y-12}" r="13" fill="#c8843a"/><circle cx="${x}" cy="${y-30}" r="10" fill="#c8843a"/><circle cx="${x}" cy="${y-20}" r="4" fill="#3a2410"/><path d="M${x-1} ${y-70}v60M${x+1} ${y-70}v60" stroke="#e8e2d0" stroke-width=".5"/></g>`;
const scCup=(x,y,c)=>`<path d="M${x-11} ${y}l-3 -16h28l-3 16z" fill="${c}"/><path d="M${x-6} ${y}l-1 -16M${x} ${y}v-16M${x+6} ${y}l1 -16" stroke="#fff" stroke-opacity=".45"/><ellipse cx="${x}" cy="${y-18}" rx="15" ry="5" fill="#fff4f6"/><ellipse cx="${x}" cy="${y-23}" rx="11" ry="4.500" fill="#fff4f6"/><ellipse cx="${x}" cy="${y-28}" rx="7" ry="3.600" fill="#fff4f6"/><circle cx="${x+1}" cy="${y-34}" r="3.400" fill="#d1273a"/>${scR(6,i=>`<path d="M${x-10+i*4} ${y-20+i%2*4}l2 -1" stroke="${['#5a8ad9','#ffd34d','#3fae4a'][i%3]}" stroke-width="1.600"/>`)}`;
const scDonut=(x,y)=>`<circle cx="${x}" cy="${y-15}" r="15" fill="#d8a060"/><path d="M${x-15} ${y-15}a15 15 0 0 1 30 0q-3 4 -6 0q-3 4 -6 1q-3 4 -6 0q-3 4 -6 1q-3 4 -6 -2z" fill="#ff9ac0"/><circle cx="${x}" cy="${y-15}" r="5" fill="var(--t1)"/>${scR(7,i=>`<path d="M${x-10+i*3} ${y-22-i%3*2}l2 1" stroke="${['#fff','#5a8ad9','#ffd34d'][i%3]}" stroke-width="1.600"/>`)}`;
const scLolly=(x,y)=>`<path d="M${x} ${y}v-40" stroke="#fff" stroke-width="3"/><circle cx="${x}" cy="${y-50}" r="14" fill="#ff6a9a"/><path d="M${x} ${y-50}m0 0a3 3 0 0 1 4 3a6 6 0 0 1 -9 4a9 9 0 0 1 -2 -14a12 12 0 0 1 17 2" stroke="#fff" stroke-width="2.400" fill="none"/>`;
const scMac=(x,y)=>['#ffb8d0','#b8e6c8','#fff2a8','#c8b8f0'].map((c,i)=>`<ellipse cx="${x}" cy="${y-5-i*9}" rx="12" ry="4.500" fill="${c}"/><path d="M${x-12} ${y-5-i*9}h24" stroke="#fff" stroke-width="2" opacity=".8"/>`).join('');
const scJarC=(x,y)=>`<path d="M${x-16} ${y}v-30q0 -6 6 -6h20q6 0 6 6v30z" fill="#e6f4ff" opacity=".6" stroke="#cfe6f7" stroke-width="1.500"/>${scR(9,i=>`<circle cx="${x-9+i%3*9}" cy="${y-6-(i/3|0)*8}" r="4" fill="${['#ff6a9a','#ffd34d','#5ac8e8','#3fae4a'][i%4]}"/>`)}<path d="M${x-12} ${y-36}h24v-6h-24z" fill="#ff8ab0"/>`;

/* ---------- малюнки, версія 228 ---------- */
const scHex=(x,y,r,c,o)=>`<path d="M${x} ${y-r}l${r*.866} ${r/2}v${r}l${-r*.866} ${r/2}l${-r*.866} ${-r/2}v${-r}z" fill="none" stroke="${c}" stroke-width="2" opacity="${o}"/>`;
const scGinger=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s*(f||1)} ${s})"><path d="M-26 -6q-12 4 -4 8q16 2 30 0" stroke="#e8872a" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-12" rx="26" ry="13" fill="#f0952e"/><path d="M-14 -22q4 6 0 12M-4 -24q4 7 0 14M6 -23q4 6 0 12" stroke="#c4661a" stroke-width="3" fill="none"/><circle cx="22" cy="-17" r="11" fill="#f0952e"/><path d="M14 -25l2 -10l7 7zM24 -27l6 -9l3 9z" fill="#f0952e"/><path d="M16 -27l1 -5l3 3zM26 -29l3 -4l1 4z" fill="#ffc8a8"/><path d="M17 -17q2 2 4 0M25 -17q2 2 4 0" stroke="#5a3418" stroke-width="1.400" fill="none"/><path d="M22 -13l-1.500 -1.500h3z" fill="#ff8aa0"/><path d="M28 -13h8M28 -11l7 2" stroke="#fff" stroke-width=".6"/><path d="M26 -20q4 -2 6 0" stroke="#c4661a" stroke-width="1.500" fill="none"/></g>`;
const scKitten=(x,y,c,f)=>`<g transform="translate(${x} ${y}) scale(${f||1} 1)"><path d="M-8 -6q-14 -4 -12 -18" stroke="${c}" stroke-width="3.400" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-8" rx="10" ry="7" fill="${c}"/><circle cx="9" cy="-16" r="7" fill="${c}"/><path d="M4 -21l1 -7l5 5zM11 -22l4 -6l2 7z" fill="${c}"/><circle cx="7" cy="-17" r="1.300" fill="#2a1a10"/><circle cx="12" cy="-17" r="1.300" fill="#2a1a10"/><path d="M-6 -2v4M5 -2v4" stroke="${c}" stroke-width="3" stroke-linecap="round"/></g>`;
const scFishT=(x,y,c)=>`<path d="M${x-12} ${y}q12 -9 22 0q-10 9 -22 0zM${x-12} ${y}l-7 -6v12z" fill="${c}"/><circle cx="${x+5}" cy="${y-1.500}" r="1.300" fill="#1d2b3a"/>`;
const scWin=(x,y,w,h)=>`<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#ffe7c4" stroke="#fff" stroke-width="6"/><path d="M${x+w/2} ${y}v${h}M${x} ${y+h/2}h${w}" stroke="#fff" stroke-width="4"/><circle cx="${x+w*.72}" cy="${y+h*.28}" r="${h*.12}" fill="#ffd36a"/><path d="M${x-10} ${y+h}h${w+20}v6h-${w+20}z" fill="#fff"/>`;
const scDBall=(x,y,r)=>`<path d="M${x} -2V${y-r}" stroke="#d8dde6" stroke-width="1.400"/><g class="rot" style="transform-origin:${x}px ${y}px;animation-duration:8s"><circle cx="${x}" cy="${y}" r="${r}" fill="#b8c0d0"/>${scR(Math.round(r*r/14),i=>{const a=i*2.4,d=Math.sqrt(i/(r*r/14))*r*.9;return`<rect x="${x+d*Math.cos(a)-2.400}" y="${y+d*Math.sin(a)-2.400}" width="4.800" height="4.800" fill="${['#fff','#e6ecf6','#9aa6bc','#ffb0e8','#a8e8ff'][i%5]}"/>`})}</g><circle cx="${x-r*.35}" cy="${y-r*.35}" r="${r*.25}" fill="#fff" opacity=".6"/>`;
const scRay=(x,y,ang,c,d)=>`<path class="bm" style="animation-delay:-${d}s" transform="rotate(${ang} ${x} ${y})" d="M${x} ${y}l-14 190h28z" fill="${c}" opacity=".25"/>`;
const scSpeaker=(x,y)=>`<path d="M${x-18} ${y}v-56h36v56z" fill="#1a1426"/><circle cx="${x}" cy="${y-40}" r="8" fill="#3a3050" stroke="#ff4fd8" stroke-width="1.500"/><circle class="flk" cx="${x}" cy="${y-16}" r="12" fill="#3a3050" stroke="#36e6ff" stroke-width="1.500"/><circle cx="${x}" cy="${y-16}" r="4" fill="#1a1426"/>`;
const scDancer=(x,y,c,f)=>`<g transform="translate(${x} ${y}) scale(${f} 1)" fill="${c}"><circle cy="-40" r="5"/><path d="M-4 -34h8l2 16h-12z"/><path d="M-3 -34l-10 -12M3 -32l12 -4M-4 -18l-6 18M4 -18l8 16" stroke="${c}" stroke-width="3.400" stroke-linecap="round"/></g>`;
const scChess=(x,y,s,t,c)=>{const b=`<path d="M-12 0h24v-5h-24z"/><path d="M-9 -5h18l-3 -6h-12z"/>`;const P={p:`<circle cy="-24" r="6"/><path d="M-5 -11l2 -10h6l2 10z"/>`,r:`<path d="M-7 -11l1 -18h12l1 18z"/><path d="M-9 -29v-7h4v3h3v-3h4v3h3v-3h4v7z"/>`,n:`<path d="M-8 -11q0 -10 6 -16q-6 -2 -4 -8q8 -2 14 4q6 8 0 20z"/><circle cx="2" cy="-28" r="1.300" fill="${c==='#fff'?'#222':'#fff'}"/>`,k:`<path d="M-7 -11l1 -22h12l1 22z"/><path d="M-9 -33h18v-4h-18z"/><path d="M-1.500 -37v-10h3v10zM-5 -44h10v3h-10z"/>`,q:`<path d="M-7 -11l1 -22h12l1 22z"/><path d="M-10 -33l-2 -10l6 5l3 -8l3 8l3 -8l3 8l6 -5l-2 10z"/><circle cy="-47" r="2.400"/>`};return`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" stroke="${c==='#fff'?'#222':'#fff'}" stroke-width=".8">${b}${P[t]}</g>`};
const scTerm=(x,y,w,hh)=>`<path d="M${x} ${y}h${w}v${hh}h-${w}z" fill="#05110a" stroke="#1f8a3a" stroke-width="1.600"/><path d="M${x} ${y}h${w}v12h-${w}z" fill="#1a2a1e"/>${['#ff5f57','#febc2e','#28c840'].map((c,i)=>`<circle cx="${x+9+i*10}" cy="${y+6}" r="3" fill="${c}"/>`).join('')}${['$ наряд --графік грудень','Завантаження ████████ 100%','Чергові по курсу: готово ✔','Конфліктів: 0','$ _'].map((t,i)=>`<text x="${x+8}" y="${y+26+i*13}" font-family="monospace" font-size="10" fill="${i===1?'#9cff9c':'#39ff14'}"${i===4?' class="tw"':''}>${t}</text>`).join('')}`;
const scRack=(x,y)=>`<path d="M${x-22} ${y}v-80h44v80z" fill="#1a2420"/>${scR(7,i=>`<path d="M${x-18} ${y-74+i*10}h36v7h-36z" fill="#26322c"/><circle class="tw" style="animation-delay:-${i*.37}s" cx="${x+12}" cy="${y-70.500+i*10}" r="1.600" fill="${i%3?'#39ff14':'#febc2e'}"/><circle class="tw" style="animation-delay:-${i*.71}s" cx="${x+6}" cy="${y-70.500+i*10}" r="1.600" fill="#39ff14"/>`)}`;

/* ---------- малюнки, версія 229 ---------- */
const scDrop=(x,y)=>`<path d="M${x} ${y}q-1 -14 5 -20" stroke="#3f8a3a" stroke-width="1.600" fill="none"/><path d="M${x-2} ${y}q-7 -8 -3 -18q3 9 5 18zM${x+2} ${y}q6 -6 4 -15q-4 7 -6 15z" fill="#5aa04a"/><path d="M${x+5} ${y-20}q-5 0 -5 7q2 5 5 4q3 1 5 -4q0 -7 -5 -7z" fill="#fff"/><path d="M${x+3} ${y-13}l2 3l2 -3" stroke="#7ac070" fill="none" stroke-width=".9"/>`;
const scSprout=(x,y)=>`<path d="M${x} ${y}v-8" stroke="#4a9a3a" stroke-width="1.600"/><path d="M${x} ${y-7}q-7 -1 -8 -7q6 0 8 7zM${x} ${y-8}q6 -2 8 -8q-7 1 -8 8z" fill="#7cc95a"/>`;
const scPuddle=(x,y,w)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w*.2}" fill="#bfe3f5"/><ellipse class="rip" style="transform-origin:${x}px ${y}px" cx="${x}" cy="${y}" rx="${w*.45}" ry="${w*.09}" fill="none" stroke="#fff" stroke-width="1.200"/>`;
const scBloom=(x,y,h)=>scTree(x,y,h,'#eee6dc','#ffffff')+scR(9,i=>`<circle cx="${x+((i*37)%(h*.9))-h*.45}" cy="${y-h*.62-((i*23)%(h*.42))}" r="1.700" fill="${i%3?'#ffd0e0':'#ffe9a8'}"/>`);
const scLtr=(x,y,t,s,d)=>`<text class="bob" style="animation-delay:-${d}s" x="${x}" y="${y}" font-family="Georgia,'Times New Roman',serif" font-size="${s}" font-weight="700" fill="#4a3a26" opacity=".5" text-anchor="middle">${t}</text>`;
const scBubble=(x,y,t)=>`<path d="M${x-36} ${y-26}h72q8 0 8 8v14q0 8 -8 8h-50l-10 9v-9h-12q-8 0 -8 -8v-14q0 -8 8 -8z" fill="#fff" opacity=".85"/><text x="${x}" y="${y-10}" font-family="Georgia,serif" font-size="13" font-style="italic" fill="#3a2e20" text-anchor="middle">${t}</text>`;
const scOpenBook=(x,y)=>`<path d="M${x} ${y}q-44 -12 -88 0v-40q44 -12 88 0z" fill="#fffaf0" stroke="#c8b48a"/><path d="M${x} ${y}q44 -12 88 0v-40q-44 -12 -88 0z" fill="#fffaf0" stroke="#c8b48a"/><path d="M${x-92} ${y+3}q46 -12 92 0q46 -12 92 0" stroke="#6b3a24" stroke-width="3" fill="none"/>${scR(6,i=>`<path d="M${x-80} ${y-32+i*5.500}q34 -9 ${i===5?44:70} -2M${x+10} ${y-34+i*5.500}q34 -9 ${i===2?40:70} 2" stroke="#9a8a70" stroke-width="1.100" fill="none"/>`)}<text x="${x-46}" y="${y-30}" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#8a2a24" text-anchor="middle" transform="rotate(-6 ${x-46} ${y-30})">Ї</text>`;
const scQuill=(x,y)=>`<path d="M${x-12} ${y}v-14q0 -6 6 -8h12q6 2 6 8v14z" fill="#1d2b3a"/><path d="M${x-6} ${y-22}h12v-4h-12z" fill="#3a4a5a"/><path d="M${x+2} ${y-24}q14 -28 34 -46q-4 22 -30 46z" fill="#f4efe4"/><path d="M${x+2} ${y-24}q16 -26 34 -46" stroke="#b8a888" fill="none"/>`;
const scTypew=(x,y)=>`<path d="M${x-18} ${y-26}h36v-22h-36z" fill="#fffdf6" stroke="#d8ccb0"/>${scR(4,i=>`<path d="M${x-13} ${y-42+i*4}h${i===3?16:26}" stroke="#7a7060" stroke-width=".9"/>`)}<path d="M${x-34} ${y}l6 -22h56l6 22z" fill="#2f5a4a"/><path d="M${x-30} ${y-22}h60v-6h-60z" fill="#1f3a30"/>${scR(14,i=>`<circle cx="${x-24+(i%7)*8}" cy="${y-14+(i/7|0)*7}" r="2.400" fill="#e8e2d0"/>`)}`;
const scBlock=(x,y,t,c)=>`<path d="M${x-11} ${y}v-22h22v22z" fill="${c}"/><path d="M${x-11} ${y-22}l5 -5h22l-5 5zM${x+11} ${y}l5 -5v-22l-5 5z" fill="#000" opacity=".15"/><text x="${x}" y="${y-6}" font-family="Georgia,serif" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>`;
const scHead=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-26 0v-22q-24 -10 -24 -42q0 -42 46 -44q40 0 46 36l9 15q2 5 -4 5h-4v10q0 9 -10 9h-12v33z" fill="#fff" opacity=".55"/><path d="M-4 -58c-6 -9 -20 -4 -16 7c3 7 16 14 16 14s13 -7 16 -14c4 -11 -10 -16 -16 -7z" fill="#e86a9a"/><path d="M-4 -106v-12" stroke="#4a9a3a" stroke-width="2.400"/><path d="M-4 -116q-12 -2 -14 -12q11 1 14 12zM-4 -116q12 -4 14 -14q-11 2 -14 14z" fill="#7cc95a"/></g>`;
const scCouch=(x,y,c)=>`<path d="M${x-50} ${y-8}v-26q0 -8 8 -8h84q8 0 8 8v26z" fill="${c}"/><path d="M${x-56} ${y-6}v-24q0 -6 6 -6h4v30zM${x+56} ${y-6}v-24q0 -6 -6 -6h-4v30z" fill="${c}" stroke="#000" stroke-opacity=".12"/><path d="M${x-46} ${y-6}h92v-12h-92z" fill="#fff" opacity=".25"/><path d="M${x-40} ${y-18}q8 -12 22 -6q-4 10 -22 6z" fill="#ffd0e0"/><path d="M${x-50} ${y}v-6M${x+50} ${y}v-6" stroke="#5a3a2a" stroke-width="3"/>`;
const scPuzz=(x,y,c,r)=>`<path transform="translate(${x} ${y}) rotate(${r})" d="M-8 -8h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-5a3 3 0 1 0 -6 0h-5z" fill="${c}"/>`;
const scGear=(x,y,r,n,d,c)=>`<g class="rot" style="transform-origin:${x}px ${y}px;animation-duration:${d}s${d<0?';animation-direction:reverse':''}">${scR(n,i=>`<path transform="rotate(${i*360/n} ${x} ${y})" d="M${x-r*.18} ${y-r-5}h${r*.36}v7h-${r*.36}z" fill="${c}"/>`)}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${r*.32}"/><circle cx="${x}" cy="${y}" r="${r*.2}" fill="${c}"/></g>`;
const scTCrane=(x,y)=>`<path d="M${x-6} ${y}v-130h12v130z" fill="none" stroke="#f2a20c" stroke-width="2"/>${scR(13,i=>`<path d="M${x-6} ${y-i*10}l12 -10" stroke="#f2a20c" stroke-width="1.400"/>`)}<path d="M${x-170} ${y-130}h210v-8h-210z" fill="#f2a20c"/>${scR(20,i=>`<path d="M${x-170+i*10.500} ${y-130}l5 -8" stroke="#c07a00"/>`)}<path d="M${x+20} ${y-138}h22v14h-22z" fill="#5a6070"/><path d="M${x} ${y-138}l-4 -16h8z" fill="#f2a20c"/><g class="sw" style="transform-origin:${x-120}px ${y-130}px"><path d="M${x-120} ${y-130}v56" stroke="#3a3f4a"/><path d="M${x-150} ${y-74}h60v-6h-60zM${x-150} ${y-62}h60v-6h-60zM${x-123} ${y-68}h6v-6h-6z" fill="#7a8494"/></g>`;
const scTruss=(x0,x1,y)=>`<path d="M${x0} ${y}H${x1}M${x0+20} ${y-30}H${x1-20}" stroke="#4a6a9a" stroke-width="4"/>${scR(Math.round((x1-x0)/40),i=>`<path d="M${x0+i*40} ${y}L${x0+20+i*40} ${y-30}L${x0+40+i*40} ${y}" stroke="#4a6a9a" stroke-width="2.400" fill="none"/>`)}`;
const scHat=(x,y)=>`<path d="M${x-18} ${y}h36v-3h-36z" fill="#d89000"/><path d="M${x-14} ${y-3}q0 -18 14 -18q14 0 14 18z" fill="#ffc21a"/><path d="M${x-2} ${y-21}h4v18h-4z" fill="#e0a000"/>`;
const scIbeam=(x,y,w)=>`<path d="M${x} ${y}h${w}v-3h-${w}zM${x+w*.45} ${y-3}h${w*.1}v-8h-${w*.1}zM${x} ${y-11}h${w}v-3h-${w}z" fill="#8a94a4"/>`;
const scMast=(x,y,hh)=>`<path d="M${x-14} ${y}L${x-2} ${y-hh}M${x+14} ${y}L${x+2} ${y-hh}" stroke="#c8cdd4" stroke-width="2.400"/>${scR(Math.round(hh/14),i=>{const t=i*14,w=14-12*t/hh,w2=14-12*(t+14)/hh;return`<path d="M${x-w} ${y-t}L${x+w2} ${y-t-14}M${x+w} ${y-t}L${x-w2} ${y-t-14}" stroke="#c8cdd4" stroke-width="1.100"/>`})}<circle class="tw" cx="${x}" cy="${y-hh-4}" r="3.400" fill="#ff3b3b"/>${[1,2,3].map(i=>`<path class="tw" style="animation-delay:-${i*.5}s" d="M${x-12-i*12} ${y-hh+8+i*4}a${16+i*12} ${16+i*12} 0 0 1 0 -${24+i*16}M${x+12+i*12} ${y-hh+8+i*4}a${16+i*12} ${16+i*12} 0 0 0 0 -${24+i*16}" stroke="#9fe0ff" stroke-width="2" fill="none" opacity=".8"/>`).join('')}`;
const scRadio=(x,y)=>`<path d="M${x-22} ${y}v-28h44v28z" fill="#4a5a2c"/><path d="M${x-18} ${y-24}h20v12h-20z" fill="#1d2416"/><path d="M${x-15} ${y-18}h14" stroke="#7cff6a" stroke-width="1.600" class="tw"/><circle cx="${x+10}" cy="${y-20}" r="4" fill="#2a3220"/><circle cx="${x+10}" cy="${y-8}" r="3" fill="#2a3220"/><path d="M${x+16} ${y-28}q2 -40 16 -70" stroke="#2a3220" stroke-width="1.600" fill="none"/><path d="M${x-22} ${y-8}q-14 2 -12 -12" stroke="#2a3220" stroke-width="2" fill="none"/><path d="M${x-40} ${y-22}h10v6h-10z" fill="#2a3220"/>`;
const scReel=(x,y)=>`<circle cx="${x}" cy="${y-16}" r="16" fill="#6b4426"/><circle cx="${x}" cy="${y-16}" r="11" fill="#2a3a1a"/>${scR(5,i=>`<circle cx="${x}" cy="${y-16}" r="${10-i*2}" fill="none" stroke="#5a6a3a" stroke-width=".8"/>`)}<circle cx="${x}" cy="${y-16}" r="3" fill="#6b4426"/><path d="M${x-14} ${y}l14 -16l14 16" stroke="#6b4426" stroke-width="3" fill="none"/>`;
const scDish=(x,y)=>`<path d="M${x} ${y}v-18" stroke="#9aa6b8" stroke-width="3"/><g transform="rotate(-35 ${x} ${y-20})"><path d="M${x-22} ${y-20}a22 9 0 0 0 44 0z" fill="#e6eaf0"/><path d="M${x} ${y-20}v-20" stroke="#9aa6b8" stroke-width="1.600"/><circle cx="${x}" cy="${y-41}" r="2.400" fill="#ff3b3b"/></g>`;
const scTcone=(x,y)=>`<path d="M${x-12} ${y}h24l-3 -4h-18z" fill="#3a3f4a"/><path d="M${x-8} ${y-4}l6 -26h4l6 26z" fill="#ff6a1a"/><path d="M${x-5} ${y-15}h10l1 5h-12z" fill="#fff"/>`;
const scPole=(x,y)=>`<path d="M${x} ${y}v-70M${x-14} ${y-62}h28M${x-10} ${y-54}h20" stroke="#5a4030" stroke-width="3"/>`;

/* ---------- пори року, версія 231 ---------- */
const scSledW=(x,y)=>`<path d="M${x-22} ${y}h40q8 0 8 -6" stroke="#8a5a33" stroke-width="2.400" fill="none"/><path d="M${x-18} ${y-4}v-4M${x+12} ${y-4}v-4" stroke="#8a5a33" stroke-width="2"/><path d="M${x-22} ${y-12}h38v-4h-38z" fill="#c8452f"/>`;
const scTulipBed=(x0,n,y)=>scR(n,i=>scTulip(x0+i*13,y+(i%2)*2,['#e8473c','#ffd34d','#ff8fc8','#a88aff','#ff7a1a'][i%5]));
const scPoppy=(x,y)=>`<path d="M${x} ${y}v-10" stroke="#4a8a2a" stroke-width="1.200"/><circle cx="${x}" cy="${y-11}" r="3.400" fill="#e8302a"/><circle cx="${x}" cy="${y-11}" r="1.100" fill="#2a1a10"/>`;
const scCorn=(x,y)=>`<path d="M${x} ${y}v-9" stroke="#4a8a2a" stroke-width="1.200"/><circle cx="${x}" cy="${y-10}" r="2.600" fill="#3a6ae8"/>`;
const scWheat=(x,y)=>`<path d="M${x} ${y}q1 -10 3 -18" stroke="#c8902a" stroke-width="1.200" fill="none"/><ellipse cx="${x+3.500}" cy="${y-20}" rx="1.800" ry="4" fill="#d8a23a"/>`;

function nyText(t=today()){const y=+t.slice(0,4),m=t.slice(5);if(m<='01-14')return`🎉 З Новим ${y} роком!`;if(m==='12-25')return'⭐ З Різдвом Христовим!';
 const n=Math.round((Date.UTC(y+1,0,1)-Date.UTC(y,+t.slice(5,7)-1,+t.slice(8,10)))/864e5),k=n%10,h=n%100;if(n===1)return'🎄 Завтра Новий рік!';
 return`🎄 До Нового року ${n} ${k===1&&h!==11?'день':k>1&&k<5&&(h<12||h>14)?'дні':'днів'}`}
function snowSet(on){let e=$('snow');if(!on){if(e)e.remove();return}if(e)return;e=document.createElement('div');e.id='snow';e.setAttribute('aria-hidden','true');
 e.innerHTML=Array.from({length:26},(_,i)=>`<i style="left:${i*61%100}%;--z:${5+i*7%6}px;animation-duration:${11+i*37%9}s;animation-delay:-${i*53%20}s"></i>`).join('');document.body.prepend(e)}
const SCN={
 winter:()=>`<circle cx="780" cy="100" r="80" fill="#ffd2bf" opacity=".3"/><circle cx="780" cy="100" r="28" fill="#fff1e2"/>${scR(14,i=>`<circle class="tw" style="animation-delay:-${i*.5}s" cx="${330+i*41%560}" cy="${8+i*17%40}" r="${i%3?1:1.600}" fill="#fff" opacity=".8"/>`)}${scBird(620,44,.8,0,'#2a3350')}${scBird(650,34,.6,.6,'#2a3350')}§<path d="M-1.500 112Q200 84 420 104T860 92T1201.500 104V170H-1.500z" fill="var(--h1)"/>${[[70,150,96],[150,154,118],[330,150,102],[405,154,80],[800,150,92],[870,154,120],[1010,150,98],[1110,154,108]].map(t=>scFir(...t,'var(--t1)',1)).join('')}<path d="M-3 138Q320 112 640 134T1203 126V170H-3z" fill="var(--h2)"/><circle cx="560" cy="134" r="34" fill="#ffd873" opacity=".18"/>${scSmoke(586,112)}${scHouse(530,152,60,'#7b4a35')}${scWreath(560,130)}${scSnowman(660,156)}${scSledW(720,160)}${scHare(780,160,-1)}<path d="M430 140h56" stroke="#6b4a32" stroke-width="2"/>${scFinch(444,134)}${scFinch(468,138)}<path d="M-4.500 156Q240 146 520 158T1200 152H1204.500V171H-4.500z" fill="var(--bg)"/>${scFall(30,(x,i)=>`<circle cx="${x}" cy="0" r="${1.600+i%3*.7}" fill="#fff"/>`)}`,
 spring:()=>`<circle cx="470" cy="62" r="48" fill="#fff7c8" opacity=".45"/><circle cx="470" cy="62" r="26" fill="#fff3a8"/>${scCloud(760,34,.9)}${scCloud(250,30,.7)}${scR(7,i=>scBird(600+(i+1>>1)*20,30+(i%2?1:-1)*(i+1>>1)*7,.6,i*.15,'#2a4a6a'))}${scBf(560,84,'#ffb02e',0)}${scBf(690,70,'#7d6bff',1.300)}§<path d="M-1.500 116Q240 76 500 106T960 92T1201.500 108V170H-1.500z" fill="var(--h1)"/>${[[70,148,86,'#f2d4e2','#fff6fa'],[165,152,108,'#5fae3a','#8fd05a'],[340,150,96,'#f2d4e2','#fff6fa'],[415,154,74,'#5fae3a','#8fd05a'],[765,150,84,'#5fae3a','#8fd05a'],[855,154,116,'#f2d4e2','#fff6fa'],[1010,150,90,'#5fae3a','#8fd05a'],[1110,154,100,'#f2d4e2','#fff6fa']].map(t=>scTree(...t)).join('')}${scStork(640,98)}<path d="M-3 138Q320 104 640 134T1203 124V170H-3z" fill="var(--h2)"/>${scHut(500,152,48)}${scBhouse(720,156)}${scTulipBed(560,7,160)}${[[460,160],[470,158],[740,160],[752,158],[440,162]].map(([x,y])=>scDrop(x,y)).join('')}${scLbug(620,162)}<path d="M-4.500 156Q240 146 520 158T1200 152H1204.500V171H-4.500z" fill="var(--bg)"/>${scFall(14,(x,i)=>`<ellipse cx="${x}" cy="0" rx="4" ry="2.400" fill="${i%2?'#fff':'#f7c3d8'}" transform="rotate(${i*40} ${x} 0)"/>`)}`,
 summer:()=>`<circle cx="770" cy="58" r="66" fill="#fff3a0" opacity=".35"/><circle cx="770" cy="58" r="34" fill="#ffd440"/>${scCloud(440,36,1)}${scCloud(980,30,.8)}${scKite(560,48)}${scBird(660,40,.6,0,'#1d3a5a')}${scBird(690,50,.5,.5,'#1d3a5a')}§<path d="M-1.500 112Q240 74 500 104T960 88T1201.500 104V170H-1.500z" fill="var(--h1)"/>${[[70,146,90,'#3f8f3a','#5fb04a'],[165,150,112,'#2f7a2f','#4f9a3a'],[340,146,98,'#3f8f3a','#5fb04a'],[1010,146,94,'#2f7a2f','#4f9a3a'],[1110,150,106,'#3f8f3a','#5fb04a']].map(t=>scTree(...t)).join('')}${scMill(860,128)}<path d="M-3 134Q320 104 640 128T1203 120V170H-3z" fill="var(--h2)"/><g stroke="#c8902a" stroke-width="1.400" opacity=".45" fill="none">${scR(14,i=>`<path d="M${-40+i*92} 170Q${20+i*92} 150 ${80+i*92} ${132+i%3*3}"/>`)}</g>${[[400,152,64],[428,156,56],[452,152,70]].map(t=>scFlower(...t)).join('')}${scHay(780,150,1)}${scHay(830,154,.7)}<path d="M560 162l14 -10h96l-14 10z" fill="#e8473c" opacity=".92"/><path d="M574 152l-14 10M590 152l-14 10M606 152l-14 10M622 152l-14 10M638 152l-14 10M654 152l-14 10" stroke="#fff" stroke-width="3" opacity=".7"/>${scMelon(616,156)}${scR(26,i=>i%3?scPoppy(330+i*23%560,150+i*7%12):scCorn(330+i*23%560,152+i*5%10))}${scBf(500,110,'#ff6fa5',0)}${scBf(700,100,'#2f8fe0',1.100)}<path d="M-4.500 156Q240 146 520 158T1200 152H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 autumn:()=>`<circle cx="470" cy="66" r="30" fill="#ffe0a3" opacity=".95"/><path d="M620 44q8-8 14 0q6-8 14 0M668 32q6-6 11 0q5-6 11 0M694 52q6-6 11 0q5-6 11 0" stroke="#4a2c12" stroke-width="2.4" fill="none"/>${scCrow(820,60,1)}§<path d="M-1.5 116H0Q240 70 500 106T960 90T1200 108H1201.5V170H-1.5z" fill="var(--h1)"/><path d="M-3 138H0Q320 104 640 134T1200 124H1203V170H-3z" fill="var(--h2)"/>${[[70,148,86,'#c8641c','#e88f35'],[165,152,108,'#d99a1f','#f3c14a'],[340,150,96,'#a83c1d','#d0602f'],[415,154,74,'#d99a1f','#f3c14a'],[765,150,82,'#d99a1f','#f3c14a'],[855,154,116,'#c8641c','#ec9a40'],[1010,150,90,'#a83c1d','#d0602f'],[1110,154,100,'#d99a1f','#f3c14a']].map(t=>scTree(...t)).join('')}${scPump(520,158,1.200)}${scPump(552,160,.8)}${scHog(640,160)}${scBasket(596,160)}${scShroom(460,160,1)}${scShroom(720,160,.75)}${scShroom(960,158,1)}${scScare(780,164)}${scCrow(758,124,-1)}${scCrow(806,124,1)}${scShroom(470,164,.8)}<path d="M-4.5 156H0Q240 146 520 158T1200 152H1204.5V171H-4.5z" fill="var(--bg)"/>${scFall(16,(x,i)=>`<path d="M${x} -7q9 5 0 16q-9-11 0-16z" fill="${['#d9731f','#e8b02e','#b3421c'][i%3]}" transform="rotate(${i*50} ${x} 0)"/>`)}`,
 velyk:()=>`<circle cx="760" cy="46" r="24" fill="#fff3b8"/>${scCloud(470,36,.9)}${scCloud(1000,30,.7)}${scVerba(330,40)}${scVerba(350,-6)}${scVerba(868,-30)}${scBird(620,40,.8,0)}${scBird(650,30,.6,.5)}${scBf(420,90,"#ff8fc8",0)}${scBf(700,70,"#ffd34d",1)}§<path d="M-1.500 124Q200 96 420 118T860 108T1201.500 116V170H-1.500z" fill="var(--h2)"/><path d="M880 112v-26h36v26z" fill="#f6f1e4"/><path d="M890 86v-14h16v14z" fill="#f6f1e4"/><path d="M890 72q8 -18 16 0z" fill="#e8b93a"/><path d="M898 56v-8M895 51h6" stroke="#e8b93a" stroke-width="1.500"/><path d="M880 92q-6 -12 0 -18q6 6 0 18zM916 92q-6 -12 0 -18q6 6 0 18z" fill="#3fae6a"/><path d="M894 112v-10a4 4 0 0 1 8 0v10z" fill="#7a4a2a"/><path d="M-3 138Q300 118 600 138T1203 132V170H-3z" fill="var(--h1)"/>${scR(30,i=>`<circle cx="${i*41%1200}" cy="${146+i*7%16}" r="2.200" fill="${['#ffd84d','#fff','#ff8fc8','#a88aff'][i%4]}"/>`)}<path d="M534 160h58l-6 -18h-46z" fill="#b5824a"/><path d="M538 150h50M536 156h54" stroke="#8a5a2a" stroke-width="1.500"/><path d="M536 142q27 -34 54 0" stroke="#8a5a2a" stroke-width="3" fill="none"/>${scEgg(546,144,.9,'#e8473c','#ffd500')}${scEgg(564,142,1,'#2f6fd0','#ffd500')}${scEgg(582,144,.9,'#3fae4a','#fff')}${scKul(630,160)}${scEgg(676,162,.8,'#ff8fc8','#7a4ab0')}${scEgg(470,162,.8,'#f6c62a','#e8473c')}${scChick(710,162)}${scChick(735,163,-1)}${scChick(440,162,-1)}<path d="M380 162q-2 -12 0 -18M800 162q-2 -12 0 -18" stroke="#3f8a3a" stroke-width="2"/><path d="M374 146q6 -10 12 0q-6 6 -12 0zM794 146q6 -10 12 0q-6 6 -12 0z" fill="#e8473c"/>${scHare(790,162,-1,"#c8a88a")}<path d="M-4.500 162H0Q300 156 600 164T1200 160H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 love:()=>`${scCloud(380,40,.9)}${scCloud(940,30,.8)}${scR(16,i=>scHeart(60+i*73,20+i*37%70,.6+i%3*.25,['#ff6a9a','#ff9aba','#e8476a','#fff'][i%4],'flt',i%5))}${scHBal(500,60,1.800,'#e8335a',0)}${scHBal(530,50,1.400,'#ff7aa0',1.200)}${scHBal(760,56,1.600,'#d81b50',2)}${scDove(610,70,1)}${scDove(660,70,-1)}${scHeart(635,58,.5,"#e8335a")}§<path d="M-1.500 124Q300 98 600 120T1201.500 112V170H-1.500z" fill="var(--h2)"/><path d="M-3 140Q300 122 600 142T1203 134V170H-3z" fill="var(--h1)"/>${scBench(620,160)}${scHeart(612,120,.8,'#e8335a')}${scHeart(628,124,.6,'#ff7aa0')}<path d="M420 160v-60" stroke="#3a3a3a" stroke-width="3"/><circle cx="420" cy="96" r="14" fill="#fff2b0" opacity=".5" class="flk"/><path d="M412 104h16l-3 -10h-10z" fill="#ffe08a" stroke="#3a3a3a" stroke-width="1.600"/>${[[470,160],[490,162],[730,160],[752,163],[770,160]].map(([x,y],i)=>`<path d="M${x} ${y}v-14" stroke="#3f8a3a" stroke-width="2"/><circle cx="${x}" cy="${y-16}" r="5" fill="${['#e8335a','#ff7aa0','#d81b50'][i%3]}"/><path d="M${x-3} ${y-17}q3 -4 6 0" stroke="#fff" stroke-opacity=".5" fill="none"/>`).join('')}<path d="M680 160h34v-22h-34z" fill="#fff"/><path d="M680 138l17 12l17 -12" stroke="#e8c0cc" stroke-width="1.500" fill="none"/>${scHeart(697,148,.45,'#e8335a')}${scCake(840,160)}<path d="M-4.500 162H0Q300 156 600 164T1200 160H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 filolog:()=>`${[['А',440,30,20],['Б',480,64,16],['В',520,24,22],['Г',560,80,15],['Ґ',600,44,24],['Д',640,22,18],['Е',680,70,16],['Є',720,32,22],['Ж',760,78,18],['З',790,26,15],['І',420,84,14],['Ї',640,96,18],['Й',560,24,16]].map(([t,x,y,s],i)=>scLtr(x,y,t,s,i*.6)).join('')}${scBubble(356,46,'Слово')}${scBubble(856,52,'Мова')}§<path d="M-1.500 134H1201.500V171H-1.500z" fill="var(--h1)"/><path d="M-1.500 134H1201.500" stroke="#000" stroke-opacity=".18" stroke-width="3"/>${scR(24,i=>`<path d="M${i*52} 142q20 3 40 0" stroke="#000" stroke-opacity=".06" fill="none"/>`)}${scOpenBook(600,150)}${scQuill(712,152)}${scTypew(462,152)}${scBooks(780,152)}${scBlock(370,156,'Ї','#0b5e5a')}${scBlock(396,156,'Ґ','#8a2a24')}${scBlock(383,134,'Є','#c8952a')}<path d="M840 154l40 -6l2 8l-40 6z" fill="#f6ead2" stroke="#c8b48a"/><path d="M-4.500 166H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 psykh:()=>`${scCloud(380,30,.8)}${scCloud(900,40,.7)}<circle cx="420" cy="78" r="22" fill="#fff" opacity=".35"/><text x="420" y="88" font-family="Georgia,serif" font-size="30" font-weight="700" fill="#7a3fa0" opacity=".55" text-anchor="middle">Ψ</text>${[[700,82,3],[712,68,4.500],[728,52,6]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".8"/>`).join('')}<path d="M738 40a14 14 0 0 1 24 -8a16 16 0 0 1 28 6a11 11 0 0 1 -2 22h-46a10 10 0 0 1 -4 -20z" fill="#fff" opacity=".85"/><text x="766" y="52" font-size="16" text-anchor="middle">💡</text>${scR(5,i=>scPuzz(320+i*130%560,20+i*37%60,['#ffd0e0','#c8e6ff','#d8f0c0','#ffe9a8','#e6d4ff'][i],i*25))}§<path d="M-1.500 124Q300 108 600 122T1201.500 116V170H-1.500z" fill="var(--h1)"/><path d="M-3 140Q300 132 600 142T1203 136V170H-3z" fill="var(--h2)"/>${scHead(620,154,1)}${scCouch(800,160,'#9a7ac8')}${scPlant(880,160)}<path d="M420 160v-22M404 138h32" stroke="#6b4a32" stroke-width="3"/><path d="M408 136l2 -10h20l2 10z" fill="#fff"/><path d="M413 130h12M413 133h10" stroke="#9a8aa8"/>${scMug(444,138)}${[[500,160,'#ffd0e0',10],[530,162,'#c8e6ff',-20],[700,162,'#d8f0c0',30]].map(p=>scPuzz(...p)).join('')}<path d="M-4.500 166H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 inzhener:()=>`${scR(41,i=>`<path d="M${i*30} 0v170" stroke="#fff" stroke-opacity=".08"/>`)}${scR(9,i=>`<path d="M0 ${i*20}h1200" stroke="#fff" stroke-opacity=".08"/>`)}${scGear(380,48,18,10,14,'#cfe0ff')}${scGear(408,74,11,7,-9,'#cfe0ff')}<g stroke="#fff" stroke-opacity=".6" fill="none"><path d="M480 98h220M480 92v12M700 92v12M480 98l8 -3v6zM700 98l-8 -3v6z"/><circle cx="830" cy="50" r="26"/><path d="M800 50h60M830 20v60"/><path d="M590 30l-26 50M590 30l26 50M580 50h20"/></g><text x="590" y="94" font-size="10" fill="#fff" opacity=".7" text-anchor="middle" font-family="monospace">12 000</text><circle cx="590" cy="30" r="3" fill="#fff" opacity=".6"/>§<path d="M-1.500 136H1201.500V170H-1.500z" fill="var(--h1)"/>${scTruss(-20,360,136)}${scTruss(880,1240,136)}${scTCrane(820,140)}<path d="M-3 146H1203V170H-3z" fill="var(--h2)"/>${scHat(520,158)}${scIbeam(560,160,60)}${scIbeam(566,146,48)}<path d="M650 158h30v-16h-30z" fill="#c8452f"/><path d="M658 142v-4h14v4" stroke="#3a3f4a" stroke-width="2" fill="none"/><path d="M460 156l30 -6" stroke="#cfe0ff" stroke-width="7" stroke-linecap="round"/><circle cx="460" cy="156" r="5" fill="#9ab8e8"/>${scTcone(726,160)}${scTcone(752,162)}<path d="M-4.500 166H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 zviazok:()=>`${scStar(40)}${scSat(880,34)}<text x="380" y="36" font-family="monospace" font-size="16" font-weight="700" fill="#9fe0ff" opacity=".5">−− ·· ·−·· −·−</text>§<path d="M-1.500 128Q300 112 600 126T1201.500 120V170H-1.500z" fill="var(--h2)"/><path d="M-3 140Q300 130 600 142T1203 136V170H-3z" fill="var(--h1)"/>${scPole(330,148)}${scPole(900,146)}<path d="M316 86Q615 112 886 84M322 94Q615 118 892 92" stroke="#2a2f24" stroke-width="1.200" fill="none"/>${scMast(600,146,100)}${scRadio(470,160)}${scReel(720,160)}${scDish(820,158)}${scJeep(380,162)}<path d="M380 136q4 -30 22 -50" stroke="#2a3220" stroke-width="1.400" fill="none"/><path d="M490 152q60 14 214 2" stroke="#2a3220" stroke-width="1.600" fill="none"/><path d="M-4.500 166H1204.500V171H-4.500z" fill="var(--bg)"/>`,
 arena:()=>`${scR(7,i=>`<ellipse cx="600" cy="${150-i*4}" rx="${330-i*40}" ry="${110-i*12}" fill="${i<4?'#ff123d':'#ff4400'}" opacity=".045"/>`)}${scR(24,i=>`<circle class="emb" style="animation-delay:-${(i*.37).toFixed(2)}s;animation-duration:${3+i%4}s" cx="${330+i*53%540}" cy="${152-i*7%30}" r="${1+i%3*.7}" fill="${i%3?'#ff6a1f':'#ff123d'}"/>`)}§`,
 ny:()=>`<path d="M866 24A20 20 0 1 0 882 50A17 17 0 0 1 866 24z" fill="#fff4cf"/>${scBoom(440,52,24,'#ff5d6c',0)}${scBoom(705,58,20,'#5fdc8c',1.7)}${scBoom(215,56,26,'#ffd34d',3)}${scBoom(1010,50,26,'#5db7ff',.9)}${scSled}${scFlake(330,64,16,0)}${scFlake(880,96,12,3)}${scFlake(640,22,9,6)}§${scStar(46)}<path d="M0 0${'q50 26 100 0'.repeat(12)}" fill="none" stroke="#7f93b5" stroke-width="1.5"/>${Array.from({length:36},(_,i)=>`<circle class="lt" style="animation-delay:-${i%7*.5}s" cx="${(i/3|0)*100+25+i%3*25}" cy="${i%3==1?15:12}" r="3.6" fill="${['#ff5d6c','#ffd34d','#5db7ff','#5fdc8c'][i%4]}"/>`).join('')}<path d="M-1.5 132H0Q240 92 520 124T1200 112H1201.5V170H-1.5z" fill="var(--h1)"/>${scSmoke(226,92)}${scSmoke(424,104)}${scSmoke(790,96)}${scSmoke(1034,94)}${scHouse(180,150,62,'#7b4a35')}${scHouse(385,152,54,'#5d5078')}${scHouse(745,150,60,'#7b4a35')}${scHouse(985,152,64,'#46657c')}${[[120,150,72],[295,152,88],[480,152,58],[700,150,64],[850,154,86],[930,152,60],[1110,152,92]].map(t=>scFir(...t,'var(--t1)',1)).join('')}${scFir(600,158,136,'#1b8a5c')}${[[572,136,'#e8344e'],[600,140,'#ffd34d'],[630,135,'#5db7ff'],[582,109,'#ffd34d'],[614,107,'#e8344e'],[592,80,'#5db7ff'],[609,76,'#ffd34d']].map(([x,y,c],i)=>`<circle class="lt" style="animation-delay:-${i*.4}s" cx="${x}" cy="${y}" r="5.2" fill="${c}"/>`).join('')}${[[60,16,'#5db7ff'],[350,18,'#d1273a'],[520,12,'#f0b429'],[675,14,'#d1273a'],[760,24,'#2f9e6f'],[1100,18,'#d1273a']].map((b,i)=>scBall(...b,i*.7)).join('')}${scKol(828,156)}${scLamp(340,154)}${scLamp(905,152)}${scWreath(211,134)}${scWreath(412,138)}${scWreath(775,134)}${scWreath(1017,135)}${scCane(700,160)}${scCane(296,158)}${scGing(712,160)}${scDid(258,156)}${scTrain(520,168)}${scSnowman(486,156)}${scGift(538,158,22,16,"#d1273a","#ffd34d")}${scGift(637,158,26,18,"#2f6fd0","#fff")}${scGift(561,161,16,11,"#ffd34d","#d1273a")}${scGift(665,160,15,12,"#8e44ad","#ffd34d")}<path d="M600 6l4.6 10.4 11.4 1.1-8.6 7.5 2.6 11.1L600 30.300l-10 5.800 2.600-11.100-8.600-7.500 11.400-1.100z" fill="#ffd34d"/><path d="M-3 152H0Q180 138 400 154T800 152T1200 146H1203V171H-3z" fill="var(--bg)"/>${scFall(24,(x,i)=>`<circle cx="${x}" cy="0" r="${1.6+i%3*.8}" fill="#fff"/>`)}`,
};
/* НАДПСУ — фото корпусу академії (nadpsu-w/-m/-s.webp, фон у index.html) й офіційна емблема. Автор фото й ліцензія — у credits.txt (вимога CC BY-SA, не видаляти) */
const scSvg=(k,w)=>k==='nadpsu'?'<div class="nd"><img src="nadpsu-emblem.webp" alt=""><span><b>НАДПСУ</b><small>імені Богдана Хмельницького</small></span></div>':SCN[k]?(([s,g])=>`<svg viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}<g${w?' id="scg"':''}>${g}</g>${w?'<use href="#scg" transform="translate(2) scale(-1 1)"/><use href="#scg" transform="translate(2398) scale(-1 1)"/>':''}</svg>${w&&k==='ny'?'<div class="nyt"></div>':''}`)(SCN[k]().split('§')):'';
let SKON=null;
function skinApply(){const k=skinOf(SKIN),r=document.documentElement;if(SKON!==k){SKON=k;if(k==='std')r.removeAttribute('data-skin');else r.dataset.skin=k;const h=$('hero');if(h){h.innerHTML=scSvg(k,1);h.hidden=k==='std'}arenaFx(k==='arena');snowSet(k==='ny')}
 const nt=document.querySelector('.nyt');if(nt)nt.textContent=nyText();
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=k==='std'?'#4f46e5':getComputedStyle(r).getPropertyValue('--top').trim()||'#4f46e5'}
/* ширина смуги прокрутки: щоб малюнок угорі не розсував сторінку вбік */
if(window.ResizeObserver)new ResizeObserver(()=>{const w=innerWidth-document.documentElement.clientWidth;document.documentElement.style.setProperty('--sb',(w>0&&w<30?w:0)+'px')}).observe(document.documentElement);
function skinSet(k){if(!SKN[k])return;SKIN=k;try{localStorage.setItem(LS_SKIN,k)}catch(e){}R()}
function skinSec(){const btn=k=>`<button class="skc${SKIN===k?' on':''}${SKG[0][1].includes(k)?' np':''}" aria-label="${SKN[k]}" aria-pressed="${SKIN===k}" onclick="skinSet('${k}')"><span class="skp" data-skin="${skinOf(k)}">${scSvg(skinOf(k))||'<i></i>'}<u></u></span>${SKG[0][1].includes(k)?'':`<b>${SKN[k]}</b>`}${k==='season'?`<small>зараз — ${SKN[skinOf(k)].toLowerCase()}</small>`:''}</button>`;
 return (SKIN==='season'?`<div class="skg">${btn('season')}</div>`:'')+SKG.map(([t,ks])=>`<div class="skh">${t}</div><div class="skg">${ks.map(btn).join('')}</div>`).join('')+`
 <div class="hint">Оформлення змінюється лише на цьому пристрої, інші бачать своє.</div>`}
let ME=localStorage.getItem(LS_ME)||'',THEME=localStorage.getItem(LS_THEME)||'auto';
/* ---------- назад / вперед ---------- */
let UST=[],RST=[],UNDON=-1,HACT=null;
function diffL(a,b){try{a=JSON.parse(a);b=JSON.parse(b)}catch(e){return 'Зміна'}
 const out=[],A={},B={};(a.people||[]).forEach(p=>A[p.id]=p);(b.people||[]).forEach(p=>B[p.id]=p);
 const add=[],del=[],ch={};
 for(const id in B){const x=A[id],y=B[id];if(!x){add.push(y.name);continue}
  const w=[];if(x.name!==y.name)w.push('прізвище');if(!!x.gone!==!!y.gone)w.push(y.gone?'вибув':'повернувся');
  if(JSON.stringify(x.t||[])!==JSON.stringify(y.t||[]))w.push('наряди, куди може заступати');
  if(JSON.stringify(x.hold||null)!==JSON.stringify(y.hold||null))w.push(y.hold?'не заступає безстроково':'знову може заступати');
  if(JSON.stringify(x.off||[])!==JSON.stringify(y.off||[]))w.push('коли не може');
  if(x.g!==y.g)w.push('група');if(x.r!==y.r)w.push('звання');if(x.k!==y.k)w.push('стать');
  if(!w.length&&JSON.stringify(x)!==JSON.stringify(y))w.push('дані');
  if(w.length)ch[id]=[y.name,w]}
 for(const id in A)if(!B[id])del.push(A[id].name);
 const nm2=L=>L.length<=2?L.join(', '):L.slice(0,2).join(', ')+` і ще ${L.length-2}`;
 if(add.length)out.push('Додано: '+nm2(add));if(del.length)out.push('Видалено: '+nm2(del));
 const C=Object.values(ch);if(C.length===1)out.push(C[0][0]+': '+C[0][1].join(', '));
 else if(C.length>1){const w=[...new Set(C.flatMap(c=>c[1]))];out.push(`${C.length} ${pl(C.length,'людина','людини','людей')}: `+w.join(', '))}
 const dk=new Set([...Object.keys(a.days||{}),...Object.keys(b.days||{})]);let dn=0;dk.forEach(k=>{if(JSON.stringify((a.days||{})[k]||null)!==JSON.stringify((b.days||{})[k]||null))dn++});
 const noAp=o=>{const{ap,...v}=o||{};return JSON.stringify(v)},apOnly=dn&&[...dk].every(k=>noAp((a.days||{})[k])===noAp((b.days||{})[k]));
 if(apOnly){const c=z=>Object.values(z.days||{}).filter(q=>q.ap).length;out.push((c(b)<c(a)?'Знято затвердження: ':'Затвердження: ')+apN(dn))}else if(dn)out.push(dn===1?'Графік: '+fd([...dk].find(k=>JSON.stringify((a.days||{})[k]||null)!==JSON.stringify((b.days||{})[k]||null))):`Графік: ${dn} ${pl(dn,'день','дні','днів')}`+(z=>` (${fd(z[0])}–${fd(z[z.length-1])})`)([...dk].filter(k=>JSON.stringify((a.days||{})[k]||null)!==JSON.stringify((b.days||{})[k]||null)).sort()));
 if(JSON.stringify(a.conf||[])!==JSON.stringify(b.conf||[]))out.push((b.conf||[]).length>(a.conf||[]).length?'Додано конфлікт інтересів':(b.conf||[]).length<(a.conf||[]).length?'Видалено конфлікт інтересів':'Конфлікт інтересів');
 if(JSON.stringify(a.types||[])!==JSON.stringify(b.types||[])){const ta=(a.types||[]).map(t=>t.id),tb=(b.types||[]).map(t=>t.id);
  const nt=(b.types||[]).filter(t=>!ta.includes(t.id)),dt=(a.types||[]).filter(t=>!tb.includes(t.id));
  out.push(nt.length?'Новий наряд: '+nt.map(t=>t.short||t.name).join(', '):dt.length?'Видалено наряд: '+dt.map(t=>t.short||t.name).join(', '):'Види нарядів')}
 if(JSON.stringify(a.set||{})!==JSON.stringify(b.set||{})&&!out.length){const N={max:'ліміт на місяць',vd:'графік наперед для глядачів',hol:'додаткові вихідні',wrk:'робочі дні',brk:'період без нарядів',sem:'семестри',goff:'групи, що не заступають',cfp:'постійні склади ЧФ і ПЧФ'},A0=a.set||{},B0=b.set||{};
  const w=Object.keys(N).filter(k=>JSON.stringify(A0[k]||null)!==JSON.stringify(B0[k]||null)).map(k=>N[k]);out.push('Налаштування'+(w.length?': '+w.join(', '):''))}
 return out.join(' · ')||'Зміна'}
function pushU(oj,nj){const l=diffL(oj,nj),top=UST[UST.length-1],now=Date.now();
 if(top&&top.l===l&&top.n===oj&&now-top.t<3000){top.t=now;top.n=nj}else{UST.push({j:oj,n:nj,t:now,l,h:uid('h')});if(UST.length>100)UST.shift()}
 RST=[];navU();return UST[UST.length-1]}
/* скасування міняє лише те, що змінила сама дія: правки, які тим часом зробив інший редактор, лишаються.
   ok — скільки записів повернуто, sk — скільки вже змінено кимось після цієї дії (їх не чіпаємо) */
function entSwap(from,to){const E=z=>{const m=ents(z);delete m['set|'];for(const k in z.set)m['set|'+k]=JSON.stringify(z.set[k]);return m},P=j=>E(migrate(JSON.parse(j)));
 const c=E(migrate(JSON.parse(JSON.stringify(S)))),A=P(from),B=P(to),n=v=>v==null?'':cj(JSON.parse(v));let ok=0,sk=0;
 for(const k of new Set([...Object.keys(A),...Object.keys(B)])){const a=n(A[k]),b=n(B[k]),x=n(c[k]);if(a===b)continue;if(x!==a){if(x!==b)sk++;continue}ok++;if(B[k]==null)delete c[k];else c[k]=B[k]}
 if(ok){const o={people:[],types:[],conf:[],set:{},days:{}};for(const k in c){const i=k.indexOf('|'),t=k.slice(0,i),id=k.slice(i+1),v=JSON.parse(c[k]);if(t==='d')o.days[id]=v;else if(t==='set')o.set[id]=v;else o[t].push(v)}
  S=migrate(o);CEMPTY=false}
 return{ok,sk}}
const skTx=n=>n?` · ${n} ${pl(n,'запис','записи','записів')} уже змінено пізніше — лишили як є`:'';
/* e — дія з UST; у спільній історії скасована дія більше не показується (позначка u), повернута — знову видна (r) */
function undoE(e){UST=UST.filter(x=>x!==e);const r=entSwap(e.n,e.j);if(!r.ok){navU();R();return toast(r.sk?'Ці дані вже змінено пізніше — скасувати не можна':'Немає що скасовувати')}
 RST.push(e);LASTJ=JSON.stringify(S);HACT={u:e.h};save();R();navU();toast('Скасовано: '+e.l+skTx(r.sk),null,ICU)}
function undoS(){const e=UST[UST.length-1];if(!e)return toast('Немає що скасовувати');undoE(e)}
function redoS(){const e=RST.pop();if(!e)return toast('Немає що повертати');const r=entSwap(e.j,e.n);if(!r.ok){navU();R();return toast('Ці дані вже змінено пізніше — повернути не можна')}
 UST.push(e);LASTJ=JSON.stringify(S);HACT={r:e.h};save();R();navU();toast('Повернуто: '+e.l+skTx(r.sk),null,ICR)}
function navU(){const u=$('undob'),d=$('redob');if(!u||!d)return;const on=CST==='ready'&&canEdit();u.hidden=d.hidden=!on;u.disabled=!UST.length;d.disabled=!RST.length;
 u.title=UST.length?'Назад: '+UST[UST.length-1].l:'Назад';d.title=RST.length?'Вперед: '+RST[RST.length-1].l:'Вперед'}
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))return;
 const k=e.key.toLowerCase();if((k==='z'||k==='я')&&!e.shiftKey){e.preventDefault();undoS()}else if(k==='y'||k==='н'||((k==='z'||k==='я')&&e.shiftKey)){e.preventDefault();redoS()}});
function snap(r,pre){UNDO=pre||JSON.stringify(S);UNDON=UST.length;backup(UNDO,r||'перед зміною')}
/* ---------- щоденні резервні копії (стан на 00:00) ----------
   Перед першою зміною за день (або при першому відкритті редактором) у базу пишеться стан,
   який був до будь-яких змін цього дня, — тобто стан на 00:00. Якщо в якийсь день ніхто нічого
   не змінював, стан того дня такий самий, як у найближчої попередньої копії. Тримаються BKEEP днів. */
const BKEEP=31;
let DAYOK='',DL=null,DERR='',BKD='',BKW='';
function ensureDay(j){if(MODE!=='cloud'||!window.CLOUD||!canEdit()||!j)return;const d=today();if(DAYOK===d)return;DAYOK=d;
 window.CLOUD.dayGet(d).then(x=>{if(x)return;return window.CLOUD.daySet(d,(x=>({d,t:Date.now(),j,n:x.n,dd:x.d}))(sumJ(j))).then(()=>{DL=null;
  for(let i=1;i<=10;i++)window.CLOUD.dayDel(addD(d,-BKEEP-i)).catch(()=>{})})}).catch(e=>{console.error('day',e);DAYOK=''})}
async function loadDays(){DERR='';try{DL=(await window.CLOUD.dayList()).sort((a,b)=>a.d<b.d?1:-1);DL.filter(b=>b.d<addD(today(),-BKEEP-1)).forEach(b=>window.CLOUD.dayDel(b.d).catch(()=>{}))}catch(e){console.error(e);DL=[];DERR='Не вдалося завантажити: '+(e.code||e.message)}if(SH&&SH.t==='bk')R()}
let BKN=7;
function bkRows(){const T=today(),rows=[];for(let i=0;i<BKN;i++){const d=addD(T,-i),b=(DL||[]).find(x=>x.d<=d);rows.push({d,b})}return rows}
function sheetBk(){if(!canEdit())return null;
 let h=`<div class="shh"><div><div class="sht">Резервні копії</div><div class="mu">Стан графіка на 00:00 кожного дня за останній місяць</div></div>${xBtn}</div>`;
 if(MODE!=='cloud')return h+'<div class="hint">Щоденні копії працюють лише зі спільною базою. Користуйтеся «Зберегти файл».</div>';
 if(DL==null){setTimeout(loadDays,0);return h+'<div class="hint">Завантаження…</div>'}
 if(DERR)h+=`<div class="warnbox">${esc(DERR)}</div>`;
 const cur=sumJ(JSON.stringify(S));
 h+=`<div class="hint">Зараз: ${cur.n} ${pl(cur.n,'людина','людини','людей')}, ${cur.d} ${pl(cur.d,'день','дні','днів')} у графіку.</div>`;
 h+=bkRows().map(({d,b})=>`<div class="of"><span><b>${fdl(d)}, ${WD[dow(d)]}</b> · 00:00${d===today()?' <span class="mu">(сьогодні)</span>':''}<br><span class="mu">${b?`${b.n} ${pl(b.n,'людина','людини','людей')}, ${b.dd} ${pl(b.dd,'день','дні','днів')} у графіку`:'копії немає'}</span></span>${b?`<button class="sec sm" onclick="bkAsk('${d}')">${BKD===d?'Скасувати':'Повернути'}</button>`:''}</div>${b&&BKD===d?bkConf(d):''}`).join('');
 if(BKN<BKEEP)h+=`<button class="sec wide" onclick="BKN=BKEEP;R()" style="margin:4px 0 8px">Показати старіші (до ${BKEEP} днів)</button>`;
 h+=`<button class="sec wide" onclick="exp()" style="margin:0 0 4px">⬇ Зберегти копію у файл</button><div class="hint">Файл лишається у вас, навіть якщо з базою щось станеться. Радимо зберігати його раз на тиждень. У ньому персональні дані — не пересилайте стороннім.</div>`;
 return h+`<div class="hint">Копія створюється автоматично перед першою зміною кожного дня, тож це стан графіка на початок дня (00:00). «Повернути» — графік стане таким, як був тоді; повернення можна скасувати кнопкою «Скасувати» у повідомленні або ↶.</div>`}
/* повернення копії замінює весь графік — підтверджуємо словом, як і доступ редактора */
function bkConf(d){return`<div class="warnbox"><b>Замінити поточний графік станом на 00:00 ${fdl(d)}?</b><div style="margin:4px 0 8px">Зміни, внесені пізніше, зникнуть — в усіх редакторів і глядачів. Щоб підтвердити, напишіть <b>ПІДТВЕРДИТИ</b> великими літерами.</div>
 <input type="text" id="bk_w" placeholder="Напишіть: ПІДТВЕРДИТИ" value="${esc(BKW)}" oninput="BKW=this.value;$('bk_b').disabled=BKW.trim()!=='ПІДТВЕРДИТИ'" autocomplete="off" style="width:100%">
 <button class="pri" id="bk_b" style="margin-top:8px" onclick="restoreDay('${d}')"${BKW.trim()==='ПІДТВЕРДИТИ'?'':' disabled'}>Повернути цю копію</button></div>`}
function bkAsk(d){BKD=BKD===d?'':d;BKW='';R();const e=$('bk_w');if(e){e.scrollIntoView({block:'center'});e.focus()}}
function restoreDay(d){const r=bkRows().find(x=>x.d===d);if(!canEdit()||!r||!r.b||BKD!==d)return;if(BKW.trim()!=='ПІДТВЕРДИТИ')return toast('Напишіть слово ПІДТВЕРДИТИ великими літерами');
 BKD='';BKW='';
 let o;try{o=JSON.parse(r.b.j)}catch(e){return toast('Ця копія пошкоджена')}
 snap();S=migrate(o);CEMPTY=false;save();closeSh();R();toast('Повернуто стан на 00:00 '+fdl(d),{l:'Скасувати',f:doUndo})}
/* ---------- попередні стани ---------- */
const HMAX=40,HLOC=LS+'_hist';let LASTJ='',LASTB=0,LASTBJ='';
const sumJ=j=>{try{const x=JSON.parse(j);return{n:(x.people||[]).filter(p=>!p.gone).length,d:Object.keys(x.days||{}).length}}catch(e){return{n:0,d:0}}};
const histLocal=()=>{try{return JSON.parse(localStorage.getItem(HLOC))||[]}catch(e){return[]}};
function backup(j,r,force){if(!j||(!force&&j===LASTBJ))return;LASTBJ=j;LASTB=Date.now();const o={t:Date.now(),r:r||'',j,...sumJ(j)};
 if(MODE==='local'){const L=histLocal();L.unshift(o);try{localStorage.setItem(HLOC,JSON.stringify(L.slice(0,20)))}catch(e){}}
}
const ftime=t=>{const d=new Date(t);return pad(d.getDate())+'.'+pad(d.getMonth()+1)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
/* ---------- історія змін (лише для редакторів) ----------
   Кожна дія пишеться в журнал audit: h — код дії, l — що зроблено, dt — подробиці, w — хто. Скасування пише u:h, повернення — r:h.
   Читати audit правила бази дозволяють лише редакторам; глядачам сайт його не завантажує й розділу не показує */
let HIS=null,HISE='',HIST0=0,HISB=false,HISN=200,HISM=false;
const histOn=()=>!!SH&&SH.t==='set'&&SETT==='hist'&&canEdit();
/* подробиці дії рядками «було → стало». Причин відсутності й приміток тут немає навмисно: журнал не можна стерти,
   а в причинах бувають дані про здоров'я — пишемо лише, що причину змінено */
const HDMAX=400;
function histDt(oj,nj){let a,b;try{a=JSON.parse(oj);b=JSON.parse(nj)}catch(e){return[]}
 const L=[],J=v=>JSON.stringify(v==null?null:v),no='—',by=z=>Object.fromEntries((z||[]).map(v=>[v.id,v])),dd=d=>d?fd(d)+(d.slice(0,4)===today().slice(0,4)?'':'.'+d.slice(0,4)):'',prd=o=>o.a||o.from?((x,y)=>x===y?dd(x):`${dd(x)}${y?'–'+dd(y):' і далі'}`)(o.a||o.from,o.b||o.to):'до '+dd(o.b||o.to);
 const pa=by(a.people),pb=by(b.people),ta=by(a.types),tb=by(b.types),N=i=>i?((pb[i]||pa[i]||{}).name||'?'):no;
 const mv=(x,y)=>x&&y?`${N(x)} → ${N(y)}`:y?`поставлено ${N(y)}`:`знято ${N(x)}`;
 const tN=k=>{const pf=/~p$/.test(k),T=tb[k.replace('~p','')]||ta[k.replace('~p','')];return T?(pf?pfS(T):T.short):'інший наряд'},ids=(x,y)=>[...new Set([...Object.keys(x),...Object.keys(y)])];
 const lst=(pre,x,y,f)=>{const X=(x||[]).map(f),Y=(y||[]).map(f);Y.filter(v=>!X.includes(v)).forEach(v=>L.push(`${pre}: додано ${v}`));X.filter(v=>!Y.includes(v)).forEach(v=>L.push(`${pre}: прибрано ${v}`))};
 /* налаштування */
 const A0=a.set||{},B0=b.set||{};if(A0.max!==B0.max)L.push(`Ліміт на місяць: ${A0.max} → ${B0.max}`);
 if((A0.vd||0)!==(B0.vd||0)){const v=n=>n?n+' '+pl(n,'день','дні','днів'):'усі дні';L.push(`Глядачі бачать наперед: ${v(A0.vd)} → ${v(B0.vd)}`)}
 lst('Вихідний',A0.hol,B0.hol,h=>dd(h.d)+(h.n?' ('+h.n+')':''));lst('Робочий день',A0.wrk,B0.wrk,dd);lst('Період без нарядів',A0.brk,B0.brk,r=>prd(r)+(r.n?' ('+r.n+')':''));lst('Початок семестру',A0.sem,B0.sem,dd);
 lst('Група не заступає',A0.goff,B0.goff,g=>`${g.g||'без групи'}${g.t?', '+tN(g.t):', усі наряди'}${g.a||g.b?', '+prd(g):''}`);
 lst('Постійний склад ЧФ',A0.cfp,B0.cfp,z=>N(z.a)+' + '+N(z.b));
 /* люди */
 for(const id of ids(pa,pb)){const x=pa[id],y=pb[id];if(!x){L.push(`Додано: ${y.name}${y.g?', група '+y.g:''}`);continue}if(!y){L.push(`Видалено: ${x.name}`);continue}if(J(x)===J(y))continue;
  const n=y.name,q0=L.length;if(x.name!==y.name)L.push(`${n}: прізвище ${x.name} → ${y.name}`);if(!!x.gone!==!!y.gone)L.push(`${n}: ${y.gone?'вибув зі списку':'повернувся до списку'}`);
  if(x.g!==y.g)L.push(`${n}: група ${x.g||no} → ${y.g||no}`);if(x.r!==y.r)L.push(`${n}: звання ${RS[x.r]||x.r} → ${RS[y.r]||y.r}`);if(x.k!==y.k)L.push(`${n}: стать змінено`);
  lst(n+', допуск',x.t,y.t,tN);const of=o=>prd(o),q1=L.length;lst(n+', не може',x.off,y.off,of);
  if(!!x.hold!==!!y.hold)L.push(`${n}: ${y.hold?'не заступає безстроково з '+dd(y.hold.from):'знову може заступати'}`);else if(x.hold&&x.hold.from!==y.hold.from)L.push(`${n}: не заступає безстроково, з ${dd(x.hold.from)} → з ${dd(y.hold.from)}`);
  else if(L.length===q1&&(J(x.off)!==J(y.off)||J(x.hold)!==J(y.hold)))L.push(`${n}: змінено причину відсутності`);if(L.length===q0)L.push(`${n}: змінено інші дані`)}
 lst('Конфлікт інтересів',a.conf,b.conf,c=>N(c.a)+' і '+N(c.b));
 /* види нарядів */
 const wd=w=>(w||[]).length===7?'щодня':(w||[]).length?[1,2,3,4,5,6,0].filter(i=>w.includes(i)).map(i=>WD[i]).join(', '):'лише вручну позначені дні';
 for(const id of ids(ta,tb)){const x=ta[id],y=tb[id];if(!x){L.push(`Новий вид наряду: ${y.name} (${y.short})`);continue}if(!y){L.push(`Видалено вид наряду: ${x.name}`);continue}const X={...x,o:0},Y={...y,o:0};if(J(X)===J(Y))continue;const q=L.length,n=y.short;
  if(x.name!==y.name)L.push(`${n}: назва ${x.name} → ${y.name}`);if(x.short!==y.short)L.push(`${n}: скорочення ${x.short} → ${y.short}`);if(x.slots!==y.slots)L.push(`${n}: людей ${x.slots} → ${y.slots}`);if(J(x.wd)!==J(y.wd))L.push(`${n}: дні ${wd(x.wd)} → ${wd(y.wd)}`);
  if((x.sex||'')!==(y.sex||''))L.push(`${n}: хто може — ${SEXL[x.sex||'']} → ${SEXL[y.sex||'']}`);if((x.comp||'')!==(y.comp||''))L.push(`${n}: склад ${compLabel(x.comp)} → ${compLabel(y.comp)}`);if(L.length===q)L.push(`${n}: змінено інші налаштування`)}
 /* графік */
 const D=a.days||{},E=b.days||{};
 for(const d of ids(D,E).sort()){if(J(D[d])===J(E[d]))continue;const x=D[d]||{},y=E[d]||{},xs=x.s||{},ys=y.s||{},p=dd(d),q=L.length;
  for(const t of ids(xs,ys)){const T=tb[t]||ta[t],u=xs[t]||{},v=ys[t]||{},P=u.ids||[],Q=v.ids||[],sl={ids:Array(Math.max(P.length,Q.length)).fill('')},q2=L.length;
   sl.ids.forEach((_,j)=>{const m=T?slLbl(T,sl,j):'наряд';if((P[j]||'')!==(Q[j]||''))L.push(`${p} ${m}: ${mv(P[j],Q[j])}`);else if(Q[j]&&!!(u.pin||[])[j]!==!!(v.pin||[])[j])L.push(`${p} ${m}: ${N(Q[j])} — ${v.pin[j]?'закріплено вручну 📌':'знято 📌'}`)});
   if(L.length===q2&&u.on!==v.on)L.push(`${p}: ${T?T.short:'наряд'} ${v.on===true||(v.on===undefined&&u.on===false)?'додано в цей день':'прибрано з цього дня'}`)}
  const xe=x.ex||[],ye=y.ex||[];for(let i=0;i<Math.max(xe.length,ye.length);i++){const u=xe[i]||{},v=ye[i]||{},P=u.ids||[],Q=v.ids||[];for(let j=0;j<Math.max(P.length,Q.length);j++)if((P[j]||'')!==(Q[j]||''))L.push(`${p} ${v.n||u.n||'наряд'}: ${mv(P[j],Q[j])}`)}
  if(!!x.ap!==!!y.ap)L.push(`${p}: ${y.ap?'затверджено':'знято затвердження'}`);if(J(x.ok)!==J(y.ok)&&(y.ok||[]).length>(x.ok||[]).length)L.push(`${p}: дозволено зауваження`);if(L.length===q)L.push(`${p}: змінено інші дані дня`)}
 return L.length>HDMAX?[...L.slice(0,HDMAX),`і ще ${L.length-HDMAX}`]:L}
/* які дії розгорнуто */
const HISO=new Set();function histTg(h){HISO.has(h)?HISO.delete(h):HISO.add(h);R()}
/* подробиці: рядки графіка збираємо по днях */
function histDet(L){let g='',h='';L.forEach(x=>{const m=/^(\d\d\.\d\d(?:\.\d{4})?):? (.*)$/.exec(x);if(m){if(m[1]!==g){g=m[1];h+=`<div class="hdd">${g}</div>`}h+=`<div class="hdl">${esc(m[2])}</div>`}else{g='';h+=`<div class="hdl">${esc(x)}</div>`}});return h||'<div class="hdl">Подробиць для цього запису немає.</div>'}
async function histLoad(){if(!canEdit()||HISB||MODE!=='cloud'||!window.CLOUD||!window.CLOUD.auditList)return;HISB=true;HIST0=Date.now();
 try{HIS=await window.CLOUD.auditList(HISN);HISE=''}catch(e){console.error(e);HISE='Не вдалося завантажити історію: '+(e.code||e.message);HIS=HIS||[]}
 HISB=false;if(histOn())safeR()}
/* записи журналу → дії: без скасованих, частини однієї дії разом, найновіші першими */
function histRows(L){const M=new Map(),off={};
 [...L].sort((x,y)=>x.t-y.t).forEach(e=>{if(e.u)off[e.u]=1;else if(e.r)delete off[e.r];else if(e.h&&e.l){const o=M.get(e.h);if(o){o.t=e.t;o.dt=[...o.dt,...(e.dt||[])]}else M.set(e.h,{h:e.h,l:e.l,t:e.t,by:e.by||'',w:e.w||'',dt:[...(e.dt||[])]})}});
 return[...M.values()].filter(e=>!off[e.h]).sort((x,y)=>y.t-x.t)}
function histUndo(h){const e=UST.find(x=>x.h===h);if(!e||!canEdit())return;undoE(e)}
function histOpen(){HIST0=0;openSh({t:'set',tab:'hist'})}
function histSec(){if(!canEdit())return'';const cl=MODE==='cloud';if(cl&&Date.now()-HIST0>20000&&!HISB)setTimeout(histLoad,0);
 let h=`<div class="hint">Хто, коли і що змінив. Натисніть на запис, щоб побачити, що саме було і що стало. Скасовані дії тут не показуються. Історію бачать лише редактори.</div>`;
 if(cl&&HIS==null)return h+'<div class="hint">Завантаження…</div>';if(HISE)h+=`<div class="warnbox">${esc(HISE)}</div>`;
 const me=String((cl&&window.CLOUD.email&&window.CLOUD.email())||'').toLowerCase(),all=cl?histRows(HIS):UST.map(e=>({h:e.h,l:e.l,t:e.t,by:'',w:'',dt:histDt(e.j,e.n)})).reverse(),L=HISM?all.filter(e=>e.by.toLowerCase()===me):all;
 if(cl)h+=`<div class="seg"><button class="${HISM?'':'on'}" onclick="HISM=false;R()">Усі редактори</button><button class="${HISM?'on':''}" onclick="HISM=true;R()">Лише мої</button></div>`;
 if(!L.length)h+='<div class="hint">Змін поки немає. Історія ведеться з моменту появи цього розділу.</div>';
 let g='';const T=today(),ds=t=>{const z=new Date(t);return z.getFullYear()+'-'+pad(z.getMonth()+1)+'-'+pad(z.getDate())},mine=new Set(UST.map(e=>e.h));
 L.forEach(e=>{const d=ds(e.t);if(d!==g){g=d;h+=`<div class="st" style="margin-top:12px">${d===T?'Сьогодні':d===addD(T,-1)?'Вчора':fdl(d)+(d.slice(0,4)===T.slice(0,4)?'':' '+d.slice(0,4))}</div>`}
  const op=HISO.has(e.h);h+=`<div class="cf hrow"><button class="hbtn" onclick="histTg('${ejs(e.h)}')" aria-expanded="${op}"><b>${esc(e.l)}</b><span class="mu">${ftime(e.t).slice(6)}${cl?' · '+esc(e.w||e.by)+(e.by.toLowerCase()===me?' (ви)':''):''}</span><span class="hmo">${op?'Сховати ▾':'Що змінено'+(e.dt.length?' · '+e.dt.length:'')+' ▸'}</span></button>${mine.has(e.h)?`<button class="sec sm" onclick="histUndo('${ejs(e.h)}')">Скасувати</button>`:''}${op?`<div class="hdet">${histDet(e.dt)}</div>`:''}</div>`});
 if(cl&&HIS.length>=HISN&&HISN<1000)h+=`<button class="sec wide" style="margin-top:8px" onclick="HISN+=300;histLoad()">Показати давніші</button>`;
 return h+'<div class="hint">«Скасувати» є біля ваших дій, доки сторінку не оновлено. Щоб повернути давніший стан, скористайтеся розділом «Резервні копії».</div>'}
/* «Скасувати» у повідомленні: скасовує лише ту дію, після якої зʼявилось повідомлення.
   Якщо після неї вже були інші зміни — нічого не чіпає (раніше повертався застарілий стан і губились правки). */
function doUndo(){if(!UNDO)return;const ok=UST.length===UNDON+1;UNDO=null;UNDON=-1;if(!ok)return toast('Після цього вже були інші зміни — скористайтеся кнопкою ↶ Назад угорі');undoS()}
const ICU=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,ICR=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>`;
function toast(msg,act,ic){const el=$('toast');TA=act?act.f:null;
 el.innerHTML=`${ic?`<span class="tic">${ic}</span>`:''}<span>${esc(msg)}</span>${act?`<button onclick="const f=TA;hideToast();f&&f()">${esc(act.l)}</button>`:''}`;
 el.classList.add('show');clearTimeout(TT);TT=setTimeout(hideToast,act?8000:3800)}
function hideToast(){$('toast').classList.remove('show');TA=null}
/* підтвердження словом ПІДТВЕРДИТИ для важливих дій: WK — яка дія відкрита, WW — що вписано */
let WK='',WW='';
const wOk=()=>WW.trim()==='ПІДТВЕРДИТИ';
function wAsk(k){WK=WK===k?'':k;WW='';R();const e=$('w_i');if(e){e.scrollIntoView({block:'center'});e.focus()}}
const wBox=(title,txt,btn,act)=>`<div class="warnbox"><b>${title}</b><div style="margin:4px 0 8px">${txt} Щоб підтвердити, напишіть <b>ПІДТВЕРДИТИ</b> великими літерами.</div>
 <input type="text" id="w_i" placeholder="Напишіть: ПІДТВЕРДИТИ" value="${esc(WW)}" oninput="WW=this.value;$('w_b').disabled=!wOk()" autocomplete="off" style="width:100%">
 <button class="pri" id="w_b" style="margin-top:8px" onclick="${act}"${wOk()?'':' disabled'}>${btn}</button></div>`;
/* чи можна виконувати дію k; після перевірки поле закривається */
function wDone(k){if(WK!==k||!wOk()){toast('Напишіть слово ПІДТВЕРДИТИ великими літерами');return false}WK=WW='';return true}
function ask(k){if(CF===k){CF='';return true}CF=k;R();return false}
function T_(t,dx,quiet){const ch=tab!==t&&!quiet;tab=t;CF='';closeSh();R();scrollTo(0,0);if(t==='g')scrollToday();if(ch)fxIn(dx||0,dx?0:14)}
let skipPop=false;
function openSh(o){const was=!!SH;WK=WW='';if(o&&o.t==='set'&&!(SH&&SH.t==='set'))SETT=o.tab||(ACC.some(x=>x.status==='pending')?'acc':supN()?'sup':'');if(o&&o.t==='types'&&!(SH&&SH.t==='types'))TOPEN.clear();SH=o;CF='';XO=0;SHF=true;if(!was)history.pushState({sh:1},'');R()}
function closeSh(){if(!SH)return;SH=null;CF='';if(history.state&&history.state.sh){skipPop=true;history.back()}R()}
addEventListener('popstate',()=>{pkClose();if(skipPop){skipPop=false;return}if(SH){SH=null;CF='';R()}});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSh()});
addEventListener('online',()=>R());addEventListener('offline',()=>R());
const openDay=d=>{if(isDate(d)&&canEdit())openSh({t:'d',d})};
function mv(s){let[y,m]=MONTH.split('-').map(Number);m+=s;if(m<1){m=12;y--}if(m>12){m=1;y++}CF='';setMonth(y+'-'+pad(m));fxIn(s*28,0)}
/* графік нового місяця — з початку; у статистиці й людях лишаємося на тому ж рядку, лише міняються дані */
function setMonth(M){MONTH=M;if(tab==='g'){R();scrollTo(0,0);return}
 const el=()=>document.querySelector('.sgt,.stgrid,#pgr'),e0=el(),y0=scrollY,t0=e0&&y0>0?e0.getBoundingClientRect().top:null;R();const e=el();if(t0!==null&&e)scrollTo(0,Math.max(0,e.getBoundingClientRect().top+scrollY-t0))}
function goToday(){if(tab!=='g')return setMonth(curMonth());MONTH=curMonth();R();scrollToday()}
/* кнопка «Сьогодні»: видно, коли сьогоднішній день не на екрані */
function tdBtn(){const b=$('tdbtn');if(!b)return;if(tab!=='g'||SH||CST!=='ready'){b.hidden=true;return}const e=$('d_'+today());
 const up=t=>{b.textContent=(t?'↑':'↓')+' Сьогодні'};if(!e||!e.getBoundingClientRect){b.hidden=!!e;up(MONTH>curMonth());return}const r=e.getBoundingClientRect();b.hidden=r.bottom>60&&r.top<innerHeight-80;up(r.bottom<=60)}
addEventListener('scroll',()=>{clearTimeout(tdBtn.t);tdBtn.t=setTimeout(tdBtn,80)},{passive:true});
function scrollToday(){setTimeout(()=>{const e=$('d_'+today());if(e)e.scrollIntoView({block:'center'})},30)}

function R(){
 const r=document.documentElement;const arn=skinOf(SKIN)==='arena';if(THEME==='auto'&&!arn)r.removeAttribute('data-theme');else r.dataset.theme=arn?'dark':THEME;skinApply();
 const ready=CST==='ready',ed=ROLE==='ed';
 if(tab==='s'){tab='t';STM='sum'}if((ready&&!ed&&!['g','t'].includes(tab))||!['g','p','t'].includes(tab))tab='g';
 const rc=$('role');navU();
 rc.textContent=MODE==='cloud'&&ready&&!navigator.onLine?'офлайн':'';
 rc.className='rolec'+(navigator.onLine?'':' off');
 document.querySelector('.tabs').hidden=!ready;
 $('t_p').hidden=!ed;$('t_t').hidden=false;
 const app=$('app');
 app.className=(ed?'':'ro')+(ready&&tab==='t'?' stpg':'');
 app.innerHTML=!ready?Boot():CEMPTY&&MODE==='cloud'?Empty():tab==='g'?G():tab==='p'?Pp():tab==='t'?St():Ss();
 ['g','p','t'].forEach(k=>$('t_'+k).classList.toggle('on',tab===k));
 const sh=$('sh');
 if(SH){const old=$('sb'),st=old&&!SHF?old.scrollTop:0;
  const f={d:()=>sheetDay(SH.d),p:()=>sheetP(SH.id),set:sheetSet,gm:sheetGM,types:sheetTypes,conf:sheetConf,bk:sheetBk,imp:sheetImp,an:sheetAn}[SH.t];
  const body=f?f():null;
  if(body==null){SH=null;return R()}
  sh.innerHTML=`<div class="ov" onclick="closeSh()"></div><div class="sh${SHF?' in':''}" role="dialog" aria-modal="true"><div class="sb" id="sb">${body}</div></div>`;
  sh.hidden=false;$('sb').scrollTop=st;SHF=false;document.body.classList.add('lock')}
 else{sh.hidden=true;sh.innerHTML='';document.body.classList.remove('lock')}
 document.body.classList.toggle('wide',tab==='t');setTimeout(tdBtn,40);
}
const xBtn=`<button class="ib sec" onclick="closeSh()" aria-label="Закрити">✕</button>`;
function monthNav(){const[y,m]=MONTH.split('-').map(Number);
 return `<div class="mnav"><button class="ib sec" onclick="mv(-1)" aria-label="Попередній місяць">‹</button><b>${MN[m-1]} ${y}</b><button class="ib sec" onclick="mv(1)" aria-label="Наступний місяць">›</button></div>`
 +(MONTH!==curMonth()?`<div style="text-align:center"><button class="sec sm" onclick="goToday()">↩ До поточного місяця</button></div>`:'')}

/* ---------- вхід / завантаження ---------- */
function Boot(){
 if(CST==='wait'&&CWAIT==='new')return regHtml();
 if(CST==='wait')return `<div class="card empty"><b>${CWAIT==='denied'?'Доступ не надано':'Заявку надіслано'}</b><div class="hint">${CWAIT==='denied'?'Адміністратор не підтвердив доступ для цього акаунта.':'Ваша заявка розглядається. Коли адміністратор її підтвердить, графік відкриється тут автоматично.'}<br><b>${esc((window.CLOUD&&window.CLOUD.email&&window.CLOUD.email())||'')}</b></div><button class="wide out" onclick="logout()" style="margin-top:10px">Вийти</button></div>`;
 if(CST==='login')return `<div class="card login"><b style="font-size:20px">Вхід</b><div class="hint">Увійдіть через свій акаунт Google. Редакторам одразу відкриється редагування. Решта заповнює коротку заявку й бачить графік після підтвердження адміністратором.</div>
  <button class="pri wide" id="lgg" onclick="loginG()">Увійти через Google</button><div class="hint" id="lge"></div></div>`;
 if(CST==='error')return `<div class="card empty"><b>Не вдалося підключитися</b><div class="hint">${esc(CERR)}</div><button class="pri" onclick="location.reload()" style="margin-top:10px">Спробувати ще раз</button>${ROLE?`<button class="wide out" onclick="logout()">Вийти</button>`:''}</div>`;
 return `<div class="card empty"><b>Завантаження…</b><div class="hint">Підключення до спільної бази</div></div>`}
async function login(){const c=$('code').value.trim(),e=$('lge'),b=$('lgb');if(!c){$('code').focus();return}
 if(!window.CLOUD){e.textContent='Модуль бази ще завантажується, спробуйте за мить.';return}
 b.disabled=true;e.textContent='Перевірка…';
 try{const r=await window.CLOUD.login(c);if(!r){e.textContent='Невірний код';b.disabled=false;$('code').select()}}
 catch(err){b.disabled=false;const k=err.code||'';e.textContent=k==='auth/network-request-failed'?'Немає інтернету':k==='auth/too-many-requests'?'Забагато спроб. Зачекайте кілька хвилин.':k==='auth/unauthorized-domain'?'Цей сайт не додано в Authorized domains у Firebase':'Помилка: '+(k||err.message)}}
async function loginG(){const e=$('lge'),b=$('lgg');if(!window.CLOUD){e.textContent='Модуль бази ще завантажується, спробуйте за мить.';return}
 b.disabled=true;e.textContent='';
 try{await window.CLOUD.loginGoogle();b.disabled=false}
 catch(err){b.disabled=false;const k=err.code||'';e.textContent=k==='app/not-editor'?'Цей акаунт Google не додано до редакторів.':k==='auth/operation-not-allowed'?'Вхід через Google ще не ввімкнено у Firebase.':k==='auth/unauthorized-domain'?'Цей сайт не додано в Authorized domains у Firebase':k==='auth/network-request-failed'?'Немає інтернету':'Помилка: '+(k||err.message)}}
async function logout(force){closeSh();if(!window.CLOUD)return;
 try{if(await window.CLOUD.logout(force)==='pending')return toast('Є зміни, ще не надіслані в базу (немає інтернету?). Якщо вийти зараз, вони зникнуть.',{l:'Вийти все одно',f:()=>logout(true)})}
 catch(e){console.error(e);return toast('Не вдалося вийти: '+(e.code||e.message))}
 try{localStorage.removeItem(LS_ME);localStorage.removeItem(LS_SUP)}catch(e){}}
function Empty(){
 if(ROLE!=='ed')return `<div class="card empty"><b>Графік ще не заповнено</b><div class="hint">Адміністратор ще не вніс дані. Зазирніть пізніше.</div></div>`;
 const L=loadLocal(),n=L.people.length;
 return `<div class="card empty"><b>Спільна база порожня</b><div class="hint">${n?`На цьому пристрої є дані: ${n} ${pl(n,'людина','людини','людей')}, ${Object.keys(L.days).length} днів графіка. Їх можна перенести в спільну базу — тоді всі побачать те саме.`:'Почніть з додавання людей.'}</div>
 ${n?`<button class="pri" onclick="toCloud(1)" style="margin-top:10px">Перенести дані з цього пристрою</button>`:''}<button class="${n?'sec wide':'pri'}" onclick="toCloud(0)" style="margin-top:8px">Почати з нуля</button>
 <button class="sec wide" onclick="$('imf0').click()">⬆ Завантажити з файлу резервної копії</button><input type="file" id="imf0" accept=".json,application/json" hidden onchange="imp(this)"></div>`}
function toCloud(withLocal){S=withLocal?loadLocal():migrate(null);CEMPTY=false;PREV={};save();tab=withLocal?'g':'p';R();toast(withLocal?'Дані перенесено в спільну базу ✓':'Готово — додайте людей')}

/* ---------- вкладка «Графік» ---------- */
function chip(id,pin,showPin,hl,d){if(!id)return '<span class="ch em">—</span>';const p=PP(id),na=d&&p&&canEdit()&&d>=today()&&offOn(p,d);
 return `<span class="ch${pin&&showPin?' pn':''}${hl&&hl===id?' hl':''}${na?' na':''}"${na?` title="Недоступний${na.note?': '+esc(na.note):''}"`:''}>${na?'⛔ ':''}${esc(nm(id))}${p&&p.g?`<small class="cg">${esc(p.g)}</small>`:''}</span>`}
function dayCard(d,x,iss,T,o){o=o||{};const c=['day'];if(we(d))c.push('we');if(d===T)c.push('td');if(d<T&&!o.nodim)c.push('past');if(iss.length&&canEdit())c.push('bad');
 x=x||ND();const fut=d>=T&&canEdit(),hl=o.hl||ME;
 let b=shownTypes(d,x).map(Ty=>{const sl=x.s[Ty.id]||{ids:Array(Ty.slots).fill(''),pin:[]};
  if(isCF(Ty))return sl.ids.map((v,j)=>`<div class="ln"><span class="tg">${j?pfS(Ty):cfS(Ty)}</span>${chip(v,sl.pin[j],fut,hl,d)}</div>`).join('');
  return `<div class="ln"><span class="tg">${esc(Ty.short)}</span>${sl.ids.map((v,j)=>chip(v,sl.pin[j],fut,hl,d)).join('')}</div>`}).join('');
 x.ex.forEach(e=>b+=`<div class="ln"><span class="tg x">${esc(e.n)}</span>${e.ids.map((v,j)=>chip(v,e.pin[j],fut,hl,d)).join('')}${e.nc&&!cpN(e.n)?'<small class="mu">не рах.</small>':''}</div>`);
 if(!b){const r=brkOf(d);b=`<div class="ln mu" style="font-size:14px">${r?(r.n?esc(r.n)+' — ':'')+'без нарядів':'нарядів немає'}</div>`}
 return `<div class="${c.join(' ')}"${o.noid?'':` id="d_${d}"`}${canEdit()?` onclick="openDay('${d}')" role="button" tabindex="0"`:''}><div class="dd"><b>${o.full?fd(d):+d.slice(8)}</b><small>${WD[dow(d)]}</small>${d===T?'<em>сьогодні</em>':holOf(d)||(we(d)&&!wknd(d))?`<em class="hl" title="${esc((holOf(d)||{}).n||(holOf(d)?'Вихідний':'День перед вихідним'))}">вихідний</em>`:wrkOf(d)?'<em class="hl">робочий</em>':''}</div><div class="dc">${b}${apBy(d,x)}</div>${(()=>{const w=iss.length&&canEdit()?`<div class="wa" title="${esc(iss.join('\n'))}">⚠${iss.length>1?iss.length:''}</div>`:'',a=apIcon(d,x);return a?`<div class="sd">${w}${a}</div>`:w})()}</div>`}
function setupWarn(){const w=[],a=active();
 if(!a.length)return w;
 if(!S.types.length){w.push('Немає жодного виду наряду — натисніть «Види нарядів».');return w}
 const n=dim(MONTH),mx=S.set.max;let need=0;
 S.types.forEach(T=>{const P=a.filter(p=>can(p,T));
  if(P.length<T.slots&&!((isPV(T)||isCG(T))&&!T.wd.length))w.push(`«${T.name}»: потрібно ${T.slots} ${pl(T.slots,'людина','людини','людей')}, а допущено до нього ${P.length}. Позначте, хто може заступати, — у «Види нарядів» або в картці людини.`);
  if(T.cnt){let k=0;for(let i=1;i<=n;i++)if(sched(T,MONTH+'-'+pad(i))&&anyFor(MONTH+'-'+pad(i),T))k++;need+=k*T.slots}});
 const capAll=a.length*mx;
 if(need>capAll)w.push(`Людей замало: на місяць потрібно ${need} місць у нарядах, а ${a.length} × ${mx} = ${capAll}. Частина місць лишиться порожньою — збільште ліміт у ⚙ або додайте людей.`);
 S.types.forEach(T=>{if(!T.cnt)return;const P=a.filter(p=>can(p,T));let k=0;for(let i=1;i<=n;i++)if(sched(T,MONTH+'-'+pad(i))&&anyFor(MONTH+'-'+pad(i),T))k++;
  if(P.length&&P.length*mx<k*T.slots&&need<=capAll)w.push(`«${T.name}»: на місяць потрібно ${k*T.slots}, а ${P.length} × ${mx} = ${P.length*mx} — частина місць лишиться порожньою.`)});
 return w}
function meCard(){const p=ME&&PP(ME);
 if(!p)return'';
 const T=today(),L=Object.keys(S.days).filter(d=>d>=T&&vis(d)&&allIds(S.days[d]).includes(ME)).sort().slice(0,6);
 const lab=d=>{const x=S.days[d],s=allSlots(x).find(z=>z[2]===ME);return s?dutyLbl(s):''};
 return `<div class="card me"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(p.name)}</b>${MELOCK?'':'<button class="sec sm" onclick="setMe(\'\')">Змінити</button>'}</div>
 <div class="hint">${L.length?'Найближчі наряди: '+L.map(d=>`<b>${fd(d)}</b> ${WD[dow(d)]} (${esc(lab(d))})${apSt(S.days[d])!=='ok'?' — ще не затверджено':''}`).join(', '):'Найближчих нарядів немає.'}</div>
 <div class="seg" style="margin-top:8px"><button class="${MINE?'':'on'}" onclick="setMine(0)">Увесь графік</button><button class="${MINE?'on':''}" onclick="setMine(1)">Лише мої наряди</button></div>
</div>`}
let MINE=localStorage.getItem(LS+'_mine')==='1';function setMine(v){MINE=!!v;localStorage.setItem(LS+'_mine',v?'1':'0');R()}
/* нагадування: файл календаря з подіями на дні нарядів і нагадуванням напередодні о 18:00 */
function icsFor(pid){const T=today(),L=Object.keys(S.days).filter(d=>d>=T&&allIds(S.days[d]).includes(pid)).sort();
 const lab=d=>{const s=allSlots(S.days[d]).find(z=>z[2]===pid);return s?dutyLbl(s):'наряд'},ds=d=>d.replace(/-/g,''),st=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const ev=L.map(d=>['BEGIN:VEVENT','UID:naryad-'+pid+'-'+d+'@naryad','DTSTAMP:'+st,'DTSTART;VALUE=DATE:'+ds(d),'DTEND;VALUE=DATE:'+ds(addD(d,1)),'SUMMARY:Наряд: '+lab(d),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Завтра наряд: '+lab(d),'TRIGGER:-PT6H','END:VALARM','END:VEVENT'].join('\r\n'));
 return {n:L.length,t:['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Naryad//UA','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n')}}
function icsMe(pid){pid=pid||ME;const r=icsFor(pid);if(!r.n)return toast('Найближчих нарядів немає');
 const b=new Blob([r.t],{type:'text/calendar'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='naryady.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 toast(`Файл із ${r.n} ${pl(r.n,'нарядом','нарядами','нарядами')} збережено — відкрийте його, щоб додати в календар`)}
function setMe(v){ME=v;localStorage.setItem(LS_ME,v);R();if(!v)setTimeout(()=>{const e=$('mes');if(e){scrollTo(0,0);e.focus()}},50)}
function meItems(q){q=q.trim().toLowerCase();const L=active().filter(p=>!q||p.name.toLowerCase().includes(q)).sort(byName);
 if(!q)return `<div class="hint" style="margin:0">Почніть вводити прізвище — з'явиться список.</div>`;
 return L.length?L.slice(0,12).map(p=>`<button class="sec" style="text-align:left" onclick="setMe('${p.id}')">${esc(p.name)} <span class="mu">${esc(p.g||'')}</span></button>`).join(''):`<div class="hint" style="margin:0">Нікого не знайдено.</div>`}
/* ---------- затвердження графіка ----------
   x.ap = {t — коли, by — хто (прізвище з профілю редактора; бачать усі — рішення власника 2026-12-26), h — код складу на той момент}. Змінили склад — код інший, і день треба затвердити ще раз.
   Рахується лише склад: позначки «авто / ручн.» і порожні місця затвердження не скасовують.
   Глядачі бачать усі дні в межах «Графік наперед» (рішення власника 2026-12-26), а значок на картці дня показує, затверджено його чи ні. */
const apI=L=>(L||[]).join(',').replace(/,+$/,'');
const apH=x=>okK(JSON.stringify([Object.keys(x.s||{}).sort().map(k=>[k,apI(x.s[k].ids)]).filter(z=>z[1]),(x.ex||[]).map(e=>[e.n,apI(e.ids),!!e.nc]).filter(z=>z[1])]));
const apSt=x=>!x||!x.ap?'':x.ap.h===apH(x)?'ok':'chg';
const apHas=d=>!!S.days[d]&&allIds(S.days[d]).length>0;
const apN=n=>n+' '+pl(n,'день','дні','днів');
/* дати одним рядком: 25, 26, 28 грудня */
const apDts=L=>{const N=6,m={};L.slice(0,N).forEach(d=>(m[d.slice(0,7)]=m[d.slice(0,7)]||[]).push(d));return Object.values(m).map(a=>a.map(d=>+d.slice(8)).join(', ')+' '+fdl(a[0]).split(' ')[1]).join(', ')+(L.length>N?` і ще ${L.length-N}`:'')};
const apWho=a=>supDt(a.t)+(a.by?' · '+esc(a.by):'');
/* значок на картці дня: редактор натискає — затверджує / знімає, глядач лише бачить */
const APS={ok:['затверджено','<path d="M7.5 12.5l3 3 6-7"/>'],chg:['змінено','<path d="M12 7v6M12 16.6v.1"/>'],'':['не затверджено','']};
function apIcon(d,x){if(d<today()||!allIds(x).length)return'';const s=apSt(x),[t,p]=APS[s],i=`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/>${p}</svg><span>${t}</span>`,c='apk '+(s||'no');
 return canEdit()?`<button class="${c}" onclick="event.stopPropagation();apDay('${d}',${s==='ok'?0:1})" aria-pressed="${s==='ok'}" title="${s==='ok'?'Затверджено '+apWho(x.ap)+'. Натисніть, щоб зняти':'Натисніть, щоб затвердити'}">${i}</button>`:`<div class="${c}"${s==='ok'?` title="Затверджено ${apWho(x.ap)}"`:''}>${i}</div>`}
/* під складом дня: ким затверджено */
const apBy=(d,x)=>d>=today()&&apSt(x)==='ok'&&x.ap.by&&allIds(x).length?`<div class="apw">Затверджено: <b>${esc(x.ap.by)}</b></div>`:'';
/* глядач: рядок угорі графіка — до якої дати затверджено */
function apBanner(){if(canEdit()||MONTH<curMonth())return'';const T=today(),L=Object.keys(S.days).filter(d=>d>=T&&vis(d)&&apHas(d)).sort(),ok=L.filter(d=>apSt(S.days[d])==='ok'),ch=L.filter(d=>apSt(S.days[d])==='chg');
 let k=0;while(k<L.length&&apSt(S.days[L[k]])==='ok')k++;if(!L.length)return'';const at=ok.length?`<div class="hint" style="margin:2px 0 0">Останнє затвердження — ${supDt(Math.max(...ok.map(d=>S.days[d].ap.t)))}</div>`:'';
 if(!ok.length&&!ch.length)return`<div class="card apb"><b>Графік ще не затверджено</b><div class="hint" style="margin:2px 0 0">Наряди ще можуть змінитися.</div></div>`;
 const full=k===L.length,h=full?`✓ Графік затверджено до ${fdl(L[L.length-1])}`:k?`✓ Затверджено до ${fdl(L[k-1])}`:ok.length?'Затверджено не всі дні':'Графік змінюється';
 return`<div class="card apb${full?' on':''}"><b>${h}</b>${full?'':`<div class="hint" style="margin:2px 0 0">${ch.length?'Змінено після затвердження: '+apDts(ch)+'. ':''}Незатверджені дні ще можуть змінитися.</div>`}${at}</div>`}
function apPut(d){const x=S.days[d],by=MODE==='cloud'?String(meNm()||'').slice(0,100):'';x.ap={t:Date.now(),h:apH(x),...(by?{by}:{})}}
function apDay(d,on){if(!canEdit()||!apHas(d))return;snap();if(on)apPut(d);else delete S.days[d].ap;save();R();toast(on?`Затверджено ${fdl(d)}`:'Затвердження знято',{l:'Скасувати',f:doUndo})}
/* скільки днів наперед бачать глядачі (0 — усі) */
const visTo=()=>S.set.vd>0?addD(today(),S.set.vd-1):'';
const vis=d=>canEdit()||!S.set.vd||d<=visTo();
function setVd(v){if(!canEdit())return;snap();S.set.vd=Math.max(0,Math.min(366,v|0));save();R();toast(S.set.vd?`Глядачі бачать графік до ${fdl(visTo())}`:'Глядачі бачать увесь графік')}
function meList(){$('mel').innerHTML=meItems($('mes').value)}
function todayBox(){const T=today(),N=addD(T,1),ix=index();
 const one=(d,l)=>`<div class="tdl">${l} · ${fdl(d)}, ${WD[dow(d)]}</div>`+dayCard(d,S.days[d],S.days[d]?issues(d,S.days[d],ix):[],T,{noid:1,nodim:1});
 return `<div class="card tdb">${one(T,'Сьогодні')}${one(N,'Завтра')}</div>`}
let PASTO=false,NALL=false;
/* хто стоїть у наряді, коли недоступний (відпустка, хвороба тощо) — з сьогодні */
function naList(){const T=today(),L=[];Object.keys(S.days).filter(d=>d>=T).sort().forEach(d=>{const x=S.days[d];new Set(allIds(x)).forEach(i=>{const p=PP(i);const o=p&&offOn(p,d);if(o&&!okd(x,offTx1(p,o)))L.push({d,i,k:okK(offTx1(p,o))})})});return L}
function naFix(){const L=naList();if(!L.length)return;snap();const ds=[...new Set(L.map(z=>z.d))];L.forEach(z=>removeFrom(S.days[z.d],z.i));refillDays(ds);save();R();toast(`Замінено: ${L.length}`,{l:'Скасувати',f:doUndo})}
function G(){const M=MONTH,T=today(),ix=index(),n=dim(M),ed=canEdit();
 let h=monthNav()+apBanner()+meCard();
 if(ed){const NA=naList();if(NA.length)h+=`<div class="warnbox nab"><b>⛔ ${NA.length} ${pl(NA.length,'людина стоїть','людини стоять','людей стоять')} у наряді, коли ${NA.length>1?'недоступні':'недоступна'}</b><div style="margin:4px 0 8px">${(NALL?NA:NA.slice(0,6)).map(z=>`<div>${esc(nm(z.i))} — ${fdl(z.d)} <button class="sec sm okb" onclick="dayOk('${z.d}','${z.k}',1)">Дозволити для цього дня</button></div>`).join('')}</div>${NA.length>6?`<button class="sec sm" style="width:100%;margin-bottom:8px" onclick="NALL=!NALL;R()">${NALL?'Згорнути':'Показати ще '+(NA.length-6)}</button>`:''}<button class="pri" onclick="naFix()">Замінити ${NA.length>1?'всіх':''} автоматично</button></div>`}
 if(ed){const sd=semDue();if(sd)h+=`<div class="card"><div class="hint" style="margin:0 0 8px">Семестр триває з ${fdl(sd)} ${sd.slice(0,4)}, а дату наступного ще не вказано. Без неї підсумки й черга не почнуться заново.</div><button class="sec sm" onclick="openSh({t:'set',tab:'rul'})">Вказати дату нового семестру</button></div>`}
 if(!active().length)return h+(ed?`<div class="card empty"><b>Почнімо!</b><div class="hint">Спершу додайте людей і позначте, в які наряди вони можуть заступати. Потім поверніться сюди й натисніть «Скласти графік».</div><button class="pri" onclick="openSh({t:'set',tab:'ppl'})" style="margin-top:10px">Додати людей</button></div>`:`<div class="card empty"><div class="hint">Графік ще не заповнено.</div></div>`);
 const gd=genDays(M),gen0=gd.some(d=>S.days[d]&&allIds(S.days[d]).length)||monthDaysFrom(M).some(d=>S.days[d]&&allIds(S.days[d]).length);
 let full=0,prob=0,emp=0,hid=0,np=0,nb=0;const mine=MINE&&!!ME;const WL=[];const cards=[];const fold=M===curMonth()&&!PASTO;
 for(let k=1;k<=n;k++){const d=M+'-'+pad(k),x=S.days[d],iss=x?issues(d,x,ix):[];
  const e=emptyCount(d,x||ND()),pe=ed?pastEmpty(d,x):0;if(brkOf(d)&&!e&&!(x&&allIds(x).length))nb++;else if(!e&&(activeTypes(d,x||ND()).length||brkOf(d)))full++;
  if(pe){iss.push(emptyTx(pe))}else if(d>=T&&gen0&&x&&allIds(x).length)emp+=emptyReal(d,x);
  if(iss.length){prob++;WL.push([d,iss])}
  if(!vis(d)){hid++;continue}
  if(mine&&!(x&&allIds(x).includes(ME)))continue;
  if(fold&&d<T){np++;continue}
  cards.push(dayCard(d,x,iss,T))}
 const shown=cards.length;if(np)cards.unshift(`<button class="pastb" onclick="PASTO=true;R();scrollToday()">▸ Минулі дні (${np}) — показати</button>`);
 else if(PASTO&&M===curMonth()&&T.slice(8)!=='01')cards.unshift(`<button class="pastb" onclick="PASTO=false;R();scrollToday()">▾ Сховати минулі дні</button>`);
 if(hid)cards.push(`<div class="card empty"><div class="hint" style="margin:0">Графік ${visTo()<M+'-01'?'на цей місяць':'далі'} ще не опубліковано${visTo()>=M+'-01'?` — видно до ${fdl(visTo())}`:''}.</div></div>`);
 if(mine&&!shown)cards.push(`<div class="card empty"><div class="hint">${M<curMonth()?'Цього місяця у вас нарядів не було.':M===curMonth()?'До кінця місяця у вас нарядів немає.':'Цього місяця у вас нарядів немає.'}</div></div>`);
 if(ed){const canGen=gd.length>0,sw=setupWarn();
  h+=`<div class="card"><div class="sumr"><div><div class="big">${full}<small> / ${n-nb}</small></div><div class="hint" style="margin:2px 0 0">днів повністю заповнено${nb?` · ще ${nb} ${pl(nb,'день','дні','днів')} без нарядів`:''}</div></div>${prob?`<div class="pill w">⚠ ${prob} ${pl(prob,'день','дні','днів')} із зауваженнями</div>`:full?'<div class="pill o">✓ без зауважень</div>':''}</div>`
  +(sw.length?`<div class="warnbox">${sw.map(esc).join('<br>')}</div>`:'')
  +(()=>{const F=fixable(M);return F.length?`<button class="sec wide" onclick="fixBtn('${F.join(',')}')">🔧 Прибрати зауваження · ${F.length} ${pl(F.length,'день','дні','днів')} з сьогодні</button>`:''})()
  +warnDays(WL)
  +(emp?`<div class="hint">Попереду ще ${emp} ${pl(emp,'вільне місце','вільні місця','вільних місць')} (позначено «—»).</div>`:'')
  +(canGen?regBox():`<div class="hint">Місяць уже минув. Щоб змінити або внести наряд, натисніть на потрібний день.</div>`)
  +`</div>`
  +`<div class="card">${gsBox()}</div>`
  +`<div class="hint">Натисніть на день, щоб змінити склад або додати наряд (ЧП тощо).</div>`}
 return h+cards.join('')}

/* --- вікно дня --- */
function optsFor(d,x,st,key,i,cands,v,T){const dn=dnum(d),w=dwe(d),max=S.set.max,cm=confMap();
 const others=new Set();allSlots(x).forEach(([k,ii,id])=>{if(id&&!(k===key&&ii===i))others.add(id)});
 let gref=null;if(T&&T.same){const sl=x.s[T.id],o=sl?sl.ids.filter((id,j)=>id&&j!==i).map(PP).filter(Boolean):[];if(o.length)gref=grp(o[0])}
 const ok=[],meh=[],no=[],rest=[],cs=new Set(cands.map(p=>p.id));
 const offTxt=o=>o.hold?'не заступає безстроково'+(o.note?' ('+o.note+')':''):(o.note||'відсутній')+' '+(o.from===o.to?fd(o.from):(o.from?fd(o.from)+'–':'до ')+fd(o.to));
 cands.forEach(p=>{if(p.id===v)return;const a=st[p.id],why=[];
  if(others.has(p.id)){no.push([p,'вже стоїть у цей день',1]);return}
  const o=offOn(p,d);if(o){no.push([p,offTxt(o)]);return}
  if(gap(a,dn)===1){no.push([p,'наряд напередодні або наступного дня']);return}
  const cf=cm[p.id]&&[...cm[p.id]].filter(id=>others.has(id));if(cf&&cf.length)why.push('конфлікт з '+cf.map(nm).join(', '));
  if(a.mo>=max&&a.mo>=limOf(p,st,d))why.push('ліміт на місяць');
  if(!isCF1(T)&&cfRes(p,d,x))why.push('день ЧФ — має допуск до ЧФ/ПЧФ');
  if(isCF1(T)&&cpAll().length){const s=x.s[T.id],k=1-i;if(s&&s.pin[k]&&s.ids[k]&&!cpOk(i?s.ids[k]:p.id,i?p.id:s.ids[k]))why.push('не в складі з '+nm(s.ids[k]))}
  if(gref!=null&&grp(p)!==gref)why.push('інший рівень');
  (why.length?meh:ok).push([p,why.join(', '),cost(a,w,dn)])});
 /* інші курсанти — без допуску до цього наряду: можна поставити вручну */
 active().forEach(p=>{if(cs.has(p.id)||p.id===v)return;const a=st[p.id],why=[];
  if(others.has(p.id)){rest.push([p,'вже стоїть у цей день',9e9,1]);return}
  const o=offOn(p,d);if(o)why.push(offTxt(o));if(gap(a,dn)===1)why.push('наряд поруч');
  rest.push([p,why.join(', '),cost(a,w,dn)+(why.length?1e6:0)])});
 ok.sort((a,b)=>a[2]-b[2]);meh.sort((a,b)=>a[2]-b[2]);rest.sort((a,b)=>a[2]-b[2]);
 const cpw=p=>{if(!isCF1(T))return'';const L=cpAll().filter(z=>(i?z.b:z.a)===p.id).map(z=>nm(i?z.a:z.b));return L.length?' · разом із '+esc(L.join(' або ')):''};
 const lab=(p,why)=>`${esc(p.name)}${cpw(p)} · ${RS[p.r]} · ${st[p.id].mo} за міс.${why?' — '+esc(why):''}`;
 let h='<option value="">— не призначено —</option>';
 if(v){const p=PP(v);h+=`<option value="${v}" selected>${p?lab(p,''):'?'}</option>`}
 if(ok.length)h+=`<optgroup label="Рекомендовані (першим — чия черга)">${ok.map(([p])=>`<option value="${p.id}">${lab(p,'')}</option>`).join('')}</optgroup>`;
 if(meh.length)h+=`<optgroup label="Небажано">${meh.map(([p,w])=>`<option value="${p.id}">${lab(p,w)}</option>`).join('')}</optgroup>`;
 if(no.length)h+=`<optgroup label="Недоступні">${no.map(([p,w,dis])=>`<option value="${p.id}"${dis?' disabled':''}>${lab(p,w)}</option>`).join('')}</optgroup>`;
 if(rest.length)h+=`<optgroup label="Інші курсанти (без допуску до цього наряду)">${rest.map(([p,w,c,dis])=>`<option value="${p.id}"${dis?' disabled':''}>${lab(p,w)}</option>`).join('')}</optgroup>`;
 return h}
function slotRow(d,x,st,key,i,l,v,pin,past,cands,T){
 const sid='so_'+key.replace(/[^a-z0-9]/gi,'_')+'_'+i;
 return `<div class="slot"><span class="lb">${esc(l)}</span><span class="slw" onclick="pkOpen(event,'${sid}','${ejs(l)}')"><select id="${sid}" class="slsel" onchange="setSlot('${d}','${key}',${i},this.value)" onkeydown="if(event.key==='Enter'||event.key===' ')pkOpen(event,'${sid}','${ejs(l)}')" aria-label="${esc(l)}">${optsFor(d,x,st,key,i,cands,v,T)}</select></span>${v&&!past?`<button class="pinb${pin?' on':''}" onclick="tp('${d}','${key}',${i})" title="${pin?'Поставлено вручну — не зміниться при складанні. Натисніть, щоб віддати автомату.':'Підібрано автоматично — може змінитися при складанні. Натисніть, щоб закріпити.'}">${pin?'📌 ручн.':'авто'}</button>${key.startsWith('t:')&&!(T&&T.man)?`<button class="sec sm" style="width:40px;padding-left:0;padding-right:0" onclick="reOne('${d}','${key.slice(2)}',${i})" title="Замінити цю людину іншою" aria-label="Замінити ${esc(l)}">🔄</button>`:''}`:''}${(v||cutOk(x,key,i))&&!noCut(T,i)?`<button class="sec sm dng cutb" onclick="cutP('${d}','${key}',${i})" title="${cutOk(x,key,i)?'Прибрати з наряду разом із місцем':'Зняти людину, місце лишиться порожнім'}" aria-label="Прибрати ${esc(l)}">✕</button>`:''}</div>`}
/* останній рядок наряду: вибрали людину — у наряді стає на одне місце більше саме цього дня */
function addRow(d,x,st,key,n,cands,T){if(n>=20)return'';const sid='ad_'+key.replace(/[^a-z0-9]/gi,'_'),l='Додати в '+(T?T.short:'наряд');
 return `<div class="slot addp"><span class="slw" onclick="pkOpen(event,'${sid}','${ejs(l)}')"><select id="${sid}" class="slsel" onchange="addToDuty('${d}','${key}',this.value)" onkeydown="if(event.key==='Enter'||event.key===' ')pkOpen(event,'${sid}','${ejs(l)}')" aria-label="${esc(l)}">${optsFor(d,x,st,key,n,cands,'',T).replace('— не призначено —','＋ Додати людину')}</select></span></div>`}
function sheetDay(d){if(!canEdit())return null;const T=today(),past=d<T,x=S.days[d]||ND(),st=stats(d),all=issues0(d,x,index()),pe=pastEmpty(d,x,1);if(pe)all.push(emptyTx(pe));const iss=all.filter(t=>!okd(x,t)),oks=all.filter(t=>okd(x,t));
 let h=`<div class="shh"><div><div class="sht">${fdl(d)} ${d.slice(0,4)}</div><div class="mu">${WDL[dow(d)]}${we(d)?' · вихідний':wrkOf(d)?' · робочий день':''}${d===T?' · сьогодні':past?' · минулий день':''}</div></div>${xBtn}</div>`
  +`<div class="dnav"><button class="sec sm" onclick="openDay('${addD(d,-1)}')">‹ ${fd(addD(d,-1))}</button><button class="sec sm" onclick="openDay('${addD(d,1)}')">${fd(addD(d,1))} ›</button></div><div class="hint" style="margin:-2px 0 6px;text-align:center">Можна гортати дні пальцем вліво / вправо</div>`
  +`<button class="foldh" onclick="DOPT=!DOPT;R()" aria-expanded="${DOPT}" style="margin-bottom:4px"><span class="mu" style="font-size:13px">Кількість людей і хто може заступати</span><span class="mu" style="font-size:13px">${DOPT?'сховати ▾':'показати ▸'}</span></button>`;
 {const H=holOf(d),W=wrkOf(d);
  if(we(d))h+=`<div class="cf"><span>${H?'Доданий вихідний'+(H.n?' · '+esc(H.n):''):offD(d)?'Вихідний день':'Вихідний, бо наступний день вихідний'}</span><button class="sec sm" style="width:auto" onclick="dayWork('${d}')">Зробити робочим днем</button></div>`;
  else if(W)h+=`<div class="cf"><span>${['Робоча неділя',,,,,,'Робоча субота'][dow(d)]||'Робочий день'}: рахується як будній день</span><button class="sec sm" style="width:auto" onclick="dayRest('${d}')">Повернути вихідний</button></div>`}
 {const r=brkOf(d);if(r)h+=`<div class="okbox"><b>Період без нарядів${r.n?' · '+esc(r.n):''}</b><div>${brkP(r)}. Якщо наряд потрібен саме цього дня — додайте його нижче.</div></div>`}
 if(past)h+=`<div class="hint">Минулий день: внесіть, хто фактично заступав, — це врахується в обліку.</div>`;
 if(iss.length){const P=past?null:fixPlan(d,x,index()),fx=P&&(P.rm.length||P.ext.length||dkFixable(x,d));
  h+=`<div class="warnbox"><b>Зауваження</b><ul>${iss.map(s=>`<li>${esc(s)}<br><button class="sec sm okb" onclick="dayOk('${d}','${okK(s)}',1)">Дозволити лише цього дня</button></li>`).join('')}</ul>${fx?`<button class="pri" style="margin-top:6px" onclick="fixBtn('${d}')">🔧 Замінити людей, щоб прибрати зауваження</button><div class="hint" style="margin:4px 0 0">Замінить лише тих, через кого зауваження${P.ext.length?' (якщо людина стоїть поруч «авто» — заміна буде в тому дні)':''}${dkFixable(x,d)?'; ДК, що не відповідає ЧК за званнями чи складом, перескладеться цілим':''}; інші місця не зміняться.</div>`:''}</div>`}
 if(oks.length)h+=`<div class="okbox"><b>Дозволено лише цього дня</b>${oks.map(s=>`<div>${esc(s)} <button class="sec sm okb" onclick="dayOk('${d}','${okK(s)}',0)">Повернути</button></div>`).join('')}</div>`;
 /* ЧК + ДК (ЧК2 + ДК2) — одним розділом «Чергова служба», якщо обидва є цього дня */
 const shown=Ty=>isOn(Ty,d,x)||!!(x.s[Ty.id]&&x.s[Ty.id].ids.some(Boolean));
 const csOf=Ty=>{const C=isCH(Ty)?Ty:isDK(Ty)?S.types.find(t=>isCH(t)&&t.id===Ty.pair):null;const D=C&&dkOf(C);return C&&D&&shown(C)&&shown(D)?{C,D}:null};
 const one=(Ty,cs)=>{
  if(isPR(Ty)){const L=x.s[Ty.id]?x.s[Ty.id].ids.filter(Boolean):[];if(L.length)h+=`<div class="st dh" style="display:flex;justify-content:space-between;align-items:center">${esc(Ty.name)}<button class="sec sm" style="text-transform:none;letter-spacing:0;font-weight:500" onclick="prOff('${d}','${Ty.id}')">Прибрати з дня</button></div>`+L.map(i=>`<div class="slot"><span class="lb">${esc(Ty.short)}</span><b>${esc(nm(i))}</b></div>`).join('')+'<div class="hint">Цей наряд більше не ставиться; запис лишається в графіку і статистиці.</div>';return}
  if(!cs&&!isOn(Ty,d,x)&&!(x.s[Ty.id]&&x.s[Ty.id].ids.some(Boolean))){const an=ADDN[d+'|'+Ty.id]||Ty.slots;h+=`<div class="inact"><span>${esc(Ty.name)} — цього дня немає</span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">${isCF(Ty)||isPV(Ty)?'':`<span style="display:flex;gap:4px;align-items:center" title="Скільки людей"><button class="sec sm" style="width:36px;padding-left:0;padding-right:0" onclick="addN('${d}','${Ty.id}',-1)"${an<=1?' disabled':''} aria-label="Менше людей">−</button><b style="min-width:52px;text-align:center">${an} ${pl(an,'люд.','люд.','люд.')}</b><button class="sec sm" style="width:36px;padding-left:0;padding-right:0" onclick="addN('${d}','${Ty.id}',1)"${an>=20?' disabled':''} aria-label="Більше людей">＋</button></span>`}<button class="sec sm" style="width:auto" onclick="addOn('${d}','${Ty.id}')">Додати</button></span></div>`;return}
  const sl=x.s[Ty.id]?slotOf(x,Ty):{ids:Array(Ty.slots).fill(''),pin:Array(Ty.slots).fill(false)},cands=active().filter(p=>can(p,Ty)&&!gNo(p,Ty,d)),cb=combos(Ty);
  const some=L=>L.some(t=>x.s[t.id]&&x.s[t.id].ids.some(Boolean)),hole=L=>L.some(t=>!x.s[t.id]||x.s[t.id].ids.some(v=>!v)),
   fillB=(L,n)=>past||!hole(L)?'':`<button class="sec sm" style="width:100%;margin:2px 0 8px" onclick="csFill('${d}','${L[0].id}','${L[L.length-1].id}')">${some(L)?'⚡ Заповнити порожні місця':'⚡ Розставити '+n+' на цей день'}</button>`;
  if(cs&&Ty===cs.C){h+=`<div class="st dh" style="display:flex;justify-content:space-between;align-items:center">${csN(Ty)}<button class="sec sm" style="text-transform:none;letter-spacing:0;font-weight:500" onclick="csOff('${d}','${cs.C.id}','${cs.D.id}')">Прибрати з дня</button></div>`;
   h+=fillB([cs.C,cs.D],'чергову службу')}
  if(cs)h+=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:${Ty===cs.C?'2px':'12px'} 0 4px"><span class="mu" style="font-size:13px;font-weight:600">${esc(Ty.name)} (${esc(Ty.short)})</span></div>`;
  else h+=`<div class="st dh" style="display:flex;justify-content:space-between;align-items:center">${esc(Ty.name)}<button class="sec sm" style="text-transform:none;letter-spacing:0;font-weight:500" onclick="setOn('${d}','${Ty.id}',false)">Прибрати з дня</button></div>`;
  if(Ty.man&&!cs)h+=`<div class="hint" style="margin:0 0 6px">Ставиться лише вручну: оберіть людей. Рахується в обліку.</div>`;
  if(!cs&&(isCH(Ty)||isDK(Ty)||isPV(Ty)))h+=fillB([Ty],esc(Ty.short));
  else if(!past&&!cs&&!Ty.man)h+=`<button class="sec sm" style="width:100%;margin:2px 0 8px" onclick="fillOne('${d}','${Ty.id}')">${sl.ids.some(Boolean)?'🔄 Змінити':'⚡ Розставити'} ${esc(Ty.short)} на цей день</button>`;
  const can0=cands.length,nn=sl.ids.length;
  if(DOPT)h+=`<div class="hint" style="margin:0 0 6px">Можуть: <b>${can0}</b>${Ty.sex?' · '+SEXL[Ty.sex]:''}${Ty.lead?' · старший — найвищий за званням':''} · <a href="#" onclick="event.preventDefault();openSh({t:'types'})">змінити, хто може</a></div>`;
  const stp=(lab,on,val,lo,hi)=>`<div class="fld"><span>${lab}</span><div style="display:flex;gap:8px;align-items:center"><button class="sec sm" style="width:44px" onclick="${on}(-1)"${val<=lo?' disabled':''}>−</button><b style="min-width:24px;text-align:center">${val}</b><button class="sec sm" style="width:44px" onclick="${on}(1)"${val>=hi?' disabled':''}>＋</button></div></div>`;
  if(DOPT&&!past&&!isCF(Ty)&&!isCH(Ty)&&!isPV(Ty)){if(Ty.sex||Ty.man)h+=stp('Людей цього дня',`setDayN.bind(null,'${d}','${Ty.id}')`,nn,1,20);
   else{const [bm,bf]=sexSplit(sl,Ty);h+=stp('Хлопців',`setDaySex.bind(null,'${d}','${Ty.id}','m')`,bm,bf?0:1,20)+stp('Дівчат',`setDaySex.bind(null,'${d}','${Ty.id}','f')`,bf,bm?0:1,20)}}


  h+=sl.ids.map((v,j)=>slotRow(d,x,st,'t:'+Ty.id,j,slLbl(Ty,sl,j),v,sl.pin[j],past,isCF(Ty)&&j>0?active().filter(p=>canPF(p,Ty)&&!gNo(p,Ty,d)):cands,Ty)).join('')+addRow(d,x,st,'t:'+Ty.id,nn,isCF(Ty)?active().filter(p=>canPF(p,Ty)&&!gNo(p,Ty,d)):cands,Ty)};
 const prOf=Ty=>{const C=isCH(Ty)?Ty:isDK(Ty)?S.types.find(t=>isCH(t)&&t.id===Ty.pair):null;const D=C&&dkOf(C);return C&&D?{C,D}:null};
 const VS=S.types.filter(isVS);
 const vsBlock=()=>{if(!VS.some(shown)){h+=`<div class="inact"><span>Вартова служба — цього дня немає</span><button class="sec sm" style="width:auto" onclick="vsAdd('${d}')">Додати</button></div>`;return}
  h+=`<div class="st dh" style="display:flex;justify-content:space-between;align-items:center">Вартова служба<button class="sec sm" style="text-transform:none;letter-spacing:0;font-weight:500" onclick="vsOff('${d}')">Прибрати з дня</button></div>
  <div class="hint" style="margin:0 0 6px">Ставиться лише вручну: оберіть людину в кожному місці. Рахується в обліку.</div>`;
  let sub=null;VS.forEach(T=>{if(T.sub!==sub){sub=T.sub;h+=`<div style="font-size:15px;font-weight:800;margin:14px 0 4px">${esc(sub||'')}</div>`}
   const sl=x.s[T.id]?slotOf(x,T):{ids:Array(T.slots).fill(''),pin:Array(T.slots).fill(false)},cands=active().filter(p=>can(p,T)&&!gNo(p,T,d));
   h+=`<div class="mu" style="font-size:13px;font-weight:600;margin:6px 0 2px">${esc(T.name)}${T.sex==='m'?' · лише хлопці':''}</div>`
    +sl.ids.map((v,j)=>slotRow(d,x,st,'t:'+T.id,j,slLbl(T,sl,j),v,sl.pin[j],past,cands,T)).join('')+addRow(d,x,st,'t:'+T.id,sl.ids.length,cands,T)})};
 S.types.forEach(Ty=>{if(isVS(Ty)){if(Ty===VS[0])vsBlock();return}const pr=prOf(Ty);
  /* обидва не стоять цього дня — один рядок «Чергова служба … — цього дня немає · Додати» */
  if(pr&&!shown(pr.C)&&!shown(pr.D)){if(Ty===pr.C)h+=`<div class="inact"><span>${esc(csN(pr.C))} — цього дня немає</span>${(()=>{const an=ADDN[d+'|'+pr.D.id]||pr.D.slots;return`<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span style="display:flex;gap:4px;align-items:center" title="Скільки днювальних"><button class="sec sm" style="width:36px;padding-left:0;padding-right:0" onclick="addN('${d}','${pr.D.id}',-1)"${an<=1?' disabled':''} aria-label="Менше днювальних">−</button><b style="min-width:52px;text-align:center">${an} ${esc(pr.D.short)}</b><button class="sec sm" style="width:36px;padding-left:0;padding-right:0" onclick="addN('${d}','${pr.D.id}',1)"${an>=20?' disabled':''} aria-label="Більше днювальних">＋</button></span><button class="sec sm" style="width:auto" onclick="csAdd('${d}','${pr.C.id}','${pr.D.id}')">Додати</button></span>`})()}</div>`;return}
  const cs=csOf(Ty);if(cs&&Ty===cs.D)return;one(Ty,cs);if(cs)one(cs.D,cs)});
 x.ex.forEach((e,i)=>{const cands=active().filter(p=>e.kd.includes(p.k));
  h+=`<div class="exb"><div class="st">${esc(e.n)} <span class="mu">· ${e.kd.map(k=>KN[k].toLowerCase()).join(', ')}${exNc(e)?' · не рахується':''}</span></div>`
  +e.ids.map((v,j)=>slotRow(d,x,st,'e:'+i,j,'№'+(j+1),v,e.pin[j],past,cands,null)).join('')+addRow(d,x,st,'e:'+i,e.ids.length,cands,null)
  +`<div class="row2" style="align-items:center">${cpN(e.n)?'<span class="mu">ЧП в обліку не рахується</span>':`<label class="chk"><input type="checkbox"${e.nc?'':' checked'} onchange="tn('${d}',${i})"> Рахувати в обліку</label>`}<button class="sec sm dng" onclick="de('${d}',${i})">${CF==='x'+d+i?'Точно видалити?':'Видалити наряд'}</button></div></div>`});
 h+=XO?xform(d):`<button class="sec wide" onclick="XO=1;R()">＋ Разовий наряд на цей день (ЧП тощо)</button>`;
 if(!past)h+=`<div class="hint" style="margin-top:12px">«авто» — підібрано додатком, може змінитися при перескладанні. «📌 ручн.» — поставлено вами, не зміниться. Натисніть на позначку, щоб перемкнути. ✕ (є не в усіх нарядах) — прибрати людину з наряду, «＋ Додати людину» — поставити ще одну лише цього дня.</div>`
  +`<button class="pri" onclick="autoDay('${d}')" style="margin-top:8px">Підібрати цей день автоматично</button>`;
 h+=`<button class="sec wide dng" onclick="clrDay('${d}')">${CF==='c'+d?'Точно очистити день? Натисніть ще раз':'Очистити день'}</button>`;
 return h}
let DOPT=false;
/* свайп у вікні дня — попередній / наступний день */
let SW=null;
document.addEventListener('touchstart',e=>{if(!SH||SH.t!=='d'||e.touches.length!==1||/SELECT|INPUT|TEXTAREA/.test(e.target.tagName))return SW=null;const t=e.touches[0];SW={x:t.clientX,y:t.clientY,ts:Date.now()}},{passive:true});
document.addEventListener('touchend',e=>{if(!SW||!SH||SH.t!=='d')return;const t=e.changedTouches[0],dx=t.clientX-SW.x,dy=t.clientY-SW.y;const ok=Math.abs(dx)>70&&Math.abs(dy)<Math.abs(dx)*.5&&Date.now()-SW.ts<700;SW=null;
 if(ok){const d=addD(SH.d,dx<0?1:-1);openDay(d);const b=$('sb');if(b){b.style.transition='none';b.style.transform=`translateX(${dx<0?40:-40}px)`;b.style.opacity='.4';requestAnimationFrame(()=>{b.style.transition='transform .18s,opacity .18s';b.style.transform='';b.style.opacity=''})}}},{passive:true});
/* свайп по сторінці — сусідня вкладка (Графік · Люди · Статистика): сторінка йде за пальцем, поруч видно сусідню.
   Відпустили далі третини екрана або різко змахнули — перехід, інакше повертається назад. Не заважає: таблицям, що
   гортаються вбік, полям, відкритим вікнам і системному жесту «назад» від краю екрана */
let TW=null,TWE=null;/* TW — жест, TWE — завершення анімації, що ще триває */
const hScr=e=>{for(;e&&e!==document.body;e=e.parentElement)if(e.scrollWidth>e.clientWidth+4&&/auto|scroll/.test(getComputedStyle(e).overflowX))return true;return false};
const twNb=s=>{const L=['g','p','t'].filter(k=>!$('t_'+k).hidden);return L[L.indexOf(tab)+s]};
/* сусідня сторінка поруч із поточною; у вікнах, ширших за 900px, ширина сторінок різна — без неї */
function twGhost(w,s){if(w.o){w.o.parentNode.remove();w.o=null}w.s=s;w.n=twNb(s);if(!w.n||w.W>=900)return;
 const a=$('app'),r=a.getBoundingClientRect(),keep=tab;let h='';
 try{tab=w.n;h=w.n==='g'?G():w.n==='p'?Pp():St()}catch(e){console.error(e);return}finally{tab=keep}
 const o=document.createElement('div');o.className='swg';o.setAttribute('aria-hidden','true');o.inert=true;
 o.style.cssText=`left:${r.left-w.x0}px;width:${r.width}px;transform:translateX(${s*w.W}px)`;
 o.innerHTML=`<main id="app" style="margin-top:${r.top+scrollY}px" class="${(ROLE==='ed'?'':'ro')+(w.n==='t'?' stpg':'')}">${h}</main>`;const b0=document.createElement('div');b0.className='swgw';b0.append(o);document.body.append(b0);
 const d=w.n==='g'&&o.querySelector('[id="d_'+today()+'"]');if(d){const b=d.getBoundingClientRect();o.scrollTop+=b.top+b.height/2-innerHeight/2}
 o.querySelectorAll('main [id]').forEach(e=>e.removeAttribute('id'));w.o=o}
function twMove(w,x){w.x0=x;$('app').style.transform=`translateX(${x}px)`;if(w.o)w.o.style.transform=`translateX(${x+w.s*w.W}px)`}
function twEnd(w,go){const a=$('app'),x=go?-w.s*w.W:0,ms=FXM.matches?0:Math.round(120+130*Math.min(1,Math.abs(x-w.x0)/w.W));
 [a,w.o].forEach(e=>{if(e)e.style.transition=`transform ${ms}ms cubic-bezier(.2,.8,.3,1)`});twMove(w,x);
 let t=0;const fin=()=>{if(TWE!==fin)return;TWE=null;clearTimeout(t);a.style.transition=a.style.transform='';document.body.classList.remove('swc');
  if(go&&!SH&&twNb(w.s)===w.n){T_(w.n,0,1);if(w.n==='g'){const d=$('d_'+today());if(d)d.scrollIntoView({block:'center'})}}
  if(w.o)w.o.parentNode.remove()};TWE=fin;t=setTimeout(fin,ms+20)}
/* рух і кінець слухаємо на самому елементі під пальцем: якщо сторінку тим часом перемалювали, до document події вже не дійдуть */
document.addEventListener('touchmove',()=>{},{passive:false});
document.addEventListener('touchstart',e=>{const hs=e.target.closest&&hScr(e.target);if(TW&&TW.on)twEnd(TW,false);TW=null;if(TWE)TWE();if(SH||CST!=='ready'||$('pk')||e.touches.length!==1||!e.target.closest)return;const t=e.touches[0];
 if(t.clientX<24||t.clientX>innerWidth-24||e.target.closest('select,input,textarea,.tabs,.top,#toast')||hs)return;TW={x:t.clientX,y:t.clientY,x0:0,s:0,on:false,W:document.documentElement.clientWidth,P:[[t.clientX,e.timeStamp]]};
 const el=e.target,c=new AbortController(),sg=c.signal,off=f=>v=>{c.abort();f(v)};
 el.addEventListener('touchmove',twOnMove,{passive:false,signal:sg});el.addEventListener('touchend',off(twOnUp),{signal:sg});el.addEventListener('touchcancel',off(twOnStop),{signal:sg})},{passive:true});
function twOnMove(e){const w=TW;if(!w)return;const t=e.touches[0],dx=t.clientX-w.x,dy=t.clientY-w.y;
 if(e.touches.length!==1||SH){TW=null;if(w.on)twEnd(w,false);return}
 if(!w.on){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;if(Math.abs(dx)<Math.abs(dy)*1.3){TW=null;return}w.on=true;w.x+=dx<0?-10:10;if(w.W<=680)document.body.classList.add('swc')}
 if(e.cancelable)e.preventDefault();
 const m=t.clientX-w.x,s=m<0?1:-1;if(s!==w.s)twGhost(w,s);
 w.P.push([t.clientX,e.timeStamp]);while(w.P.length>2&&e.timeStamp-w.P[0][1]>100)w.P.shift();
 twMove(w,w.n?m:m*.2)}
function twOnStop(){const w=TW;TW=null;if(w&&w.on)twEnd(w,false)}
function twOnUp(e){const w=TW;TW=null;if(!w||!w.on)return;
 const A=w.P[0],B=w.P[w.P.length-1],v=e.timeStamp-B[1]>80?0:(B[0]-A[0])/Math.max(1,B[1]-A[1]),d=-w.s*w.x0,f=-w.s*v;
 twEnd(w,!!w.n&&f>-.2&&(d>w.W/3||(f>.35&&d>20)))}
function xform(d){return `<div class="xf"><div class="st" style="margin-top:4px">Новий разовий наряд</div>
 <input type="text" placeholder="Назва (наприклад, ЧП)" value="${esc(X.n)}" oninput="X.n=this.value" id="xn">
 <label class="fld"><span>Скільки людей</span><input type="number" min="1" max="20" value="${X.c}" oninput="X.c=+this.value"></label>
 <div class="hint">Хто може заступати:</div>
 <div>${['f','m'].map(k=>`<label class="chk"><input type="checkbox"${X.kd.includes(k)?' checked':''} onchange="tk('${k}',this.checked)"> ${KN[k]}</label>`).join('')}</div>
 <label class="chk"><input type="checkbox"${X.nc?'':' checked'} onchange="X.nc=!this.checked"> Рахувати в обліку</label>
 <div class="row2"><button class="sec" onclick="XO=0;R()">Скасувати</button><button class="sec" onclick="addX('${d}',0)">Додати, оберу сам</button></div>
 <button class="pri" onclick="addX('${d}',1)" style="margin-top:8px">Додати й підібрати людей</button>
 <div class="hint">Якщо такий наряд буває регулярно — краще додайте його у «Види нарядів», тоді він складатиметься автоматично.</div></div>`}
function slotByKey(x,key){if(key.startsWith('t:')){const T=TY(key.slice(2));return T?slotOf(x,T):null}return x.ex[+key.slice(2)]}
/* поставили вручну ЧФ чи ПЧФ із постійного складу — друге місце («авто» або порожнє) займає напарник */
function cpSet(x,d,T,sl,i,v){const k=1-i,o=sl.ids[k];if(i>1||!isCF1(T)||!cpAll().length||sl.pin[k])return'';
 if(!v){if(!o||!cpIn(o))return'';sl.ids[k]='';return`${nm(o)} заступає лише у складі — знято разом`}
 if(o?cpOk(i?o:v,i?v:o):!cpIn(v))return'';const st=stats(d);if(o){unbump(st,o,d,T.cnt);sl.ids[k]=''}
 CMAP=confMap();fillType(x,d,st,T,new Set(allIds(x)));const n=sl.ids[k];return n?`Разом із ${nm(v)} поставлено ${nm(n)}`:`Для ${nm(v)} немає вільного напарника — друге місце порожнє`}
/* чи прибирається місце разом із людиною: у ЧФ перші два місця (ЧФ і ПЧФ) і єдине місце наряду лишаються, знімається тільки людина */
/* ЧК, ЧФ/ПЧФ, ЧГ/ПЧГ, ПЧВЧ: ✕ немає (рішення власника) — лише в доданих понад звичайну кількість, інакше їх не прибрати */
const noCut=(T,i)=>!!T&&(isCH(T)||isCF(T)||isPV(T))&&i<T.slots;
function cutOk(x,key,i){const t=key.startsWith('t:'),T=t?TY(key.slice(2)):null,sl=t?x.s[key.slice(2)]:x.ex[+key.slice(2)],n=sl?Math.max(sl.ids.length,T?slN(sl,T):0):T?T.slots:0;return n>1&&!(T&&isCF(T)&&i<2)}
function cutP(d,key,i){if(!canEdit())return;const pre=JSON.stringify(S),x=mk(d),sl=slotByKey(x,key);if(!sl)return;const v=sl.ids[i],T=key.startsWith('t:')?TY(key.slice(2)):null,nmT=T?T.short:x.ex[+key.slice(2)].n;
 if(!cutOk(x,key,i)){if(!v)return;setSlot(d,key,i,'',pre);return toast(`${nm(v)} — знято з «${nmT}»`,{l:'Скасувати',f:doUndo})}
 snap('перед зміною',pre);sl.ids.splice(i,1);sl.pin.splice(i,1);
 if(T){const n=sl.ids.length;delete sl.comp;if(n===T.slots)delete sl.n;else sl.n=n;if(!sl.ids.some(Boolean)&&isOn(T,d,x))sl.on=true;leadTop(x,T)}else sl.c=sl.ids.length;
 tidy(d);save();R();toast(`${v?nm(v)+' — прибрано з':'Порожнє місце прибрано з'} «${nmT}»`,{l:'Скасувати',f:doUndo})}
function addToDuty(d,key,v){if(!canEdit()||!v)return;const pre=JSON.stringify(S),x=mk(d),sl=slotByKey(x,key);if(!sl)return;const T=key.startsWith('t:')?TY(key.slice(2)):null,n=sl.ids.length+1;if(n>20)return;
 sl.ids.push('');sl.pin.push(false);if(T){delete sl.comp;if(n===T.slots)delete sl.n;else sl.n=n}else sl.c=n;
 snap('перед зміною',pre);setSlot(d,key,n-1,v,pre)}
function setSlot(d,key,i,v,p0){if(!canEdit())return;const x=mk(d),sl=slotByKey(x,key);if(!sl)return;
 /* людину поставили вручну — якщо напередодні чи наступного дня вона стоїть «авто», там її замінюємо іншою */
 const nb=v?[-1,1].map(k=>addD(d,k)).filter(nd=>nd>=today()&&S.days[nd]&&autoOf(S.days[nd],v).length):[];
 const pre=p0||JSON.stringify(S);
 sl.ids[i]=v;sl.pin[i]=!!v;if(!v)trimPast(d,x);
 /* змінили ЧК — якщо ДК тепер не відповідає йому за званнями чи складом, «авто»-місця ДК перескладаються.
    Змінили одного днювального — інших не чіпаємо (невідповідність покаже зауваження) */
 const T=key.startsWith('t:')?TY(key.slice(2)):null,dk=v&&T&&isCH(T)&&fixDK(x,d);if(v)leadTop(x,T);
 const cp=T&&d>=today()&&cpSet(x,d,T,sl,i,v);
 tidy(d);
 const ch=nb.map(nd=>{const nx=S.days[nd],K=autoOf(nx,v);K.forEach(([key2,j])=>clearSlot(nx,key2,j));refillAt(nx,nd,K);fixDK(nx,nd);tidy(nd);return fd(nd)});
 if(ch.length||dk||cp)snap('перед зміною',pre);
 save();R();
 const msg=[];if(cp)msg.push(cp);if(dk)msg.push(`ДК ${fd(d)} перескладено, щоб відповідав ЧК за званнями і складом`);
 if(ch.length)msg.push(`${nm(v)}: був у графіку ${ch.join(' і ')} (вийшло б день у день) — там поставлено іншу людину`);
 if(p0&&v)msg.unshift(`${nm(v)} — додано в «${T?T.short:sl.n}»`);
 if(msg.length)toast(msg.join(' · '),{l:'Скасувати',f:doUndo})}
/* місця дня, де людина стоїть автоматично (не 📌) */
function autoOf(x,id){return allSlots(x).filter(([key,j,i])=>i===id&&!pinAt(x,key,j)).map(([key,j])=>[key,j])}
function pinAt(x,key,j){if(key.startsWith('t:')){const s=x.s[key.slice(2)];return !!(s&&s.pin&&s.pin[j])}const e=x.ex[+key.slice(2)];return !!(e&&e.pin&&e.pin[j])}
function clearSlot(x,key,j){const s=key.startsWith('t:')?x.s[key.slice(2)]:x.ex[+key.slice(2)];if(!s)return;s.ids[j]='';if(s.pin)s.pin[j]=false}
/* минулий день: порожні місця понад звичайну кількість (напр., другий ЧК, четвертий ДК) прибираються */
function trimPast(d,x){if(d>=today())return;for(const tid in x.s){const sl=x.s[tid],T=TY(tid);if(!T||!(sl.ids.length>T.slots))continue;
 while(sl.ids.length>T.slots){const j=sl.ids.lastIndexOf('');if(j<0)break;sl.ids.splice(j,1);sl.pin.splice(j,1)}
 if(sl.ids.length===T.slots)delete sl.n;else sl.n=sl.ids.length}}
function tp(d,key,i){const x=mk(d),sl=slotByKey(x,key);if(!sl)return;sl.pin[i]=!sl.pin[i];save();R()}
const ADDN={};
function addN(d,tid,dl){const T=TY(tid);if(!T)return;const k=d+'|'+tid;ADDN[k]=Math.max(1,Math.min(20,(ADDN[k]||T.slots)+dl));R()}
/* додати наряд у день із вибраною кількістю людей; підбирає лише цей наряд, інші не чіпає */
function addOn(d,tid){if(!canEdit())return;const x=mk(d),T=TY(tid);if(!T)return;const k=d+'|'+tid,n=ADDN[k]||T.slots;delete ADDN[k];
 const sl=slotOf(x,T);if(sched(T,d))delete sl.on;else sl.on=true;if(n===T.slots)delete sl.n;else sl.n=n;sl.ids=sl.ids.slice(0,n);sl.pin=sl.pin.slice(0,n);normSlot(sl,n);
 if(d>=today()){CMAP=confMap();fillType(x,d,stats(d),T,new Set(allIds(x)))}tidy(d);save();R()}
/* скільки хлопців / дівчат у наряді цього дня: з заданого складу, інакше — за тими, хто вже стоїть */
function sexSplit(sl,T){const n=sl.ids.length,c=sl.comp&&sl.comp.length===n?sl.comp:(T.comp&&T.comp.length===n?T.comp:'');
 if(c){const f=c.split('').filter(k=>k==='f').length;return[n-f,f]}const f=sl.ids.filter(id=>{const p=PP(id);return p&&p.k==='f'}).length;return[n-f,f]}
function setDaySex(d,tid,k,dl){if(!canEdit())return;const x=mk(d),T=TY(tid);if(!T)return;const sl=slotOf(x,T);let[m,f]=sexSplit(sl,T);
 if(k==='m')m=Math.max(0,m+dl);else f=Math.max(0,f+dl);if(m+f<1||m+f>20)return;const n=m+f;
 if(typeof sl.on!=='boolean'&&!sched(T,d))sl.on=true;
 /* лишаємо тих, хто вже стоїть і вміщається в нову кількість (ручних — у першу чергу) */
 const left={m,f},keep=[];[true,false].forEach(pf=>sl.ids.forEach((id,j)=>{const p=PP(id);if(!id||!p||!!sl.pin[j]!==pf)return;if(left[p.k]>0){left[p.k]--;keep.push([id,sl.pin[j]])}}));
 sl.ids=keep.map(z=>z[0]);sl.pin=keep.map(z=>z[1]);normSlot(sl,n);if(n===T.slots)delete sl.n;else sl.n=n;
 sl.comp='f'.repeat(f)+'m'.repeat(m);if(T.comp===sl.comp)delete sl.comp;
 if(d>=today()){CMAP=confMap();fillType(x,d,stats(d),T,new Set(allIds(x)))}tidy(d);save();R()}
function setDayN(d,tid,dl){if(!canEdit())return;const x=mk(d),T=TY(tid);if(!T)return;const sl=slotOf(x,T),n=Math.max(1,Math.min(20,sl.ids.length+dl));
 if(n===sl.ids.length)return;if(typeof sl.on!=='boolean'&&!sched(T,d))sl.on=true;
 if(n===T.slots)delete sl.n;else sl.n=n;sl.ids=sl.ids.slice(0,n);sl.pin=sl.pin.slice(0,n);normSlot(sl,n);
 if(d>=today()){CMAP=confMap();fillType(x,d,stats(d),T,new Set(allIds(x)))}tidy(d);save();R()}
function prOff(d,tid){if(!canEdit())return;snap();setOn(d,tid,false);toast('«Поза ротою» прибрано з цього дня',{l:'Скасувати',f:doUndo})}
function setOn(d,tid,on){const x=mk(d),T=TY(tid);if(!T)return;const sl=slotOf(x,T),def=sched(T,d);
 if(on===def)delete sl.on;else sl.on=on;
 if(!on){sl.ids=sl.ids.map(()=>'');sl.pin=sl.pin.map(()=>false);tidy(d);save();R()}
 else if(d>=today())autoDay(d,true);else{save();R()}}
function setComp(d,tid,c){const x=mk(d),T=TY(tid);if(!T)return;const sl=slotOf(x,T);if(!c||c===T.comp)delete sl.comp;else sl.comp=c;autoDay(d,true)}
function tk(k,v){X.kd=X.kd.filter(i=>i!==k);if(v)X.kd.push(k)}
function addX(d,auto){const n=X.n.trim(),c=Math.min(20,X.c|0);
 if(!n){toast('Вкажіть назву наряду');const e=$('xn');if(e)e.focus();return}
 if(c<1)return toast('Кількість людей — від 1');
 if(!X.kd.length)return toast('Позначте, хто може заступати');
 const x=mk(d),e={n,c,nc:X.nc,kd:CATS.filter(k=>X.kd.includes(k)),ids:Array(c).fill(''),pin:Array(c).fill(false)};x.ex.push(e);
 if(auto){CMAP=confMap();fillEx(x,d,stats(d),e,new Set(allIds(x)));const em=e.ids.filter(v=>!v).length;if(em)toast(`Не вистачило вільних людей: ${em} ${pl(em,'місце лишилося порожнім','місця лишилися порожніми','місць лишилися порожніми')}`)}
 X={n:'',c:1,nc:false,kd:SEX.slice()};XO=0;save();R()}
function tn(d,i){const e=mk(d).ex[i];e.nc=!e.nc;save();R()}
function de(d,i){if(!ask('x'+d+i))return;snap();mk(d).ex.splice(i,1);tidy(d);save();R();toast('Наряд видалено',{l:'Скасувати',f:doUndo})}
function clrDay(d){if(!ask('c'+d))return;snap();delete S.days[d];save();R();toast('День очищено',{l:'Скасувати',f:doUndo})}

/* --- види нарядів --- */
function sheetTypes(){if(!canEdit())return null;
 let h=`<div class="shh"><div><div class="sht">Види нарядів</div><div class="mu">Які наряди бувають, у які дні та хто може в них заступати</div></div>${xBtn}</div>`;
 if(!S.types.length)h+=`<div class="hint">Немає жодного виду наряду.</div>`;
 /* ЧК + ДК (і ЧК2 + ДК2) — однією карткою «Чергова служба» */
 const tBody=T=>{const cb=combos(T);return`  <label class="fld"><span>Назва</span><input type="text" value="${esc(T.name)}" onchange="setT('${T.id}','name',this.value)"></label>
  <label class="fld"><span>Скорочення</span><input type="text" maxlength="6" value="${esc(T.short)}" onchange="setT('${T.id}','short',this.value)"></label>
  ${isCH(T)||isPV(T)?'':isCF(T)?'<div class="fld"><span>Склад</span><b>'+esc(cfS(T))+' (черговий) і '+pfS(T)+' (помічник)'+(isCG(T)?', лише хлопці':'')+'</b></div>':`<label class="fld"><span>Скільки людей</span><input type="number" min="1" max="10" value="${T.slots}" onchange="setT('${T.id}','slots',this.value)"></label>`}
  ${isCH(T)||isCF(T)||isPV(T)?'':`<label class="fld"><span>Хто може</span><select onchange="setT('${T.id}','sex',this.value)">${['','m','f'].map(v=>`<option value="${v}"${T.sex===v?' selected':''}>${SEXL[v][0].toUpperCase()+SEXL[v].slice(1)}</option>`).join('')}</select></label>`}
  ${T.man&&!isVS(T)?'<div class="hint">Ставиться лише вручну — у вікні дня (кількість людей там же). Може заступати будь-хто. '+(T.cnt?'Рахується в обліку і статистиці.':'В обліку не рахується.')+'</div>':permBlock(T)}
  ${cb.length&&!isCF(T)&&!isCP(T)?`<label class="fld"><span>Склад за замовч.</span><select onchange="setT('${T.id}','comp',this.value)"><option value="">${compLabel('')}</option>${cb.map(c=>`<option value="${c}"${T.comp===c?' selected':''}>${compLabel(c)}</option>`).join('')}</select></label>`:''}
  ${T.slots>1&&!isCP(T)&&!isRI(T)&&!isCF(T)&&!isDK(T)?`<label class="chk"><input type="checkbox"${T.same?' checked':''} onchange="setT('${T.id}','same',this.checked)"> Один рівень у зміні (солдати з солдатами, сержанти з сержантами)</label>`:''}
  ${isCF1(T)?cpBox():''}
`};
 const pairDK=dkOf;
 const inPair=T=>isDK(T)&&S.types.some(t=>isCH(t)&&t.id===T.pair);
 const VS0=S.types.find(isVS);
 const th=(k,title)=>`<button class="tth" onclick="ttg('${k}')" aria-expanded="${TOPEN.has(k)}"><b>${title}</b><span class="mu">${TOPEN.has(k)?'▾':'▸'}</span></button>`;
 S.types.forEach((T,i)=>{if(isPR(T))return;if(isVS(T)){if(T!==VS0)return;let sub=null;
   h+=`<div class="tcard"><div class="tt">${th('vs','Вартова служба')}</div>`;if(!TOPEN.has('vs')){h+='</div>';return}h+=`<div class="hint">Усі ці наряди ставляться лише вручну (у вікні дня) і рахуються в обліку.</div>`;
   S.types.filter(isVS).forEach(V=>{if(V.sub!==sub){sub=V.sub;h+=`<div class="st" style="margin-top:12px">${esc(sub||'')}</div>`}
    h+=`<label class="fld"><span>Назва</span><input type="text" value="${esc(V.name)}" onchange="setT('${V.id}','name',this.value)"></label>
    <label class="fld"><span>Скорочення</span><input type="text" maxlength="6" value="${esc(V.short)}" onchange="setT('${V.id}','short',this.value)"></label>
    <label class="fld"><span>Скільки людей</span><input type="number" min="1" max="10" value="${V.slots}" onchange="setT('${V.id}','slots',this.value)"></label>
    <div class="hint" style="margin-top:-2px">${V.sex==='m'?'Лише хлопці':'Хлопці й дівчата'}</div>`});
   if(!S.types.some(t=>isVS(t)&&t.fix))h+=`<button class="sec wide dng" onclick="delVS()">${CF==='dtvs'?'Точно видалити? Вартова служба зникне з майбутніх днів':'Видалити вартову службу'}</button>`;h+=`</div>`;return}
  if(inPair(T))return;const D=isCH(T)?pairDK(T):null;
  if(D){const nm2=csN(T);
   h+=`<div class="tcard"><div class="tt">${th(T.id,nm2)}</div>`;
   if(!TOPEN.has(T.id)){h+='</div>';return}h+=`

   <div class="st" style="margin-top:4px">Черговий курсу (${esc(T.short)})</div>${tBody(T)}
   <div class="st" style="margin-top:14px">Днювальні (${esc(D.short)})</div>${tBody(D)}
   ${T.fix||D.fix?'':`<button class="sec wide dng" onclick="delCS('${T.id}','${D.id}')">${CF==='dt'+T.id?'Точно видалити? ЧК і ДК зникнуть з майбутніх днів':'Видалити чергову службу'}</button>`}</div>`;return}
  h+=`<div class="tcard"><div class="tt">${th(T.id,esc(T.name))}</div>`;
  if(!TOPEN.has(T.id)){h+='</div>';return}h+=`${tBody(T)}
  ${T.fix?'':`<button class="sec wide dng" onclick="delT('${T.id}')">${CF==='dt'+T.id?'Точно видалити? Цей наряд зникне з майбутніх днів':'Видалити цей вид наряду'}</button>`}</div>`;});
 if(!VS0)h+=`<button class="sec wide" onclick="vsCreate()">＋ Додати вартову службу</button>`;
 h+=`<button class="pri" onclick="addT()">＋ Додати вид наряду</button>
 <div class="hint">Зміни застосуються, коли ви натиснете «Перескласти графік» (або «Підібрати» в окремому дні). Для одного конкретного дня наряд можна додати чи прибрати у вікні цього дня.</div>`;
 return h}
const TOPEN=new Set();function ttg(k){TOPEN.has(k)?TOPEN.delete(k):TOPEN.add(k);R()}
function setT(id,f,v){const T=TY(id);if(!T)return;
 if(f==='name'){v=v.trim();if(!v)return R();T.name=v}
 else if(f==='short'){v=v.trim();if(!v)return R();T.short=v.slice(0,6)}
 else if(f==='slots'){T.slots=Math.max(1,Math.min(10,v|0||1));if(T.comp&&T.comp.length!==T.slots)T.comp='';const td=today();for(const d in S.days){if(d<td)continue;const sl=S.days[d].s[id];if(sl&&!sl.n){normSlot(sl,T.slots);if(sl.comp&&sl.comp.length!==T.slots)delete sl.comp}}
  if(!T.comp){const df=DEF_TYPES().find(z=>z.id===T.id);if(df&&df.comp&&combos(T).includes(df.comp))T.comp=df.comp}}
 else if(f==='comp')T.comp=v;
 else if(f==='sex')T.sex=isCP(T)?'m':['m','f'].includes(v)?v:'';
 else T[f]=v;
 save();R()}
function permBlock(T){const a=active();let n=a.filter(p=>can(p,T)).length,G=groups(),B=baseT(T);
 if(isCF(T)){const m=a.filter(p=>canPF(p,T)).length;n=n+'</b> як '+esc(cfS(T))+' і <b>'+m+'</b> як '+pfS(T)+'<b>'}
 if(B!==T)return`<div class="hint">Хто може заступати: <b>${n}</b> з ${a.length} — ті самі люди, що й у «${esc(B.name)}» (${esc(B.short)}). Окремо не налаштовується: змінюйте допуски в ${esc(B.short)}.</div>`;
 return `<div class="hint">Хто може заступати: <b>${n}</b> з ${a.length}. Допуск можна змінити тут або у картці людини (вкладка «Люди»). Щоб група якийсь час не заступала — вкладка «Графік» → «Налаштування графіка» → «Хто не заступає».</div>${pmKeys(T).map(([k,s],i,A)=>`<div class="pmr">${A.length>1?`<b>${esc(s)}</b>`:''}<button class="sec sm" onclick="pmOpen('${ejs(k)}','${ejs(s)}',true)">🔍 Додати людину</button><button class="sec sm" onclick="pmOpen('${ejs(k)}','${ejs(s)}',false)">Допущені (${pmHas(T,k).length})</button></div>`).join('')}`}
/* допуски прямо в налаштуваннях наряду — для кожного виду, що складається автоматично. k — ключ допуску в p.t (помічник — «id~p») */
const pmKeys=T=>isCF(T)?[[T.id,cfS(T)],[T.id+'~p',pfS(T)]]:T.man?[]:[[T.id,T.short]];
const pmOk=(T,p)=>!T.sex||p.k===T.sex;
const pmHas=(T,k)=>active().filter(p=>pmOk(T,p)&&p.t.includes(k)).sort(byName);
/* вікно з пошуком: add — кому ще не дали допуск, інакше — хто вже має. Натиснення одразу змінює допуск, повторне — повертає */
function pmOpen(k,lab,add){if(!canEdit())return;const T=TY(k.replace(/~p$/,''));if(!T)return;pkClose();
 const had=new Set(pmHas(T,k).map(p=>p.id)),ids=active().filter(p=>pmOk(T,p)&&had.has(p.id)!==add).sort(byName).map(p=>p.id),ttl=esc((add?'Додати до ':'Допущені: ')+lab);
 const o=document.createElement('div');o.id='pk';o.className='pk';
 o.innerHTML=`<div class="pkb" role="dialog" aria-label="${ttl}"><div class="pkh"><b>${ttl}</b><button class="sec sm" style="width:auto" onclick="pkClose()">Готово</button></div>${ids.length?'<input type="search" id="pkq" placeholder="Пошук за прізвищем або групою…" autocomplete="off">':''}<div class="pkl" id="pkl"></div></div>`;
 document.body.appendChild(o);o.addEventListener('click',e=>{if(e.target===o)pkClose()});
 const draw=()=>{const q=nrm(($('pkq')||{}).value),L=ids.map(PP).filter(p=>p&&(!q||nrm(p.name+' '+p.g).includes(q)));
  $('pkl').innerHTML=L.map(p=>{const on=p.t.includes(k);return`<button class="pki pmi${add&&on?' on':!add&&!on?' cut':''}" data-v="${esc(p.id)}"><span>${esc(p.name)} <span class="mu">· ${RS[p.r]||''}${p.g?' · '+esc(p.g):''}${gOff(T,p.g)?' · група не заступає':''}</span></span><b class="${!add&&on?'no':'go'}">${add?(on?'✓ Допущено':'Додати'):(on?'Прибрати':'Повернути')}</b></button>`}).join('')||`<div class="hint" style="padding:10px">${ids.length?'Нікого не знайдено':add?'Допуск уже мають усі, хто може заступати':'Поки нікого не допущено. Натисніть «Додати людину».'}</div>`};
 $('pkl').addEventListener('click',e=>{const b=e.target.closest('.pki'),p=b&&PP(b.dataset.v);if(!p)return;snap();setPerm(p,k,!p.t.includes(k));save();R();const s=$('pkl').scrollTop;draw();$('pkl').scrollTop=s});
 o.addEventListener('keydown',e=>{if(e.key==='Escape')pkClose()});
 draw();pkFit();if($('pkq')){$('pkq').addEventListener('input',draw);if(add)$('pkq').focus({preventScroll:true})}}
function setPerm(p,tid,on){p.t=p.t.filter(i=>i!==tid);if(on)p.t.push(tid)}
/* група: якщо всі вже допущені — зняти всім, інакше — допустити всіх */
/* кнопка групи: вмикає / вимикає всю групу для наряду, не змінюючи допусків окремих людей */
function permG(tid,g){const T=TY(tid);if(!T)return;snap();T.noG=Array.isArray(T.noG)?T.noG:[];const off=gOff(T,g);
 T.noG=off?T.noG.filter(x=>x!==g):[...T.noG,g];save();R();
 toast(`${gName(g)} ${off?'знову заступає':'не заступає'} в «${T.short}»`,{l:'Скасувати',f:doUndo})}
function permAll(tid,m){const T=TY(tid);if(!T)return;snap();if(m)T.noG=[];active().forEach(p=>setPerm(p,tid,m===1||(m===2&&p.r!=='sol')));save();R();
 toast(`«${T.short}»: `+(m===1?'допущені всі':m===2?'допущені лише сержанти':'знято всім'),{l:'Скасувати',f:doUndo})}
function setTCat(id,k,on){const T=TY(id);if(!T)return;const c=T.cats.filter(z=>z!==k);if(on)c.push(k);
 if(!c.length){toast('Має бути хоча б одна категорія');return R()}T.cats=CATS.filter(z=>c.includes(z));normType(T);save();R()}
function setTWd(id,n){const T=TY(id);if(!T)return;T.wd=T.wd.includes(n)?T.wd.filter(z=>z!==n):[...T.wd,n].sort();save();R()}
function moveT(i,s){const j=i+s;if(j<0||j>=S.types.length)return;const a=S.types;[a[i],a[j]]=[a[j],a[i]];a.forEach((t,k)=>t.o=k);save();R()}
function addT(){const nid=uid('t');TOPEN.add(nid);S.types.push(normType({id:nid,name:'Новий наряд',short:'НН',slots:1,cats:['m','f'],comp:'',same:false,cnt:true,wd:[],o:S.types.length},S.types.length));save();R();toast('Новий наряд сам не ставиться — додайте його на потрібні дні: «Наряд на кілька днів» або у вікні дня');
 setTimeout(()=>{const b=$('sb');if(b)b.scrollTop=b.scrollHeight},30)}
/* копія наряду: ті самі люди допущені, ті самі «старші», ті самі правила; ставиться лише в ті дні, куди його додати («＋ Додати» у дні) */
function copyT(id){const T=TY(id);if(!T)return;snap();let k=2;while(S.types.some(t=>t.name===T.name+' '+k||t.short===(T.short+k).slice(0,6)))k++;
 const N=normType({...JSON.parse(JSON.stringify(T)),pair:undefined,id:uid('t'),name:T.name+' '+k,short:(T.short+k).slice(0,6),wd:[],o:S.types.length},S.types.length);S.types.push(N);
 let n=0;S.people.forEach(p=>{if((p.t||[]).includes(T.id)){p.t.push(N.id);n++}if(Array.isArray(p.ld)&&p.ld.includes(T.id))p.ld.push(N.id)});
 save();R();toast(`Створено «${N.name}» (${N.short}): допущено ${n} ${pl(n,'людину','людини','людей')}. Додайте його в потрібний день кнопкою «＋ Додати»`,{l:'Скасувати',f:doUndo})}
function delCS(a,b){if([a,b].some(i=>(TY(i)||{}).fix)||!ask('dt'+a))return;snap();delT0(a);delT0(b);save();R();toast('Чергову службу видалено',{l:'Скасувати',f:doUndo})}
function delT0(id){S.types=S.types.filter(t=>t.id!==id);S.people.forEach(p=>{p.t=p.t.filter(i=>i!==id&&i!==id+'~p');if(Array.isArray(p.ld))p.ld=p.ld.filter(i=>i!==id)});S.types.forEach((t,k)=>t.o=k);
 const T=today();for(const d in S.days){if(d>=T&&S.days[d].s[id]){delete S.days[d].s[id];tidy(d)}}}
function delT(id){if((TY(id)||{}).fix||!ask('dt'+id))return;snap();delT0(id);save();R();toast('Вид наряду видалено',{l:'Скасувати',f:doUndo})}

/* --- меню «Ще» --- */
/* період для «Ще»: копіювати / друкувати / очистити — з якого по яке число */
let GMR={M:'',a:'',b:''};
const gmDays=()=>{const r=[];for(let d=GMR.a;d<=GMR.b;d=addD(d,1))r.push(d);return r};
const gmLbl=()=>GMR.a===GMR.b?fdl(GMR.a):GMR.a.slice(0,7)===GMR.b.slice(0,7)?`${+GMR.a.slice(8)}–${fdl(GMR.b)}`:`${fdl(GMR.a)} – ${fdl(GMR.b)}`;
function sheetGM(){const[y,m]=MONTH.split('-').map(Number);if(GMR.M!==MONTH)GMR={M:MONTH,a:MONTH+'-01',b:MONTH+'-'+pad(dim(MONTH))};
 return `<div class="shh"><div class="sht">${MN[m-1]} ${y}</div>${xBtn}</div>
 <div class="hint" style="margin:0 0 6px">Період:</div>
 <div class="row2"><input type="date" id="gma" value="${GMR.a}" onchange="gmSet()" aria-label="З якого числа"><input type="date" id="gmb" value="${GMR.b}" onchange="gmSet()" aria-label="По яке число"></div>
 <div class="menu" id="gmm" style="margin-top:10px">${gmMenu()}</div>`}
function gmBox(){if(GMR.M!==MONTH)GMR={M:MONTH,a:MONTH+'-01',b:MONTH+'-'+pad(dim(MONTH))};const op=!!FOLD.gm;
 const hd=`<button class="foldh" onclick="foldTg('gm')" aria-expanded="${op}"><span class="st" style="margin:0">Копіювати, друк, очищення</span><span class="mu" style="font-size:13px">${op?'сховати ▾':'показати ▸'}</span></button>`;
 if(!op)return hd;
 return hd+`<div class="hint" style="margin:0 0 6px">Період:</div><div class="row2"><input type="date" id="gma" value="${GMR.a}" onchange="gmSet()" aria-label="З якого числа"><input type="date" id="gmb" value="${GMR.b}" onchange="gmSet()" aria-label="По яке число"></div><div class="menu" id="gmm" style="margin-top:10px">${gmMenu()}</div>`}
/* дати змінюються без перемальовування поля — можна спокійно вводити двоцифрове число */
function gmSet(){const a=$('gma').value,b=$('gmb').value;if(!isDate(a)||!isDate(b))return;GMR.a=a;GMR.b=b<a?a:b;CF='';$('gmm').innerHTML=gmMenu()}
function gmMenu(){const T=today(),lb=gmLbl(),bad=GMR.b<GMR.a,cl=GMR.b>=T&&canEdit();
 if(bad)return`<div class="hint">Друга дата має бути не раніше за першу.</div>`;
 return `<button class="sec" onclick="closeSh();copyM()">📋 Копіювати графік текстом · ${lb}<small>Щоб вставити в месенджер</small></button>
 <button class="sec" onclick="closeSh();printM()">🖨 Друк / зберегти в PDF · ${lb}</button>
 ${canEdit()?`<button class="sec dng" onclick="clearMonth()"${cl?'':' disabled'}>${CF==='cm'?'Точно очистити? Натисніть ще раз':'Очистити графік · '+(GMR.a<T&&cl?fdl(T)+(T<GMR.b?' – '+fdl(GMR.b):''):lb)}<small>${cl?'Видалить усі наряди за ці дні'+(GMR.a<T?' (минулі дні не чіпає)':''):'Минулі дні очистити не можна'}</small></button>`:''}`}
function unpinAll(){snap();monthDaysFrom(MONTH).forEach(d=>{const x=S.days[d];if(!x)return;for(const k in x.s)x.s[k].pin=x.s[k].pin.map(()=>false);x.ex.forEach(e=>e.pin=e.pin.map(()=>false))});save();closeSh();toast('Ручні правки відкріплено',{l:'Скасувати',f:doUndo})}
function clearMonth(){if(!ask('cm'))return;snap();const T=today();gmDays().filter(d=>d>=T).forEach(d=>delete S.days[d]);save();closeSh();toast('Графік очищено',{l:'Скасувати',f:doUndo})}
const pn=id=>{if(!id)return '—';const p=PP(id);return p?RS[p.r]+' '+p.name:'?'};
function monthText(){if(GMR.M!==MONTH)GMR={M:MONTH,a:MONTH+'-01',b:MONTH+'-'+pad(dim(MONTH))};let s=`Графік нарядів — ${gmLbl()} ${GMR.b.slice(0,4)}\n`;
 for(const d of gmDays()){const x=S.days[d];if(!x||!allIds(x).length)continue;
  s+=`\n${fd(d)} ${WD[dow(d)]} — `+[...shownTypes(d,x).map(T=>`${T.short}: ${(x.s[T.id]?x.s[T.id].ids:[]).map(pn).join(', ')||'—'}`),...x.ex.map(e=>`${e.n}: ${e.ids.map(pn).join(', ')}`)].join('; ')}
 return s}
function copyM(){const s=monthText();
 const fb=()=>{const ta=document.createElement('textarea');ta.value=s;document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();toast(ok?'Графік скопійовано':'Не вдалося скопіювати')};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(s).then(()=>toast('Графік скопійовано — вставте в месенджер'),fb);else fb()}
function printM(){if(GMR.M!==MONTH)GMR={M:MONTH,a:MONTH+'-01',b:MONTH+'-'+pad(dim(MONTH))};const DS=gmDays(),M=MONTH;
 const X=d=>S.days[d]||ND(),ids=(x,T)=>x.s[T.id]?x.s[T.id].ids.filter(Boolean):[];
 /* лише ті наряди, що є в цьому місяці; вартова служба — однією колонкою */
 const cols=S.types.filter(T=>!isVS(T)&&DS.some(d=>ids(X(d),T).length));const VS=S.types.filter(isVS),vsOn=DS.some(d=>VS.some(T=>ids(X(d),T).length)),exOn=DS.some(d=>X(d).ex.some(e=>e.ids.some(Boolean)));
 const nm=i=>{const p=PP(i);return p?esc(p.name):'?'},cell=L=>L.map(nm).join('<br>');
 const xm=GMR.a.slice(0,7)!==GMR.b.slice(0,7);let h=`<h2>Графік нарядів — ${gmLbl()} ${GMR.b.slice(0,4)}</h2><table><thead><tr><th class="dt">Дата</th>${cols.map(T=>`<th>${esc(T.short)}</th>`).join('')}${vsOn?'<th>Вартова служба</th>':''}${exOn?'<th>Додатково</th>':''}</tr></thead><tbody>`;
 DS.forEach(d=>{const x=X(d);
  h+=`<tr${we(d)?' class="we"':''}><td class="dt"><b>${xm?fd(d):+d.slice(8)}</b> ${WD[dow(d)]}</td>${cols.map(T=>`<td>${cell(ids(x,T))}</td>`).join('')}`
   +(vsOn?`<td>${VS.filter(T=>ids(x,T).length).map(T=>`<i>${esc(T.short)}:</i> ${ids(x,T).map(nm).join(', ')}`).join('<br>')}</td>`:'')
   +(exOn?`<td>${x.ex.filter(e=>e.ids.some(Boolean)).map(e=>`<i>${esc(e.n)}:</i> ${e.ids.filter(Boolean).map(nm).join(', ')}`).join('<br>')}</td>`:'')+'</tr>'});
 $('pr').innerHTML=h+'</tbody></table>';setTimeout(()=>window.print(),50)}

/* ---------- вкладка «Люди» ---------- */
const rkOpts=sel=>Object.keys(RN).map(r=>`<option value="${r}"${sel===r?' selected':''}>${RN[r]}</option>`).join('');
const groups=()=>[...new Set(active().map(p=>p.g))].sort((a,b)=>a===''?1:b===''?-1:a.localeCompare(b,'uk',{numeric:true}));
/* допуски для картки в «Людях»: помічник (ПЧФ, ПЧГ) — окремий допуск, його теж треба показати */
const tShort=p=>S.types.filter(T=>!T.man&&baseT(T)===T).flatMap(T=>[can(p,T)?T.short:'',isCF(T)&&canPF(p,T)?pfS(T):'']).filter(Boolean).join(', ');
const addTs=()=>ADD.t||[];
function addTt(id,on){const c=addTs().filter(i=>i!==id);if(on)c.push(id);ADD.t=c}
function gList(){return `<datalist id="glist">${groups().filter(Boolean).map(g=>`<option value="${esc(g)}">`).join('')}</datalist>`}
function Pp(){if(!canEdit())return '';const T=today(),t=stats(MONTH);
 let h=monthNav();
 const cm=confMap();
 const A=active(),af=A.filter(p=>p.k==='f').length;
 h+=A.length?`<div class="total">Усього: <b>${A.length}</b> ${pl(A.length,'людина','людини','людей')}<span class="mu"> · ${A.length-af} ${pl(A.length-af,'хлопець','хлопці','хлопців')}, ${af} ${pl(af,'дівчина','дівчини','дівчат')}</span></div>`:`<div class="hint">Поки нікого.</div>`;
 if(S.people.length)h+=`<input type="search" id="pq" placeholder="🔍 Пошук за прізвищем" value="${esc(PQ)}" oninput="PQ=this.value;pSearch()" style="width:100%;margin-top:10px" autocomplete="off"><div id="pres">${pResults()}</div>`;
 h+=`<div id="pgr"${PQ.trim()?' hidden':''}>`;
 for(const[gi,g]of groups().entries()){const L=active().filter(p=>p.g===g).sort(byName),nf=L.filter(p=>p.k==='f').length;
  const op=OPEN.has(g),na=L.filter(p=>offOn(p,T)).length;
  h+=`<div class="pr gh" onclick="tgG(groups()[${gi}])" role="button" aria-expanded="${op}"><div class="nm"><b>${esc(gName(g))}</b><span class="rk">${L.length}</span><div class="cnt">${L.length-nf} ${pl(L.length-nf,'хлопець','хлопці','хлопців')}, ${nf} ${pl(nf,'дівчина','дівчини','дівчат')}${na?` · <span class="dng"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" style="vertical-align:-2px"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg> ${na} недоступн${na===1?'ий':'і'}</span>`:''}</div></div><span class="chev">${op?'▾':'▸'}</span></div>`;
  if(op)L.forEach(p=>h+=pRow(p,T,t,cm))}
 const G=S.people.filter(p=>p.gone).sort(byName);
 if(G.length){const op=OPEN.has(GONE);
  h+=`<div class="pr gh" onclick="tgG(GONE)" role="button" aria-expanded="${op}"><div class="nm"><b>Вибули</b><span class="rk">${G.length}</span></div><span class="chev">${op?'▾':'▸'}</span></div>`;
  if(op)h+=G.map(p=>`<div class="pr" style="opacity:.6" onclick="openSh({t:'p',id:'${p.id}'})"><div class="nm">${esc(p.name)} <span class="rk">${esc(gName(p.g))}</span></div><span class="chev">›</span></div>`).join('')}
 return h+'</div>'}
let MS=null;const MSF={f:'',t:'',n:''};
/* список людей прокручується окремо — після позначки лишаємося на тому ж місці */
function msTg(id){MS.has(id)?MS.delete(id):MS.add(id);const y=($('abl')||{}).scrollTop||0;R();const e=$('abl');if(e)e.scrollTop=y}
/* що вибрано: повністю позначені групи — записом на групу (діє й на нових людей у ній), решта — кожному окремо */
function msSel(){const ids=new Set(active().filter(p=>MS&&MS.has(p.id)).map(p=>p.id)),gs=[];
 groups().filter(Boolean).forEach(g=>{const L=active().filter(p=>p.g===g);if(L.length>1&&L.every(p=>ids.has(p.id))){gs.push(g);L.forEach(p=>ids.delete(p.id))}});return{gs,ids:[...ids]}}
const msLbl=({gs,ids})=>[gs.length?(gs.length>1?'групи ':'група ')+gs.join(', '):'',ids.length?ids.length+' '+pl(ids.length,'людина','людини','людей'):''].filter(Boolean).join(' і ');
function msApply(){if(!canEdit())return;const Q=msSel(),{gs,ids}=Q;if(!gs.length&&!ids.length)return toast('Позначте людей');const a=MSF.f,b=MSF.t||a,n=MSF.n.trim();
 if(!isDate(a)||!isDate(b))return toast('Оберіть дати: з якого по яке число');if(b<a)return toast('Дата «по» не може бути раніше за «з»');
 const t=ids.length?'':GNT,T=t?TY(t):null;snap();
 if(gs.length)S.set.goff=(S.set.goff||[]).concat(gs.map(g=>({id:uid('g'),g,t,a,b,...(n?{n}:{})})));
 ids.forEach(id=>{const p=PP(id);p.off.push({from:a,to:b,note:n});p.off.sort((x,y)=>(x.from||x.to)<(y.from||y.to)?-1:1)});
 /* хто вже стоїть у цей період; для груп поставлених вручну (📌) і наряди «лише вручну» не чіпаємо */
 const busy=[];ids.forEach(id=>futureDaysWith(id,a,b).forEach(d=>busy.push({d,id})));
 if(gs.length)Object.keys(S.days).filter(d=>d>=today()&&d>=a&&d<=b).forEach(d=>{const x=S.days[d];S.types.forEach(Ty=>{const sl=x.s[Ty.id];if(!sl||Ty.man||!isOn(Ty,d,x)||(t&&Ty.id!==t&&baseT(Ty).id!==t))return;
  sl.ids.forEach((v,j)=>{const p=v&&!sl.pin[j]&&PP(v);if(p&&gs.includes(p.g||''))busy.push({d,id:v})})})});
 MS=null;GNT='';MSF.n='';save();R();const l=msLbl(Q),m=`Не заступа${gs.length+ids.length>1?'ють':'є'}: ${l}${T?' · '+T.short:''}, ${a===b?fdl(a):'з '+fdl(a)+' по '+fdl(b)}`;
 if(busy.length)toast(`${m}. ${busy.length} ${pl(busy.length,'наряд','наряди','нарядів')} у цей період треба замінити`,{l:'Замінити',f:()=>swapBusy(busy)});
 else toast(m,{l:'Скасувати',f:doUndo})}
let ABG=null,ABQ='';
/* ---------- «Хто не заступає»: цілі групи й окремі люди в одному місці ---------- */
let OFFR=[];const OFX=new Set();
/* коротко для згорнутого вигляду: скільки груп і людей не заступає сьогодні */
function offNow(){const T=today(),g=new Set((S.set.goff||[]).filter(r=>(!r.a||r.a<=T)&&(!r.b||r.b>=T)).map(r=>r.g)).size,n=active().filter(p=>offOn(p,T)).length;
 return[g?g+' '+pl(g,'група','групи','груп'):'',n?n+' '+pl(n,'людина','людини','людей'):''].filter(Boolean).join(', ')}
/* поточні й майбутні записи: групи, далі люди (однаковий період і причина — одним рядком) */
function offList(){const T=today(),dt=(a,b)=>a||b?(a&&a===b?fdl(a):`${a?'з '+fdl(a):''}${b?' по '+fdl(b):''}`.trim()):'безстроково',M={};
 const G=(S.set.goff||[]).filter(r=>!r.b||r.b>=T).sort((x,y)=>(x.a||'').localeCompare(y.a||'')),old=(S.set.goff||[]).filter(r=>r.b&&r.b<T).length;
 active().forEach(p=>{p.off.filter(o=>o.to>=T).forEach(o=>{const k=[o.from,o.to,o.note].join('|');(M[k]=M[k]||{k,o,ids:[]}).ids.push(p.id)});
  if(p.hold){const k='hold|'+p.hold.from+'|'+p.hold.note;(M[k]=M[k]||{k,hold:p.hold,ids:[]}).ids.push(p.id)}});
 OFFR=Object.values(M).sort((x,y)=>(x.hold?1:0)-(y.hold?1:0)||(x.o||x.hold).from.localeCompare((y.o||y.hold).from));
 let h=G.map(r=>{const t=r.t?TY(r.t):null;return`<div class="cf"><span><b>Група ${esc(r.g)}</b> · ${t?esc(t.short):'усі наряди'}${r.n?' · '+esc(r.n):''}<br><span class="mu">${dt(r.a,r.b)}</span></span><button class="sec sm" onclick="goffDel('${ejs(r.id)}')" aria-label="Прибрати">✕</button></div>`}).join('');
 h+=OFFR.map((r,i)=>{const n=r.ids.length,op=OFX.has(r.k),nt=(r.o||r.hold).note;
  return`<div class="cf"><span style="flex:1;min-width:0;cursor:pointer" onclick="offTg(${i})"><b>${n===1?esc(nm(r.ids[0])):n+' '+pl(n,'людина','людини','людей')}</b>${nt?' · '+esc(nt):''} <span class="mu">${op?'▾':'▸'}</span><br><span class="mu">${r.hold?'безстроково з '+fdl(r.hold.from):dt(r.o.from,r.o.to)}</span></span>${r.hold?'':`<button class="sec sm" onclick="offRowDel(${i})" aria-label="Прибрати">✕</button>`}</div>`
  +(op?`<div class="chips" style="margin:2px 0 8px">${r.ids.map(id=>`<button onclick="openSh({t:'p',id:'${ejs(id)}'})">${esc(nm(id))} ›</button>`).join('')}</div>`:'')}).join('');
 return(h||'<div class="hint">Зараз усі заступають.</div>')+(old?`<button class="sec sm" style="width:100%;margin-top:4px" onclick="goffOld()">Прибрати минулі записи груп · ${old}</button>`:'')}
function offTg(i){const r=OFFR[i];if(!r)return;OFX.has(r.k)?OFX.delete(r.k):OFX.add(r.k);R()}
function offRowDel(i){const r=OFFR[i];if(!canEdit()||!r||!r.o)return;snap();const eq=o=>o.from===r.o.from&&o.to===r.o.to&&o.note===r.o.note;
 r.ids.forEach(id=>{const p=PP(id);if(p)p.off=p.off.filter(o=>!eq(o))});save();R();toast(`Відсутність прибрано: ${r.ids.length===1?nm(r.ids[0]):r.ids.length+' '+pl(r.ids.length,'людина','людини','людей')}`,{l:'Скасувати',f:doUndo})}
function absBox(){const op=!!FOLD.abs,off=offNow();
 const hd=`<button class="foldh" onclick="foldTg('abs')" aria-expanded="${op}"><span class="st" style="margin:0">Хто не заступає</span><span class="mu" style="font-size:13px">${op?'сховати ▾':(off?off+' · ':'')+'показати ▸'}</span></button>`;
 if(!op)return hd;
 if(!MS)MS=new Set();if(!isDate(MSF.f))MSF.f=today();if(!isDate(MSF.t))MSF.t=MSF.f;const G=groups();if(ABG!==null&&!G.includes(ABG))ABG=null;
 const q=ABQ.trim(),Q=msSel(),any=Q.gs.length+Q.ids.length,tl=S.types.filter(t=>!t.man&&baseT(t)===t);
 return hd+`<input type="search" placeholder="🔍 Пошук за прізвищем" value="${esc(ABQ)}" oninput="ABQ=this.value;absRe()" id="abq" autocomplete="off" style="width:100%">
 <div class="chips" id="abc" style="margin:8px 0 4px"${q?' hidden':''}>${G.map((g,i)=>{const n=active().filter(p=>p.g===g&&MS.has(p.id)).length;return`<button class="${g===ABG?'on':''}" aria-expanded="${g===ABG}" onclick="absG(${i})">${Q.gs.includes(g)?'✓ ':''}${esc(g||'Без групи')}${n&&!Q.gs.includes(g)?' · '+n:''} ${g===ABG?'▾':'▸'}</button>`}).join('')}</div>
 <div id="abl">${absIn()}</div>
 ${any?`<div class="row2" style="margin-top:10px"><label class="dl">з<input type="date" value="${MSF.f}" onchange="MSF.f=this.value;if(MSF.t<MSF.f){MSF.t=MSF.f;R()}"></label><label class="dl">по<input type="date" value="${MSF.t}" onchange="MSF.t=this.value"></label></div>
 ${Q.ids.length?'':`<label class="dl" style="margin-top:8px">Наряд<select style="flex:1;min-width:0" onchange="GNT=this.value"><option value="">Усі наряди</option>${tl.map(t=>`<option value="${esc(t.id)}"${t.id===GNT?' selected':''}>${esc(t.name)} (${esc(t.short)})</option>`).join('')}</select></label>`}
 <input type="text" placeholder="Причина (відпустка, відрядження…)" value="${esc(MSF.n)}" oninput="MSF.n=this.value" style="width:100%;margin-top:8px">
 <button class="pri" style="margin-top:8px" onclick="msApply()">Не заступа${any>1?'ють':'є'}: ${esc(msLbl(Q))}</button>
 <button class="sec sm" style="width:100%;margin-top:6px" onclick="MS.clear();R()">Зняти всі позначки</button>`:`<div class="hint">Натисніть на групу, щоб вибрати курсантів — усіх або кількох.</div>`}
 <div class="tdl" style="margin-top:14px">Не заступають зараз і далі</div>${offList()}`}
/* відкрити / закрити список групи */
function absG(i){const g=groups()[i];ABG=ABG===g?null:g;R();const e=$('abl');if(e)e.scrollTop=0}
const absL=()=>{const q=ABQ.trim().toLowerCase();return(q?active().filter(p=>p.name.toLowerCase().includes(q)):ABG===null?[]:active().filter(p=>p.g===ABG)).sort(byName)};
function absIn(){const L=absL();return!L.length&&!ABQ.trim()?'':absList(L,today(),L.length&&L.every(p=>MS.has(p.id)))}
function absList(L,T,allOn){return (L.length>1?`<button class="sec sm" style="width:100%;margin:4px 0" onclick="absAll(${allOn?0:1})">${allOn?'Зняти всіх':'✓ Вибрати всіх'}${ABQ.trim()||!ABG?'':' · група '+esc(ABG)} (${L.length})</button>`:'')+
 (L.length?L.map(p=>{const o=offOn(p,T);return`<div class="abr${MS.has(p.id)?' on':''}" onclick="msTg('${p.id}')"><span class="msc">${MS.has(p.id)?'☑':'☐'}</span><span><b>${esc(p.name)}</b> <span class="mu" style="font-size:12px">${esc(p.g||'')}${o?' · <span class="dng">зараз недоступний</span>':''}</span></span></div>`}).join(''):'<div class="hint">Нікого не знайдено.</div>')}
function absRe(){const e=$('abl');if(!e)return R();const c=$('abc');if(c)c.hidden=!!ABQ.trim();e.innerHTML=absIn()}
function absAll(on){absL().forEach(p=>on?MS.add(p.id):MS.delete(p.id));R()}
function pRow(p,T,t,cm,sg){const cur=offOn(p,T),nx=!cur&&p.off.filter(o=>o.from>T).sort((a,b)=>a.from<b.from?-1:1)[0],a=t[p.id],ts=tShort(p);
   const lastD=a.last?fd(new Date(a.last*864e5).toISOString().slice(0,10)):'';
   return `<div class="pr${cur?' na':''}" onclick="openSh({t:'p',id:'${p.id}'})"><div class="nm"><b>${esc(p.name)}</b><span class="rk">${RS[p.r]}</span>${sg?`<span class="rk">${esc(p.gone?'вибув':p.g||'без гр.')}</span>`:''}${cm[p.id]?' <span title="Є конфлікт інтересів">⚔</span>':''}<div class="cnt">${ts?esc(ts):'<span class="dng">не допущений до нарядів</span>'} · <b>${a.mo}</b> ${MONTH===curMonth()?'цього міс.':'за '+MN[+MONTH.slice(5)-1].toLowerCase()} · ${a.tot} за семестр${lastD?' · ост. '+lastD:''}${cur?' · <span class="dng"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" style="vertical-align:-2px"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg> '+esc(offTx(cur))+'</span>':nx?' · з '+fd(nx.from)+' недоступний':''}</div></div><span class="chev">›</span></div>`}
/* пошук: оновлює лише результати, щоб поле не втрачало фокус */
let PQ='';
function pResults(){const q=PQ.trim().toLowerCase().replace(/['’ʼ`]/g,'');if(!q)return '';
 const T=today(),t=stats(MONTH),cm=confMap(),L=S.people.filter(p=>p.name.toLowerCase().replace(/['’ʼ`]/g,'').includes(q)).sort(byName);
 return `<div class="hint">${L.length?`Знайдено: ${L.length}`:'Нікого не знайдено'}</div>`+L.map(p=>pRow(p,T,t,cm,1)).join('')}
function pSearch(){const r=$('pres'),g=$('pgr');if(!r||!g)return R();r.innerHTML=pResults();g.hidden=!!PQ.trim()}
/* розгорнуті групи — лише до перезавантаження сторінки: при вході всі згорнуті */
const OPEN=new Set(),GONE='\u0000вибули';let PG='';
function tgG(g){OPEN.has(g)?OPEN.delete(g):OPEN.add(g);R()}
function addForm(){return `<div>
 <textarea id="nm" placeholder="Прізвище та ініціали — кожна людина з нового рядка (напр., Прізвище І.П.).&#10;Можна вставити список з іншого місця." oninput="ADD.tx=this.value;$('addb').textContent=addLbl()">${esc(ADD.tx)}</textarea>
 <div class="seg">${SEX.map(k=>`<button class="${ADD.k===k?'on':''}" onclick="ADD.k='${k}';R()">${K1[k]}</button>`).join('')}</div>
 <label class="fld"><span>Група</span><input type="text" list="glist" value="${esc(ADD.g)}" placeholder="напр., 431" oninput="ADD.g=this.value"></label>${gList()}
 <label class="fld"><span>Звання</span><select onchange="ADD.r=this.value">${rkOpts(ADD.r)}</select></label>
 ${S.types.length?`<div class="hint">Може заступати:</div><div>${S.types.filter(Ty=>!Ty.man&&baseT(Ty)===Ty&&(!Ty.sex||Ty.sex===ADD.k)).flatMap(Ty=>isCF(Ty)?[Ty,{id:Ty.id+'~p',name:pfN(Ty)}]:[Ty]).map(Ty=>`<label class="chk"><input type="checkbox"${addTs().includes(Ty.id)?' checked':''} onchange="addTt('${Ty.id}',this.checked)"> ${esc(Ty.name)}</label>`).join('')}</div>`:''}
 <button class="pri" id="addb" onclick="addP()">${addLbl()}</button>
 <div class="hint">Усім доданим за раз будуть однакові стать, група, звання й наряди — потім можна змінити, натиснувши на людину.</div></div>`}
function addLbl(){const n=ADD.tx.split('\n').filter(s=>s.trim()).length;return n>1?`Додати ${n} ${pl(n,'людину','людини','людей')}`:'Додати'}
function addP(){const ex=new Set(S.people.map(p=>p.name.toLowerCase()));let skip=[],add=0;
 const L=ADD.tx.split('\n').map(s=>s.replace(/^\s*\d+[.)]\s*/,'').replace(/\s+/g,' ').trim()).filter(Boolean);
 if(!L.length){toast('Впишіть хоча б одне прізвище');$('nm').focus();return}
 L.forEach(s=>{if(ex.has(s.toLowerCase())){skip.push(s);return}ex.add(s.toLowerCase());S.people.push({id:uid(),name:s,k:ADD.k,r:ADD.r,g:ADD.g.trim(),t:addTs().slice(),off:[],gone:false});add++});
 ADD.tx='';save();R();
 toast(`Додано: ${add}`+(skip.length?`. Вже є у списку: ${skip.join(', ')}`:''))}
function sheetP(id){const p=PP(id);if(!p||!canEdit())return null;const t=stats(MONTH)[p.id],T=today(),cf=S.conf.filter(c=>c.a===id||c.b===id);
 let h=`<div class="shh"><div><div class="sht">${esc(p.name)}</div><div class="mu">${RN[p.r]} · ${esc(gName(p.g))}${p.gone?' · вибув':''}</div></div>${xBtn}</div>
 ${(()=>{const t0=stats(T)[p.id],W=wins(t0,T);return`<div class="hint">Нарядів: цього тижня — ${W.wk}, місяця — ${W.mo}, семестру — ${t0.tot} (з них у вихідні — ${t0.we}), року — ${W.yr}. Разом із запланованими.</div>`})()}
 <div class="st">Дані</div>
 <label class="fld"><span>Прізвище</span><input type="text" value="${esc(p.name)}" onchange="ren('${id}',this.value)"></label>
 <label class="fld"><span>Стать</span><select onchange="mvK('${id}',this.value)">${SEX.map(k=>`<option value="${k}"${p.k===k?' selected':''}>${K1[k]}</option>`).join('')}</select></label>
 <label class="fld"><span>Група</span><input type="text" list="glist" value="${esc(p.g)}" onchange="setG('${id}',this.value)"></label>${gList()}
 <label class="fld"><span>Звання</span><select onchange="rk('${id}',this.value)">${rkOpts(p.r)}</select></label>
 <div class="st">Може заступати</div>
 ${S.types.length?S.types.filter(Ty=>!Ty.man&&baseT(Ty)===Ty&&(!Ty.sex||Ty.sex===p.k)).map(Ty=>`<label class="chk"><input type="checkbox"${(p.t||[]).includes(Ty.id)?' checked':''} onchange="pPerm('${id}','${Ty.id}',this.checked)"> ${esc(Ty.name)} (${esc(Ty.short)})${gOff(Ty,p.g)?` <span class="mu">— група ${esc(p.g)} зараз не заступає</span>`:''}</label>${isCF(Ty)?`<br><label class="chk"><input type="checkbox"${canPF(p,Ty)||(p.t||[]).includes(Ty.id+'~p')?' checked':''} onchange="pPerm('${id}','${Ty.id}~p',this.checked)"> ${pfN(Ty)} (${pfS(Ty)})</label>`:''}`).join('<br>'):'<div class="hint">Видів нарядів ще немає.</div>'}
 <div class="row2" style="margin-top:8px;align-items:center"><input type="text" id="nt" list="tlist" placeholder="Свій наряд, напр. черговий факультету" onkeydown="if(event.key==='Enter')pNewT('${id}',this.value)"><button class="sec" style="width:auto" onclick="pNewT('${id}',$('nt').value)">＋ Додати</button></div><datalist id="tlist">${S.types.filter(Ty=>!isPR(Ty)).map(Ty=>`<option value="${esc(Ty.name)}">`).join('')}</datalist>
 <div class="hint">Впишіть назву наряду: якщо такого ще немає, його буде створено. Щоб людина заступала туди замість іншого наряду, зніміть галочку з того наряду.</div>
 <div class="st">Коли не може заступати</div>`
 +(p.hold?`<div class="warnbox"><b><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>Не заступає безстроково</b> — з ${fd(p.hold.from)}${p.hold.note?' · '+esc(p.hold.note):''}<div class="hint" style="margin-bottom:0">Автоматично в наряди не ставиться, доки не натиснете кнопку нижче.</div></div><button class="sec wide" onclick="unHold('${id}')">✓ Знову може заступати</button>`
  :`<button class="sec wide dng" onclick="setHold('${id}')"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/></svg>Не може заступати — безстроково</button><div class="hint">З сьогоднішнього дня і до відміни. Людина лишається у списку, але в наряди не ставиться. Для періоду з відомими датами — нижче.</div>`);
 if(!p.off.length)h+=`<div class="hint">Немає. Додайте відпустку, лікарняний, відрядження тощо — у ці дні людину не ставитимуть у наряд.</div>`;
 h+=p.off.map((o,i)=>`<div class="of${o.to<T?' old':''}"><span>${esc(offTx(o))}${o.to<T?' (минуло)':''}</span><button class="sec sm" onclick="delOff('${id}',${i})" aria-label="Видалити">✕</button></div>`).join('');
 h+=`<div class="offf" style="margin-top:8px"><label>З дати<input type="date" id="of_f"></label><label>По дату (включно)<input type="date" id="of_t"></label><label class="full">Причина<input type="text" id="of_n" placeholder="напр., відпустка"></label></div>
 <button class="sec wide" onclick="addOff('${id}')">＋ Додати період</button>
 <div class="st">Наряди</div>${pDuties(id)}
 <div class="st">Інше</div>`;
 h+=p.gone?`<button class="sec wide" onclick="restore('${id}')">Повернути до списку</button><button class="sec wide dng" onclick="wAsk('pg${id}')">${WK==='pg'+id?'Скасувати':'Видалити назавжди'}</button>${WK==='pg'+id?wBox('Видалити назавжди: '+esc(p.name)+'?','Усі наряди цієї людини зникнуть з історії.','Видалити назавжди',`purge('${id}')`):''}`
  :`<button class="sec wide dng" onclick="wAsk('rt${id}')">${WK==='rt'+id?'Скасувати':'Вибув — прибрати зі списку'}</button>${WK==='rt'+id?wBox(esc(p.name)+' вибув?','Людину буде прибрано зі списку і знято з майбутніх нарядів.','Прибрати зі списку',`retire('${id}')`):''}<div class="hint">Минулі наряди лишаться в картці та обліку; з майбутніх людину буде знято.</div>`;
 return h}
/* усі наряди людини (минулі й заплановані), від найновіших */
function pDuties(id){const T=today(),L=Object.keys(S.days).filter(d=>allIds(S.days[d]).includes(id)).sort().reverse();
 if(!L.length)return '<div class="hint">Нарядів ще не було. Минулий наряд можна внести на вкладці «Графік»: перейдіть на потрібний місяць і натисніть на день.</div>';
 const fut=L.filter(d=>d>T).length;
 return `<div class="hint">Усього: ${L.length}${fut?`, з них заплановано — ${fut}`:''}. Натисніть, щоб відкрити день.</div>`
  +L.map(d=>{const s=allSlots(S.days[d]).filter(z=>z[2]===id);
   return `<div class="of" onclick="openDay('${d}')" style="cursor:pointer"><span><b>${fd(d)}.${d.slice(0,4)}</b> ${WD[dow(d)]} — ${s.map(z=>esc(dutyLbl(z))+(z[3]?'':' (не рахується)')).join(', ')}${d>T?' · <span class="mu">заплановано</span>':d===T?' · сьогодні':''}</span><span class="chev">›</span></div>`}).join('')}
function ren(id,v){v=v.replace(/\s+/g,' ').trim();if(!v){toast('Прізвище не може бути порожнім');return R()}
 if(S.people.some(p=>p.id!==id&&p.name.toLowerCase()===v.toLowerCase()))toast('Увага: таке прізвище вже є у списку');
 PP(id).name=v;save();R()}
function mvK(id,k){PP(id).k=k;save();R()}
function setG(id,v){PP(id).g=v.replace(/\s+/g,' ').trim();save();R()}
function pPerm(id,tid,on){setPerm(PP(id),tid,on);save();R()}
const abbr=n=>{const w=n.split(/[\s-]+/).filter(Boolean);return(w.length>1?w.map(x=>x[0]).join(''):n.slice(0,3)).toUpperCase().slice(0,6)};
/* «свій наряд» з картки людини: знайти за назвою/скороченням або створити новий вид */
function pNewT(id,v){v=String(v||'').replace(/\s+/g,' ').trim();const p=PP(id);if(!p)return;if(!v){toast('Впишіть назву наряду');return}
 const lv=v.toLowerCase();let T=S.types.find(t=>t.name.toLowerCase()===lv||t.short.toLowerCase()===lv),nw=false;
 if(isPR(T)||(!T&&/поза\s*рот/i.test(v)))return toast('Наряд «Поза ротою» більше не ставиться');
 if(!T){T=normType({id:uid('t'),name:v[0].toUpperCase()+v.slice(1),short:abbr(v),slots:1,cats:['f','m'],comp:'',same:false,cnt:true,wd:[],o:S.types.length},S.types.length);S.types.push(T);nw=true}
 setPerm(p,T.id,true);save();R();
 toast(nw?`Створено наряд «${T.name}» (${T.short}). Задайте, у які дні він буває, — у «Види нарядів».`:`${p.name} може заступати в «${T.name}»`,nw?{l:'Відкрити',f:()=>openSh({t:'types'})}:null)}
function rk(id,v){PP(id).r=v;save();R()}
function futureDaysWith(id,from,to){return Object.keys(S.days).filter(d=>d>=today()&&(!from||d>=from)&&(!to||d<=to)&&allIds(S.days[d]).includes(id))}
function addOff(id){const f=$('of_f').value;let t=$('of_t').value||f;const note=$('of_n').value.trim();
 if(!f)return toast('Вкажіть дату «з»');
 if(t<f)return toast('Дата «по» не може бути раніше за «з»');
 const p=PP(id);p.off.push({from:f,to:t,note});p.off.sort((a,b)=>(a.from||a.to)<(b.from||b.to)?-1:1);save();R();
 const ds=futureDaysWith(id,f,t);
 if(ds.length)toast(`${p.name} уже стоїть у графіку на ${ds.length} ${pl(ds.length,'день','дні','днів')} цього періоду`,{l:'Замінити',f:()=>{snap();ds.forEach(d=>removeFrom(S.days[d],id));refillDays(ds);save();R();toast('Замінено',{l:'Скасувати',f:doUndo})}});
 else toast('Період додано')}
function removeFrom(x,id){for(const k in x.s){const sl=x.s[k];sl.ids=sl.ids.map((v,j)=>{if(v===id){sl.pin[j]=false;return ''}return v})}
 x.ex.forEach(e=>e.ids=e.ids.map((v,j)=>{if(v===id){e.pin[j]=false;return ''}return v}))}
function delOff(id,i){PP(id).off.splice(i,1);save();R()}
function setHold(id){const p=PP(id),e=$('hl_n'),T=today();p.hold={from:T,note:e?e.value.trim():''};save();R();
 const ds=futureDaysWith(id,T);
 if(ds.length)toast(`${p.name} уже стоїть у графіку на ${ds.length} ${pl(ds.length,'день','дні','днів')}`,{l:'Замінити',f:()=>{snap();ds.forEach(d=>removeFrom(S.days[d],id));refillDays(ds);save();R();toast('Замінено',{l:'Скасувати',f:doUndo})}});
 else toast(`${p.name}: не заступає безстроково`)}
function unHold(id){const p=PP(id);p.hold=null;save();R();toast(`${p.name} знову може заступати`)}
function retire(id){if(!canEdit()||!wDone('rt'+id))return;snap();const p=PP(id),ds=futureDaysWith(id);p.gone=true;ds.forEach(d=>removeFrom(S.days[d],id));save();closeSh();
 toast(ds.length?`${p.name}: знято з ${ds.length} ${pl(ds.length,'майбутнього наряду','майбутніх нарядів','майбутніх нарядів')}`:`${p.name} — у списку вибулих`,ds.length?{l:'Заповнити замість',f:()=>{refillDays(ds);save();R();toast('Заповнено')}}:{l:'Скасувати',f:doUndo})}
function restore(id){PP(id).gone=false;save();R();toast('Повернуто до списку')}
function purge(id){if(!canEdit()||!wDone('pg'+id))return;snap();S.people=S.people.filter(p=>p.id!==id);S.conf=S.conf.filter(c=>c.a!==id&&c.b!==id);S.set.cfp=(S.set.cfp||[]).filter(z=>z.a!==id&&z.b!==id); for(const d in S.days){removeFrom(S.days[d],id);tidy(d)}save();closeSh();toast('Видалено',{l:'Скасувати',f:doUndo})}

/* --- конфлікт інтересів --- */
let CA='',CB='',CN='';
/* вибір людини з пошуком: поле фільтрує список, не перемальовуючи вікно */
const cfOpts=(v,q)=>{q=(q||'').trim().toLowerCase();const L=active().sort(byName).filter(p=>!q||p.name.toLowerCase().includes(q)||p.id===v);
 return `<option value="">— оберіть —</option>`+L.map(p=>`<option value="${p.id}"${p.id===v?' selected':''}>${esc(p.name)}${p.g?' ('+esc(p.g)+')':''}</option>`).join('')};
function cfSet(f,v){if(f==='CA')CA=v;else CB=v}
/* поки в полі пошуку є текст — замість списку видно знайдених людей, натискання обирає */
function cfF(f,q){const el=$('cs_'+f),res=$('cr_'+f);if(!el||!res)return;const ql=q.trim().toLowerCase();
 if(!ql){res.innerHTML='';el.hidden=false;return}
 const M=active().filter(p=>p.name.toLowerCase().includes(ql)).sort(byName);el.hidden=true;
 res.innerHTML=M.length?M.map(p=>`<div class="pr" onclick="cfPick('${f}','${p.id}')" role="button"><div class="nm"><b>${esc(p.name)}</b><span class="rk">${esc(p.g||'без гр.')}</span><span class="rk">${RS[p.r]}</span></div><span class="chev">›</span></div>`).join(''):'<div class="hint">Нікого не знайдено</div>'}
function cfPick(f,id){cfSet(f,id);const i=$('ci_'+f),el=$('cs_'+f),res=$('cr_'+f);if(i)i.value='';if(res)res.innerHTML='';if(el){el.innerHTML=cfOpts(id,'');el.hidden=false}}
function sheetConf(){if(!canEdit())return null;const fp=SH&&SH.p&&PP(SH.p);if(fp)CA=fp.id;
 const sel=(v,f)=>`<input type="search" id="ci_${f}" placeholder="🔍 Пошук за прізвищем" oninput="cfF('${f}',this.value)" autocomplete="off" style="width:100%;margin-bottom:6px"><div id="cr_${f}"></div><select id="cs_${f}" style="width:100%" onchange="cfSet('${f}',this.value)">${cfOpts(v,'')}</select>`;
 let h=`<div class="shh"><div><div class="sht">Додати конфлікт інтересів</div><div class="mu">Ці люди ніколи не стоятимуть у наряді в один день</div></div>${xBtn}</div>`;
 const CL=fp?S.conf.filter(c=>c.a===fp.id||c.b===fp.id):S.conf;
 if(fp)h=`<div class="shh"><div><div class="sht">Конфлікт інтересів</div><div class="mu">${esc(fp.name)} не стоятиме в наряді в один день з цими людьми</div></div>${xBtn}</div>`;
 if(fp)h+=CL.length?CL.map(c=>`<div class="cf"><span><b>${esc(nm(c.a))}</b> ✕ <b>${esc(nm(c.b))}</b>${c.note?' · '+esc(c.note):''}</span><button class="sec sm" onclick="delConf('${c.id}')" aria-label="Видалити">✕</button></div>`).join(''):`<div class="hint">${fp?'Поки немає.':'Поки немає жодної пари.'}</div>`;
 h+=`<div class="xf">${fp?`<div class="st" style="margin-top:4px">Не ставити разом з <span style="text-transform:none;letter-spacing:0;color:var(--tx)">${esc(fp.name)}</span></div>${sel(CB,'CB')}`
  :`${sel(CA,'CA')}<div style="text-align:center;margin:4px 0" class="mu">не може заступати разом з</div>${sel(CB,'CB')}`}
 <input type="text" style="width:100%;margin-top:8px" placeholder="Причина (напр., подружжя, брати)" value="${esc(CN)}" oninput="CN=this.value">
 <button class="pri" onclick="addConf()" style="margin-top:8px">Додати</button></div>
 <div class="hint">Автоматичний підбір не поставить цих людей в один день (у будь-які наряди). Якщо поставити вручну — день буде позначено ⚠.</div>`;
 return h}
/* конфлікт інтересів — згортальна картка на вкладці «Графік» (за замовчуванням згорнута) */
function confBox(){const n=S.conf.length;
 let h=`<div class="st">Конфлікт інтересів${n?` · ${n}`:''}</div>`;
 h+=n?S.conf.map(c=>`<div class="cf"><span><b>${esc(PP(c.a)?PP(c.a).name:'?')}</b> ✕ <b>${esc(PP(c.b)?PP(c.b).name:'?')}</b>${c.note?' · '+esc(c.note):''}</span><button class="sec sm" onclick="delConf('${c.id}')" aria-label="Видалити">✕</button></div>`).join(''):'<div class="hint">Немає.</div>';
 return h+`<button class="sec wide" style="margin-top:8px" onclick="CA='';CB='';CN='';openSh({t:'conf'})">＋ Додати конфлікт</button><div class="hint">Ці люди ніколи не стоятимуть у наряді в один день.</div>`}
function addConf(){if(!CA||!CB)return toast('Оберіть обох людей');if(CA===CB)return toast('Оберіть двох різних людей');
 if(S.conf.some(c=>(c.a===CA&&c.b===CB)||(c.a===CB&&c.b===CA)))return toast('Така пара вже є');
 snap();S.conf.push({id:uid('c'),a:CA,b:CB,note:CN.trim()});const a=CA,b=CB;CA=CB=CN='';save();if(SH&&SH.p){openSh({t:'p',id:SH.p})}else{openSh({t:'set',tab:'rul'})}
 const ds=Object.keys(S.days).filter(d=>d>=today()&&allIds(S.days[d]).includes(a)&&allIds(S.days[d]).includes(b));
 if(ds.length)toast(`Ці люди вже разом на ${ds.length} ${pl(ds.length,'день','дні','днів')}`,{l:'Переставити',f:()=>{snap();refillDays(ds);save();R();toast('Переставлено',{l:'Скасувати',f:doUndo})}});
 else toast('Пару додано')}
function delConf(id){snap();S.conf=S.conf.filter(c=>c.id!==id);save();R()}

/* ---------- вкладка «Облік» ---------- */
/* ---------- статистика: таблиці по днях місяця (як у паперових відомостях) ---------- */
let STV='ch';
const isSgt=p=>p.r&&p.r!=='sol';
function stLists(){const A=active(),CH=S.types.find(isCH),DK=S.types.find(isDK),CFs=S.types.filter(T=>isCF(T)&&!isCG(T)),/* гуртожиток (ЧГ, ПЧГ) сюди не входить — його видно в «Хлопцях» і в групах */G0=groups(),L=[];
 if(CH)L.push(['ch','ЧК, ЧФ, ПЧФ',A.filter(p=>can(p,CH)||CFs.some(T=>can(p,T)||canPF(p,T)))]);
 if(DK)L.push(['dm','Хлопці',A.filter(p=>p.k==='m'&&can(p,DK))],['df','Дівчата',A.filter(p=>p.k==='f'&&can(p,DK))]);
 G0.forEach(g=>L.push(['g:'+g,g||'Без групи',A.filter(p=>p.g===g)]));return L}
function St(){const M=MONTH,N=dim(M),T=today(),L=stLists();if(!L.some(l=>l[0]===STV))STV=L[0][0];
 const seg=`<div class="stseg"><button class="${STM==='sum'?'':'on'}" onclick="STM='grid';R()">📅 По днях</button><button class="${STM==='sum'?'on':''}" onclick="STM='sum';R()">📊 Підсумки</button></div>`;
 const anb=canAn()?`<button class="sec wide" style="margin:0 0 8px" onclick="anOpen()">📄 Аналіз нарядів</button>`:'';
 if(STM==='sum')return monthNav()+seg+anb+Ss(1);
 const [k,title,P0]=L.find(l=>l[0]===STV);
 const P=P0.slice().sort((a,b)=>(a.g||'').localeCompare(b.g||'')||byName(a,b));
 let[y,m]=M.split('-').map(Number);m--;if(m<1){m=12;y--}const PM=y+'-'+pad(m);
 const tm=stats(M),tp=stats(PM),DS=[];for(let i=1;i<=N;i++)DS.push(M+'-'+pad(i));
 /* хто в якому наряді кожного дня */
 const duty={},LG={};DS.forEach(d=>{const x=S.days[d];if(!x)return;
  S.types.forEach(Ty=>{const sl=x.s[Ty.id];if(!sl)return;sl.ids.forEach((i,j)=>{if(!i)return;const c=stCode(Ty,isCF(Ty)&&j>0);(duty[i+'|'+d]=duty[i+'|'+d]||[]).push(c);if(!LG[c.k+c.c])LG[c.k+c.c]=[c.k,c.c,c.n]})});
  x.ex.forEach(e=>e.ids.forEach(i=>{if(!i)return;const c=cpN(e.n)?stCP('ЧП'):{k:'+',c:'#777',s:e.n.slice(0,6),n:'Разовий наряд'};(duty[i+'|'+d]=duty[i+'|'+d]||[]).push(c);if(!LG[c.k+c.c])LG[c.k+c.c]=[c.k,c.c,c.n]}))});Object.values(duty).forEach(L=>L.sort((a,b)=>(a.np||0)-(b.np||0)));stLeg=Object.values(LG);
 if(STS!=='g'){const z=q=>tm[q.id]?tm[q.id].mo:0;const q=(k,s)=>(a,b)=>s*((tm[a.id]||{})[k]-(tm[b.id]||{})[k])||byName(a,b);
  P.sort(STS==='lo'?(a,b)=>z(a)-z(b)||byName(a,b):STS==='hi'?(a,b)=>z(b)-z(a)||byName(a,b):q(...({th:['tot',-1],tl:['tot',1],we:['we',-1],ol:['last',1],nw:['last',-1]}[STS]||['mo',-1])))}
 let h=monthNav()+seg+anb+`<div class="chips stc">${L.map(([kk,t])=>`<button class="${kk===STV?'on':''}" onclick="STV='${ejs(kk)}';R()">${esc(t)}</button>`).join('')}</div>`;
 STW={title,P,DS,duty,leg:stLeg,M};
 if(canAn()&&P.length)h+=`<button class="sec wide" style="margin:0 0 8px" onclick="stWord()">⬇ Завантажити Word · ${esc(title)}</button>`;
 h+=`<div class="card" style="padding:10px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px"><b style="font-size:16px">${esc(title)}</b><span class="mu" style="font-size:13px">${P.length} ${pl(P.length,'людина','людини','людей')}</span></div>
 <div class="stbar"><input type="search" id="stq" placeholder="🔍 Прізвище" value="${esc(STQ)}" oninput="STQ=this.value;stF()" autocomplete="off"><select onchange="STS=this.value;R()" aria-label="Сортування">${STSO.map(([v,l])=>`<option value="${v}"${STS===v?' selected':''}>${l}</option>`).join('')}</select></div>`;
 if(!P.length)return h+`<div class="hint">Нікого немає.</div></div>`;
 /* весь місяць одразу: рядок з прізвищем, під ним смужка з 28–31 клітинок на всю ширину */
 const tipOf=(p,d)=>{const du=duty[p.id+'|'+d],o=offOn(p,d);return du?du.map(c=>c.n).join(', '):o?(o.hold?'не заступає безстроково':(o.note||(canEdit()?'відсутній':'не може заступити')))+(o.note&&o.hold?' ('+o.note+')':''):canEdit()?'вільний':vis(d)?'наряду немає':'ще не опубліковано'};
 const WK={};DS.forEach((d,i)=>{WK[d]=i%2?'b':'a'});
 const leg=`<div class="sgl">${stLeg.map(([k,c,n])=>`<span><i ${c==='transparent'?'class="np"':`style="background:${c}"`}>${esc(k)}</i>${esc(n.replace('Черговий ','Черг. ').replace('Помічник чергового факультету','Пом. ЧФ').replace('Помічник чергового гуртожитку','Пом. ЧГ'))}</span>`).join('')}<span><i class="off"></i>не може</span><span><i class="w"></i>вихідний</span></div>`;
 const hd=`<div class="sgr sgd">${DS.map(d=>{const n=+d.slice(8);return `<span class="${WK[d]} ${we(d)?'w':''}${d===T?' td':''}"><b>${n}</b><small>${WD[dow(d)].slice(0,2)}</small></span>`}).join('')}</div>`;
 h+=`<div class="hint" style="margin:8px 0 6px">Натисніть на клітинку — хто, коли і що. <b>м/м</b> — нарядів минулого місяця, <b>з/м</b> — за цей місяць. ЧП (Ч) показано, але не враховано.</div><div class="sgt" style="--n:${N}"><div class="sgh">${leg}${hd}</div>`;
 P.forEach(p=>{const zm=tm[p.id]?tm[p.id].mo:0,mm=tp[p.id]?tp[p.id].mo:0;
  h+=`<div class="sgp" data-n="${esc(p.name.toLowerCase())}"${STQ.trim()&&!p.name.toLowerCase().includes(STQ.trim().toLowerCase())?' hidden':''}><div class="sgn"${canEdit()?` onclick="openSh({t:'p',id:'${p.id}'})"`:''}><b>${esc(p.name)}</b><span class="mu">${RS[p.r]||''}${STV.startsWith('g:')?'':' · '+esc(p.g||'')}</span><span class="sgc">м/м ${mm} · з/м <b>${zm}</b></span></div>
  <div class="sgr">${DS.map(d=>{const du=duty[p.id+'|'+d],o=!du&&offOn(p,d),c=[we(d)?'w':'',d===T?'td':'',o?'off':'',du&&du[0].np?'np':''].join(' ').trim();
   return `<span class="${c} ${WK[d]}"${du&&!du[0].np?` style="--c:${du[0].c}"`:''} data-t="${esc(p.name+' · '+fdl(d)+' '+WD[dow(d)]+': '+tipOf(p,d))}" onclick="toast(this.dataset.t)">${du?`<i>${esc(du[0].k)}</i><em>${esc(du.map(c=>c.s).join('+'))}</em>`:''}</span>`}).join('')}</div></div>`});
 h+=`</div></div>`;
 return h}
let STM='grid',STS='g',STQ='';
const STSO=[['g','За алфавітом'],['hi','Найбільше за місяць'],['lo','Найменше за місяць'],['th','Найбільше за семестр'],['tl','Найменше за семестр'],['we','Найбільше у вихідні'],['ol','Найдовше без наряду'],['nw','Найнедавніше в наряді']];
function stF(){const q=STQ.trim().toLowerCase();document.querySelectorAll('.sgp').forEach(e=>e.hidden=!!q&&!e.dataset.n.includes(q))}
/* код і колір наряду для статистики */
const STC=['#6a58f0','#1c7f72','#a85f00','#c93a69','#2068d8','#8a5a2b','#417c1c','#9350af','#c0392b','#0f7a65'];
/* ЧП: просто «Ч» без кольорового тла (np) — щоб не кидалося в очі */
const stCP=n=>({k:'Ч',c:'transparent',s:'Ч',n,np:1});
function stCode(T,pf){if(noCnt(T))return stCP(T.name);
 if(isCG(T))return pf?{k:'г',c:'#64748b',s:pfS(T),n:pfN(T)}:{k:'Г',c:'#0b7fab',s:T.short,n:T.name};
 if(pf)return{k:'ф',c:'#8c6500',s:'ПЧФ',n:'Помічник чергового факультету'};
 if(isPR(T))return{k:'ПР',c:'#c0392b',s:T.short,n:T.name};
 const k=isCH(T)?'К':isDK(T)?'Д':isCP(T)?'П':isRI(T)?'Р':isCF(T)?'Ф':isVS(T)?'В':(T.short||'?')[0];
 const c=isCH(T)?STC[0]:isDK(T)?STC[1]:isCP(T)?STC[2]:isRI(T)?STC[3]:isCF(T)?STC[4]:isVS(T)?STC[6]:isPV(T)?STC[5]:STC[(S.types.indexOf(T)+7)%STC.length];
 return{k,c,s:T.short,n:isVS(T)?'Вартова служба':T.name}}
let stLeg=[];
/* сортування в «Підсумках»: SSK — колонка, SSD — 1 за зростанням, -1 за спаданням */
let SSK='n',SSD=1,SSA=false;/* SSA — увесь курс однією таблицею замість окремих груп */
const SSO=[['n|1','За алфавітом'],['mo|-1','Найбільше за місяць'],['mo|1','Найменше за місяць'],['tot|-1','Найбільше всього'],['tot|1','Найменше всього'],['we|-1','Найбільше у вихідні'],['last|1','Найдовше без наряду'],['last|-1','Найнедавніше в наряді']];
function ssBy(k){if(SSK===k)SSD=-SSD;else{SSK=k;SSD=k==='n'||k==='g'||k==='last'?1:-1}R()}
/* який семестр показувати: вибраний, якщо місяць на нього припадає; інакше — той, до якого належить місяць */
let SSEM=null;
const semDone=()=>semList().filter(r=>r.a<=today());
const semHasM=(r,M)=>r.a<=M+'-'+pad(dim(M))&&(!r.b||r.b>=M+'-01');
function ssSem(){const L=semDone(),k=L.find(x=>x.a===SSEM&&semHasM(x,MONTH));if(!k)SSEM=null;return k||L.slice().reverse().find(x=>semHasM(x,MONTH))||L[L.length-1]}
function ssPick(a){const r=semDone().find(x=>x.a===a);if(!r)return;SSEM=a;
 if(!semHasM(r,MONTH)){let M=curMonth();if(r.b){M=r.b.slice(0,7);if(+r.b.slice(8)<15){const P=addD(M+'-01',-1).slice(0,7);if(semHasM(r,P))M=P}}return setMonth(M)}R()}
function ssBtns(Q){const L=semDone().reverse();if(L.length<2)return'';
 return`<div class="stseg">${L.map((r,i)=>`<button class="${r.a===Q.a?'on':''}" onclick="ssPick('${r.a}')">${i===0?'Цей семестр':i===1?'Минулий семестр':r.a?fd(r.a)+'.'+r.a.slice(2,4)+' – '+fd(r.b)+'.'+r.b.slice(2,4):'до '+fd(r.b)+'.'+r.b.slice(2,4)}</button>`).join('')}</div>`}
function Ss(inner){const Q=ssSem(),oldS=!!Q.b&&Q.b<today(),nxS=semList().find(r=>r.a>today()),t=stats(MONTH,Q),m=+MONTH.slice(5),max=S.set.max,ed=canEdit();
 const val=p=>{const a=t[p.id];return SSK==='mo'?a.mo:SSK==='we'?a.we:SSK==='tot'?a.tot:SSK==='last'?(a.last||0):0};
 const cmp=(a,b)=>SSK==='n'?SSD*byName(a,b):SSK==='g'?SSD*(a.g||'').localeCompare(b.g||'')||byName(a,b):SSD*(val(a)-val(b))||byName(a,b);
 const th=(k,l)=>`<th onclick="ssBy('${k}')" style="cursor:pointer;user-select:none;white-space:nowrap"${SSK===k?' aria-sort="'+(SSD>0?'ascending':'descending')+'"':''}>${l}${SSK===k?(SSD>0?' ▲':' ▼'):''}</th>`;
 const cur=SSK+'|'+SSD;
 const pm=(()=>{let[y0,m0]=MONTH.split('-').map(Number);m0--;if(m0<1){m0=12;y0--}return y0+'-'+pad(m0)})(),tp=stats(pm,Q),tdn=oldS?dnum(Q.b)+1:dnum(today());
 let h=(inner?'':monthNav())+ssBtns(Q)+`<div class="stseg"><button class="${SSA?'':'on'}" onclick="SSA=false;if(SSK==='g')SSK='n',SSD=1;R()">По групах</button><button class="${SSA?'on':''}" onclick="SSA=true;R()">Весь курс</button></div><div class="stbar"><select onchange="const v=this.value.split('|');SSK=v[0];SSD=+v[1];R()" aria-label="Сортування" style="width:100%">${SSO.map(([v,l])=>`<option value="${v}"${v===cur?' selected':''}>${l}</option>`).join('')}${SSO.some(o=>o[0]===cur)?'':`<option selected>Своє сортування</option>`}</select></div><div class="hint">${oldS?`<b>Минулий семестр${Q.a?' з '+fdl(Q.a):''} по ${fdl(Q.b)} ${Q.b.slice(0,4)}.</b>`:`${Q.a?`<b>Семестр з ${fdl(Q.a)} ${Q.a.slice(0,4)}.</b> `:''}${Q.a===today()?'Він почався сьогодні, тому підсумки поки нульові.':`Рахуються лише наряди, які вже відбулися, — по ${fdl(addD(today(),-1))} включно.`} Сьогоднішній і заплановані сюди не входять.${nxS?` З ${fdl(nxS.a)} почнеться новий семестр: підсумки підуть заново, а ці лишаться за кнопкою «Минулий семестр».`:''}`} «${MN[m-1].slice(0,3)}.» — за вибраний місяць у межах семестру. «Вих.» — наряди за семестр у суботу, неділю, доданий вихідний і день перед ним. «Ост.» — останній наряд, навіть якщо він був у попередньому семестрі. Наряди, що «не рахуються», тут не враховано. Натисніть на назву колонки, щоб сортувати за нею.</div>`;
 h+='<div class="stgrid">';
 for(const g of SSA?[null]:oldS?[...new Set([...groups(),...S.people.filter(p=>p.gone&&t[p.id].tot).map(p=>p.g)])]:groups()){const L=(oldS?S.people.filter(p=>!p.gone||t[p.id].tot):active()).filter(p=>SSA||p.g===g).sort(cmp);if(!L.length)continue;
  const tots=L.map(p=>t[p.id].tot),mn=Math.min(...tots),mx=Math.max(...tots);
  h+=`<div class="stgc"><h3>${SSA?`Весь курс · ${L.length} ${pl(L.length,'людина','людини','людей')}`:esc(gName(g))}</h3><table class="sst"><tr>${th('n','Прізвище')}${SSA?th('g','Група'):''}${th('mo',MN[m-1].slice(0,3)+'.')}${th('we','Вих. (всього)')}${th('tot','Всього')}${th('last','Ост.')}<th class="dk">Мин. міс.</th><th class="dk">Без наряду, дн.</th></tr>`;
  const avg=L.reduce((z,p)=>z+t[p.id].mo,0)/L.length;
  L.forEach(p=>{const a=t[p.id],cl=a.mo>max||a.mo-avg>=1.5?'hi':avg-a.mo>=1.5?'lo':'';h+=`<tr${ed?` onclick="openSh({t:'p',id:'${p.id}'})" style="cursor:pointer"`:''}${p.id===ME?' class="me"':''}><td>${esc(p.name.replace(/[^\s-]{17,}/g,w=>w.replace(/(.{8})(?=.{6})/g,'$1\u00ad')))} <span class="rk">${p.gone?'вибув':RS[p.r]}</span></td>${SSA?`<td class="mu">${esc(p.g||'—')}</td>`:''}<td${cl?` class="${cl}"`:''}>${a.mo}</td><td>${a.we}</td><td>${a.tot}</td><td class="mu">${a.last?fd(new Date(a.last*864e5).toISOString().slice(0,10)):'—'}</td><td class="dk">${tp[p.id]?tp[p.id].mo:0}</td><td class="dk">${a.last?tdn-a.last:'—'}</td></tr>`});
  h+=`</table><div class="hint">У середньому ${avg.toFixed(1).replace('.',',')} за місяць: <b class="dng">червоним</b> — помітно більше, <b style="color:var(--lo)">синім</b> — помітно менше. Усього нарядів: від ${mn} до ${mx}${mx-mn<=1?' — рівномірно ✓':''}</div></div>`}
 h+='</div>';
 if(!active().length)h+=`<div class="card empty"><div class="hint">Людей ще не додано.</div></div>`;
 return h}

/* ---------- аналіз нарядів: таблиця навантаження у Word ----------
   Доступний редакторам і глядачам-офіцерам, курсантам — ні. Рахуються лише наряди, що вже відбулися (без ЧП), як у «Підсумках» */
const canAn=()=>canEdit()||(CST==='ready'&&ROLE==='vw'&&!!MYR&&MYR.kind==='officer');
let AN={per:'m',m:'',sem:null,g:'*'};
const anMonths=()=>{const c=curMonth(),L=[...new Set(Object.keys(S.days).map(d=>d.slice(0,7)))].filter(m=>m<=c);if(!L.includes(c))L.push(c);return L.sort().reverse()};
const mName=m=>MN[+m.slice(5)-1].toLowerCase()+' '+m.slice(0,4);
const fdy=d=>fd(d)+'.'+d.slice(0,4);
function anOpen(){if(!canAn())return;const L=anMonths();AN.m=L.includes(MONTH)?MONTH:L[0];AN.sem=ssSem().a;openSh({t:'an'})}
/* a–b — період; навантаження за рік — за 12 місяців, останній з яких той, яким закінчується період (щоб у січні рік не починався з нуля) */
function anData(){const Y=addD(today(),-1),all=Object.keys(S.days).filter(d=>cntIds(S.days[d]).length).sort();let a,z;
 if(AN.per==='m'){a=AN.m+'-01';z=AN.m+'-'+pad(dim(AN.m))}else{const r=semDone().find(x=>x.a===AN.sem)||semDone().pop();a=r.a||all[0]||today();z=r.b||Y}
 const b=z<Y?z:Y,yy=z.slice(0,7).split('-').map(Number),y0=ymd(new Date(yy[0],yy[1]-12,1)),n={},y={};
 all.forEach(d=>{if(d>b||(d<y0&&d<a))return;new Set(cntIds(S.days[d])).forEach(i=>{if(d>=a)n[i]=(n[i]||0)+1;if(d>=y0)y[i]=(y[i]||0)+1})});
 const mon=AN.per==='m'?1:Math.max(1,(dnum(b)-dnum(a)+1)/30.4375);
 const P=S.people.filter(p=>(AN.g==='*'||p.g===AN.g)&&(!p.gone||n[p.id])).sort(byName).map(p=>({p,n:n[p.id]||0,mo:(n[p.id]||0)/mon,yr:y[p.id]||0,nt:anNote(p,a,z)}));
 const av1=k=>P.length?P.reduce((s,r)=>s+r[k],0)/P.length:0;
 return{a,b,z,P,mo:av1('mo'),yr:av1('yr'),none:b<a}}
/* у примітці — дні відсутності; причину пишемо лише для відпустки й відрядження (їх вимагає зноска), інші — просто «відсутній» */
function anNote(p,a,z){const L=(p.off||[]).map(o=>({f:o.from&&o.from>a?o.from:a,t:o.to<z?o.to:z,n:o.note}));if(p.hold)L.push({f:p.hold.from>a?p.hold.from:a,t:z,n:p.hold.note});
 const T=L.filter(o=>o.f<=o.t).sort((x,y)=>x.f<y.f?-1:1).map(o=>(/відпуст/i.test(o.n||'')?'відпустка ':/відрядж/i.test(o.n||'')?'відрядження ':'відсутній ')+(o.f===o.t?fd(o.f):fd(o.f)+'–'+fd(o.t)));
 if(p.gone)T.unshift('вибув');return T.join('; ')}
const n1=v=>(Math.round(v*10)/10).toString().replace('.',',');
const anPer=D=>AN.per==='m'?`за ${mName(AN.m)} року`:`за період з ${fdy(D.a)} по ${fdy(D.b)}`;
const anWho=()=>AN.g==='*'?'курсу':AN.g?'групи '+AN.g:'без групи';
function anSem(v){AN.sem=v;R()}
function sheetAn(){if(!canAn())return null;const D=anData(),G0=groups(),sm=semDone().reverse();
 const seg=(L,v,f)=>`<div class="seg" style="margin-top:8px">${L.map(([k,t])=>`<button class="${k===v?'on':''}" aria-pressed="${k===v}" onclick="${f(k)}">${t}</button>`).join('')}</div>`;
 return`<div class="shh"><div><div class="sht">Аналіз нарядів</div><div class="mu">Навантаження на курсантів — таблиця у Word</div></div>${xBtn}</div>
 ${seg([['m','За місяць'],['s','За семестр']],AN.per,k=>`AN.per='${k}';R()`)}
 ${AN.per==='m'?`<select style="width:100%;margin-top:8px" aria-label="Місяць" onchange="AN.m=this.value;R()">${anMonths().map(m=>`<option value="${m}"${m===AN.m?' selected':''}>${MN[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join('')}</select>`
 :`<select style="width:100%;margin-top:8px" aria-label="Семестр" onchange="anSem(this.value)">${sm.map(r=>`<option value="${r.a}"${r.a===AN.sem?' selected':''}>${r.b?(r.a?'Семестр '+fdy(r.a)+' – ':'Семестр до ')+fdy(r.b):r.a?'Цей семестр (з '+fdy(r.a)+')':'Від початку графіка'}</option>`).join('')}</select>`}
 ${seg([['*','Весь курс'],['g','Група']],AN.g==='*'?'*':'g',k=>k==='*'?`AN.g='*';R()`:`if(AN.g==='*')AN.g=groups()[0]||'';R()`)}
 ${AN.g==='*'?'':`<select style="width:100%;margin-top:8px" aria-label="Група" onchange="AN.g=this.value;R()">${G0.map(g=>`<option value="${esc(g)}"${g===AN.g?' selected':''}>${esc(gName(g))}</option>`).join('')}</select>`}
 ${D.none||!D.P.length?`<div class="hint" style="margin-top:12px">${D.none?'За цей період ще немає нарядів, що вже відбулися.':'Людей у цьому списку немає.'}</div>`:`
 <button class="pri" style="margin-top:12px" onclick="anWord()">⬇ Завантажити Word</button>
 <div class="hint">Враховано наряди, що вже відбулися, з ${fdy(D.a)} по ${fdy(D.b)}; ЧП не рахується. «За рік» — за останні 12 місяців. У середньому на одного: <b>${n1(D.mo)}</b> за місяць, <b>${n1(D.yr)}</b> за рік.</div>
 <table class="sst ant"><tr><th>№</th><th>П.І.Б.</th><th>Нарядів</th><th>За місяць</th><th>За рік</th></tr>${D.P.map((r,i)=>`<tr><td class="mu">${i+1}</td><td>${esc(r.p.name)}${r.nt?`<br><small class="mu">${esc(r.nt)}</small>`:''}</td><td>${r.n}</td><td>${n1(r.mo)}</td><td>${r.yr}</td></tr>`).join('')}</table>`}`}
/* документ за зразком: Times New Roman 12, поля 2 см, шість колонок */
function anXml(D){const x=s=>esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')),W=[650,2000,1800,1900,1900,1388];
 const run=(t,b,sz)=>`<w:r><w:rPr>${b?'<w:b/><w:bCs/>':''}<w:sz w:val="${sz||24}"/><w:szCs w:val="${sz||24}"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
 const par=(t,sp,o)=>`<w:p><w:pPr><w:spacing ${sp}/>${o&&o.c?'<w:jc w:val="center"/>':''}</w:pPr>${run(t,o&&o.b,o&&o.sz)}</w:p>`;
 const cell=(t,i,b,c)=>`<w:tc><w:tcPr><w:tcW w:w="${W[i]}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${par(t,'w:before="0" w:after="0"',{c,b})}</w:tc>`;
 const row=(L,h)=>`<w:tr><w:trPr><w:cantSplit/>${h?'<w:tblHeader/>':''}</w:trPr>${L.map((t,i)=>cell(t,i,h,h||i!==1)).join('')}</w:tr>`;
 const bd=['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join(''),mg=['top','left','bottom','right'].map(k=>`<w:${k} w:w="60" w:type="dxa"/>`).join('');
 return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`
 +par('Середнє навантаження на одного курсанта:','w:before="0" w:after="0"')+par(`за місяць ${n1(D.mo)} нарядів;`,'w:before="120"')+par(`за рік ${n1(D.yr)} нарядів.`,'w:before="120"')+par('','w:after="240"')
 +par(`За особовий склад курсантів (спортсменів) ${anWho()} ${anPer(D)}:`,'w:after="200"',{c:1,b:1})
 +`<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${bd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>${mg}</w:tblCellMar></w:tblPr><w:tblGrid>${W.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
 +row(['№ з/п','П.І.Б.','Несення служби в добовому наряді (кількість)','Середнє навантаження за місяць','Середнє навантаження за рік','Примітка'],1)
 +D.P.map((r,i)=>row([i+1+'.','Курсант '+r.p.name,r.n,n1(r.mo),r.yr,''])).join('')+`</w:tbl>`
 +par('*При підрахуванні навантажень за рік брати до уваги періоди відпусток та відряджень о/с.','w:before="200"',{sz:20})
 +`<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`}
/* .docx — це zip; пишемо його без стиснення самі, щоб не підключати бібліотеку */
function zipOf(F){const E=new TextEncoder(),C=[],D=[];let off=0;
 const crc=u=>{let c=~0;for(const v of u){c^=v;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xEDB88320:0)}return~c>>>0};
 const hd=(sig,L)=>{const b=new DataView(new ArrayBuffer(4+L.reduce((s,z)=>s+z[0],0)));b.setUint32(0,sig,true);let p=4;L.forEach(([n,v])=>{n===2?b.setUint16(p,v,true):b.setUint32(p,v,true);p+=n});return new Uint8Array(b.buffer)};
 const t=new Date(),dt=(t.getFullYear()-1980)<<9|(t.getMonth()+1)<<5|t.getDate(),tm=t.getHours()<<11|t.getMinutes()<<5|t.getSeconds()>>1;
 F.forEach(([n,s])=>{const N=E.encode(n),B=E.encode(s),q=[[2,20],[2,0x800],[2,0],[2,tm],[2,dt],[4,crc(B)],[4,B.length],[4,B.length],[2,N.length],[2,0]],h=hd(0x04034b50,q);
  D.push(h,N,B);C.push(hd(0x02014b50,[[2,20],...q,[2,0],[2,0],[2,0],[4,0],[4,off]]),N);off+=h.length+N.length+B.length});
 const cs=C.reduce((s,u)=>s+u.length,0);return new Blob([...D,...C,hd(0x06054b50,[[2,0],[2,0],[2,F.length],[2,F.length],[4,cs],[4,off],[2,0]])],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}
function anDoc(D){return docxOf(anXml(D))}
function docxOf(body){const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',O='http://schemas.openxmlformats.org/',M='application/vnd.openxmlformats-officedocument.wordprocessingml.';
 return zipOf([['[Content_Types].xml',`${X}<Types xmlns="${O}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${M}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${M}styles+xml"/></Types>`],
 ['_rels/.rels',`${X}<Relationships xmlns="${O}package/2006/relationships"><Relationship Id="rId1" Type="${O}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
 ['word/_rels/document.xml.rels',`${X}<Relationships xmlns="${O}package/2006/relationships"><Relationship Id="rId1" Type="${O}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
 ['word/styles.xml',`${X}<w:styles xmlns:w="${O}wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="uk-UA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`],
 ['word/document.xml',body]])}
function anWord(){if(!canAn())return;const D=anData();if(D.none||!D.P.length)return toast('За цей період даних немає');
 const a=document.createElement('a');a.href=URL.createObjectURL(anDoc(D));
 a.download=`Аналіз нарядів ${anWho()} ${AN.per==='m'?mName(AN.m):fdy(D.a)+'-'+fdy(D.b)}.docx`.replace(/[\\/:*?"<>|]/g,'');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Файл Word збережено')}

/* ---------- статистика «По днях» у Word ---------- */
let STW=null;
function stXml(D){const x=s=>esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')),N=D.DS.length,dw=Math.floor((15704-450-2400-600)/N),W=[450,2400,...D.DS.map(()=>dw),600];
 const par=(t,o={})=>`<w:p><w:pPr><w:spacing w:before="0" w:after="${o.a||0}"/>${o.l?'':'<w:jc w:val="center"/>'}</w:pPr><w:r><w:rPr>${o.b?'<w:b/><w:bCs/>':''}<w:sz w:val="${o.sz||16}"/><w:szCs w:val="${o.sz||16}"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r></w:p>`;
 const cell=(t,i,o={})=>`<w:tc><w:tcPr><w:tcW w:w="${W[i]}" w:type="dxa"/>${o.f?`<w:shd w:val="clear" w:color="auto" w:fill="${o.f}"/>`:''}<w:vAlign w:val="center"/></w:tcPr>${par(t,o)}</w:tc>`;
 const fill=i=>i>1&&i<N+2&&we(D.DS[i-2])?'D9D9D9':'';
 const row=(L,o={})=>`<w:tr><w:trPr><w:cantSplit/>${o.h?'<w:tblHeader/>':''}</w:trPr>${L.map((t,i)=>cell(t,i,{b:o.h,f:fill(i),l:i===1&&!o.h})).join('')}</w:tr>`;
 const bd=['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join(''),mg=['top','left','bottom','right'].map(k=>`<w:${k} w:w="20" w:type="dxa"/>`).join('');
 return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`
 +par(`Наряди за ${mName(D.M)} року · ${D.title}`,{b:1,sz:24,a:160})
 +`<w:tbl><w:tblPr><w:tblW w:w="${W.reduce((s,w)=>s+w,0)}" w:type="dxa"/><w:tblBorders>${bd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>${mg}</w:tblCellMar></w:tblPr><w:tblGrid>${W.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
 +row(['№','П.І.Б.',...D.DS.map(d=>+d.slice(8)),'Всього'],{h:1})
 +D.P.map((p,n)=>{let k=0;const C=D.DS.map(d=>{const du=D.duty[p.id+'|'+d];if(!du)return'';k+=du.length;return du.map(c=>c.k).join('+')});return row([n+1,p.name,...C,k])}).join('')+'</w:tbl>'
 +par(D.leg.map(([k,c,n])=>k+' — '+n).join('; '),{l:1,sz:16})
 +`<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="284" w:footer="284" w:gutter="0"/></w:sectPr></w:body></w:document>`}
function stWord(){if(!canAn()||!STW||!STW.P.length)return;
 const a=document.createElement('a');a.href=URL.createObjectURL(docxOf(stXml(STW)));
 a.download=`Наряди по днях ${STW.title} ${mName(STW.M)}.docx`.replace(/[\\/:*?"<>|]/g,'');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Файл Word збережено')}

/* ---------- налаштування ---------- */
/* закладки налаштувань редактора; глядач бачить лише тему й обліковий запис */
/* налаштування — список розділів, розгорнуто щонайбільше один; SETT — який саме ('' — усі згорнуті) */
let SETT='';
function setTb(k){SETT=SETT===k?'':k;CF='';WK=WW='';R();const e=$('sb'),b=$('set_'+k);if(!e||!b||!SETT)return;
 /* розділ вище міг згорнутися — повертаємо заголовок натиснутого в поле зору */
 const y=b.getBoundingClientRect().top-e.getBoundingClientRect().top;if(y<0||y>e.clientHeight*.6)e.scrollTop+=y-12}
function sheetSet(){const ed=canEdit(),np=ACC.filter(x=>x.status==='pending').length,hd=`<div class="shh"><div class="sht">Налаштування</div>${xBtn}</div>`;
 const ns=supN(),SP=MODE==='cloud'?[['sup','Технічна підтримка']]:[];
 const TB=ed?[['me','Профіль'],['thm','Оформлення'],['ppl','Додати людей'],['rul','Правила складання'],...(MODE==='cloud'?[['acc','Доступ']]:[]),['hist','Історія змін'],['bk','Резервні копії'],...SP]:[['me','Профіль'],...SP,['thm','Оформлення']];
 return hd+`<div class="gs sets">${TB.map(([id,t])=>{const op=id===SETT;return`<div id="set_${id}"><button class="foldh" onclick="setTb('${id}')" aria-expanded="${op}"><span class="st" style="margin:0">${t}</span><span class="mu" style="font-size:13px">${id==='acc'&&np?`<b class="bdg">${np} ${pl(np,'заявка','заявки','заявок')}</b> `:''}${id==='sup'&&ns&&!(op&&!ed)?`<b class="bdg">${ed?ns+' '+pl(ns,'нове','нові','нових'):'є відповідь'}</b> `:''}${op?'сховати ▾':'показати ▸'}</span></button>${op?`<div>${setSec(id)}</div>`:''}</div>`}).join('')}</div>`}
function setSec(k){let h='';
 if(k==='sup')return supSec();
 if(k==='thm')return h+skinSec()+`<div class="st">Світла чи темна</div><div class="seg">${[['auto','Як у системі'],['light','Світла'],['dark','Темна']].map(([v,l])=>`<button class="${THEME===v?'on':''}" onclick="THEME='${v}';localStorage.setItem(LS_THEME,THEME);R()">${l}</button>`).join('')}</div>`;
 if(k==='ppl')return h+addForm();
 if(k==='rul')return h+`<label class="fld"><span>Ліміт нарядів на місяць</span><input type="number" min="1" max="15" value="${S.set.max}" onchange="setMax(this.value)"></label>
 <div class="hint">Понад ліміт автоматично ставить лише тоді, коли інших вільних людей для наряду не лишилось. Хто відстав, бо не заступав 7 днів чи більше (відрядження, хвороба), може взяти до ${LAGX} нарядів понад ліміт, доки не наздожене інших.</div>`+semBox()+confBox();
 if(k==='acc')return h+`<div class="st">Що бачать глядачі</div>
 <label class="fld"><span>Графік наперед</span><select onchange="setVd(this.value)" style="width:auto">${[0,1,2,3,4,5,6,7,10,14,21,30].map(n=>`<option value="${n}"${(S.set.vd||0)===n?' selected':''}>${n?n+' '+pl(n,'день','дні','днів'):'усі дні'}</option>`).join('')}</select></label>
 <div class="hint">${S.set.vd?`Зараз глядачі бачать дні до <b>${fdl(visTo())}</b> включно (рахуючи від сьогодні). Минулі дні видно завжди.`:'Глядачі бачать увесь складений графік.'} Редактор завжди бачить усе.</div>
 <div class="hint">На кожному дні глядачі бачать значок: затверджено, не затверджено чи змінено.</div>`+accSec();
 if(k==='hist')return h+histSec();
 if(k==='bk')return h+`<div class="hint">Щодня зберігається копія графіка на 00:00 — її можна повернути за будь-який день останнього місяця.</div>
 <button class="sec wide" onclick="DL=null;BKN=7;BKD=BKW='';openSh({t:'bk'})" style="margin:0 0 8px">🗓 Резервні копії за місяць (00:00 кожного дня)</button>`;
 if(MODE==='cloud'&&ROLE)h+=meHtml();
 if(MODE==='cloud'&&ROLE)h+=`<div class="st">Обліковий запис</div><div class="hint">Ви увійшли як ${(window.CLOUD&&window.CLOUD.email&&window.CLOUD.email())?'<b>'+esc(window.CLOUD.email().replace(/@naryad\.local$/,' (спільний код)'))+'</b> · ':''}${ROLE==='ed'?'<b>редактор</b> — можете змінювати графік':'<b>перегляд</b> — лише дивитися'}. Зміни бачать усі одразу.</div><button class="wide out" onclick="logout()">Вийти</button>`;
 else if(MODE==='local')h+=`<div class="st">Спільний доступ</div><div class="hint">Зараз дані лише на цьому пристрої. Щоб інші бачили той самий графік і могли його редагувати, підключіть спільну базу — інструкція у файлі SETUP.md.</div>`;
 return h}
/* дати початку семестрів */
let SEMD='';
function semBox(){const L=S.set.sem||[],T=today();return`<div class="st">Семестри</div>${L.map(d=>`<div class="cf"><span><b>з ${fdl(d)} ${d.slice(0,4)}</b>${d>T?' · ще не почався':semOf(T).a===d?' · триває':''}</span><button class="sec sm${CF==='sem'+d?' dng':''}" onclick="semDel('${d}')">${CF==='sem'+d?'Точно прибрати?':'Прибрати'}</button></div>`).join('')||'<div class="hint">Дат ще немає — статистика рахується від самого початку.</div>'}
 <div class="row2" style="align-items:center;margin-top:8px"><input type="date" id="sem_d" value="${esc(SEMD)}" onchange="SEMD=this.value" aria-label="Початок семестру"><button class="sec" onclick="semAdd()">＋ Додати семестр</button></div>
 <div class="hint">З цієї дати підсумки й черга на автоматичний підбір рахуються заново. Графік і наряди минулих семестрів лишаються. Ліміт на місяць — календарний, він від семестру не залежить.</div>`}
function semAdd(){if(!canEdit())return;const d=($('sem_d')||{}).value||'';if(!isDate(d))return toast('Вкажіть дату початку семестру');if((S.set.sem||[]).includes(d))return toast('Така дата вже є');
 if(Math.abs(dnum(d)-dnum(today()))>800)return toast('Перевірте рік: '+d.slice(0,4));
 const nr=(S.set.sem||[]).find(z=>Math.abs(dnum(z)-dnum(d))<45);if(nr)return toast(`Надто близько до семестру з ${fdl(nr)} ${nr.slice(0,4)}. Щоб перенести дату — спершу приберіть стару`);
 snap();S.set.sem=[...(S.set.sem||[]),d].sort();SEMD='';save();R();toast('Семестр з '+fdl(d)+' додано.'+semRe(d),{l:'Скасувати',f:doUndo})}
/* графік після дати семестру вже складено за старою чергою — підказати перескласти */
const semRe=d=>Object.keys(S.days).some(k=>k>today()&&k>=d&&allIds(S.days[k]).length)?' Графік після цієї дати вже складено — перескладіть його, щоб черга врахувала зміну':'';
/* семестр триває понад 5 місяців, а наступного не вказано */
function semDue(){const T=today(),L=semList();if(L.some(r=>r.a>T))return 0;const a=semOf(T).a||Object.keys(S.days).sort()[0];return a&&dnum(T)-dnum(a)>150?a:0}
function semDel(d){if(!canEdit()||!ask('sem'+d))return;snap();S.set.sem=(S.set.sem||[]).filter(x=>x!==d);save();R();toast('Дату прибрано.'+semRe(d),{l:'Скасувати',f:doUndo})}
function setMax(v){S.set.max=Math.max(1,Math.min(15,v|0||3));save();R()}
function exp(){const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'}),a=document.createElement('a');
 a.href=URL.createObjectURL(b);a.download='naryad-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('Файл збережено')}
function imp(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{let o;try{o=JSON.parse(r.result)}catch(e){return toast('Це не файл резервної копії')}
  if(!o||!Array.isArray(o.people))return toast('Це не файл резервної копії');
  snap();S=migrate(o);CEMPTY=false;save();closeSh();R();toast(`Відновлено: ${S.people.length} людей`,{l:'Скасувати',f:doUndo})};
 r.readAsText(f);inp.value=''}

/* ---------- внесення нарядів з тексту (наприклад, з документа Word) ----------
   Рядок: «Прізвище І.Б. дк:06.09 06.11;чк:10.11;ПР:10.11 20.11». Рік — поточний (дата пізніше за сьогодні — минулого року).
   ЧК і ДК цього дня замінюються тими, хто в тексті; ПР — окремий наряд «Поза ротою» (створюється, якщо його ще немає). */
let IMT='',IMP=null;
const imNorm=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-яіїєґ]/g,'');
function prCreate(q){let T=S.types.find(isPR);if(T)return T;if(!canEdit())return null;if(!q)snap();
 T=normType({id:uid('t'),name:'Поза ротою',short:'ПР',man:true,slots:1,cats:['f','m'],comp:'',same:false,cnt:true,wd:[],o:S.types.length},S.types.length);S.types.push(T);
 if(!q){save();R();toast('Додано наряд «Поза ротою» (ПР): ставиться вручну у вікні дня, рахується в обліку',{l:'Скасувати',f:doUndo})}return T}
const imTypes=()=>{const CH=S.types.find(isCH);return{CH,DK:(CH&&dkOf(CH))||dkList()[0],PR:S.types.find(isPR)}};
function imParse(txt){const T0=today(),y0=+T0.slice(0,4),by={},err=[],empty=[],ppl=new Set(),rows={},KT={'дк':'dk','чк':'ch','пр':'pr'};
 S.people.forEach(p=>{const k=imNorm(p.name);(by[k]=by[k]||[]).push(p)});
 String(txt||'').split(/\r?\n/).forEach(l0=>{const l=l0.replace(/\s+/g,' ').trim();if(!l)return;
  const m=l.match(/(дк|чк|пр)\s*[:;]/i),name=(m?l.slice(0,m.index):l).trim(),L=by[imNorm(name)]||[];
  if(!L.length){const su=name.toLowerCase().split(' ')[0],C=su?S.people.filter(q=>!q.gone&&q.name.toLowerCase().split(' ')[0]===su):[];err.push(C.length?`«${name}» — допишіть ініціали, як у списку: ${C.slice(0,3).map(q=>q.name).join(', ')}; рядок пропущено`:`«${name||l}» — такої людини немає у списку, рядок пропущено`);return}
  if(L.length>1){err.push(`«${name}» — у списку кілька людей з таким прізвищем, рядок пропущено`);return}
  const p=L[0];if(!m){empty.push(p.name);return}
  const parts=l.slice(m.index).split(/(дк|чк|пр)\s*[:;]/i);
  for(let i=1;i<parts.length;i+=2){const k=KT[parts[i].toLowerCase()],re=/(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?/g;let z;
   const seg=(parts[i+1]||'').trim();if(!/\d{1,2}\.\d{1,2}/.test(seg))err.push(`${p.name}: після «${parts[i]}:» ${seg?`«${seg.slice(0,30)}» — не дата`:'немає дат'}, пропущено`);
   while((z=re.exec(parts[i+1]||''))){const dd=+z[1],mm=+z[2],y=z[3]?(+z[3]<100?2000+ +z[3]:+z[3]):y0;
    if(mm<1||mm>12||dd<1||dd>dim(y+'-'+pad(mm))){err.push(`${p.name}: дата «${z[0]}» — такої немає, пропущено`);continue}
    let d=y+'-'+pad(mm)+'-'+pad(dd);if(!z[3]&&d>T0)d=(y-1)+d.slice(4);
    const r=rows[d]||(rows[d]={ch:[],dk:[],pr:[]});if(!r[k].includes(p.id))r[k].push(p.id);ppl.add(p.id)}}});
 const dup=[];Object.keys(rows).sort().forEach(d=>{const r=rows[d],seen={};['ch','dk','pr'].forEach(k=>r[k].forEach(i=>{if(seen[i])dup.push(`${nm(i)}: ${fd(d)} — і ${seen[i]}, і ${k==='ch'?'ЧК':k==='dk'?'ДК':'ПР'}`);else seen[i]=k==='ch'?'ЧК':k==='dk'?'ДК':'ПР'}))});
 return{rows,err,empty,dup,ppl:ppl.size}}
function imCheck(){const e=$('imt');if(e)IMT=e.value;if(!IMT.trim())return toast('Вставте текст з нарядами');IMP=imParse(IMT);R()}
function imPreview(){const P=IMP,{CH,DK,PR}=imTypes(),D=Object.keys(P.rows).sort(),c={ch:0,dk:0,pr:0};let rep=0;
 D.forEach(d=>{const r=P.rows[d],x=S.days[d];['ch','dk','pr'].forEach(k=>c[k]+=r[k].length);
  [[CH,r.ch],[DK,r.dk]].forEach(([T,ids])=>{const o=T&&ids.length&&x&&x.s[T.id]?x.s[T.id].ids.filter(Boolean):[];if(o.length&&(o.length!==ids.length||o.some(i=>!ids.includes(i))))rep++})});
 const n=c.ch+c.dk+c.pr,miss=[];if(c.ch&&!CH)miss.push('черговий курсу (ЧК)');if(c.dk&&!DK)miss.push('днювальні (ДК)');
 let h=`<div id="imr" class="card" style="margin-top:10px">`;
 if(!n)h+=`<div class="hint">Нарядів у тексті не знайдено.</div>`;
 else h+=`<div><b>${P.ppl} ${pl(P.ppl,'людина','людини','людей')}, ${D.length} ${pl(D.length,'день','дні','днів')}</b> · з ${fdl(D[0])} ${D[0].slice(0,4)} по ${fdl(D[D.length-1])} ${D[D.length-1].slice(0,4)}</div>
  <div class="hint">ЧК: ${c.ch} · ДК: ${c.dk} · ПР (поза ротою): ${c.pr} — разом ${n} ${pl(n,'наряд','наряди','нарядів')}</div>`
  +(c.pr&&!PR?`<div class="hint">Буде створено наряд «Поза ротою» (ПР) — ставиться вручну, рахується в обліку і статистиці.</div>`:'')
  +(rep?`<div class="warnbox">У ${rep} ${pl(rep,'випадку','випадках','випадках')} цього дня в графіку вже стоять інші ЧК або ДК — їх буде замінено тими, хто в тексті.</div>`:'');
 if(miss.length)h+=`<div class="warnbox">Немає виду наряду: ${miss.join(', ')}. Додайте його в «Налаштування нарядів».</div>`;
 const W=[...P.err,...P.dup.map(s=>s+' (у двох нарядах одного дня)')];
 if(W.length)h+=`<div class="warnbox"><b>Зауваження</b><ul>${W.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`;
 if(P.empty.length)h+=`<div class="hint">Без нарядів: ${P.empty.map(esc).join(', ')}</div>`;
 if(n&&!miss.length)h+=`<button class="pri" style="margin-top:8px" onclick="imApply()">Внести ${n} ${pl(n,'наряд','наряди','нарядів')} у графік</button><div class="hint">Внесені люди позначаються як поставлені вручну (📌). Усе можна скасувати кнопкою «Скасувати» в повідомленні або ↶.</div>`;
 return h+`</div>`}
function sheetImp(){if(!canEdit())return null;
 return`<div class="shh"><div><div class="sht">Внести наряди з тексту</div><div class="mu">Наприклад, скопійовані з документа Word</div></div>${xBtn}</div>
 <div class="hint">Кожна людина — з нового рядка: прізвище з ініціалами, далі вид наряду і дати. Види: <b>дк</b> — днювальний, <b>чк</b> — черговий курсу, <b>ПР</b> — поза ротою. Приклад:<br><b>Прізвище І.П. дк:06.09 06.11 27.11;ПР:10.11 20.11</b></div>
 <textarea id="imt" rows="10" placeholder="Вставте сюди текст" oninput="IMT=this.value;IMP=null;const r=$('imr');if(r)r.remove()">${esc(IMT)}</textarea>
 <button class="sec wide" style="margin-top:8px" onclick="imCheck()">Перевірити</button>${IMP?imPreview():''}`}
function imApply(){if(!canEdit()||!IMP)return;const P=IMP,{CH,DK}=imTypes();snap('перед внесенням нарядів з тексту');
 const PR=Object.values(P.rows).some(r=>r.pr.length)?prCreate(1):null,fk=i=>{const p=PP(i);return p&&p.k==='f'?0:1};let n=0;
 Object.keys(P.rows).sort().forEach(d=>{const r=P.rows[d],x=mk(d);
  [[CH,r.ch],[DK,r.dk.slice().sort((a,b)=>fk(a)-fk(b))],[PR,r.pr]].forEach(([T,ids])=>{if(!T||!ids.length)return;
   const sl=x.s[T.id]||(x.s[T.id]={ids:[],pin:[]});if(sched(T,d))delete sl.on;else sl.on=true;
   if(ids.length===T.slots)delete sl.n;else sl.n=ids.length;sl.ids=ids.slice();sl.pin=ids.map(()=>true);delete sl.comp;n+=ids.length;
   x.imp=[...new Set([...(Array.isArray(x.imp)?x.imp:[]),...ids])]})});
 const k=Object.keys(P.rows).length;IMT='';IMP=null;save();closeSh();R();
 toast(`Внесено ${n} ${pl(n,'наряд','наряди','нарядів')} за ${k} ${pl(k,'день','дні','днів')}`,{l:'Скасувати',f:doUndo})}

/* ---------- старт ---------- */
R();scrollToday();
/* автооновлення. Дані приходять наживо самі; тут — нова версія сайту, з'єднання після «сну» телефона й зміна доби.
   Щохвилини питаємо лише заголовок сторінки (ETag, менше 1 КБ); саму сторінку читаємо, коли він змінився. Сторінка перезавантажується сама,
   коли людина не торкається екрана й нічого не відкрито та не введено, і повертається на те саме місце. */
const APPV=(((document.querySelector('script[src*="app.js"]')||{}).src||'').match(/v=(\d+)/)||[])[1];
let UPV='',UPE='',UPT=0,UPN=false,ACTT=Date.now(),HIDT=0,DAYT=today();
['pointerdown','touchmove','keydown','wheel','scroll'].forEach(e=>addEventListener(e,()=>{ACTT=Date.now()},{passive:true,capture:true}));
async function chkUpd(){if(!APPV||!navigator.onLine)return;UPT=Date.now();
 try{const h=await fetch('./?u=1',{method:'HEAD',cache:'no-store'}),e=(h.ok&&h.headers.get('etag'))||'';if(e&&e===UPE&&!window.__stale)return;
  const g=await fetch('./?u=1',{cache:'no-store'}),t=g.ok?await g.text():'';const v=(t.match(/app\.js\?v=(\d+)/)||[])[1];
  /* запам'ятовуємо лише коли заголовок і сторінка — з однієї версії */if(v&&g.headers.get('etag')===e)UPE=e;UPV=v&&(v!==APPV||window.__stale)?v:'';if(UPV)updTry()}catch(e){}}
const updBusy=()=>{const a=document.activeElement;return!!SH||!!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))||[...document.querySelectorAll('input[type=text],input[type=search],textarea')].some(e=>e.value)};
function updGo(){try{sessionStorage.setItem('updTo',UPV);sessionStorage.setItem('updAt',JSON.stringify({t:Date.now(),tab,m:MONTH,y:Math.round(scrollY),p:PASTO,stm:STM,stv:STV,sts:STS}))}catch(e){}location.reload()}
/* back — щойно повернулися на вкладку: оновлюємо одразу; інакше чекаємо паузи (редакторові, який може скасувати дію, — довшої) */
function updTry(back){if(!UPV||document.hidden)return;let done='';try{done=sessionStorage.getItem('updTo')}catch(e){done=UPV}
 if(done!==UPV&&!updBusy()&&(back||Date.now()-ACTT>(canEdit()&&(UNDO||UST.length||RST.length)?120e3:15e3)))return updGo();
 if(!UPN&&(done===UPV||updBusy())){UPN=true;toast('Вийшла нова версія сайту',{l:'Оновити',f:updGo})}}
/* після самостійного оновлення — та сама вкладка, місяць і місце */
let UPB=null;try{const o=JSON.parse(sessionStorage.getItem('updAt')||'null');sessionStorage.removeItem('updAt');if(o&&Date.now()-o.t<60e3){UPB=o;if(/^[a-z]$/.test(o.tab))tab=o.tab;if(/^\d{4}-\d\d$/.test(o.m))MONTH=o.m;PASTO=!!o.p;STM=o.stm||STM;STV=o.stv||STV;STS=o.sts||STS}}catch(e){}
function updBack(){if(!UPB)return false;const y=UPB.y;UPB=null;setTimeout(()=>scrollTo(0,y),40);return true}
/* телефон «заснув» — з'єднання з базою могло завмерти, відкриваємо його наново й отримуємо пропущені зміни */
/* не під час входу й заявки: перепідключення обриває запити «хто ця людина» та список груп */
let RSYT=0;function resync(){if(!(CST==='ready'||(CST==='wait'&&CWAIT!=='new'))||Date.now()-RSYT<30e3||!window.CLOUD||!window.CLOUD.resync)return;RSYT=Date.now();window.CLOUD.resync().then(aheadLoad).catch(()=>{})}
function wake(){if(DAYT!==today()){DAYT=today();safeR();aheadLoad()}
 if(HIDT&&Date.now()-HIDT>60e3)resync();
 HIDT=0;if(UPV)updTry(true);else chkUpd().then(()=>updTry(true))}
document.addEventListener('visibilitychange',()=>{if(document.hidden)HIDT=Date.now();else wake()});
addEventListener('pageshow',e=>{if(e.persisted){HIDT=1;wake()}});
addEventListener('online',()=>{resync();chkUpd()});
setTimeout(chkUpd,3000);
setInterval(()=>{if(document.hidden)return;if(DAYT!==today()){DAYT=today();safeR();aheadLoad()}
 if(UPV)updTry();else if(Date.now()-UPT>=60e3)chkUpd()},5000);
/* ---------- рухомі ефекти, версія 234 ---------- */
const FXM=matchMedia('(prefers-reduced-motion: reduce)');
const FXE={ny:['❄','✨','⭐','❅','🎄'],winter:['❄','❅','✦','❆'],spring:['🌸','🌱','✿','🦋'],summer:['🌻','☀️','🦋','🍉'],autumn:['🍁','🍂','🍄','🌰'],love:['❤','💕','💗','💌'],velyk:['🥚','🐣','🌿','🌷'],nadpsu:['★','✦','🛡️','★'],filolog:['А','Ї','Є','Ґ','Ж','Щ','✒️'],psykh:['💭','💡','💜','Ψ'],inzhener:['⚙️','🔩','📐','🔧'],zviazok:['📡','✦','·—·','📻'],std:['✦','★','●','◆'],arena:['🔥','⚔️','🛡️','✦']};
function fxBurst(x,y,n=14,sp=1){if(FXM.matches)return;let L=$('fxl');if(!L){L=document.createElement('div');L.id='fxl';L.setAttribute('aria-hidden','true');document.body.append(L)}
 const E=FXE[skinOf(SKIN)]||FXE.std;
 for(let i=0;i<n;i++){const s=document.createElement('span');s.textContent=E[i%E.length];const g=Math.random()*Math.PI*2,d=(40+Math.random()*70)*sp,r=(Math.random()-.5)*540,dx=Math.cos(g)*d,dy=Math.sin(g)*d;
  s.style.cssText=`left:${x}px;top:${y}px;font-size:${13+Math.random()*12}px`;L.append(s);
  s.animate([{transform:'translate(-50%,-50%) scale(.2)',opacity:1},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${r/2}deg) scale(1)`,opacity:1,offset:.5},{transform:`translate(calc(-50% + ${dx*1.25}px),calc(-50% + ${dy+70}px)) rotate(${r}deg) scale(.7)`,opacity:0}],{duration:900+Math.random()*600,easing:'cubic-bezier(.2,.7,.4,1)'});
  setTimeout(()=>s.remove(),1600)}}
function fxIn(dx,dy){if(FXM.matches)return;const a=$('app');if(a&&a.animate)a.animate([{transform:`translate(${dx}px,${dy}px)`,opacity:.15},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.2,.8,.3,1)'})}
/* «хвиля» від натискання. Палець міг лише почати гортати — чекаємо 90 мс (або відпускання) і не показуємо, якщо сторінка поїхала */
let RPT=0,RPE=null;const rpOff=()=>{clearTimeout(RPT);RPT=0;RPE=null};
document.addEventListener('pointerdown',e=>{rpOff();if(e.pointerType!=='touch')return ripple(e);RPE=e;RPT=setTimeout(()=>{const p=RPE;rpOff();if(p)ripple(p)},90)},{passive:true});
document.addEventListener('pointermove',e=>{if(RPE&&Math.hypot(e.clientX-RPE.clientX,e.clientY-RPE.clientY)>6)rpOff()},{passive:true});
document.addEventListener('pointerup',()=>{const p=RPE;rpOff();if(p)ripple(p)},{passive:true});
document.addEventListener('pointercancel',()=>{rpOff();document.querySelectorAll('.rpw').forEach(w=>w.remove())},{passive:true});
addEventListener('scroll',rpOff,{passive:true});
function ripple(e){if(FXM.matches||e.button)return;const t=e.target.closest&&e.target.closest('button,.day,.foldh');if(!t||!t.isConnected||t.disabled||t.closest('#hero'))return;
 const b=t.getBoundingClientRect(),z=Math.max(b.width,b.height)*2.2,w=document.createElement('span'),i=document.createElement('i');w.className='rpw';
 i.style.cssText=`left:${e.clientX-b.left}px;top:${e.clientY-b.top}px;width:${z}px;height:${z}px`;w.append(i);
 if(getComputedStyle(t).position==='static')t.style.position='relative';t.append(w);
 i.animate([{transform:'translate(-50%,-50%) scale(0)',opacity:.3},{transform:'translate(-50%,-50%) scale(1)',opacity:0}],{duration:600,easing:'ease-out'});setTimeout(()=>w.remove(),650)}
document.addEventListener('click',e=>{const t=e.target;
 if(t.closest('#hero'))fxBurst(e.clientX,e.clientY,16);
 else if(t.closest('.top .ttl'))fxBurst(e.clientX,e.clientY,10,.8);
 else{const c=t.closest('.skc');if(c&&e.clientX)fxBurst(e.clientX,e.clientY,14)}});
{const hr=$('hero');if(hr){/* картинку прогорнули за екран — не витрачаємо на неї сили телефона */if(window.IntersectionObserver)new IntersectionObserver(e=>hr.classList.toggle('off',!e[e.length-1].isIntersecting)).observe(hr);hr.addEventListener('pointermove',e=>{const b=hr.getBoundingClientRect();hr.style.setProperty('--px',((e.clientX-b.left)/b.width-.5).toFixed(3))});hr.addEventListener('pointerleave',()=>hr.style.setProperty('--px','0'))}}
/* ---------- тема «Воїни» (arena): жаринки, прожектор, ударна хвиля (з лабораторної 3.11) ---------- */
var ARN; /* без =null: перший R() викликає arenaFx раніше за цей рядок, і присвоєння губило б уже створених воїнів */
function arenaFx(on){
 if(on&&matchMedia('(prefers-reduced-motion: reduce)').matches)on=false;
 if(!on){if(ARN){cancelAnimationFrame(ARN.raf);ARN.c.remove();ARN.sp.remove();ARN.wl.remove();ARN.wr.remove();removeEventListener('pointermove',ARN.mv);removeEventListener('pointerdown',ARN.dn);removeEventListener('resize',ARN.rs);ARN=null}return}
 if(ARN||!document.body)return;
 const c=document.createElement('canvas'),sp=document.createElement('div'),wl=document.createElement('div'),wr=document.createElement('div');c.id='arfx';sp.id='arsp';wl.className='arw arwl';wr.className='arw arwr';for(const e of [c,sp,wl,wr])e.setAttribute('aria-hidden','true');document.body.prepend(wl,wr,sp,c);
 const x=c.getContext('2d');let W=0,H=0;
 const rs=()=>{const d=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)};rs();
 const spr=rgb=>{const s=document.createElement('canvas');s.width=s.height=20;const g=s.getContext('2d'),gr=g.createRadialGradient(10,10,0,10,10,10);gr.addColorStop(0,`rgba(${rgb},1)`);gr.addColorStop(.45,`rgba(${rgb},.6)`);gr.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=gr;g.fillRect(0,0,20,20);return s};
 const S=[spr('255,18,61'),spr('255,120,0')],N=W<700?45:95,P=Array.from({length:N},()=>({a:false})),tr=[],sw=[];
 let cur=0,mx=-999,my=-999,px=0,py=0,has=false,lt=performance.now();
 const spawn=(X,Y,b,vx=0,vy=0)=>{for(let i=0;i<N;i++){cur=(cur+1)%N;const p=P[cur];if(!p.a){p.a=true;p.x=X??Math.random()*W;p.y=Y??H+10;p.s=b?Math.random()*13+6:Math.random()*10+5;p.vx=b?(Math.random()-.5)*340+vx*7:(Math.random()-.5)*60;p.vy=b?(Math.random()-.5)*340+vy*7:-(Math.random()*110+35);p.l=1;p.d=b?Math.random()*1.9+1.2:Math.random()*.25+.1;p.i=Math.random()>.3?0:1;return}}};
 for(let i=0;i<N*.6;i++){spawn();P[cur].y=Math.random()*H;P[cur].l=Math.random()}
 const mv=e=>{if(e.pointerType!=='mouse')return;if(!has){has=true;px=e.clientX;py=e.clientY;sp.style.opacity='1'}mx=e.clientX;my=e.clientY;tr.push(mx,my);if(tr.length>56)tr.splice(0,2);sp.style.transform=`translate3d(${mx-220}px,${my-220}px,0)`;const nx=mx*2/W-1,ny=my*2/H-1;wl.style.transform=`translate3d(${(nx*-26).toFixed(1)}px,${(ny*-16).toFixed(1)}px,0)`;wr.style.transform=`translate3d(${(nx*-34).toFixed(1)}px,${(ny*-20).toFixed(1)}px,0)`;spawn(mx,my,true,mx-px,my-py);px=mx;py=my};
 const dn=e=>{sw.push({x:e.clientX,y:e.clientY,r:6,a:.9});for(let i=0;i<16;i++)spawn(e.clientX,e.clientY,true)};
 addEventListener('pointermove',mv,{passive:true});addEventListener('pointerdown',dn,{passive:true});addEventListener('resize',rs,{passive:true});
 const fr=t=>{if(!ARN)return;ARN.raf=requestAnimationFrame(fr);const dt=Math.min((t-lt)/1000,.05);lt=t;if(document.hidden)return;x.clearRect(0,0,W,H);
  if(tr.length>2){x.beginPath();x.moveTo(tr[0],tr[1]);for(let i=2;i<tr.length;i+=2)x.lineTo(tr[i],tr[i+1]);x.globalAlpha=1;x.strokeStyle='rgba(255,18,61,.55)';x.lineWidth=3;x.lineCap=x.lineJoin='round';x.stroke();tr.splice(0,2)}
  if(Math.random()>.45)spawn();
  x.beginPath();for(const p of P){if(!p.a)continue;p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=p.d*dt;if(p.l<=0||p.y<-15){p.a=false;continue}x.globalAlpha=p.l;x.drawImage(S[p.i],p.x-p.s/2,p.y-p.s/2,p.s,p.s);if(has){const dx=p.x-mx,dy=p.y-my;if(dx*dx+dy*dy<18225){x.moveTo(p.x,p.y);x.lineTo(mx,my)}}}
  x.globalAlpha=.35;x.strokeStyle='#ff123d';x.lineWidth=1;x.stroke();
  x.lineWidth=2;for(let i=sw.length-1;i>=0;i--){const w=sw[i];x.globalAlpha=Math.max(w.a,0);x.beginPath();x.arc(w.x,w.y,w.r,0,6.283);x.strokeStyle='#ff123d';x.stroke();w.r+=440*dt;w.a-=2.1*dt;if(w.a<=0)sw.splice(i,1)}
  x.globalAlpha=1};
 ARN={c,sp,wl,wr,mv,dn,rs,raf:0};ARN.raf=requestAnimationFrame(fr);
}
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
