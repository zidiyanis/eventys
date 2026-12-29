/* Eventys Gestion — app privée de Yanis.
   Les données vivent dans Supabase : seul le compte propriétaire peut les lire
   (règles RLS côté base). La clé ci-dessous est la clé publique, faite pour
   être visible. Prix et stocks : /gestion/catalogue.js. */
(function(){
'use strict';
const SB_URL='https://qtktxkolgxytroblylae.supabase.co',SB_KEY='sb_publishable_Wf4Qc4XkVxI9-5fnFoRoVg_1Yir0Jlt';
/* Mode essai, uniquement sur l'ordinateur de développement : données fictives en mémoire. */
const MOCK=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&/[?&]mock=1/.test(location.search);
const CAT=window.EV_CAT,ITEMS=CAT.items;
const stOf=r=>(r.statut==='devis'||r.statut==='demande')&&r.devisAccepte?['Devis accepté','good']:STAT[r.statut];
const STAT={demande:['À traiter','warn'],devis:['Devis envoyé','acc'],confirmee:['Confirmée','good'],livree:['Livrée','acc'],terminee:['Terminée','mut'],annulee:['Annulée','bad']};
const pad=n=>String(n).padStart(2,'0');
const localIso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
let TODAY=localIso(new Date()),NOW='00:00';
function tick(){const d=new Date();TODAY=localIso(d);NOW=pad(d.getHours())+':'+pad(d.getMinutes())}
tick();
const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return localIso(d)};
const nextSat=()=>{const d=new Date(TODAY+'T12:00:00');return addDays(TODAY,((6-d.getDay())+7)%7||7)};
const DEFSET={creneaux:['10:00','12:00','14:00','16:00','18:00','20:00'],notif:{demandes:true,messages:false,veille:true,matin:true},icsDone:false,accueilAuto:true,cdi:false,acompte:30,hiver:false,min:100,livMin:60,livPub:false,charge:30,marge:10,livDef:80,camDef:75,paiement:'',msgs:{},cn:{}};
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const S={
 ready:false,user:null,err:'',busy:false,login:{email:''},
 tab:'agenda',sel:TODAY,month:false,mo:{y:+TODAY.slice(0,4),m:+TODAY.slice(5,7)-1},filter:'tout',
 sheet:null,sub:null,full:false,sec:null,disc:false,arm:false,arm2:false,anim:false,msgType:'devis',waEdit:null,chk:lsGet('ev_chk',{}),
 set:JSON.parse(JSON.stringify(DEFSET)),ics:'',
 nf:null,pin:{a:'',m:'Espèces'},res:[],stab:'chiffres',cex:null,tpl:'devis'
};
const newNf=()=>{const d=nextSat();return {client:'',tel:'',canal:'WhatsApp',date:d,heure:'14:00',retour:addDays(d,1),mode:'livraison',ville:'',adr:'',trajet:20,items:{},liv:S.set.livDef,camion:S.set.camDef}};

const $=s=>document.querySelector(s);
const eur=n=>Math.round(n).toLocaleString('fr-FR')+' €';
const D=iso=>new Date(iso+'T12:00:00');
const isoOf=localIso;
const fd=(iso,o)=>D(iso).toLocaleDateString('fr-FR',o||{weekday:'long',day:'numeric',month:'long'});
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tm=h=>{const p=h.split(':');return +p[0]*60+ +p[1]};
const hm=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
const dur=m=>m>=60?Math.floor(m/60)+' h '+pad(m%60):m+' min';
const price=k=>k==='chaise'&&S.set.hiver?CAT.hiverChaise:itemOf(k).p;
const itemOf=k=>ITEMS.find(i=>i.k===k)||{k:k,n:k,c:k,cp:k,s:'',p:0,stock:null,img:''};
const loc=it=>Object.keys(it).reduce((t,k)=>t+it[k]*price(k),0);
const isL=r=>r.mode==='livraison';
const total=r=>Math.max(0,loc(r.items)+(isL(r)?r.liv:0)+(+r.decoPrix||0)-(r.remise||0));
const DECO=CAT.deco||[],decoN=k=>{const d=DECO.find(x=>x.k===k);return d?d.n:k};
const hasArt=r=>Object.keys(r.items).some(k=>r.items[k]>0)||(r.deco||[]).length>0;
const net=r=>total(r)-(isL(r)?r.camion:0);
const sigOf=r=>{const t=total(r),p=t?net(r)/t:0;return p>=.6?['good','Rentable']:p>=.4?['warn','Juste']:['bad','À revoir']};
const acompte=r=>Math.round(total(r)*S.set.acompte/100);
const paid=r=>(r.pay||[]).reduce((s,p)=>s+p.a,0);
const due=r=>total(r)-paid(r);
const firm=r=>['confirmee','livree','terminee'].includes(r.statut);
const live=r=>r.statut!=='annulee';
const byId=id=>S.res.find(r=>r.id===id);
const trip=r=>isL(r)?(r.trajet||0):0;
const departOf=(r,h)=>tm(h)-trip(r)-S.set.marge;
const addrOf=r=>r.adr||r.ville;
const telClean=t=>t.replace(/\s/g,'');
const waNum=t=>{let d=t.replace(/\D/g,'');if(d[0]==='0')d='33'+d.slice(1);return d};
const qtyText=it=>Object.keys(it).filter(k=>it[k]>0).map(k=>it[k]+' '+(it[k]>1?itemOf(k).cp:itemOf(k).c)).join(', ');

const IC={
 cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.100a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1.100-1.500 1.700 1.700 0 0 0-1.800.3l-.1.100a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1.100 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.100a1.700 1.700 0 0 0 1.800.3H9a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500 1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.100a1.700 1.700 0 0 0-.3 1.800V9a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
 left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',
 truck:'<path d="M2 7h11v9H2zM13 10h4l4 3v3h-8z"/><circle cx="6.500" cy="17.500" r="1.700"/><circle cx="17" cy="17.500" r="1.700"/>',
 nav:'<path d="M3 11l18-8-8 18-2-8z"/>',
 phone:'<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
 msg:'<path d="M4 5h16v11H9l-5 4z"/>',
 check:'<path d="M5 12l5 5 9-10"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
 pin:'<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'
};
const ic=(n,s=22)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
function brand(k,s){
  const g={
   waze:'<rect width="48" height="48" rx="11" fill="#33CCFF"/><path fill="#fff" d="M24 10c-8 0-14 5.600-14 12.600 0 2.800 1 5.300 2.700 7.400-.4 1.500-1.200 3-2.400 4 2.300.2 4.400-.5 6.200-1.800 2.200.9 4.600 1.400 7.200 1.400h.3c8 0 14-5.700 14-12.700S32 10 24 10z"/><circle cx="19.500" cy="21" r="1.900" fill="#0B2A3C"/><circle cx="28.500" cy="21" r="1.900" fill="#0B2A3C"/><path d="M19 26c2.500 2.600 7.500 2.600 10 0" fill="none" stroke="#0B2A3C" stroke-width="2" stroke-linecap="round"/><circle cx="18" cy="35" r="2.600" fill="#0B2A3C"/><circle cx="31" cy="35" r="2.600" fill="#0B2A3C"/>',
   gmaps:'<rect width="48" height="48" rx="11" fill="#fff" stroke="#DADCE0" stroke-width="2"/><path fill="#EA4335" d="M24 8c-5.500 0-10 4.300-10 9.800 0 7.200 10 20.200 10 20.200s10-13 10-20.200C34 12.300 29.500 8 24 8z"/><circle cx="24" cy="17.800" r="4" fill="#fff"/><path d="M24 38l6-8" stroke="#FBBC04" stroke-width="3" stroke-linecap="round"/><path d="M14 36l6-4" stroke="#34A853" stroke-width="3" stroke-linecap="round"/>',
   plans:'<rect width="48" height="48" rx="11" fill="#EFEBE2"/><path d="M0 14L22 0h8L0 22z" fill="#A9D1F2"/><path d="M48 30L30 48h18z" fill="#A8DC9B"/><path d="M6 44L44 6" stroke="#F4C35A" stroke-width="3"/><circle cx="24" cy="24" r="9" fill="#2F7DF6"/><path fill="#fff" d="M24 17l5 11-5-2.500L19 28z"/>'
   ,instagram:'<defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#F9A825"/><stop offset=".5" stop-color="#E91E63"/><stop offset="1" stop-color="#7B1FA2"/></linearGradient></defs><rect width="48" height="48" rx="11" fill="url(#igg)"/><rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" stroke-width="3"/><circle cx="24" cy="24" r="5.500" fill="none" stroke="#fff" stroke-width="3"/><circle cx="31" cy="17" r="1.800" fill="#fff"/>'
   ,facebook:'<rect width="48" height="48" rx="11" fill="#1877F2"/><path fill="#fff" d="M26.500 40V26h4.700l.7-5.500h-5.400v-3.500c0-1.600.4-2.700 2.700-2.700H32V9.400c-.5-.1-2.200-.2-4.100-.2-4.100 0-6.900 2.500-6.900 7v3.900h-4.600V26H21v14z"/>'
  };
  return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true">${g[k]||''}</svg>`;
}
Object.assign(IC,{
 out:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l4-4-4-4M14 12H4"/>',
 dl:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
 sync:'<path d="M20 11a8 8 0 0 0-14.500-4.500L4 8M4 4v4h4M4 13a8 8 0 0 0 14.500 4.500L20 16M20 20v-4h-4"/>',
 euro:'<path d="M18 7a6.500 6.500 0 1 0 0 10M5 10h9M5 14h8"/>',
 box:'<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
 note:'<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>',
 trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/>'
});

/* ---------- données dérivées ---------- */
/* Heure fixée avec le client ? (avant, l'app mettait une heure par défaut) */
const hOk=r=>!!(r.suivi&&r.suivi.heureOk)||(r.canal==='Lien client'&&(r.created||'')>='2026-12-29')||['terminee','annulee'].includes(r.statut);
const fh=h=>h.replace(/^0/,'').replace(':00','h').replace(':','h');
const addH=(h,m)=>{const t=tm(h)+m;return pad(Math.floor(t/60)%24)+':'+pad(t%60)};
/* Créneaux libres un jour donné : ceux des réglages, loin (1 h 30) des autres passages, et après 14 h 30 en semaine en mode CDI */
function libres(r,iso){
  const autres=events(iso).filter(e=>e.r.id!==r.id&&firm(e.r)).map(e=>tm(e.h)),wd=D(iso).getDay();
  return (S.set.creneaux||DEFSET.creneaux).filter(h=>!(S.set.cdi&&wd>0&&wd<6&&tm(h)<tm('14:30'))&&autres.every(a=>Math.abs(a-tm(h))>=90)).slice(0,3);
}
function creneauxTxt(r){
  const L=isL(r),bloc=(t,iso)=>{const l=libres(r,iso);return `${t} le ${fd(iso)} :\n`+(l.length?l.map(h=>`• ${fh(h)} – ${fh(addH(h,60))}`).join('\n'):'• (dites-moi l’heure qui vous arrange)')};
  return bloc(L?'Pour la livraison':'Pour le retrait au box',r.date)+'\n\n'+bloc(L?'Pour la récupération':'Pour le retour au box',r.retour);
}
function events(iso){
  const out=[];
  S.res.filter(live).forEach(r=>{
    if(r.date===iso)out.push({r,t:isL(r)?'Livraison':'Retrait',h:r.heure});
    if(r.retour===iso)out.push({r,t:isL(r)?'Récupération':'Retour',h:r.heureRetour});
  });
  return out.sort((a,b)=>a.h<b.h?-1:1);
}
const depLine=(r,h)=>isL(r)&&!['terminee','annulee'].includes(r.statut)?`<div class="dep">${ic('truck',14)}Départ ${hm(departOf(r,h))} · ${r.trajet} min</div>`:'';
function evCard(e){
  const r=e.r,[sl,sc]=stOf(r),d=due(r),showRest=firm(r)&&d>0&&r.statut!=='terminee';
  return `<button class="ev" data-act="open" data-id="${r.id}"><div class="tm">${hOk(r)?e.h:'<span class="c-warn">--:--</span>'}<small>${e.t}</small></div>
   <div class="mn"><div class="nm">${esc(r.client)}</div><div class="sm mut">${r.ville?esc(r.ville)+' · ':''}${qtyText(r.items)}</div>${hOk(r)?depLine(r,e.h):'<div class="dep c-warn">Heure à fixer</div>'}</div>
   <div class="rt"><span class="st c-${sc}">${sl}</span><b>${eur(total(r))}</b>${showRest?`<span class="sm c-warn">Reste ${eur(d)}</span>`:''}</div></button>`;
}

/* ---------- à faire aujourd'hui ---------- */
function todos(){
  const out=[],tom=addDays(TODAY,1),wk=addDays(TODAY,-7);
  S.res.forEach(r=>{const sv=r.suivi||{},ok=sv.ok||{};
    if(r.statut==='demande'){if(!ok.repondre)out.push({r,k:'repondre',i:'msg',t:`Répondre à ${r.client}`,s:isL(r)&&r.liv===0?'Demande reçue · fixe le prix de livraison':(r.deco||[]).length&&!r.decoPrix?'Demande reçue · fixe le prix de la déco':'Demande reçue · envoie le devis',m:'devis'})}
    else if(r.statut==='devis'&&paid(r)===0&&r.devisAccepte){if(!ok.acompte)out.push({r,k:'acompte',i:'euro',t:`${r.client} a accepté le devis`,s:`Attends l’acompte de ${eur(acompte(r))}, puis confirme`})}
    else if(r.statut==='devis'&&paid(r)===0){
      /* dernier contact = devis, relance envoyée ou relance marquée faite : la relance revient 2 j après */
      const last=[sv.devis,sv.relance,ok.relance].filter(Boolean).sort().pop(),j=last?Math.round((D(TODAY)-D(last))/864e5):null;
      if(j===null||j>=2)out.push({r,k:'relance',i:'msg',t:`Relancer ${r.client}`,s:`${last&&last!==sv.devis?'Relancé':'Devis envoyé'}${j===null?'':' il y a '+j+' j'} · acompte de ${eur(acompte(r))} pas reçu`,m:'relance'})}
    if(r.statut==='confirmee'&&r.date===tom&&!sv.rappel)out.push({r,k:'rappel',i:'msg',t:`Rappel de la veille à ${r.client}`,s:`${isL(r)?'Livraison':'Retrait'} demain à ${r.heure}`,m:'rappel'});
    if(firm(r)&&r.statut!=='terminee'&&due(r)>0&&(r.date===TODAY||r.retour===TODAY)&&ok.encaisser!==TODAY)out.push({r,k:'encaisser',i:'euro',t:`Encaisser ${eur(due(r))}`,s:`${r.client} · aujourd’hui`});
    if((r.statut==='confirmee'||r.statut==='livree')&&r.retour<TODAY)out.push({r,k:'clore',i:'check',t:`Clore ${r.client}`,s:'Le retour est passé : marque « Terminé »'});
    if(r.statut==='terminee'&&!sv.merci&&r.retour<=TODAY&&r.retour>=wk)out.push({r,k:'merci',i:'msg',t:`Dire merci à ${r.client}`,s:'Location terminée',m:'merci'});
  });
  return out;
}
function todoBlock(){
  const t=todos(),u=S.undo;if(!t.length&&!u)return '';
  return `<div class="sec"><h2>À faire · ${t.length}</h2><span class="sm mut">glisse à gauche = fait</span></div>
   ${u?`<div class="undo">${ic('check',14)}<span>${esc(u.t)} · fait</span><button class="lnk" data-act="tdundo">Annuler</button></div>`:''}
   ${t.map(x=>`<div class="todow"><div class="todobg">${ic('check',18)}C’est fait</div><div class="todof" data-id="${x.r.id}" data-k="${x.k}" data-t="${esc(x.t)}"><button class="todo" data-act="todo" data-id="${x.r.id}" data-m="${x.m||''}"><span class="ico">${ic(x.i,16)}</span><span class="grow"><span class="b" style="display:block">${esc(x.t)}</span><span class="sm mut">${esc(x.s)}</span></span></button><button class="tdok" data-act="tddone" data-id="${x.r.id}" data-k="${x.k}" data-t="${esc(x.t)}" aria-label="C’est fait">${ic('check',18)}</button></div></div>`).join('')}`;
}
/* « C'est fait » sur une tâche : mémorisé dans suivi (donc sur tous les appareils), annulable */
function todoDone(id,k,t){const r=byId(id);if(!r)return;
  S.undo={id,t,suivi:r.suivi||{},statut:r.statut};
  if(k==='clore'){r.statut='terminee';saveRes(r,{statut:'terminee'},true)}
  else{const sv=Object.assign({},r.suivi);
    if(k==='rappel'||k==='merci')sv[k]=TODAY;else sv.ok=Object.assign({},sv.ok,{[k]:TODAY});
    r.suivi=sv;saveRes(r,{suivi:sv},true)}
  render();if(k==='relance')toast('Revient dans 2 j si pas d’acompte')}
function todoUndo(){const u=S.undo;S.undo=null;const r=u&&byId(u.id);if(!r){render();return}
  const patch={suivi:u.suivi};r.suivi=u.suivi;if(r.statut!==u.statut){r.statut=u.statut;patch.statut=u.statut}
  saveRes(r,patch,true);render()}
/* balayage vers la gauche sur une tâche (téléphone) */
let swp=null,swAt=0;
document.addEventListener('touchstart',e=>{const el=e.target.closest('.todof');if(!el)return;const p=e.touches[0];swp={el,x:p.clientX,y:p.clientY,dx:0,on:false}},{passive:true});
document.addEventListener('touchmove',e=>{if(!swp)return;const p=e.touches[0],dx=p.clientX-swp.x,dy=p.clientY-swp.y;
  if(!swp.on){if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)){swp=null;return}if(Math.abs(dx)<10)return;swp.on=true;swp.el.style.transition='none'}
  swp.dx=Math.min(0,dx);swp.el.style.transform=`translateX(${swp.dx}px)`},{passive:true});
const swEnd=()=>{if(!swp)return;const s=swp;swp=null;if(!s.on)return;swAt=Date.now();s.el.style.transition='transform .18s';
  if(s.dx<-Math.min(110,s.el.offsetWidth*.35)){s.el.style.transform='translateX(-105%)';setTimeout(()=>todoDone(s.el.dataset.id,s.el.dataset.k,s.el.dataset.t),170)}
  else s.el.style.transform=''};
document.addEventListener('touchend',swEnd);document.addEventListener('touchcancel',swEnd);

/* ---------- prochaine date (accueil) ---------- */
function prochaine(){
  const l=[];
  S.res.forEach(r=>{
    if(r.statut==='confirmee'&&r.date>=TODAY)l.push({r,d:r.date,h:r.heure,t:isL(r)?'Livraison':'Retrait au box'});
    else if((r.statut==='confirmee'||r.statut==='livree')&&r.retour>=TODAY)l.push({r,d:r.retour,h:r.heureRetour,t:isL(r)?'Récupération':'Retour au box'});
  });
  return l.sort((a,b)=>a.d+a.h<b.d+b.h?-1:1)[0]||null;
}
function carteProchaine(){
  const p=prochaine();if(!p)return '<div class="nxt vide"><span class="mut">Aucune prestation confirmée à venir</span></div>';
  const n=Math.round((D(p.d)-D(TODAY))/864e5),q=n===0?'Aujourd’hui':n===1?'Demain':'Dans '+n+' jours',x=D(p.d);
  return `<button class="nxt${n<2?' pres':''}" data-act="open" data-id="${p.r.id}"><span class="nd"><small>${x.toLocaleDateString('fr-FR',{weekday:'short'})}</small><b>${x.getDate()}</b><small>${x.toLocaleDateString('fr-FR',{month:'short'})}</small></span>
   <span class="grow"><span class="sm q">Prochaine date · ${q}</span><span class="nn">${esc(p.r.client)}</span><span class="sm mut">${p.t}${hOk(p.r)?' à '+p.h:' · heure à fixer'}${isL(p.r)&&p.r.ville?' · '+esc(p.r.ville):''}</span></span>${ic('right',18)}</button>`;
}

/* ---------- agenda ---------- */
function vAgenda(){
  const sel=S.sel,f=S.res.filter(firm);
  const mon=(()=>{const d=D(sel),k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return d})();
  let strip='';
  if(!S.month){
    strip='<div class="wk"><button class="ar" data-act="wk" data-d="-7" aria-label="Semaine précédente">'+ic('left',18)+'</button>';
    for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(d.getDate()+i);const iso=isoOf(d),n=Math.min(3,events(iso).length);
      strip+=`<button class="dy${iso===TODAY?' today':''}" aria-pressed="${iso===sel}" data-act="day" data-iso="${iso}" aria-label="${fd(iso)}"><small>${'LMMJVSD'[i]}</small><span class="n">${d.getDate()}</span><span class="dots">${'<i></i>'.repeat(n)}</span></button>`}
    strip+='<button class="ar" data-act="wk" data-d="7" aria-label="Semaine suivante">'+ic('right',18)+'</button></div>';
  }else{
    const c=S.mo,first=new Date(c.y,c.m,1),padn=(first.getDay()+6)%7,days=new Date(c.y,c.m+1,0).getDate();
    let cells='';for(let i=0;i<padn;i++)cells+='<div></div>';
    for(let d=1;d<=days;d++){const iso=`${c.y}-${pad(c.m+1)}-${pad(d)}`,n=Math.min(3,events(iso).length);
      cells+=`<button class="dy${iso===TODAY?' today':''}" aria-pressed="${iso===sel}" data-act="day" data-iso="${iso}"><span class="n">${d}</span><span class="dots">${'<i></i>'.repeat(n)}</span></button>`}
    strip=`<div class="mhd"><button class="rb" data-act="mo" data-d="-1" aria-label="Mois précédent">${ic('left',18)}</button><b>${cap(first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))}</b><button class="rb" data-act="mo" data-d="1" aria-label="Mois suivant">${ic('right',18)}</button></div><div class="cal">${['L','M','M','J','V','S','D'].map(h=>`<div class="h">${h}</div>`).join('')}${cells}</div>`;
  }
  const ev=events(sel);
  const dl=cap(fd(sel,{weekday:'long',day:'numeric'}))+(sel===TODAY?' · Aujourd’hui':'');
  /* chiffre d'affaires du mois affiché (réservations confirmées) */
  const mk=sel.slice(0,7),fm=f.filter(r=>r.date.slice(0,7)===mk);
  let ca=0,enc=0;fm.forEach(r=>{ca+=total(r);enc+=paid(r)});
  const mNom=D(sel).toLocaleDateString('fr-FR',{month:'long'});
  const lien=`https://${location.host}/reserver`;
  return `<div class="hd"><div class="grow"><h1>${cap(mNom)}</h1><div class="mut">${dl}</div></div>
   <button class="rb" aria-pressed="${S.month}" data-act="monthtoggle" aria-label="Vue mois">${ic('cal',20)}</button><button class="rb pri" data-act="new" aria-label="Nouvelle réservation">${ic('plus',24)}</button></div>
   ${carteProchaine()}
   <button class="ca" data-act="tab" data-t="stats"><div class="grow"><div class="l">CA de ${mNom}</div><div class="v">${eur(ca)}</div></div><div class="ca-r"><div><b>${fm.length}</b> location${fm.length>1?'s':''}</div><div>Encaissé <b>${eur(enc)}</b></div>${ca-enc>0?`<div class="c-warn">Reste <b>${eur(ca-enc)}</b></div>`:''}</div></button>
   <div class="qa"><button data-act="today">${ic('cal',18)}Aujourd’hui</button><button data-act="new">${ic('plus',18)}Réservation</button><button data-act="copy" data-t="${esc(lien)}">${ic('link',18)}Lien client</button></div>
   ${strip}${invitePush()}
   <div class="sec"><h2>${ev.length?ev.length+' passage'+(ev.length>1?'s':''):'Planning'}</h2></div>
   ${ev.length?ev.map(evCard).join(''):`<div class="empty">Rien de prévu ce jour-là.</div>`}`;
}

/* ---------- liste ---------- */
/* Réservations rangées en compartiments : on choisit, puis on voit la liste */
const GRP=[
 {k:'valider',t:'Devis à valider',f:r=>r.statut==='demande',tri:1},
 {k:'attente',t:'Devis envoyés',f:r=>r.statut==='devis',tri:1},
 {k:'venir',t:'À venir',f:r=>r.statut==='confirmee'||r.statut==='livree',tri:1},
 {k:'encaisser',t:'À encaisser',f:r=>firm(r)&&r.statut!=='terminee'&&due(r)>0,tri:1},
 {k:'finies',t:'Terminées',f:r=>r.statut==='terminee'||r.statut==='annulee',tri:-1},
 {k:'tout',t:'Toutes',f:()=>true,tri:-1}];
const grpDe=k=>{const g=GRP.find(x=>x.k===k);return S.res.filter(g.f)};
const nbVal=()=>S.res.filter(r=>r.statut==='demande').length;
const pl=(n,m)=>n+' '+m+(n>1?'s':'');
function vListe(){
  const g=GRP.find(x=>x.k===S.grp);
  if(g&&g.k==='valider')return vValider();
  if(g)return listeDe(g.t,S.res.filter(g.f),g.tri);
  const court={day:'numeric',month:'short'},somme=l=>l.reduce((t,r)=>t+total(r),0);
  const val=grpDe('valider').sort((a,b)=>a.date<b.date?-1:1),env=grpDe('attente'),ven=grpDe('venir'),enc=grpDe('encaisser'),fin=grpDe('finies');
  const acc=env.filter(r=>r.devisAccepte).length,proch=ven.filter(r=>r.date>=TODAY).sort((a,b)=>a.date<b.date?-1:1)[0];
  const t=(k,c,n,titre,s)=>`<button class="grp g-${c}" data-act="grp" data-v="${k}"><span class="t">${titre}</span><span class="n">${n}</span><span class="s">${s}</span></button>`;
  return `<div class="hd"><div class="grow"><h1>Réservations</h1></div><button class="rb pri" data-act="new" aria-label="Nouvelle réservation">${ic('plus',24)}</button></div>
   <button class="grp val${val.length?' on':''}" data-act="grp" data-v="valider"><span class="n">${val.length}</span><span class="grow"><span class="t">Devis à valider</span><span class="s">${val.length?val.slice(0,2).map(r=>esc(r.client)+' ('+fd(r.date,court)+')').join(', ')+(val.length>2?'…':''):'Aucune demande en attente'}</span></span>${ic('right',18)}</button>
   <div class="grps">
    ${t('venir','good',ven.length,'À venir',proch?'Prochaine : '+fd(proch.date,court):'Rien de prévu')}
    ${t('encaisser','warn',eur(enc.reduce((s,r)=>s+due(r),0)),'À encaisser',enc.length?pl(enc.length,'location'):'Tout est soldé')}
    ${t('attente','acc',env.length,'Devis envoyés',acc?`<b class="c-good">${pl(acc,'accepté')}</b>`:env.length?eur(somme(env))+' en attente':'Aucun')}
    ${t('finies','mut',fin.length,'Terminées','Et annulées')}
   </div>
   <button class="grp tout" data-act="grp" data-v="tout"><span class="grow t">Toutes les réservations</span><span class="s">${S.res.length}</span>${ic('right',16)}</button>`;
}
/* ---------- devis à valider ---------- */
/* Ce que le client a vu sur la page de réservation (/reserver l'écrit dans les notes). */
function vuClient(r){
  const g=x=>{const m=(r.notes||'').match(x);return m?+m[1]:0},mat=g(/Estimation page : (\d+) €/);if(!mat)return null;
  const liv=g(/livraison estimée (\d+) €/)+g(/tarif de nuit (\d+) €/);return {liv,tot:mat+liv};
}
function lireNotes(r){
  const l=(r.notes||'').split('\n'),i=l.findIndex(x=>/^Message du client : /.test(x));
  return {msg:i<0?'':l.slice(i).join(' ').replace(/^Message du client : /,'').trim(),
   infos:(i<0?l:l.slice(0,i)).join(' · ').split(' · ').map(x=>x.trim()).filter(x=>x&&!/^(Demande en ligne$|Estimation page|Connu via)/.test(x)).join(' · ')};
}
const recu=r=>{if(!r.created)return '';const j=localIso(new Date(r.created));return j===TODAY?'reçue aujourd’hui':j===addDays(TODAY,-1)?'reçue hier':'reçue le '+fd(j,{day:'numeric',month:'long'})};
function devisCarte(r){
  const L=isL(r),N=lireNotes(r),vu=vuClient(r),w=stockWarn(r.date,r.items),court={weekday:'short',day:'numeric',month:'short'},deco=r.deco||[];
  const manque=!hasArt(r)?'Ajoute les articles':L&&r.liv===0?'Fixe la livraison':deco.length&&!r.decoPrix?'Fixe le prix de la déco':'';
  const er=(i,h)=>`<div class="er">${ic(i,18)}<div class="grow">${h}</div></div>`;
  const msg=encodeURIComponent(msgText(r,'refus')),num=waNum(r.tel||'');
  const pied=S.ref===r.id?`<div class="stack" style="gap:8px"><div class="b">Refuser la demande de ${esc(r.client)} ?</div>
     ${r.tel?`<a class="btn s bad" target="_blank" rel="noopener" data-act="refusok" data-id="${r.id}" href="https://wa.me/${num}?text=${msg}">Refuser et prévenir sur WhatsApp</a>`:''}
     <button class="btn ghost s" data-act="refusok" data-id="${r.id}">${r.tel?'Refuser sans message':'Refuser'}</button><button class="lnk" style="min-height:40px;text-align:center" data-act="refus" data-id="">Garder la demande</button></div>`
   :`<div class="dv-b"><button class="btn ghost" data-act="refus" data-id="${r.id}">Refuser</button>${manque?`<button class="btn" disabled>${manque}</button>`
     :r.tel?`<a class="btn" target="_blank" rel="noopener" data-act="sendevis" data-id="${r.id}" href="https://wa.me/${num}?text=${encodeURIComponent(msgText(r,'devis'))}">${ic('check',18)}Valider le devis</a>`
     :`<button class="btn" data-act="valcopier" data-id="${r.id}">${ic('copy',18)}Valider et copier</button>`}</div>`;
  return `<section class="dv" aria-label="Demande de ${esc(r.client)}">
   <button class="dv-h" data-act="open" data-id="${r.id}"><span class="grow"><span class="fn" style="display:block">${esc(r.client)}</span><span class="sm mut">${esc(r.canal)}${r.created?' · '+recu(r):''}</span></span><span class="lnk">Ouvrir</span></button>
   ${er('cal',`<div class="b">${cap(fd(r.date,court))} · ${hOk(r)?r.heure:'<span class="c-warn">heure à fixer</span>'}</div><div class="sm mut">${L?'Récupération':'Retour'} ${fd(r.retour,court)}${hOk(r)?' · '+r.heureRetour:''}</div>`)}
   ${er('pin',`<div class="b">${L?(addrOf(r)?esc(r.adr&&r.ville&&r.adr.indexOf(r.ville)<0?r.adr+' '+r.ville:addrOf(r)):'<span class="c-bad">Adresse à demander</span>'):'Retrait au box'}</div>`)}
   ${er('box',`<div class="b">${qtyText(r.items)||'<span class="c-bad">Aucun article</span>'}</div>${deco.length?`<div class="sm mut">Déco : ${deco.map(k=>esc(decoN(k))).join(', ')}</div>`:''}<div class="sm ${w.length?'c-bad b':'c-good'}">${w.length?'Stock insuffisant · '+w.join(', '):'En stock ce jour-là'}</div>`)}
   ${N.infos||N.msg?er('note',`${N.infos?`<div class="sm mut">${esc(N.infos)}</div>`:''}${N.msg?`<div>« ${esc(N.msg)} »</div>`:''}`):''}
   <div class="dv-p">
    <div class="pr"><span>Matériel</span><b>${eur(loc(r.items))}</b></div>
    ${L?`<div class="row sp"><div><div>Livraison</div>${vu&&vu.liv&&vu.liv!==r.liv?`<button class="lnk sm" style="min-height:32px" data-act="livvu" data-id="${r.id}" data-n="${vu.liv}">Mettre ${eur(vu.liv)}, vu par le client</button>`:''}</div>${stp(`data-act="adj" data-id="${r.id}" data-f="liv" data-d="-5"`,`data-act="adj" data-id="${r.id}" data-f="liv" data-d="5"`,eur(r.liv),54)}</div>`:''}
    ${deco.length?`<div class="row sp"><span>Décoration</span>${stp(`data-act="adj" data-id="${r.id}" data-f="decoPrix" data-d="-10"`,`data-act="adj" data-id="${r.id}" data-f="decoPrix" data-d="10"`,eur(r.decoPrix||0),54)}</div>`:''}
    ${r.remise?`<div class="pr"><span>Remise</span><b>−${eur(r.remise)}</b></div>`:''}
    <div class="pr tot"><span>Total</span><span>${eur(total(r))}</span></div>
    <div class="sm mut">Acompte ${eur(acompte(r))}${vu?` · le client a vu ${eur(vu.tot)} sur le site`:''}</div></div>
   ${pied}</section>`;
}
function vValider(){
  const l=grpDe('valider').sort((a,b)=>a.date<b.date?-1:1);
  return `<div class="hd"><button class="rb" data-act="grp" data-v="" aria-label="Retour">${ic('left',22)}</button><div class="grow"><h1 style="font-size:26px">Devis à valider</h1><div class="mut">${l.length?pl(l.length,'demande')+' en attente':'Tout est traité'}</div></div></div>
   ${l.length?l.map(devisCarte).join('')+'<div class="sm mut" style="text-align:center;margin-top:4px">« Valider » ouvre WhatsApp avec le lien du devis, prêt à envoyer.</div>':'<div class="empty">Aucune demande en attente. Celles de ton lien client arrivent ici.</div>'}`;
}
function listeDe(titre,l,tri){
  l=l.slice().sort((a,b)=>(a.date<b.date?-1:a.date>b.date?1:0)*tri);
  const card=r=>{const [sl,sc]=stOf(r),d=due(r),ho=hOk(r);
   return `<button class="ev" style="grid-template-columns:1fr auto" data-act="open" data-id="${r.id}"><div><div class="nm">${esc(r.client)}</div><div class="sm mut">${cap(fd(r.date,{weekday:'short',day:'numeric',month:'short'}))}${ho?' · '+r.heure:''} · ${isL(r)?esc(r.ville||'Livraison'):'Retrait au box'}</div>
    ${isL(r)&&r.liv===0&&r.statut==='demande'?'<div class="dep c-bad">Prix de livraison à fixer</div>':!ho?'<div class="dep c-warn">Heure à fixer</div>':''}</div>
   <div class="rt"><span class="st c-${sc}">${sl}</span><b>${eur(total(r))}</b>${firm(r)&&r.statut!=='terminee'&&d>0?`<span class="sm c-warn">Reste ${eur(d)}</span>`:''}</div></button>`};
  return `<div class="hd"><button class="rb" data-act="grp" data-v="" aria-label="Retour">${ic('left',22)}</button><div class="grow"><h1 style="font-size:26px">${titre}</h1><div class="mut">${l.length} réservation${l.length>1?'s':''}</div></div></div>
   ${l.length?l.map(card).join(''):'<div class="empty">Rien ici pour l’instant.</div>'}`;
}
const stp=(minus,plus,label,w=62)=>`<div class="step"><button ${minus} aria-label="Moins">−</button><b style="min-width:${w}px">${label}</b><button ${plus} aria-label="Plus">+</button></div>`;
const sw=(on,act,attrs='')=>`<button class="rw" role="switch" aria-checked="${on}" data-act="${act}" ${attrs}>`;

/* ---------- dispo : ce qui reste à une date ---------- */
const STK=ITEMS.filter(i=>i.stock),nomPl=k=>k==='rect'?'tables rectangulaires':itemOf(k).cp;
const surJour=(r,d)=>r.date<=d&&r.retour>=d;
function vDispo(){
  if(!S.dj)S.dj=nextSat();if(!S.dm)S.dm={y:+S.dj.slice(0,4),m:+S.dj.slice(5,7)-1};
  const c=S.dm,first=new Date(c.y,c.m,1),vide=(first.getDay()+6)%7,days=new Date(c.y,c.m+1,0).getDate();
  let cells='<div></div>'.repeat(vide);
  for(let n=1;n<=days;n++){const iso=`${c.y}-${pad(c.m+1)}-${pad(n)}`,u=used(iso),lv=STK.some(i=>(u[i.k]||0)>=i.stock)?2:STK.some(i=>u[i.k]>0)?1:0;
    cells+=`<button class="dj l${lv}${iso<TODAY?' past':''}" data-act="dj" data-iso="${iso}" aria-pressed="${iso===S.dj}" aria-label="${fd(iso)} : ${['libre','en partie pris','un article épuisé'][lv]}">${n}</button>`}
  const d=S.dj,u=used(d),att={},pris=S.res.filter(r=>firm(r)&&surJour(r,d)),opt=S.res.filter(r=>['demande','devis'].includes(r.statut)&&surJour(r,d));
  opt.forEach(r=>{for(const k in r.items)att[k]=(att[k]||0)+r.items[k]});
  const libre=i=>Math.max(0,i.stock-(u[i.k]||0)),dehors=S.res.filter(r=>r.statut==='livree'&&r.retour<TODAY);
  const ligne=i=>{const l=libre(i),p=l/i.stock;return `<div class="dl"><div class="row sp"><span>${i.n}</span><span><b class="${l===0?'c-bad':p<=.3?'c-warn':''}">${l}</b> <span class="sm mut">/ ${i.stock}</span></span></div><div class="bar"><i style="width:${Math.round(p*100)}%;background:var(--${l===0?'bad':p<=.3?'warn':'good'})"></i></div>${att[i.k]?`<div class="sm mut">${att[i.k]} demandé${att[i.k]>1?'s':''} en plus, pas confirmé${att[i.k]>1?'s':''}</div>`:''}</div>`};
  const dispo=STK.filter(i=>libre(i)>0).map(i=>libre(i)+' '+(libre(i)>1?nomPl(i.k):i.c));
  const rep=dispo.length?`Bonjour ! Pour le ${fd(d)}, il me reste ${dispo.length>1?dispo.slice(0,-1).join(', ')+' et '+dispo[dispo.length-1]:dispo[0]}. Vous pouvez réserver ici : https://eventysparis.fr/reserver`:`Bonjour ! Pour le ${fd(d)}, tout mon matériel est déjà réservé. Avez-vous une autre date possible ?`;
  const qui=(r,x)=>`<button class="rrow" data-act="open" data-id="${r.id}"><span class="grow"><span class="b">${esc(r.client)}</span><br><span class="sm mut">${qtyText(r.items)||'Aucun article'}</span></span><span class="sm ${x?'mut':'c-good'}">${x?'Pas confirmé':'Confirmé'}</span>${ic('right',16)}</button>`;
  return `<div class="hd"><div class="grow"><h1>Dispo</h1><div class="mut">Touche une date pour voir ce qu’il reste</div></div></div>
   <div class="mhd"><button class="rb" data-act="dmo" data-d="-1" aria-label="Mois précédent">${ic('left',18)}</button><b>${cap(first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))}</b><button class="rb" data-act="dmo" data-d="1" aria-label="Mois suivant">${ic('right',18)}</button></div>
   <div class="cal dcal">${['L','M','M','J','V','S','D'].map(h=>`<div class="h">${h}</div>`).join('')}${cells}</div>
   <div class="leg sm mut"><span><i></i>Libre</span><span><i class="l1"></i>En partie pris</span><span><i class="l2"></i>Un article épuisé</span></div>
   ${dehors.length?`<div class="tip" style="margin-bottom:12px">Matériel pas encore rendu, non compté ici : ${dehors.map(r=>esc(r.client)+' ('+qtyText(r.items)+')').join(', ')}</div>`:''}
   <div class="box"><div class="b" style="font-size:17px;margin-bottom:8px">${cap(fd(d))}</div>${STK.map(ligne).join('')}
    <div class="dv-b" style="margin-top:14px"><button class="btn ghost" data-act="dnew">${ic('plus',18)}Réserver</button><button class="btn" data-act="copy" data-t="${esc(rep)}">${ic('copy',18)}Copier la réponse</button></div></div>
   ${pris.length||opt.length?`<div class="sec"><h2>Ce jour-là</h2></div><div class="rlist">${pris.map(r=>qui(r,0)).join('')}${opt.map(r=>qui(r,1)).join('')}</div>`:''}`;
}

/* ---------- visites du lien de réservation ---------- */
const DEBUT_VIS='2026-12-30',PROVN={instagram:'Instagram',tiktok:'TikTok',facebook:'Facebook',whatsapp:'WhatsApp',google:'Google',site:'Ton site',direct:'Lien direct'};
function blocVisites(){
  const dep=addDays(TODAY,-29),V=(S.vis||[]).filter(x=>x.jour>=dep),som=(e,f)=>V.filter(x=>x.etape===e&&(!f||f(x))).reduce((s,x)=>s+x.n,0);
  const deb=dep>DEBUT_VIS?dep:DEBUT_VIS,env=S.res.filter(r=>r.canal==='Lien client'&&r.created&&localIso(new Date(r.created))>=deb).length;
  const vue=som('vue'),auj=som('vue',x=>x.jour===TODAY),sem=som('vue',x=>x.jour>=addDays(TODAY,-6)),src={};
  V.filter(x=>x.etape==='vue').forEach(x=>src[x.source]=(src[x.source]||0)+x.n);
  const jours=[...Array(14).keys()].map(i=>{const d=addDays(TODAY,i-13);return [d,som('vue',x=>x.jour===d)]}),mx=Math.max(1,...jours.map(x=>x[1]));
  const et=(t,n)=>[t,vue?Math.min(100,n/vue*100):0,n+(vue?' · '+Math.min(100,pct(n,vue))+' %':'')];
  const barre=x=>`<div style="margin:10px 0 0"><div class="pr" style="padding:0 0 4px"><span>${x[0]}</span><b>${x[2]}</b></div><div class="bar acc"><i style="width:${Math.round(x[1])}%"></i></div></div>`;
  const avis=!vue?'Pas encore de visite. Partage ton lien en story ou dans ta bio.':vue<20?'Encore trop peu de visites pour juger.':!env?'Des visites mais aucune demande : le blocage est dans la page, pas dans tes vidéos.':`1 demande pour ${Math.round(vue/env)} visites.`;
  return `<div class="sec"><h2>Lien de réservation</h2><span class="sm mut">${deb===dep?'30 derniers jours':'depuis le '+fd(deb,{day:'numeric',month:'long'})}</span></div>
  <div class="box"><div class="row sp" style="align-items:flex-end"><div><div class="big">${vue}</div><div class="sm mut">visite${vue>1?'s':''}</div></div><div class="sm mut" style="text-align:right">Aujourd’hui <b style="color:var(--ink)">${auj}</b><br>7 derniers jours <b style="color:var(--ink)">${sem}</b></div></div>
   ${vue?`<div class="vj" role="img" aria-label="Visites des 14 derniers jours">${jours.map(x=>`<i style="height:${x[1]?Math.max(8,Math.round(x[1]/mx*100)):3}%"${x[0]===TODAY?' class="cur"':''}></i>`).join('')}</div><div class="row sp sm mut"><span>Il y a 2 semaines</span><span>Aujourd’hui</span></div>
   ${[et('Ont commencé',som('debut')),et('Arrivés aux coordonnées',som('coord')),et('Demandes envoyées',env)].map(barre).join('')}
   <div class="sm mut" style="margin-top:12px">Viennent de : ${Object.keys(src).sort((a,b)=>src[b]-src[a]).map(k=>(PROVN[k]||k)+' '+src[k]).join(' · ')}</div>`:''}
   <div class="sm b" style="margin-top:10px">${avis}</div></div>`;
}

/* ---------- stats & clients ---------- */
const MN=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const ALL=()=>S.res;
const pct=(a,b)=>b?Math.round(a/b*100):0;
function monthsBack(n){const out=[];let y=+TODAY.slice(0,4),m=+TODAY.slice(5,7);for(let i=0;i<n;i++){out.unshift(y+'-'+pad(m));m--;if(m<1){m=12;y--}}return out}
function bars(rows){const mx=Math.max(1,...rows.map(r=>r[1]));return rows.map(r=>`<div style="margin:10px 0"><div class="pr" style="padding:0 0 4px"><span>${r[0]}</span><b>${r[2]}</b></div><div class="bar acc"><i style="width:${Math.max(3,Math.round(r[1]/mx*100))}%"></i></div></div>`).join('')}
function vStats(){
  const st=S.stab||'chiffres';
  const head=`<div class="hd"><div class="grow"><h1>Stats</h1></div></div>`;
  const seg=`<div class="seg" style="margin:4px 0 14px"><button data-act="stab" data-v="chiffres" aria-pressed="${st==='chiffres'}">Chiffres</button><button data-act="stab" data-v="clients" aria-pressed="${st==='clients'}">Clients</button></div>`;
  if(st==='clients')return head+seg+vClients();
  if(!ALL().length)return head+seg+'<div class="empty">Pas encore de réservation. Tes chiffres apparaîtront ici dès la première.</div>';
  const A=ALL(),F=A.filter(firm),cur=TODAY.slice(0,7),ms=monthsBack(12),M={};
  ms.forEach(m=>M[m]={ca:0,net:0,n:0});
  F.forEach(r=>{const m=r.date.slice(0,7);if(M[m]){M[m].ca+=total(r);M[m].net+=net(r);M[m].n++}});
  const c=M[cur],p=M[ms[10]],dl=c.ca-p.ca,mx=Math.max(1,...ms.map(m=>M[m].ca));
  const T12=ms.reduce((s,m)=>s+M[m].ca,0),N12=ms.reduce((s,m)=>s+M[m].net,0),R12=ms.reduce((s,m)=>s+M[m].n,0);
  const chart=`<div class="mchart">${ms.map(m=>`<div class="mc${m===cur?' cur':''}"><i style="height:${Math.max(M[m].ca?4:1,Math.round(M[m].ca/mx*100))}%"></i><span>${MN[+m.slice(5,7)-1].charAt(0).toUpperCase()}</span></div>`).join('')}</div>`;
  const enc=A.reduce((s,r)=>s+(r.pay||[]).filter(x=>x.d.slice(0,7)===cur).reduce((t,x)=>t+x.a,0),0);
  const att=F.filter(r=>due(r)>0).reduce((s,r)=>s+due(r),0);
  const conf=F.length,ann=A.filter(r=>r.statut==='annulee').length,att2=A.filter(r=>r.statut==='demande'||r.statut==='devis').length;
  const can={};F.forEach(r=>{const k=r.canal;(can[k]=can[k]||{n:0,ca:0});can[k].n++;can[k].ca+=total(r)});
  const canR=Object.keys(can).sort((a,b)=>can[b].ca-can[a].ca);
  const art=ITEMS.map(i=>[i.n,F.reduce((s,r)=>s+(r.items[i.k]||0)*price(i.k),0)]).concat([['Décoration',F.reduce((s,r)=>s+(+r.decoPrix||0),0)]]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const D2=F.filter(isL),aLiv=D2.length?D2.reduce((s,r)=>s+r.liv,0)/D2.length:0,aCam=D2.length?D2.reduce((s,r)=>s+r.camion,0)/D2.length:0,loss=D2.filter(r=>r.liv<r.camion);
  const fid=clientsAgg().filter(x=>x.n>=2).length;
  const tips=[];
  if(loss.length)tips.push(`<b>${loss.length} livraison${loss.length>1?'s':''} facturée${loss.length>1?'s':''} moins que le camion</b> (${loss.slice(0,3).map(r=>esc(r.client)).join(', ')}). Fixe la livraison au-dessus du coût du camion, ou impose un minimum de ${eur(S.set.min)}.`);
  if(T12&&N12/T12<.6)tips.push(`<b>Ta marge est de ${pct(N12,T12)} %</b> sur 12 mois : en dessous de 60 %, c’est surtout le camion qui la mange. Groupe les livraisons le même jour quand c’est possible.`);
  if(canR.length)tips.push(`<b>${esc(canR[0])} est ton meilleur canal</b> (${eur(can[canR[0]].ca)}, ${can[canR[0]].n} réservations). Publie-y plus souvent.`);
  if(fid)tips.push(`<b>${fid} client${fid>1?'s ont':' a'} déjà loué plusieurs fois.</b> Un message de relance avant leur prochain événement coûte 0 € : onglet Clients.`);
  if(att>0)tips.push(`<b>${eur(att)} restent à encaisser</b> sur des réservations confirmées.`);
  return head+seg+`
  <div class="kpis"><div class="kpi big"><div class="lab">${cap(fd(cur+'-15',{month:'long',year:'numeric'}))} · confirmé</div><b>${eur(c.ca)}</b><div class="sm" style="opacity:.85">${dl>=0?'+':'−'}${eur(Math.abs(dl))} vs ${MN[+ms[10].slice(5,7)-1]} (${eur(p.ca)})</div></div>
   <div class="kpi"><div class="lab">Net après camion</div><b>${eur(c.net)}</b><div class="sm c-${c.ca&&c.net/c.ca>=.6?'good':c.ca&&c.net/c.ca>=.4?'warn':'bad'}">Marge ${pct(c.net,c.ca)} %</div></div>
   <div class="kpi"><div class="lab">Réservations</div><b>${c.n}</b><div class="sm mut">Panier ${eur(c.n?c.ca/c.n:0)}</div></div></div>
  ${blocVisites()}
  <div class="sec"><h2>12 derniers mois</h2><span class="sm mut">${eur(T12)}</span></div>
  <div class="box">${chart}<div class="sm mut" style="margin-top:10px">${R12} réservations · net ${eur(N12)} (${pct(N12,T12)} %).</div></div>
  <div class="sec"><h2>Argent</h2></div>
  <div class="kpis"><div class="kpi"><div class="lab">Encaissé ce mois</div><b>${eur(enc)}</b></div><div class="kpi"><div class="lab">À encaisser</div><b class="c-warn">${eur(att)}</b></div></div>
  <div class="sec"><h2>Demandes</h2></div>
  <div class="box"><div class="pr"><span>Devenues des réservations</span><b>${conf}</b></div><div class="pr"><span>Annulées</span><b>${ann}</b></div><div class="pr"><span>En attente de réponse</span><b>${att2}</b></div><div class="pr tot"><span>Taux de confirmation</span><span>${pct(conf,conf+ann)} %</span></div></div>
  <div class="sec"><h2>D’où viennent les clients</h2></div>
  <div class="box">${bars(canR.map(k=>[k,can[k].ca,eur(can[k].ca)+' · '+can[k].n]))}</div>
  <div class="sec"><h2>Ce qui rapporte</h2></div>
  <div class="box">${bars(art.map(a=>[a[0],a[1],eur(a[1])]))}</div>
  <div class="sec"><h2>Livraisons</h2></div>
  <div class="box"><div class="pr"><span>Livraison facturée en moyenne</span><b>${eur(aLiv)}</b></div><div class="pr"><span>Camion en moyenne</span><b>${eur(aCam)}</b></div><div class="pr tot"><span>Livraison moins camion</span><span class="c-${aLiv-aCam>=40?'good':aLiv-aCam>=15?'warn':'bad'}">${eur(aLiv-aCam)}</span></div></div>
  <div class="sec"><h2>Conseils</h2></div>
  <div class="stack">${tips.map(t=>`<div class="box sm">${t}</div>`).join('')||'<div class="empty">Rien à signaler.</div>'}</div>
  <div style="height:16px"></div>`;
}
const ckey=r=>{const d=waNum(r.tel||'');return d.length>=9?'t'+d:'n'+r.client.trim().toLowerCase()};
function clientsAgg(){
  const g={};
  ALL().forEach(r=>{if(r.statut==='annulee')return;const k=ckey(r),x=g[k]=g[k]||{key:k,name:r.client,tel:r.tel,canal:r.canal,n:0,ca:0,last:'',any:'',rs:[]};
   x.rs.push(r);if(r.date>=x.any){x.any=r.date;x.name=r.client;if(r.tel)x.tel=r.tel}
   if(firm(r)){x.n++;x.ca+=total(r);if(r.date>x.last)x.last=r.date}});
  return Object.keys(g).map(k=>g[k]).sort((a,b)=>b.ca-a.ca||(a.name<b.name?-1:1));
}
function vClients(){
  const L=clientsAgg(),days=d=>Math.round((D(TODAY)-D(d))/864e5),fid=L.filter(x=>x.n>=2).length,cl=L.filter(x=>x.n>0);
  if(!L.length)return '<div class="empty">Pas encore de client. Ils apparaîtront ici dès la première réservation.</div>';
  const tag=x=>x.n===0?['En cours','acc']:days(x.last)>60?['À relancer','warn']:x.n>=2?['Fidèle','good']:['Nouveau','mut'];
  const row=x=>{const t=tag(x),open=S.cex===x.key,rs=x.rs.slice().sort((a,b)=>a.date<b.date?1:-1),msg=msgText(rs[0],'client');
   return `<div class="cli"><button data-act="cex" data-c="${esc(x.key)}" style="width:100%;text-align:left;display:flex;justify-content:space-between;gap:10px;align-items:center"><div><div class="nm">${esc(x.name)}</div><div class="sm mut">${x.n?x.n+' réservation'+(x.n>1?'s':'')+' · dernière '+fd(x.last,{day:'numeric',month:'short'}):'Pas encore de réservation'} · ${esc(x.canal)}</div></div><div style="text-align:right"><b>${eur(x.ca)}</b><div class="st c-${t[1]}" style="justify-content:flex-end">${t[0]}</div></div></button>
   ${open?`<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px">${rs.map(r=>`<button class="pr sm" style="width:100%" data-act="open" data-id="${r.id}"><span>${fd(r.date,{day:'numeric',month:'short',year:'2-digit'})} · ${qtyText(r.items)||'—'}</span><b>${eur(total(r))}</b></button>`).join('')}
    <div class="field" style="margin:8px 0"><label for="cn-${esc(x.key)}">Note sur ce client</label><textarea class="inp" id="cn-${esc(x.key)}" data-cn="${esc(x.key)}" placeholder="Préférences, détails à retenir…">${esc(S.set.cn[x.key]||'')}</textarea></div>
    ${x.tel?`<div class="sm mut" style="margin:6px 0">${esc(x.tel)}</div><a class="btn" style="min-height:46px" target="_blank" rel="noopener" href="https://wa.me/${waNum(x.tel)}?text=${encodeURIComponent(msg)}">Relancer sur WhatsApp</a>`:'<div class="sm mut">Pas de numéro enregistré.</div>'}</div>`:''}</div>`};
  return `<div class="kpis"><div class="kpi"><div class="lab">Clients</div><b>${L.length}</b></div><div class="kpi"><div class="lab">Fidèles (2 fois et +)</div><b>${fid}</b><div class="sm mut">${pct(fid,cl.length)} % des clients</div></div><div class="kpi" style="grid-column:1/-1"><div class="lab">Dépense moyenne par client</div><b>${eur(cl.length?cl.reduce((s,x)=>s+x.ca,0)/cl.length:0)}</b></div></div>
  <div class="sec"><h2>Tous les clients</h2><span class="sm mut">par chiffre d’affaires</span></div>${L.map(row).join('')}<div style="height:16px"></div>`;
}

/* ---------- messages WhatsApp ---------- */
const TPL={
 devis:['Devis',"Bonjour {prenom}, voici ton devis Eventys pour le {date} :\n{lien}\n\nTotal : {total}. Pour bloquer la date, acompte de {pct} % : {acompte}.{paiement}\n\nTu peux l'accepter directement sur la page. À très vite !"],
 relance:['Relance',"Bonjour {prenom}, je reviens vers toi pour ton devis du {date} ({total}). Je te garde le matériel dès que tu me confirmes avec l'acompte de {acompte}.{paiement}"],
 confirm:['Acompte reçu',"Merci {prenom}, j'ai bien reçu ton acompte. Ta réservation est confirmée pour le {date} à {heure}. Il restera {reste} à régler le jour J."],
 rappel:['Rappel J-1',"Bonjour {prenom}, petit rappel : {rdv} demain, {date}, à {heure}. Peux-tu me confirmer l'adresse et un contact sur place ?"],
 merci:['Merci',"Merci {prenom} pour ta confiance ! J'espère que ton événement s'est bien passé. N'hésite pas à m'envoyer une photo ou à me recommander à tes proches."],
 horaires:['Horaires',"Bonjour {prenom} ☺️ Pour organiser votre location, voici les créneaux que je peux vous proposer :\n\n{creneaux}\n\nLequel vous arrange ? Je le bloque dès votre réponse."],
 refus:['Refus',"Bonjour {prenom}, merci pour ta demande pour le {date}. Malheureusement, je ne peux pas l'assurer à cette date. N'hésite pas à me réécrire pour un prochain événement !"],
 client:['Ancien client',"Bonjour {prenom}, c'est Yanis d'Eventys. Tu as un événement de prévu prochainement ? Je peux te refaire un devis rapidement."]
};
const tplOf=t=>(S.set.msgs&&S.set.msgs[t])||TPL[t][1];
/* ---------- devis en ligne ---------- */
const newTok=()=>{const a=new Uint8Array(24);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')};
const tokOf=r=>r.devisToken||(r._tok=r._tok||newTok());
const devisUrl=r=>location.origin+'/devis?d='+tokOf(r);
function nextNum(){const y=TODAY.slice(0,4);let m=0;S.res.forEach(r=>{const n=r.devis&&r.devis.num||'';const k=n.match(/^DEV-(\d{4})-(\d+)$/);if(k&&k[1]===y)m=Math.max(m,+k[2])});return 'DEV-'+y+'-'+String(m+1).padStart(3,'0')}
function snapshot(r){
  const L=isL(r),keys=Object.keys(r.items).filter(k=>r.items[k]>0);
  return {num:r.devis&&r.devis.num||nextNum(),emis:TODAY,valide:addDays(TODAY,7),client:r.client.trim(),
   date:r.date,heure:r.heure,retour:r.retour,heureRetour:r.heureRetour,mode:r.mode,ville:L?r.ville:'',
   lignes:keys.map(k=>({n:itemOf(k).n,q:r.items[k],pu:price(k),m:r.items[k]*price(k)})),
   deco:(r.deco||[]).map(decoN),decoPrix:+r.decoPrix||0,
   location:loc(r.items),livraison:L?r.liv:0,remise:r.remise||0,total:total(r),pct:S.set.acompte,acompte:acompte(r),
   paye:paid(r),paiement:(S.set.paiement||'').trim()};
}
function sendDevis(r){
  const d=snapshot(r);r.devis=d;r.devisToken=tokOf(r);
  const patch={devis:d,devisToken:r.devisToken};
  if(r.statut==='demande'){r.statut='devis';patch.statut='devis'}
  r.suivi=Object.assign({},r.suivi,{devis:TODAY});patch.suivi=r.suivi;
  saveRes(r,patch,true);toast('Devis '+d.num+' envoyé');setTimeout(render,80);
}
/* devis collé à la main (Instagram, Messenger…) : il faut l'enregistrer, sinon le lien ne s'ouvre pas chez le client */
function copyDevis(r,t){
  const b=isL(r)&&r.liv===0?'Fixe d’abord la livraison':!hasArt(r)?'Ajoute des articles':(r.deco||[]).length&&!r.decoPrix?'Fixe d’abord le prix de la déco':'';
  if(b){toast(b);return}
  let p;try{p=navigator.clipboard.writeText(t)}catch(x){p=Promise.reject(x)}
  sendDevis(r);
  p.then(()=>toast('Devis copié : colle-le dans la conversation'),()=>toast('Copie impossible : sélectionne le texte'));
}
function msgText(r,type){
  const L=isL(r),v={prenom:r.client.trim().split(' ')[0],date:fd(r.date),heure:r.heure,ville:r.ville||'',
   articles:Object.keys(r.items).filter(k=>r.items[k]>0).map(k=>`• ${r.items[k]} × ${itemOf(k).n} (${eur(price(k))})`).concat((r.deco||[]).length?[`• Décoration (${(r.deco||[]).map(decoN).join(', ')}) : ${r.decoPrix?eur(r.decoPrix):'sur devis'}`]:[]).join('\n'),
   livraison:L?(r.liv>0?`• Livraison${r.ville?' '+r.ville:''} : ${eur(r.liv)}`:'• Livraison : prix à confirmer'):'• Retrait au box à Soisy-sous-Montmorency',
   remise:r.remise?`\n• Remise : −${eur(r.remise)}`:'',total:eur(total(r)),pct:S.set.acompte,acompte:eur(acompte(r)),
   reste:eur(Math.max(0,due(r))),paye:eur(paid(r)),lien:devisUrl(r),paiement:S.set.paiement&&S.set.paiement.trim()?'\n'+S.set.paiement.trim():'',rdv:L?'je te livre':'tu passes au box',creneaux:creneauxTxt(r)};
  let t=tplOf(type).replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
  if(type==='devis'&&t.indexOf(v.lien)<0)t+='\n'+v.lien;
  return t;
}

/* ---------- réglages ---------- */
/* ---------- notifications (Web Push) ---------- */
const PUSH_K='ev-push';
function pushEtat(){
  const dispo='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  const ios=/iPhone|iPad/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
  return {dispo,ios:ios&&!dispo,refus:dispo&&Notification.permission==='denied',on:dispo&&Notification.permission==='granted'&&!!lsGet(PUSH_K,null)};
}
const b64u=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
function invitePush(){const P=pushEtat();if(P.on||!P.dispo||P.refus||lsGet('ev-push-non',0))return '';
  return `<div class="invp"><div class="grow"><div class="b">Active les notifications</div><div class="sm mut">Chaque demande, la veille et le jour même</div></div><button class="btn s" data-act="pushon" ${S.pushBusy?'disabled':''}>${S.pushBusy?'…':'Activer'}</button><button class="x" data-act="pushnon" aria-label="Plus tard">${ic('x',16)}</button></div>`}
/* Notification touchée : ouvre directement le bon écran. */
function ouvrir(k){if(!S.user||!['valider','demain'].includes(k))return;
  if(k==='demain'){S.sheet=null;S.sub=null;S.grp=null;S.rsec=null;S.tab='agenda';S.sel=addDays(TODAY,1)}else{
  S.sheet=null;S.sub=null;S.rsec=null;S.tab='liste';S.grp='valider'}
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}render();window.scrollTo(0,0)}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.ouvrir){ouvrir(e.data.ouvrir);if(!dirty())refresh()}});
async function pushOn(){
  if(S.pushBusy)return;S.pushBusy=true;render();
  try{
    if(await Notification.requestPermission()!=='granted')throw new Error('Notifications refusées');
    const reg=await navigator.serviceWorker.register('/gestion/sw.js',{scope:'/gestion'});await navigator.serviceWorker.ready;
    const {cle}=await DB.notif({action:'cle'});
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(cle)});
    await DB.notif({action:'abonner',sub:sub.toJSON(),appareil:navigator.userAgent.slice(0,120)});
    S.set.notif=Object.assign({},S.set.notif,{messages:false});saveSet(true); /* les DM sont déjà signalés par Instagram */
    lsSet(PUSH_K,{endpoint:sub.endpoint});toast('Notifications activées');
    DB.notif({action:'test'}).catch(()=>{});
  }catch(x){console.error(x);toast(x.message||'Activation impossible')}
  S.pushBusy=false;render();
}
async function pushOff(){
  try{const reg=await navigator.serviceWorker.getRegistration('/gestion');const sub=reg&&await reg.pushManager.getSubscription();
    if(sub){await DB.notif({action:'desabonner',endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}}catch(x){console.error(x)}
  try{localStorage.removeItem(PUSH_K)}catch(e){}toast('Notifications coupées sur cet appareil');render();
}
async function pushTest(){try{const r=await DB.notif({action:'test'});toast(r.envoyes?'Notification envoyée':'Aucun appareil abonné')}catch(x){toast(x.message)}}
async function calcTrajet(r){
  S.traj=S.traj||{};if(S.traj[r.id]==='busy')return;S.traj[r.id]='busy';render();
  try{const orig=await position();S.traj[r.id]=Object.assign(await DB.trajet({dest:addrOf(r),orig}),{t:Date.now()})}
  catch(x){S.traj[r.id]={err:x.message||'Calcul impossible'}}
  render();
}
function vReglages(){
  const s=S.set,host=location.host,lien=`https://${host}/reserver`,P=pushEtat();
  const ligne=(k,i,t,v)=>`<button class="rrow" data-act="rsec" data-v="${k}">${ic(i,20)}<span class="grow">${t}</span><span class="v">${v}</span>${ic('right',16)}</button>`;
  const page={
   notif:['Notifications',()=>`
    <div class="box stack"><div class="b">${P.on?'Notifications activées sur cet appareil ✓':'Recevoir les alertes sur ce téléphone'}</div>
     ${P.ios?'<div class="tip">Sur iPhone, ouvre d’abord l’app depuis l’écran d’accueil (Partager › « Sur l’écran d’accueil »), puis reviens ici.</div>':''}
     ${P.refus?'<div class="tip bad">Notifications refusées. Réglages de l’iPhone › Notifications › Eventys › Autoriser.</div>':''}
     ${P.on?`<button class="btn ghost" data-act="pushtest">${ic('msg',18)}Envoyer une notification de test</button><button class="lnk" data-act="pushoff">Désactiver sur cet appareil</button>`:P.dispo?`<button class="btn" data-act="pushon" ${S.pushBusy?'disabled':''}>${S.pushBusy?'Activation…':'Activer les notifications'}</button>`:''}</div>
    <div class="gt">Me prévenir pour</div>
    <div class="box" style="padding-block:4px">
     ${[['demandes','Nouvelle demande de réservation','Dès qu’un client envoie le formulaire'],['veille','La veille, à 18 h','Ce que tu livres ou récupères demain'],['matin','Le jour même, à 7 h','Tes livraisons et récupérations du jour']].map(x=>`${sw(s.notif[x[0]]!==false,'notifk',`data-k="${x[0]}"`)}<div class="grow"><div class="b">${x[1]}</div><div class="sm mut">${x[2]}</div></div><span class="sw"></span></button>`).join('')}</div>`],
   cal:['Calendrier Apple',()=>S.ics?`<div class="box stack">
     ${s.icsDone?'<div class="b">Abonné ✓</div><div class="sm mut">Tes réservations confirmées sont dans l’app Calendrier. Rien d’autre à faire.</div>':'<div class="sm mut">Tes réservations confirmées apparaissent dans l’app Calendrier, avec une alerte à l’heure du chargement.</div>'}
     <a class="btn${s.icsDone?' ghost':''}" data-act="icsdone" href="webcal://${host}/api/calendrier?t=${S.ics}">${ic('cal',18)}${s.icsDone?'Abonner un autre appareil':'S’abonner sur cet appareil'}</a>
     <button class="btn ghost s" style="width:100%" data-act="copy" data-t="${esc(`https://${host}/api/calendrier?t=${S.ics}`)}">${ic('copy',18)}Copier le lien</button>
     <div class="sm mut">Si rien ne s’ouvre : Réglages iPhone › Calendrier › Comptes › Ajouter un compte › Autre › « Calendrier avec abonnement », puis colle le lien. Ne partage pas ce lien.</div></div>`:'<div class="box sm mut">Lien indisponible. Actualise.</div>'],
   prix:['Tarifs et livraison',()=>`<div class="box" style="padding-block:4px">
     <div class="rw"><span class="b">Acompte</span>${stp('data-act="set" data-f="acompte" data-d="-5"','data-act="set" data-f="acompte" data-d="5"',s.acompte+' %',52)}</div>
     <div class="rw"><div class="grow"><div class="b">Livraison par défaut</div><div class="sm mut">Nouvelle réservation</div></div>${stp('data-act="set" data-f="livDef" data-d="-5"','data-act="set" data-f="livDef" data-d="5"',eur(s.livDef))}</div>
     <div class="rw"><div class="grow"><div class="b">Camion par défaut</div><div class="sm mut">Ton coût aller-retour</div></div>${stp('data-act="set" data-f="camDef" data-d="-5"','data-act="set" data-f="camDef" data-d="5"',eur(s.camDef))}</div>
     <div class="rw"><div class="grow"><div class="b">Minimum pour livrer</div><div class="sm mut">Dessous, propose le retrait</div></div>${stp('data-act="set" data-f="min" data-d="-10"','data-act="set" data-f="min" data-d="10"',eur(s.min))}</div></div>
    <div class="gt">Catalogue</div>
    <div class="box">${ITEMS.map(i=>`<div class="pr"><span>${i.n}${i.stock?` <span class="sm mut">· ${i.stock}</span>`:''}</span><b>${eur(price(i.k))}</b></div>`).join('')}</div>`],
   horaires:['Horaires',()=>`<div class="box" style="padding-block:4px">
     <div class="rw"><div class="grow"><div class="b">Temps de chargement</div><div class="sm mut">Au box, avant de partir</div></div>${stp('data-act="set" data-f="charge" data-d="-5"','data-act="set" data-f="charge" data-d="5"',s.charge+' min')}</div>
     <div class="rw"><div class="grow"><div class="b">Marge de sécurité</div><div class="sm mut">Ajoutée au trajet</div></div>${stp('data-act="set" data-f="marge" data-d="-5"','data-act="set" data-f="marge" data-d="5"',s.marge+' min')}</div>
     ${sw(s.cdi,'cdi')}<div class="grow"><div class="b">Mode CDI</div><div class="sm mut">${s.cdi?'En semaine : rien avant 14 h 30':'Tous les jours, toute la journée'}</div></div><span class="sw"></span></button></div>
    <div class="gt">Créneaux proposés aux clients</div>
    <div class="box"><div class="qchips">${['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00'].map(h=>`<button data-act="creneau" data-v="${h}" aria-pressed="${(s.creneaux||[]).indexOf(h)>=0}">${fh(h)}</button>`).join('')}</div>
     <div class="sm mut" style="margin-top:10px">« Proposer des horaires » envoie les 3 premiers libres ce jour-là (1 h 30 d’écart avec tes autres passages).</div></div>`],
   msgs:['Messages',()=>`<div class="box" style="padding:0">${sw(s.accueilAuto!==false,'accueilauto')}<div class="grow"><div class="b">Lien de réservation automatique</div><div class="sm mut">${s.accueilAuto!==false?'Un nouveau client Instagram ou Facebook reçoit une fois un message d’accueil avec le lien':'Coupé : aucun message ne part tout seul'}</div></div><span class="sw"></span></button></div>
    <div class="sm mut" style="margin:8px 2px 0">Rien d’autre n’est automatique : tu réponds toi-même aux clients.</div>
    <div class="gt">Lien client</div>
    <div class="box"><div class="msg mono" style="margin-bottom:10px">${esc(lien)}</div><div class="row"><button class="btn s grow" data-act="copy" data-t="${esc(lien)}">${ic('copy',18)}Copier</button><a class="btn ghost s grow" target="_blank" rel="noopener" href="/reserver">Voir la page</a></div></div>
    <div class="gt">Modèles WhatsApp</div>
    <div class="chips">${Object.keys(TPL).map(k=>`<button class="fchip" aria-pressed="${S.tpl===k}" data-act="tpl" data-v="${k}">${TPL[k][0]}</button>`).join('')}</div>
    <div class="field" style="margin-top:10px"><textarea class="inp tall" id="set-msg" aria-label="Texte du modèle" data-msg="${S.tpl}">${esc(tplOf(S.tpl))}</textarea></div>
    <div class="row sp" style="margin-top:6px"><span class="sm mut">${s.msgs&&s.msgs[S.tpl]?'Modifié par toi':'Texte d’origine'}</span>${s.msgs&&s.msgs[S.tpl]?'<button class="lnk" data-act="tplreset">Remettre l’origine</button>':''}</div>
    <div class="sm mut" style="margin-top:8px">Mots remplacés : {prenom} {date} {heure} {creneaux} {lien} {articles} {livraison} {total} {acompte} {pct} {reste} {paiement} {ville}</div>`],
   pay:['Infos de paiement',()=>`<div class="field"><label for="set-pay">Ajoutées au devis et à la relance (RIB, Lydia, PayPal…)</label><textarea class="inp" id="set-pay" data-set="paiement" placeholder="Ex. Acompte par virement : IBAN FR76…">${esc(s.paiement||'')}</textarea></div>`],
   compte:['Compte et données',()=>`<div class="box row sp"><div class="grow" style="min-width:0"><div class="lab">Connecté</div><div class="b" style="overflow:hidden;text-overflow:ellipsis">${esc(S.user&&S.user.email||'')}</div></div><button class="btn ghost s" data-act="logout">${ic('out',18)}Quitter</button></div>
    <div class="box stack" style="margin-top:12px"><button class="btn ghost s" style="width:100%" data-act="csv">${ic('dl',18)}Exporter en tableau (CSV)</button><button class="btn ghost s" style="width:100%" data-act="backup">${ic('dl',18)}Sauvegarde complète</button><button class="btn ghost s" style="width:100%" data-act="refresh">${ic('sync',18)}Actualiser les données</button></div>`]
  };
  const pg=page[S.rsec];
  if(pg)return `<div class="hd"><button class="rb" data-act="rsec" data-v="" aria-label="Retour">${ic('left',22)}</button><div class="grow"><h1 style="font-size:26px">${pg[0]}</h1></div></div>${pg[1]()}<div style="height:16px"></div>`;
  return `<div class="hd"><div class="grow"><h1>Réglages</h1></div></div>
   <div class="rlist">${ligne('notif','msg','Notifications',P.on?'Activées':'<span class="c-warn">À activer</span>')}${ligne('cal','cal','Calendrier Apple',s.icsDone?'Abonné':'')}</div>
   <div class="rlist">${ligne('prix','euro','Tarifs et livraison','Acompte '+s.acompte+' %')}${ligne('horaires','truck','Horaires',s.cdi?'Mode CDI':'')}${ligne('msgs','link','Messages et lien client',s.accueilAuto!==false?'Lien auto':'')}${ligne('pay','note','Infos de paiement',(s.paiement||'').trim()?'':'Vide')}</div>
   <div class="rlist">${ligne('compte','out','Compte et données','')}</div>`;
}

/* ---------- feuilles ---------- */
const closeBtn=`<button class="x" data-act="close" aria-label="Fermer">${ic('x',20)}</button>`;
function used(date){const u={};S.res.forEach(r=>{if(!firm(r))return;if(r.date<=date&&r.retour>=date)for(const k in r.items)u[k]=(u[k]||0)+r.items[k]});return u}
function stockWarn(date,items){const u=used(date),w=[];ITEMS.forEach(it=>{if(it.stock&&items[it.k]&&(u[it.k]||0)+items[it.k]>it.stock)w.push(`${it.n} : ${Math.max(0,it.stock-(u[it.k]||0))} dispo ce jour-là`)});return w}
const thumb=k=>{const it=itemOf(k);return it.img?`<img class="thumb" src="/assets/img/${it.img}" alt="" loading="lazy" width="46" height="46">`:`<div class="thumb">${esc(it.n.charAt(0))}</div>`};
function stepRow(scope,k,q){const it=itemOf(k);return `<div class="irow">${thumb(k)}<div class="grow"><div class="b" style="font-size:14px">${it.n}</div><div class="sm mut">${eur(price(k))}${it.s?' · '+it.s:''}</div></div><div class="step"><button data-act="step" data-scope="${scope}" data-k="${k}" data-d="-1" ${q?'':'disabled'} aria-label="Retirer">−</button><b>${q}</b><button data-act="step" data-scope="${scope}" data-k="${k}" data-d="1" aria-label="Ajouter">+</button></div></div>`}
const qchips=(act,cur)=>`<div><div class="lab" style="margin-bottom:6px">Chaises, en un tap</div><div class="qchips">${[20,30,40,50,60,80,100].map(n=>`<button data-act="${act}" data-n="${n}" aria-pressed="${cur===n}">${n}</button>`).join('')}</div></div>`;
function timeline(r){
  const st=(t,l,s,k)=>`<div class="stp ${k||''}"><b>${t}</b><div class="sm">${l}</div>${s?`<div class="sm mut">${s}</div>`:''}</div>`;
  if(isL(r)){const d1=departOf(r,r.heure),d2=departOf(r,r.heureRetour);
    return st(hm(d1-S.set.charge),'Chargement au box',S.set.charge+' min')+st(hm(d1),'Départ',`Trajet ${r.trajet} min + ${S.set.marge} min de marge`,'go')+st(r.heure,'Livraison',cap(fd(r.date)),'end')
     +st(hm(d2),'Départ pour la récupération','','go')+st(r.heureRetour,'Récupération',cap(fd(r.retour)),'end')}
  return st(r.heure,'Retrait au box',cap(fd(r.date)),'end')+st(r.heureRetour,'Retour au box',cap(fd(r.retour)),'end');
}
function payBlock(r){
  const T=total(r),P=paid(r),d=due(r),a=acompte(r),pc=T?Math.min(100,Math.round(P/T*100)):0;
  const head=d>0?`<div class="lab">Reste à payer</div><div class="big">${eur(d)}</div>`:d===0?`<div class="lab">Paiement</div><div class="big" style="color:var(--good)">Soldé</div>`:`<div class="lab">Trop-perçu</div><div class="big" style="color:var(--warn)">${eur(-d)}</div>`;
  let quick='';
  if(d>0){if(P<a)quick+=`<button class="btn ghost s grow" data-act="payq" data-a="${a-P}">Acompte ${eur(a-P)}</button>`;quick+=`<button class="btn ghost s grow" data-act="payq" data-a="${d}">Tout le reste ${eur(d)}</button>`}
  const list=(r.pay||[]).map((p,i)=>`<div class="row sp" style="padding:8px 0;border-top:1px solid var(--line)"><div><div class="b">${eur(p.a)}</div><div class="sm mut">${cap(fd(p.d,{day:'numeric',month:'short'}))} · ${p.m}</div></div><button class="lnk c-bad" data-act="paydel" data-i="${i}">Retirer</button></div>`).join('');
  return `<div class="box stack"><div class="row sp" style="align-items:flex-end"><div>${head}</div><div class="sm mut" style="text-align:right">Payé ${eur(P)}<br>sur ${eur(T)}</div></div><div class="bar" role="img" aria-label="${pc} % payé"><i style="width:${pc}%"></i></div>
   ${d<0?`<div class="tip">Il a payé ${eur(-d)} de plus que le total. Rends-le ou garde-le, le montant reste noté.</div>`:''}
   ${quick?`<div class="row">${quick}</div>`:''}
   <div class="field"><label for="pay-a">Autre montant reçu</label><div class="row"><input class="inp grow" id="pay-a" type="number" inputmode="decimal" min="0" step="1" placeholder="Ex. 100" value="${esc(S.pin.a)}"><button class="btn s" data-act="payadd">Ajouter</button></div></div>
   <div class="seg">${['Espèces','Virement','Autre'].map(m=>`<button data-act="paym" data-v="${m}" aria-pressed="${S.pin.m===m}">${m}</button>`).join('')}</div>
   ${list?`<div>${list}</div>`:'<div class="sm mut">Aucun paiement noté.</div>'}</div>`;
}
const devisChange=r=>{const d=r.devis;return !!d&&(d.total!==total(r)||d.livraison!==(isL(r)?r.liv:0)||(d.decoPrix||0)!==(+r.decoPrix||0)||d.location!==loc(r.items))};
function devisBlock(r){
  if(r.statut==='annulee')return '';
  const d=r.devis,L=isL(r),open=['demande','devis'].includes(r.statut),num=waNum(r.tel||'');
  const changed=devisChange(r);
  const st=d?`<div class="row sp"><div><div class="b">Devis ${esc(d.num)}</div><div class="sm mut">${r.devisAccepte?'Accepté le '+fd(localIso(new Date(r.devisAccepte)),{day:'numeric',month:'long'}):'Envoyé le '+fd(d.emis,{day:'numeric',month:'long'})+' · pas encore accepté'}</div></div><a class="lnk" target="_blank" rel="noopener" href="${devisUrl(r)}">Voir</a></div>`:'';
  if(!open)return d?`<div class="box">${st}</div>`:'';
  const warn=L&&r.liv===0?'<div class="tip bad">Fixe d’abord le prix de la livraison ci-dessus.</div>':!hasArt(r)?'<div class="tip bad">Ajoute les articles avec « Modifier ».</div>':(r.deco||[]).length&&!r.decoPrix?'<div class="tip bad">Fixe d’abord le prix de la déco ci-dessus.</div>':'';
  const lbl=!d?'Envoyer un devis en ligne':changed?'Renvoyer le devis mis à jour':'Renvoyer le devis';
  return `<div class="box stack">${st}${changed?'<div class="tip">Le prix a changé depuis l’envoi : renvoie le devis.</div>':''}${warn}
   <a class="btn${d&&!changed?' ghost':''}" target="_blank" rel="noopener" data-act="sendevis" href="https://wa.me/${num}?text=${encodeURIComponent(msgText(r,'devis'))}">${ic('msg',18)}${lbl} · ${eur(total(r))}</a>
   <button class="btn ghost s" style="width:100%" data-act="copydevis">${ic('copy',18)}Copier pour Instagram</button>
   <div class="sm mut">Facultatif. L’app fabrique toute seule une page devis avec un numéro, le détail des prix, l’acompte et un bouton « J’accepte ». WhatsApp s’ouvre avec le lien de cette page : tu appuies sur Envoyer. Quand le client accepte, c’est marqué ici. Si tu fais tes devis avec Claude, tu n’en as pas besoin.</div></div>`;
}
/* Le seul bouton utile selon l'étape de la réservation. */
function nextAct(r){
  const L=isL(r),st=r.statut,b=(attr,t)=>`<button class="btn" ${attr}>${t}</button>`;
  if(st==='demande'||st==='devis'){
    if(!hasArt(r))return b('data-act="sec" data-v="edit"','Ajouter les articles');
    if(L&&r.liv===0)return b('data-act="sec" data-v="prix"','Fixer le prix de la livraison');
    if((r.deco||[]).length&&!r.decoPrix)return b('data-act="sec" data-v="prix"','Fixer le prix de la déco');
    if(!r.devisAccepte&&!paid(r)&&(st==='demande'||devisChange(r)))return `<a class="btn" target="_blank" rel="noopener" data-act="sendevis" href="https://wa.me/${waNum(r.tel||'')}?text=${encodeURIComponent(msgText(r,'devis'))}">${ic('msg',18)}Envoyer le devis</a>`;
    return b('data-act="setst" data-v="confirmee"','Confirmer la réservation');
  }
  if(st==='confirmee'&&r.date<=TODAY)return b('data-act="setst" data-v="livree"',L?'Marquer livrée':'Marquer retirée');
  if(st==='livree'&&r.retour<=TODAY)return b('data-act="setst" data-v="terminee"','Matériel rendu : terminer');
  return '';
}
function sheetDetail(r){
  const [sl,sc]=stOf(r),L=isL(r),fini=['terminee','annulee'].includes(r.statut),s=sigOf(r),lo=loc(r.items),d=due(r),deco=r.deco||[];
  const keys=Object.keys(r.items).filter(k=>r.items[k]>0);
  const court={weekday:'short',day:'numeric',month:'short'};
  const ck=S.chk[r.id]||{};
  const chk=[...(L?['Camion loué et récupéré']:[]),...keys.map(k=>`${r.items[k]} × ${itemOf(k).n}`),...(L?['Sangles et diable','Photos du montage']:[])];
  const w=firm(r)?[]:stockWarn(r.date,r.items);
  /* ---- l'essentiel ---- */
  const ho=hOk(r);
  const quand=`<div class="er">${ic('cal',20)}<div class="grow"><div class="b">${cap(fd(r.date,court))} · ${ho?r.heure:'<span class="c-warn">heure à fixer</span>'}${L&&!fini&&ho?` <span class="c-acc">· pars à ${hm(departOf(r,r.heure))}</span>`:''}</div><div class="sm mut">${L?'Récupération':'Retour au box'} ${fd(r.retour,court)}${ho?' · '+r.heureRetour:''}</div></div></div>
   ${ho?'':S.hq===r.id?`<div class="box stack"><div class="row"><div class="field grow"><label for="hq-h">${L?'Livraison':'Retrait'}</label><input class="inp" type="time" id="hq-h"></div><div class="field grow"><label for="hq-r">${L?'Récupération':'Retour'}</label><input class="inp" type="time" id="hq-r"></div></div><button class="btn s" data-act="hqok" style="width:100%">Enregistrer les heures</button></div>`
    :`<div class="hfix">${r.tel?`<a class="btn s" href="tel:${telClean(r.tel)}" data-act="hq">${ic('phone',18)}Appeler pour l’heure</a>`:''}<button class="btn ghost s" data-act="hq">Noter l’heure</button></div>`}`;
  const ou=`<div class="er">${ic('pin',20)}<div class="grow b">${L?(addrOf(r)?esc(addrOf(r)):'<span class="c-bad">Adresse à ajouter</span>'):'Retrait au box'}</div></div>`;
  const quoi=`<div class="er">${ic('box',20)}<div class="grow"><div class="b">${keys.length?qtyText(r.items):'<span class="c-bad">Aucun article</span>'}</div>${deco.length?`<div class="sm mut">Déco : ${deco.map(k=>esc(decoN(k))).join(', ')}</div>`:''}</div></div>`;
  const note=(r.notes||'').trim()&&S.sec!=='notes'?`<div class="er">${ic('note',20)}<div class="grow sm cl">${esc(r.notes.trim())}</div></div>`:'';
  const argent=`<div class="mon"><div><span class="sm mut">Total</span><b>${eur(total(r))}</b></div><div><span class="sm mut">${d<0?'Trop-perçu':'Reste à payer'}</span><b class="${d===0?'c-good':r.statut==='annulee'?'mut':'c-warn'}">${d===0?'Soldé':eur(Math.abs(d))}</b></div></div>`;
  const boutons=`<div class="ct auto">${L&&addrOf(r)?`<button data-act="sub" data-v="nav">${ic('nav',18)}Itinéraire</button>`:''}${r.tel?`<a href="tel:${telClean(r.tel)}">${ic('phone',18)}Appeler</a>`:''}<button data-act="sub" data-v="wa">${ic('msg',18)}WhatsApp</button></div>`;
  /* ---- le reste, replié ---- */
  const sx=(k,t,v,body)=>`<div class="sx" id="sx-${k}"><button data-act="sec" data-v="${k}" aria-expanded="${S.sec===k}">${t}<span class="v">${v}</span>${ic('right',16)}</button>${S.sec===k?`<div class="in stack">${body()}</div>`:''}</div>`;
  const prix=()=>`<div>${keys.map(k=>`<div class="pr"><span>${r.items[k]} × ${itemOf(k).n}</span><b>${eur(r.items[k]*price(k))}</b></div>`).join('')}
    ${L?`<div class="pr"><span>Livraison</span><b>+${eur(r.liv)}</b></div>`:''}
    ${r.decoPrix?`<div class="pr"><span>Décoration</span><b>+${eur(r.decoPrix)}</b></div>`:''}
    ${r.remise?`<div class="pr"><span>Remise</span><b>−${eur(r.remise)}</b></div>`:''}
    <div class="pr tot"><span>Total</span><span>${eur(total(r))}</span></div></div>
   ${L?`<div class="row sp"><div class="b">Livraison facturée</div>${stp('data-act="adj" data-f="liv" data-d="-5"','data-act="adj" data-f="liv" data-d="5"',eur(r.liv))}</div>
   <div class="row sp"><div><div class="b">Coût du camion</div><div class="sm mut">Aller-retour, pour toi</div></div>${stp('data-act="adj" data-f="camion" data-d="-5"','data-act="adj" data-f="camion" data-d="5"',eur(r.camion))}</div>`:''}
   ${deco.length||r.decoPrix?`<div class="row sp"><div><div class="b">Prix de la déco</div><div class="sm mut">Le client ne l’a pas vu</div></div>${stp('data-act="adj" data-f="decoPrix" data-d="-10"','data-act="adj" data-f="decoPrix" data-d="10"',eur(r.decoPrix||0))}</div>`:''}
   ${S.disc||r.remise?`<div class="row sp"><div class="b">Remise</div>${stp('data-act="rem" data-d="-5"','data-act="rem" data-d="5"',eur(r.remise||0))}</div>`:'<button class="lnk" data-act="disc">Faire une remise</button>'}
   <div class="mg ${s[0]}"><div class="v">${eur(net(r))}</div><div><div class="b">Ta marge · ${s[1]}</div><div class="sm">${total(r)?Math.round(net(r)/total(r)*100):0} % du total${L?' · camion '+eur(r.camion):''}</div></div></div>
   ${L&&r.liv<r.camion&&r.liv>0?`<div class="tip bad">Livraison sous le coût du camion : tu perds ${eur(r.camion-r.liv)} sur le trajet.</div>`:''}
   ${L&&lo>0&&lo<S.set.min?`<div class="tip">Location de ${eur(lo)} : sous ton minimum de livraison (${eur(S.set.min)}). Propose le retrait au box.</div>`:''}
   ${devisBlock(r)}`;
  const jour=()=>`<div class="tl">${timeline(r)}</div>
   <div>${chk.map((c,i)=>`<button class="chk" role="checkbox" aria-checked="${!!ck[i]}" data-act="chk" data-i="${i}"><span class="bx">${ck[i]?ic('check',14):''}</span><span class="t">${esc(c)}</span></button>`).join('')}</div>`;
  const notes=()=>`<textarea class="inp" id="notes" data-e="notes" aria-label="Notes internes" placeholder="Code portail, instructions particulières…">${esc(r.notes)}</textarea>`;
  const edit=()=>`
    <div class="field"><label for="e-cl">Client</label><input class="inp" id="e-cl" data-e="client" value="${esc(r.client)}" autocomplete="off"></div>
    <div class="field"><label for="e-tel">Téléphone</label><input class="inp" type="tel" id="e-tel" data-e="tel" value="${esc(r.tel)}" placeholder="06 00 00 00 00"></div>
    <div class="seg"><button data-act="eset" data-f="mode" data-v="livraison" aria-pressed="${L}">Livraison</button><button data-act="eset" data-f="mode" data-v="retrait" aria-pressed="${!L}">Retrait au box</button></div>
    <div class="row"><div class="field grow"><label for="e-date">Date</label><input class="inp" type="date" id="e-date" data-e="date" value="${r.date}"></div><div class="field" style="width:118px"><label for="e-h">Heure</label><input class="inp" type="time" id="e-h" data-e="heure" value="${r.heure}"></div></div>
    <div class="row"><div class="field grow"><label for="e-ret">Retour</label><input class="inp" type="date" id="e-ret" data-e="retour" value="${r.retour}"></div><div class="field" style="width:118px"><label for="e-hr">Heure</label><input class="inp" type="time" id="e-hr" data-e="heureRetour" value="${r.heureRetour}"></div></div>
    ${L?`<div class="field"><label for="e-adr">Adresse</label><input class="inp" id="e-adr" data-e="adr" value="${esc(r.adr)}" placeholder="Numéro, rue, code postal, ville"></div><div class="field"><label for="e-v">Ville</label><input class="inp" id="e-v" data-e="ville" value="${esc(r.ville)}"></div><div class="row sp"><div><div class="b">Trajet</div><div class="sm mut">Aller simple depuis le box</div></div>${stp('data-act="adj" data-f="trajet" data-d="-5"','data-act="adj" data-f="trajet" data-d="5"',r.trajet+' min')}</div>`:''}
    ${qchips('edq',r.items.chaise||0)}
    <div>${ITEMS.map(i=>stepRow('ed',i.k,r.items[i.k]||0)).join('')}</div>
    <div><div class="lab" style="margin-bottom:6px">Décoration (sur devis)</div><div class="qchips">${DECO.map(d=>`<button data-act="edeco" data-k="${d.k}" aria-pressed="${(r.deco||[]).indexOf(d.k)>=0}">${esc(d.n)}</button>`).join('')}</div></div>
    <div class="lab">Statut</div>
    <div class="trio"><button class="ob good" aria-pressed="${r.statut==='confirmee'}" data-act="setst" data-v="confirmee"><span>Confirmer</span></button>
     <button class="ob acc" aria-pressed="${r.statut==='livree'||r.statut==='terminee'}" data-act="setst" data-v="${r.statut==='confirmee'?'livree':'terminee'}"><span>${r.statut==='confirmee'?'Livré':'Terminé'}</span></button>
     <button class="ob bad" aria-pressed="${r.statut==='annulee'}" data-act="cancel"><span>${S.arm?'Sûr ?':'Annuler'}</span></button></div>
    ${r.statut==='annulee'?`<button class="btn ghost s" style="width:100%;color:var(--bad)" data-act="del">${ic('trash',18)}${S.arm2?'Sûr ? Supprimer pour de bon':'Supprimer définitivement'}</button>`:''}
    <div class="sm mut">Venu par ${esc(r.canal)}</div>`;
  return `<div class="sh-top"><button class="grab" data-act="full" aria-label="Agrandir ou réduire la fiche"></button><div class="sh-hd"><div class="grow"><div class="fn">${esc(r.client)}</div><span class="st c-${sc}">${sl}</span></div>${closeBtn}</div></div>
  <div class="ess">
  ${w.map(x=>`<div class="tip bad">Stock insuffisant ce jour-là : ${x}</div>`).join('')}
  ${quand}${ou}${quoi}${note}${argent}${boutons}${nextAct(r)}
  <div class="secs">
   ${sx('prix','Prix et devis',r.devis&&['demande','devis'].includes(r.statut)?(r.devisAccepte?'Devis accepté':devisChange(r)?'Devis à renvoyer':'Devis envoyé'):'Marge '+eur(net(r)),prix)}
   ${sx('pay','Paiement',paid(r)?'Payé '+eur(paid(r)):'Rien reçu',()=>payBlock(r))}
   ${sx('jour','Jour J et chargement',chk.filter((c,i)=>ck[i]).length+'/'+chk.length,jour)}
   ${sx('notes','Notes',(r.notes||'').trim()?'':'Aucune',notes)}
   ${sx('edit','Modifier ou annuler','',edit)}
  </div></div>`;
}
function sheetNav(r){
  const q=encodeURIComponent(addrOf(r));
  const row=(k,l,h)=>`<a class="nav-row" target="_blank" rel="noopener" href="${h}">${brand(k,44)}<span class="grow b" style="font-size:18px">${l}</span>${ic('right',18)}</a>`;
  return `<div class="sh-top"><div class="grab"></div><div class="sh-hd"><div class="fn">Ouvrir avec</div><button class="x" data-act="closesub" aria-label="Fermer">${ic('x',20)}</button></div></div>
   <div class="mut" style="margin:2px 0 14px">${esc(addrOf(r))}</div>
   ${(()=>{const t=(S.traj||{})[r.id];
     if(t==='busy')return `<div class="box" style="margin-bottom:12px;text-align:center" aria-live="polite">Calcul du trajet…</div>`;
     if(t&&t.min!=null){const ret=t.min-t.minSansTrafic;return `<div class="box row" style="margin-bottom:12px;gap:12px" aria-live="polite">${ic('truck',26)}<div class="grow"><div class="b" style="font-size:22px">${t.min} min <span class="sm mut" style="font-weight:400">· ${String(t.km).replace('.',',')} km</span></div><div class="sm ${ret>=5?'':'mut'}" style="${ret>=5?'color:var(--warn)':''}">${ret>=5?'+'+ret+' min de bouchons':'Circulation fluide'} · depuis ${t.depart==='ici'?'ta position':'le box'}, à ${new Date(t.t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</div></div><button class="rb" data-act="trajet" aria-label="Recalculer">${ic('sync',18)}</button></div>`}
     return `${t&&t.err?`<div class="tip bad sm" style="margin-bottom:8px">${esc(t.err)}</div>`:''}<button class="btn ghost" data-act="trajet" style="width:100%;margin-bottom:12px">${ic('truck',18)}Temps de trajet en direct</button>`})()}
   <div class="box" style="padding:0;overflow:hidden">${row('plans','Plans','https://maps.apple.com/?daddr='+q+'&dirflg=d')}${row('waze','Waze','https://waze.com/ul?q='+q+'&navigate=yes')}${row('gmaps','Google Maps','https://www.google.com/maps/dir/?api=1&destination='+q)}</div>`;
}
function sheetWa(r){
  const M=['horaires','devis','relance','confirm','rappel','merci'],txt=S.waEdit!==null?S.waEdit:msgText(r,S.msgType),num=waNum(r.tel||'');
  return `<div class="sh-top"><div class="grab"></div><div class="sh-hd"><div class="fn">WhatsApp</div><button class="x" data-act="closesub" aria-label="Fermer">${ic('x',20)}</button></div></div>
   <div class="mut" style="margin-bottom:12px">Pour ${esc(r.client)}${r.tel?' · '+esc(r.tel):''}</div>
   <div class="stack"><div class="chips">${M.map(m=>`<button class="fchip" aria-pressed="${S.msgType===m}" data-act="msgtype" data-v="${m}">${TPL[m][0]}</button>`).join('')}</div>
   <textarea class="inp tall" id="wa-txt" data-wa="1" aria-label="Message">${esc(txt)}</textarea>
   <a class="btn" id="wa-go" target="_blank" rel="noopener" data-act="wasend" href="https://wa.me/${num}?text=${encodeURIComponent(txt)}">Ouvrir WhatsApp</a>
   <button class="btn ghost" data-act="copywa">${ic('copy',18)}Copier le message</button>
   <div class="sm mut">${num?'WhatsApp s’ouvre sur ce client avec le message déjà écrit : tu n’as plus qu’à appuyer sur Envoyer.':'Pas de numéro : WhatsApp te demandera à qui l’envoyer.'} Tu peux corriger le texte ici avant d’envoyer.</div></div>`;
}
function sheetNew(){
  const n=S.nf,r={items:n.items,mode:n.mode,liv:n.liv,camion:n.camion,remise:0},s=sigOf(r),L=loc(n.items),w=stockWarn(n.date,n.items);let tips='';
  if(n.mode==='livraison'&&L>0&&L<S.set.min)tips+=`<div class="tip">Location de ${eur(L)} : sous ton minimum de livraison (${eur(S.set.min)}). Propose le retrait au box.</div>`;
  if(n.mode==='livraison'&&n.liv<n.camion)tips+=`<div class="tip bad">Livraison facturée ${eur(n.liv)} pour un camion à ${eur(n.camion)} : tu perds ${eur(n.camion-n.liv)}.</div>`;
  w.forEach(x=>tips+=`<div class="tip bad">Stock insuffisant : ${x}</div>`);
  return `<div class="sh-top"><div class="grab"></div><div class="sh-hd"><div class="fn">Nouvelle demande</div>${closeBtn}</div></div><div class="stack" style="margin-top:10px">
  <div class="field"><label for="nf-client">Client</label><input class="inp" id="nf-client" data-n="client" value="${esc(n.client)}" placeholder="Prénom et initiale" autocomplete="off"></div>
  <div class="field"><label for="nf-tel">Téléphone</label><input class="inp" type="tel" id="nf-tel" data-n="tel" value="${esc(n.tel)}" placeholder="06 00 00 00 00" autocomplete="off"></div>
  <div class="field"><span class="lab">Il t’a écrit sur</span><div class="seg">${['WhatsApp','Instagram','TikTok','Autre'].map(c=>`<button data-act="nfset" data-f="canal" data-v="${c}" aria-pressed="${n.canal===c}">${c}</button>`).join('')}</div></div>
  <div class="field"><span class="lab">Récupération du matériel</span><div class="seg"><button data-act="nfset" data-f="mode" data-v="livraison" aria-pressed="${n.mode==='livraison'}">Livraison</button><button data-act="nfset" data-f="mode" data-v="retrait" aria-pressed="${n.mode==='retrait'}">Retrait au box</button></div></div>
  <div class="row"><div class="field grow"><label for="nf-date">Date</label><input class="inp" type="date" id="nf-date" data-nr="date" value="${n.date}"></div><div class="field" style="width:118px"><label for="nf-h">Heure</label><input class="inp" type="time" id="nf-h" data-nr="heure" value="${n.heure}"></div></div>
  <div class="field"><label for="nf-ret">Retour du matériel</label><input class="inp" type="date" id="nf-ret" data-nr="retour" value="${n.retour}"></div>
  ${n.mode==='livraison'?`<div class="field"><label for="nf-adr">Adresse de l’événement</label><input class="inp" id="nf-adr" data-n="adr" value="${esc(n.adr)}" placeholder="Numéro, rue, code postal, ville" autocomplete="off"></div><div class="field"><label for="nf-ville">Ville</label><input class="inp" id="nf-ville" data-n="ville" value="${esc(n.ville)}" placeholder="Ex. Sarcelles" autocomplete="off"></div><div class="box row sp"><div><div class="b">Temps de trajet</div><div class="sm mut">Aller simple depuis le box</div></div>${stp('data-act="nfnum" data-f="trajet" data-d="-5"','data-act="nfnum" data-f="trajet" data-d="5"',n.trajet+' min')}</div>`:''}
  ${qchips('nfq',n.items.chaise||0)}
  <div class="box">${ITEMS.map(i=>stepRow('nf',i.k,n.items[i.k]||0)).join('')}</div>
  ${n.mode==='livraison'?`<div class="box stack"><div class="row sp"><div><div class="b">Livraison facturée</div><div class="sm mut">À partir de ${eur(S.set.livMin)}</div></div>${stp('data-act="nfnum" data-f="liv" data-d="-5"','data-act="nfnum" data-f="liv" data-d="5"',eur(n.liv))}</div><div class="row sp"><div><div class="b">Coût du camion</div><div class="sm mut">Aller-retour, pour toi</div></div>${stp('data-act="nfnum" data-f="camion" data-d="-5"','data-act="nfnum" data-f="camion" data-d="5"',eur(n.camion))}</div></div>`:''}
  ${tips}
  <div class="box"><div class="pr"><span>Location</span><b>${eur(L)}</b></div>${n.mode==='livraison'?`<div class="pr"><span>Livraison</span><b>${eur(n.liv)}</b></div>`:''}<div class="pr tot"><span>Total client</span><span>${eur(total(r))}</span></div><div class="pr"><span class="mut">Acompte ${S.set.acompte} %</span><b>${eur(acompte(r))}</b></div></div>
  <div class="mg ${s[0]}"><div class="v">${eur(net(r))}</div><div><div class="b">Marge nette · ${s[1]}</div><div class="sm">${total(r)?Math.round(net(r)/total(r)*100):0} % du total</div></div></div>
  <button class="btn" data-act="nfsave" ${S.busy?'disabled':''}>${S.busy?'Enregistrement…':'Créer la demande'}</button></div>`;
}

/* ---------- données (Supabase) ---------- */
let sb=null;
const KEYMAP={heureRetour:'heure_retour',decoPrix:'deco_prix',devisToken:'devis_token',devisAccepte:'devis_accepte'};
const toDb=p=>{const o={};for(const k in p)o[KEYMAP[k]||k]=p[k];return o};
const hhmm=(v,d)=>/^\d\d:\d\d/.test(v||'')?v.slice(0,5):d;
const fromDb=x=>({id:x.id,created:x.created_at||'',client:x.client||'',tel:x.tel||'',canal:x.canal||'Autre',mode:x.mode==='retrait'?'retrait':'livraison',date:x.date,heure:hhmm(x.heure,'14:00'),retour:x.retour||addDays(x.date,1),heureRetour:hhmm(x.heure_retour,'11:00'),ville:x.ville||'',adr:x.adr||'',trajet:+x.trajet||0,items:x.items&&typeof x.items==='object'?x.items:{},liv:+x.liv||0,camion:+x.camion||0,remise:+x.remise||0,statut:STAT[x.statut]?x.statut:'demande',notes:x.notes||'',suivi:x.suivi&&typeof x.suivi==='object'?x.suivi:{},deco:Array.isArray(x.deco)?x.deco:[],decoPrix:+x.deco_prix||0,devis:x.devis||null,devisToken:x.devis_token||'',devisAccepte:x.devis_accepte||'',pay:[]});
const ok=x=>{if(x.error)throw x.error;return x.data};
const REAL={
  async session(){const {data}=await sb.auth.getSession();return data.session?data.session.user:null},
  async login(email,pw){return ok(await sb.auth.signInWithPassword({email,password:pw})).user},
  async logout(){await sb.auth.signOut()},
  async load(){const [a,b,c,d,v]=await Promise.all([sb.from('reservations').select('*'),sb.from('paiements').select('*').order('date'),sb.from('reglages').select('donnees').eq('id',1).maybeSingle(),sb.from('secrets').select('ics_token').eq('id',1).maybeSingle(),sb.from('visites').select('jour,etape,source,n').gte('jour',addDays(TODAY,-59))]);
    const s=ok(c),t=ok(d);return {res:ok(a),pay:ok(b),set:s?s.donnees:{},ics:t?t.ics_token:'',vis:v.data||[]}},
  async insRes(o){return ok(await sb.from('reservations').insert(o).select().single())},
  async updRes(id,p){ok(await sb.from('reservations').update(p).eq('id',id).select('id').single())},
  async delRes(id){ok(await sb.from('reservations').delete().eq('id',id))},
  async insPay(o){return ok(await sb.from('paiements').insert(o).select().single())},
  async delPay(id){ok(await sb.from('paiements').delete().eq('id',id))},
  async saveSet(d){ok(await sb.from('reglages').update({donnees:d}).eq('id',1).select('id').single())},
  async notif(body){const {data}=await sb.auth.getSession();const r=await fetch(SB_URL+'/functions/v1/notif',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+(data.session&&data.session.access_token||'')},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.erreur||'Échec');return j},
  async trajet(body){const {data}=await sb.auth.getSession();const r=await fetch(SB_URL+'/functions/v1/trajet',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+(data.session&&data.session.access_token||'')},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.erreur||'Calcul impossible');return j},
};
function mockDb(){
  let n=1;const id=()=>'m'+(n++),d=k=>addDays(TODAY,k),cp=v=>v===undefined?v:JSON.parse(JSON.stringify(v));
  const COLS=['client','tel','canal','mode','date','heure','retour','heure_retour','ville','adr','trajet','items','liv','camion','remise','statut','notes','suivi','devis','devis_token','devis_accepte','deco','deco_prix'];
  const chk=o=>{for(const k in o)if(COLS.indexOf(k)<0)throw new Error('colonne inconnue : '+k)};
  const R=[
   {client:'Thomas P.',tel:'06 00 00 00 01',canal:'WhatsApp',mode:'livraison',date:d(0),heure:'23:30',retour:d(1),heure_retour:'11:00',ville:'Franconville',adr:'12 rue des Lilas, 95130 Franconville',trajet:15,items:{chaise:30,rect:3},liv:70,camion:65,statut:'confirmee'},
   {client:'Sarah M.',tel:'06 00 00 00 03',canal:'Instagram',mode:'livraison',date:d(1),heure:'14:00',retour:d(2),heure_retour:'11:00',ville:'Sarcelles',adr:'25 rue Victor Hugo, 95200 Sarcelles',trajet:25,items:{chaise:40,ronde:2,rect:2},liv:80,camion:75,statut:'confirmee'},
   {client:'Karim B.',tel:'06 00 00 00 04',canal:'TikTok',mode:'retrait',date:d(5),heure:'10:00',retour:d(6),heure_retour:'18:00',ville:'',adr:'',trajet:0,items:{chaise:20,rect:2,mange:1},liv:0,camion:0,statut:'devis',suivi:{devis:d(-3)}},
   {client:'Inès L.',tel:'06 00 00 00 08',canal:'Lien client',mode:'livraison',date:d(12),heure:'14:00',retour:null,heure_retour:'11:00',ville:'Sarcelles',adr:'',trajet:0,items:{chaise:30,rect:3},liv:0,camion:0,statut:'demande',notes:'Demande en ligne · Anniversaire, 30 invités · Livraison vers 14h · Récupération le lendemain, le matin · Estimation page : 120 € de matériel + livraison estimée 90 € (≈22 km)\nMessage du client : 2e étage sans ascenseur'},
   {client:'Mehdi A.',tel:'06 00 00 00 09',canal:'Lien client',mode:'retrait',date:d(18),heure:'10:00',retour:null,heure_retour:'11:00',ville:'',adr:'',trajet:0,items:{chaise:40,rect:4,vaisselle:40},liv:0,camion:0,statut:'demande',notes:'Demande en ligne · Baptême, 40 invités · Retrait souhaité : le matin · Estimation page : 240 € de matériel'},
   {client:'Julie D.',tel:'06 00 00 00 07',canal:'WhatsApp',mode:'livraison',date:d(-9),heure:'14:00',retour:d(-8),heure_retour:'10:00',ville:'Soisy-sous-Montmorency',adr:'5 rue du Moulin, 95230 Soisy-sous-Montmorency',trajet:5,items:{chaise:50,rect:5},liv:80,camion:70,statut:'confirmee'},
   {client:'Julie D.',tel:'06 00 00 00 07',canal:'WhatsApp',mode:'livraison',date:d(-70),heure:'14:00',retour:d(-69),heure_retour:'10:00',ville:'Soisy-sous-Montmorency',adr:'5 rue du Moulin',trajet:5,items:{chaise:40,rect:4},liv:60,camion:70,statut:'terminee'},
   {client:'Nadia R.',tel:'',canal:'Instagram',mode:'livraison',date:d(-3),heure:'15:00',retour:d(-2),heure_retour:'18:30',ville:'Eaubonne',adr:'2 avenue de Paris, 95600 Eaubonne',trajet:10,items:{chaise:50,rect:4,vaisselle:30},liv:80,camion:70,statut:'terminee'}
  ].map(x=>Object.assign({id:id(),created_at:TODAY,remise:0,notes:'',suivi:{}},x));
  const P=[{id:id(),reservation_id:R[0].id,montant:48,date:d(-3),moyen:'Virement'},{id:id(),reservation_id:R[5].id,montant:220,date:d(-70),moyen:'Espèces'},{id:id(),reservation_id:R[6].id,montant:330,date:d(-3),moyen:'Espèces'}];
  let set={};
  const wait=v=>new Promise(r=>setTimeout(()=>r(cp(v)),120));
  return {session:async()=>null,login:async e=>({email:e}),logout:async()=>{},
   load:()=>wait({vis:[...Array(24).keys()].flatMap(i=>[['vue','instagram',3+i%5],['vue','tiktok',i%3],['vue','direct',1],['debut','instagram',2+i%2],['coord','instagram',i%2]].filter(x=>x[2]).map(x=>({jour:d(-i),etape:x[0],source:x[1],n:x[2]}))),res:R,pay:P,set:set,ics:'0123456789abcdef0123456789abcdef'}),
   insRes:async o=>{chk(o);const x=Object.assign({id:id(),created_at:TODAY,remise:0,notes:'',suivi:{},heure_retour:'11:00'},cp(o));R.push(x);return wait(x)},
   updRes:async(i,p)=>{chk(p);const x=R.find(r=>r.id===i);if(!x)throw new Error('introuvable');Object.assign(x,cp(p));return wait()},
   delRes:async i=>{const k=R.findIndex(r=>r.id===i);if(k>=0)R.splice(k,1);return wait()},
   insPay:async o=>{const x=Object.assign({id:id()},o);P.push(x);return wait(x)},
   delPay:async i=>{const k=P.findIndex(p=>p.id===i);if(k>=0)P.splice(k,1);return wait()},
   saveSet:async v=>{set=cp(v);return wait()},
   notif:async b=>{await wait();return b.action==='cle'?{cle:'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'}:{ok:true,envoyes:1}},
   trajet:async b=>{await wait();return {min:b.orig?27:34,minSansTrafic:22,km:18.4,depart:b.orig?'ici':'box'}},
};
}
const DB=MOCK?mockDb():REAL;

function apply(d){
  const by={};S.res=(d.res||[]).map(fromDb);S.res.forEach(r=>by[r.id]=r);
  (d.pay||[]).forEach(p=>{const r=by[p.reservation_id];if(r)r.pay.push({id:p.id,a:+p.montant,d:p.date,m:p.moyen})});
  S.set=Object.assign(JSON.parse(JSON.stringify(DEFSET)),d.set||{});if(!S.set.msgs||typeof S.set.msgs!=='object')S.set.msgs={};if(!S.set.cn||typeof S.set.cn!=='object')S.set.cn={};
  S.ics=d.ics||'';S.vis=d.vis||[];
  if(S.sheet&&S.sheet!=='new'&&!byId(S.sheet)){S.sheet=null;S.sub=null}
}
let busyN=0;const pend={},timers={};let setTimer=null,setDirty=false;
const dirty=()=>busyN>0||setDirty||Object.keys(pend).length>0;
function fail(e){console.error(e);toast('Non enregistré. Vérifie ta connexion.');setTimeout(()=>{if(!dirty())refresh()},1500)}
function track(p){busyN++;return p.then(v=>{busyN--;return v},e=>{busyN--;fail(e)})}
function flushRes(id){clearTimeout(timers[id]);const p=pend[id];delete pend[id];if(p)track(DB.updRes(id,p))}
function saveRes(r,patch,now){Object.assign(pend[r.id]=pend[r.id]||{},toDb(patch));clearTimeout(timers[r.id]);if(now)flushRes(r.id);else timers[r.id]=setTimeout(()=>flushRes(r.id),700)}
function flushSet(){clearTimeout(setTimer);if(!setDirty)return;setDirty=false;track(DB.saveSet(S.set))}
function saveSet(now){setDirty=true;clearTimeout(setTimer);if(now)flushSet();else setTimer=setTimeout(flushSet,700)}
function flushAll(){Object.keys(pend).forEach(flushRes);flushSet()}
let lastLoad=0;
const CACHE_K='ev-cache-v1';
const cacheGet=()=>MOCK?null:lsGet(CACHE_K,null);
const cacheSet=d=>{if(!MOCK){lsSet(CACHE_K,d);if(S.user&&S.user.email)lsSet('ev-user',{email:S.user.email,id:S.user.id})}};
async function refresh(first){
  try{const d=await DB.load();lastLoad=Date.now();if(!first&&dirty())return;apply(d);cacheSet(d);S.err='';if(!first)render();}
  catch(e){console.error(e);if(first)S.err='Impossible de charger les données. Vérifie ta connexion, puis recharge la page.';else toast('Connexion impossible')}
}
function download(name,text,mime){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
function exportCsv(){
  const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"',n=v=>String(Math.round(v*100)/100).replace('.',',');
  const H=['Date','Heure','Client','Téléphone','Canal','Mode','Ville','Adresse','Articles','Location','Livraison','Remise','Total','Camion','Marge','Payé','Reste','Statut'];
  const rows=S.res.slice().sort((a,b)=>a.date<b.date?-1:1).map(r=>[r.date,r.heure,r.client,r.tel,r.canal,r.mode,r.ville,r.adr,qtyText(r.items),n(loc(r.items)),n(isL(r)?r.liv:0),n(r.remise||0),n(total(r)),n(isL(r)?r.camion:0),n(net(r)),n(paid(r)),n(due(r)),STAT[r.statut][0]].map(q).join(';'));
  download('eventys-reservations-'+TODAY+'.csv','\ufeff'+H.map(q).join(';')+'\r\n'+rows.join('\r\n'),'text/csv;charset=utf-8');
}

/* ---------- connexion ---------- */
function vLogin(){
  return `<form class="login" id="login" autocomplete="on" novalidate>
   <img src="/gestion/icone-192.png" alt="" width="88" height="88" style="border-radius:22px">
   <div style="text-align:center"><h1>Eventys</h1><div class="mut">Gestion · accès privé</div></div>
   <div class="field"><label for="l-email">E-mail</label><input class="inp" id="l-email" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" value="${esc(S.login.email)}"></div>
   <div class="field"><label for="l-pw">Mot de passe</label><input class="inp" id="l-pw" name="password" type="password" autocomplete="current-password"></div>
   ${S.err?`<div class="tip bad" role="alert">${esc(S.err)}</div>`:''}
   <button class="btn" type="submit" ${S.busy?'disabled':''}>${S.busy?'Connexion…':'Se connecter'}</button>
   ${MOCK?'<div class="sm mut" style="text-align:center">Mode essai : données fictives, n’importe quel identifiant.</div>':''}
  </form>`;
}

/* ---------- rendu ---------- */
function render(){
  tick();
  const app=$('#app'),tabs=$('#tabs');
  if(!S.ready){app.innerHTML='<div class="load">Chargement…</div>';tabs.style.display='none';$('#layer').innerHTML='';return}
  if(!S.user){app.innerHTML=vLogin();tabs.style.display='none';$('#layer').innerHTML='';document.body.style.overflow='';return}
  if(S.err){app.innerHTML=`<div class="load"><div style="text-align:center"><div class="tip bad" style="margin-bottom:12px">${esc(S.err)}</div><button class="btn s" data-act="refresh">Réessayer</button></div></div>`;tabs.style.display='none';$('#layer').innerHTML='';return}
  tabs.style.display='';
  app.innerHTML=S.tab==='agenda'?vAgenda():S.tab==='liste'?vListe():S.tab==='dispo'?vDispo():S.tab==='stats'?vStats():vReglages();
  const T=[['agenda','cal','Agenda'],['liste','list','Réservations'],['dispo','box','Dispo'],['stats','chart','Stats'],['reglages','gear','Réglages']];
  const nv=nbVal(),pas=n=>n?`<b class="pas">${n}</b>`:'';
  tabs.innerHTML=T.map(t=>`<button class="tab" data-act="tab" data-t="${t[0]}" ${S.tab===t[0]?'aria-current="page"':''} style="position:relative">${ic(t[1])}<span>${t[2]}</span>${t[0]==='liste'?pas(nv):''}</button>`).join('');
  const old=document.querySelector('.sheet.main'),top=old&&!S.anim?old.scrollTop:0,h0=old?old.offsetHeight:0,plein=old&&old.classList.contains('full');
  let h='',peek=false;
  const r=S.sheet&&S.sheet!=='new'?byId(S.sheet)||null:null;
  if(S.sheet==='new'||r){
    const body=S.sheet==='new'?sheetNew():sheetDetail(r);
    peek=S.sheet!=='new'&&!S.full;
    h+=`${peek?'':'<div class="scrim" data-act="close"></div>'}<div class="sheet main ${peek?'peek':'full'}${S.anim?' in':''}" role="dialog" aria-modal="${!peek}">${body}</div>`;
    if(S.sub&&r)h+=`<div class="scrim sub" data-act="closesub"></div><div class="sheet sub in" role="dialog" aria-modal="true">${S.sub==='nav'?sheetNav(r):sheetWa(r)}</div>`;
  }
  $('#layer').innerHTML=h;document.body.style.overflow=h&&!peek?'hidden':'';document.body.classList.toggle('peek',peek);
  const nw=document.querySelector('.sheet.main');if(nw&&old){nw.scrollTop=top;if(!S.anim&&plein!==!peek)glisse(nw,h0)}
}
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)};
/* passage mi-écran <-> plein écran en douceur */
function glisse(el,h0){if(!el.animate||matchMedia('(prefers-reduced-motion:reduce)').matches)return;el.animate([{height:h0+'px'},{height:el.offsetHeight+'px'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'})}
const openS=(s)=>{S.sheet=s;S.sub=null;S.full=false;S.sec=null;S.hq=null;S.disc=false;S.arm=false;S.arm2=false;S.waEdit=null;S.anim=true;render();S.anim=false};
const cleanItems=it=>{const o={};for(const k in it)if(it[k]>0)o[k]=it[k];return o};

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  /* fiche à mi-écran : toucher le calendrier (ou à côté) la referme et fait l'action */
  if(document.body.classList.contains('peek')&&!e.target.closest('#layer')&&!(b&&['open','copy'].includes(b.dataset.act))){S.sheet=null;S.sub=null;if(!b){render();return}}
  if(!b)return;
  const a=b.dataset.act,g=b.dataset,r=S.sheet&&S.sheet!=='new'?byId(S.sheet)||null:g.id&&byId(g.id)||null;
  if(a==='tab'){S.grp=null;S.rsec=null;S.tab=g.t;S.sheet=null;S.sub=null;render();window.scrollTo(0,0)}
  else if(a==='trajet'){if(r)calcTrajet(r)}
  else if(a==='accueilauto'){S.set.accueilAuto=S.set.accueilAuto===false;saveSet(true);render()}
  else if(a==='open'){S.msgType='devis';openS(g.id)}
  else if(a==='tddone'){todoDone(g.id,g.k,g.t)}
  else if(a==='tdundo'){todoUndo()}
  else if(a==='todo'){if(Date.now()-swAt<400)return;openS(g.id);if(g.m){S.msgType=g.m;S.sub='wa';render()}}
  else if(a==='new'){if(!S.nf)S.nf=newNf();openS('new')}
  else if(a==='refresh'){flushAll();toast('Actualisation…');setTimeout(()=>refresh(),dirty()?900:0)}
  else if(a==='logout'){flushAll();setTimeout(()=>DB.logout().finally(()=>{S.user=null;S.res=[];S.sheet=null;S.err='';try{localStorage.removeItem(CACHE_K);localStorage.removeItem('ev-msgs-v1');localStorage.removeItem('ev-user')}catch(e){}render()}),dirty()?900:0)}
  else if(a==='csv'){exportCsv();toast('Fichier CSV prêt')}
  else if(a==='backup'){download('eventys-sauvegarde-'+TODAY+'.json',JSON.stringify({date:TODAY,reglages:S.set,reservations:S.res},null,1),'application/json');toast('Sauvegarde prête')}
  else if(a==='stab'){S.stab=g.v;render()}
  else if(a==='cex'){S.cex=S.cex===g.c?null:g.c;render()}
  else if(a==='tpl'){S.tpl=g.v;render()}
  else if(a==='rsec'){S.rsec=g.v||null;render();window.scrollTo(0,0)}
  else if(a==='icsdone'){if(!S.set.icsDone){S.set.icsDone=true;saveSet(true);setTimeout(render,400)}}
  else if(a==='notifk'){S.set.notif=Object.assign({},DEFSET.notif,S.set.notif);S.set.notif[g.k]=S.set.notif[g.k]===false;saveSet(true);render()}
  else if(a==='creneau'){const c=(S.set.creneaux||DEFSET.creneaux).slice(),k=c.indexOf(g.v);if(k>=0)c.splice(k,1);else c.push(g.v);c.sort();S.set.creneaux=c;saveSet(true);render()}
  else if(a==='pushon'){pushOn()}
  else if(a==='pushoff'){pushOff()}
  else if(a==='pushtest'){pushTest()}
  else if(a==='tplreset'){delete S.set.msgs[S.tpl];saveSet(true);render();toast('Texte d’origine remis')}
  else if(a==='close'){if(S.sub){S.sub=null;S.waEdit=null}else{S.sheet=null}S.arm=false;S.arm2=false;render()}
  else if(a==='closesub'){S.sub=null;S.waEdit=null;render()}
  else if(a==='day'){S.sel=g.iso;render()}
  else if(a==='today'){S.sel=TODAY;const d=D(TODAY);S.mo={y:d.getFullYear(),m:d.getMonth()};render()}
  else if(a==='wk'){S.sel=addDays(S.sel,+g.d);render()}
  else if(a==='monthtoggle'){S.month=!S.month;const d=D(S.sel);S.mo={y:d.getFullYear(),m:d.getMonth()};render()}
  else if(a==='mo'){let m=S.mo.m+(+g.d),y=S.mo.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.mo={y,m};render()}
  else if(a==='gofilter'){S.grp=g.f==='traiter'?'valider':g.f==='encaisser'?'encaisser':null;S.tab='liste';render();window.scrollTo(0,0)}
  else if(a==='filter'){S.filter=g.f;render()}
  else if(a==='grp'){S.grp=g.v||null;S.ref=null;render();window.scrollTo(0,0)}
  else if(a==='copy'){copy(g.t)}
  else if(a==='set'){const v=(+S.set[g.f]||0)+(+g.d);S.set[g.f]=Math.max(0,g.f==='acompte'?Math.min(100,v):v);saveSet();render()}
  else if(a==='hiver'){S.set.hiver=!S.set.hiver;saveSet(true);render()}
  else if(a==='cdi'){S.set.cdi=!S.set.cdi;saveSet(true);render();toast(S.set.cdi?'Mode CDI activé':'Mode CDI désactivé')}
  else if(a==='livpub'){S.set.livPub=!S.set.livPub;saveSet(true);render()}
  else if(a==='step'){
    if(g.scope==='nf'){const it=S.nf.items;it[g.k]=Math.max(0,(it[g.k]||0)+(+g.d));render()}
    else if(r){r.items[g.k]=Math.max(0,(r.items[g.k]||0)+(+g.d));r.items=cleanItems(r.items);saveRes(r,{items:r.items});render()}}
  else if(a==='nfq'){S.nf.items.chaise=+g.n;render()}
  else if(a==='nfset'){S.nf[g.f]=g.v;render()}
  else if(a==='nfnum'){S.nf[g.f]=Math.max(0,S.nf[g.f]+(+g.d));render()}
  else if(a==='nfsave'){const n=S.nf;if(S.busy)return;if(!n.client.trim()){toast('Ajoute le nom du client');return}
    const L=n.mode==='livraison',o={client:n.client.trim().slice(0,80),tel:n.tel.trim().slice(0,30),canal:n.canal,mode:n.mode,date:n.date,heure:n.heure,retour:n.retour<n.date?addDays(n.date,1):n.retour,heure_retour:'11:00',ville:L?n.ville.trim():'',adr:L?n.adr.trim():'',trajet:L?n.trajet:0,items:cleanItems(n.items),liv:L?n.liv:0,camion:L?n.camion:0,statut:'demande'};
    S.busy=true;render();
    DB.insRes(o).then(x=>{S.busy=false;const nr=fromDb(x);S.res.push(nr);S.nf=null;S.sel=nr.date;S.msgType='devis';openS(nr.id);toast('Demande créée')},err=>{S.busy=false;render();fail(err)})}
  else if(a==='dj'){S.dj=g.iso;render()}
  else if(a==='dmo'){let m=S.dm.m+(+g.d),y=S.dm.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.dm={y,m};render()}
  else if(a==='dnew'){if(!S.nf)S.nf=newNf();S.nf.date=S.dj;S.nf.retour=addDays(S.dj,1);openS('new')}
  else if(a==='refus'){S.ref=g.id||null;render()}
  else if(a==='pushnon'){lsSet('ev-push-non',1);render()}
  else if(!r){return}
  else if(a==='livvu'){r.liv=+g.n;saveRes(r,{liv:r.liv});render()}
  else if(a==='refusok'){r.statut='annulee';S.ref=null;saveRes(r,{statut:'annulee'},true);setTimeout(()=>{render();toast('Demande refusée')},80)}
  else if(a==='valcopier'){const t=msgText(r,'devis');sendDevis(r);copy(t)}
  else if(a==='sub'){S.sub=g.v;S.waEdit=null;render()}
  else if(a==='hq'){S.hq=r.id;S.full=true;setTimeout(render,b.tagName==='A'?80:0)}
  else if(a==='hqok'){const h=$('#hq-h').value,x=$('#hq-r').value;if(!h||!x){toast('Mets les deux heures');return}
    r.heure=h;r.heureRetour=x;r.suivi=Object.assign({},r.suivi,{heureOk:true});S.hq=null;saveRes(r,{heure:h,heureRetour:x,suivi:r.suivi},true);render();toast('Heures enregistrées')}
  else if(a==='full'){S.full=!S.full;if(!S.full)S.sec=null;render()}
  else if(a==='sec'){S.sec=S.sec===g.v?null:g.v;S.arm=false;S.arm2=false;if(S.sec)S.full=true;render();
    const x=S.sec&&document.getElementById('sx-'+S.sec);if(x)x.scrollIntoView({block:'start'})}
  else if(a==='disc'){S.disc=!S.disc;render()}
  else if(a==='eset'){r[g.f]=g.v;saveRes(r,{[g.f]:g.v},true);render()}
  else if(a==='edeco'){const k=g.k,cur=r.deco||[];r.deco=cur.indexOf(k)>=0?cur.filter(x=>x!==k):cur.concat([k]);saveRes(r,{deco:r.deco});render()}
  else if(a==='edq'){r.items.chaise=+g.n;saveRes(r,{items:r.items});render()}
  else if(a==='rem'){r.remise=Math.max(0,(r.remise||0)+(+g.d));saveRes(r,{remise:r.remise});render()}
  else if(a==='adj'){r[g.f]=Math.max(0,r[g.f]+(+g.d));saveRes(r,{[g.f]:r[g.f]});render()}
  else if(a==='setst'){r.statut=g.v;S.arm=false;S.arm2=false;saveRes(r,{statut:g.v},true);render();toast(STAT[g.v][0])}
  else if(a==='cancel'){if(r.statut==='annulee')return;if(S.arm){r.statut='annulee';S.arm=false;saveRes(r,{statut:'annulee'},true);render();toast('Réservation annulée')}else{S.arm=true;render()}}
  else if(a==='del'){if(!S.arm2){S.arm2=true;render();return}
    const id=r.id;clearTimeout(timers[id]);delete pend[id];S.res=S.res.filter(x=>x.id!==id);S.sheet=null;S.arm2=false;render();toast('Réservation supprimée');track(DB.delRes(id))}
  else if(a==='chk'){const ck=S.chk[r.id]=S.chk[r.id]||{};ck[g.i]=!ck[g.i];lsSet('ev_chk',S.chk);render()}
  else if(a==='payq'||a==='payadd'){const amt=a==='payq'?+g.a:parseFloat(String(S.pin.a).replace(',','.'));
    if(!(amt>0)){toast('Entre un montant');return}
    const p={a:Math.round(amt*100)/100,d:TODAY,m:S.pin.m};r.pay.push(p);S.pin.a='';render();toast(eur(amt)+' noté');
    track(DB.insPay({reservation_id:r.id,montant:p.a,date:p.d,moyen:p.m})).then(x=>{if(x)p.id=x.id})}
  else if(a==='paydel'){const p=r.pay[+g.i];if(!p)return;if(!p.id){toast('Encore en cours d’enregistrement, réessaie');return}
    r.pay.splice(+g.i,1);render();toast('Paiement retiré');track(DB.delPay(p.id))}
  else if(a==='paym'){S.pin.m=g.v;render()}
  else if(a==='msgtype'){S.msgType=g.v;S.waEdit=null;render()}
  else if(a==='sendevis'){const L=isL(r);const nd=(r.deco||[]).length&&!r.decoPrix;if((L&&r.liv===0)||!hasArt(r)||nd){e.preventDefault();toast(L&&r.liv===0?'Fixe d’abord la livraison':nd?'Fixe d’abord le prix de la déco':'Ajoute des articles');return}sendDevis(r)}
  else if(a==='wasend'&&S.msgType==='devis'){sendDevis(r)}
  else if(a==='wasend'){const t=S.msgType;r.suivi=Object.assign({},r.suivi,{[t]:TODAY});const patch={suivi:r.suivi};
    if(t==='devis'&&r.statut==='demande'){r.statut='devis';patch.statut='devis';toast('Marqué « Devis envoyé »')}
    saveRes(r,patch,true);setTimeout(render,80)}
  else if(a==='copydevis'){copyDevis(r,msgText(r,'devis'))}
  else if(a==='copywa'&&S.msgType==='devis'){copyDevis(r,S.waEdit!==null?S.waEdit:msgText(r,'devis'))}
  else if(a==='copywa'){copy(S.waEdit!==null?S.waEdit:msgText(r,S.msgType))}
});
function copy(t){try{navigator.clipboard.writeText(t).then(()=>toast('Copié'),()=>toast('Copie impossible : sélectionne le texte'))}catch(x){toast('Copie impossible : sélectionne le texte')}}
const isDT=el=>el.type==='date'||el.type==='time';
document.addEventListener('input',e=>{
  const el=e.target,d=el.dataset,r=S.sheet&&S.sheet!=='new'?byId(S.sheet)||null:null;
  if(el.id==='pay-a')S.pin.a=el.value;
  else if(el.id==='l-email')S.login.email=el.value;
  else if(d.n&&S.nf)S.nf[d.n]=el.value;
  else if(d.nr&&S.nf){if(!el.value)return;S.nf[d.nr]=el.value;if(d.nr==='date'&&S.nf.retour<=el.value)S.nf.retour=addDays(el.value,1)}
  else if(d.e&&r){const k=d.e,v=el.value;
    if(isDT(el)&&!v)return;
    if(k==='client'&&!v.trim())return;
    r[k]=v;const patch={[k]:k==='client'?v.trim().slice(0,80):k==='tel'?v.slice(0,30):v};
    if(k==='date'&&r.retour<v){r.retour=addDays(v,1);patch.retour=r.retour}
    if((k==='heure'||k==='heureRetour')&&!(r.suivi&&r.suivi.heureOk)){r.suivi=Object.assign({},r.suivi,{heureOk:true});patch.suivi=r.suivi}
    saveRes(r,patch)}
  else if(d.set){S.set[d.set]=el.value;saveSet()}
  else if(d.msg){if(el.value.trim()&&el.value!==TPL[d.msg][1])S.set.msgs[d.msg]=el.value;else delete S.set.msgs[d.msg];saveSet()}
  else if(d.cn){if(el.value.trim())S.set.cn[d.cn]=el.value;else delete S.set.cn[d.cn];saveSet()}
  else if(d.wa&&r){S.waEdit=el.value;const go=$('#wa-go');if(go)go.href='https://wa.me/'+waNum(r.tel||'')+'?text='+encodeURIComponent(el.value)}
});
/* Glisser la fiche au doigt : vers le bas elle se ferme, vers le haut elle s'agrandit. */
let dg=null;
document.addEventListener('touchstart',e=>{
  dg=null;const s=e.target.closest('.sheet');
  if(!s||e.touches.length!==1||e.target.closest('input,textarea'))return;
  const t=e.touches[0];dg={s,x:t.clientX,y:t.clientY,t:Date.now(),dy:0,on:false,tete:!!e.target.closest('.sh-top')};
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(!dg)return;if(!dg.s.isConnected){dg=null;return}
  const t=e.touches[0],dy=t.clientY-dg.y,dx=t.clientX-dg.x;
  if(!dg.on){
    if(Math.abs(dy)<6&&Math.abs(dx)<6)return;
    const haut=dg.tete||dg.s.scrollTop<=0;
    if(Math.abs(dx)>Math.abs(dy)||!haut||(dy<0&&!dg.s.classList.contains('peek'))){dg=null;return}
    dg.on=true;dg.s.classList.remove('in');dg.s.style.transition='none';
  }
  if(e.cancelable)e.preventDefault();
  dg.dy=dy;dg.s.style.transform=`translate(-50%,${Math.max(0,dy)}px)`;
},{passive:false});
function lache(annule){
  const g=dg;dg=null;if(!g||!g.on||!g.s.isConnected)return;
  const vif=Math.abs(g.dy)/Math.max(1,Date.now()-g.t)>.5,s=g.s;
  s.style.transition='transform .18s ease-out';
  if(!annule&&(g.dy>90||(g.dy>24&&vif))){
    s.style.transform='translate(-50%,100%)';
    setTimeout(()=>{if(!s.isConnected)return;if(s.classList.contains('sub')){S.sub=null;S.waEdit=null}else{S.sheet=null;S.sub=null}S.arm=false;S.arm2=false;render()},170);return}
  s.style.transform='';
  if(!annule&&g.dy<-24&&s.classList.contains('peek')){S.full=true;render()}
}
document.addEventListener('touchend',()=>lache(false));
document.addEventListener('touchcancel',()=>lache(true));
/* Dates et heures : on redessine quand le sélecteur se ferme, pas pendant qu'il tourne. */
document.addEventListener('focusout',e=>{const el=e.target;if(el&&el.dataset&&isDT(el)&&(el.dataset.e||el.dataset.nr))setTimeout(render,0)});
document.addEventListener('submit',e=>{
  if(e.target.id!=='login')return;e.preventDefault();if(S.busy)return;
  const f=e.target,email=f.email.value.trim(),pw=f.password.value;S.login.email=email;
  if(!email||!pw){S.err='Entre ton e-mail et ton mot de passe.';render();return}
  S.busy=true;S.err='';render();
  DB.login(email,pw).then(async u=>{S.user=u;await refresh(true);S.busy=false;render()},err=>{S.busy=false;S.err=/invalid/i.test(err&&err.message||'')?'E-mail ou mot de passe incorrect.':'Connexion impossible. Vérifie ta connexion internet.';render()});
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.sheet){if(S.sub)S.sub=null;else S.sheet=null;render()}});
/* Mise à jour : au retour sur l'app et toutes les 2 minutes, si rien n'est en cours de saisie. */
const idle=()=>S.user&&!S.sheet&&!dirty()&&!(document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName));
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAll();else if(idle()&&Date.now()-lastLoad>20000)refresh();else if(S.user)render()});
window.addEventListener('pagehide',flushAll);
setInterval(()=>{if(!document.hidden&&idle()&&Date.now()-lastLoad>110000)refresh()},30000);

(async function boot(){
  render();
  if(!MOCK){
    if(!window.supabase){S.ready=true;S.user=null;S.err='L’app n’a pas pu se charger en entier. Recharge la page.';render();return}
    sb=window.supabase.createClient(SB_URL,SB_KEY);
  }
  const c=cacheGet();
  if(c){/* affichage immédiat de la dernière copie, la session est vérifiée ensuite */
    try{apply(c);S.user=lsGet('ev-user',{});}catch(e){console.error(e)}
    S.ready=true;render();ouvrir(location.hash.slice(1));
    let u=null;try{u=await DB.session()}catch(e){console.error(e)}
    if(!u){S.user=null;render();return}
    S.user=u;refresh();return}
  try{S.user=await DB.session()}catch(e){console.error(e)}
  if(S.user)await refresh(true);
  S.ready=true;render();ouvrir(location.hash.slice(1));
})();
})();
