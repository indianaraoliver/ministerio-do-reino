/* ================================================================
   Meu Serviço — App de horas do Pioneiro Regular
   PWA offline, dados guardados localmente (localStorage).
   ================================================================ */
'use strict';

/* ---------- Constantes ---------- */
// Metas por tipo de pioneiro (regular ou auxiliar)
const GOALS = { regular:{ mes:50, ano:600 }, auxiliar:{ mes:30, ano:360 } };
function tipoPio(){ return (S.settings && S.settings.tipo==='auxiliar') ? 'auxiliar' : 'regular'; }
function metaMes(){ return GOALS[tipoPio()].mes; }   // horas por mês
function metaAno(){ return GOALS[tipoPio()].ano; }   // horas por ano de serviço
const STORE_KEY = 'ministerio.v1';

// Ícone do carrinho de publicações (expositor com rodinhas), desenhado em SVG
const ICON_CARRINHO = '<svg viewBox="0 0 24 24" width="1em" height="1em" style="vertical-align:-0.18em"><rect x="4.3" y="1.6" width="14.4" height="8.4" rx="1.7" fill="#3f8ed6"/><circle cx="8.1" cy="5.8" r="1.8" fill="#eaf3fb"/><rect x="11" y="4.2" width="5.7" height="1.4" rx="0.7" fill="#eaf3fb"/><rect x="11" y="6.5" width="4.2" height="1.3" rx="0.65" fill="#bfe0f7"/><rect x="5" y="10.3" width="13" height="3.5" rx="0.9" fill="#e8823c"/><rect x="5" y="14.2" width="13" height="3.5" rx="0.9" fill="#8e6fd1"/><rect x="6.4" y="17.6" width="1.7" height="2.4" rx="0.5" fill="#7a7f87"/><rect x="14.9" y="17.6" width="1.7" height="2.4" rx="0.5" fill="#7a7f87"/><circle cx="7.2" cy="20.4" r="1.8" fill="#3a2f36"/><circle cx="15.8" cy="20.4" r="1.8" fill="#3a2f36"/></svg>';

const MODALIDADES = [
  { id:'campo',       nome:'Campo',        emo:'🚪', cor:'var(--m-campo)' },
  { id:'revisita',    nome:'Revisita',     emo:'🔁', cor:'var(--m-revisita)' },
  { id:'estudo',      nome:'Estudo',       emo:'📖', cor:'var(--m-estudo)' },
  { id:'carta',       nome:'Carta',        emo:'✉️', cor:'var(--m-carta)' },
  { id:'carrinho',    nome:'Carrinho',     emo:'🛒', icon:ICON_CARRINHO, cor:'var(--m-carrinho)' },
  { id:'preparacao',  nome:'Preparação',   emo:'📝', cor:'var(--m-preparacao)' },
  { id:'deslocamento',nome:'Deslocamento', emo:'🚗', cor:'var(--m-deslocamento)' },
  { id:'informal',    nome:'Informal',     emo:'💬', cor:'var(--m-informal)' },
  { id:'mensagem',    nome:'Mensagem',     emo:'📱', cor:'var(--m-mensagem)' },   // informal intencional: tempo separado p/ mensagens e ligações
];
const modById = id => MODALIDADES.find(m=>m.id===id) || MODALIDADES[0];
// ícone visual (SVG quando houver, senão emoji). O emoji fica para textos puros (ex.: WhatsApp).
const ic = m => m.icon || m.emo;
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MESES_LONG = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DOW = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

// Atividades espirituais padrão da rotina (a usuária pode adicionar/remover)
const ROTINA_PADRAO = [
  { id:'biblia',  nome:'Leitura da Bíblia',        emo:'📖', cor:'var(--m-estudo)',     freq:'diario' },
  { id:'examine', nome:'Leitura do Examine',        emo:'🗓️', cor:'var(--m-carta)',      freq:'diario' },
  { id:'quinta',  nome:'Preparação da reunião de meio de semana', emo:'📘', cor:'var(--m-revisita)', freq:'semanal', partes:2, prazo:'antes da reunião' },
  { id:'sabado',  nome:'Preparar reunião de fim de semana', emo:'📗', cor:'var(--m-campo)',    freq:'semanal', partes:1, prazo:'antes da reunião' },
  { id:'estudo',  nome:'Estudo pessoal',           emo:'✍️', cor:'var(--m-preparacao)', freq:'semanal', partes:1, temas:true },
];

/* ---------- Estado / armazenamento ---------- */
const defaultState = () => ({
  settings:{ onboardingDone:false, tipo:'regular', tema:'rose', focus:'ano', whatsapp:'', notifOn:false },
  sessions:[],   // {id,date:'YYYY-MM-DD',mod,minutes,note,contactId}
  planned:[],    // {id,date,mod,note}
  contacts:[],   // {id,type,name,address,phone,day,time,notes,history:[{date,note}]}
  historic:{},   // { 'YYYY-MM': minutos }  horas já feitas, lançadas manualmente
  abono:{},      // { 'YYYY-MM': minutos }  horas abonadas (creditadas por doença)
  sick:{},       // { 'YYYY-MM': 'observação' }  meses com observação de doença no relatório
  routine:{ tasks:[], prog:{}, temas:{} },  // rotina espiritual (atividades, progresso, temas de estudo)
  goals:{ items:[], seeded:false },          // metas do ano (lembretes)
  meta:{ lastReportMonth:'', lastNudge:'' }
});
let S = load();

function load(){
  try{ const raw = localStorage.getItem(STORE_KEY); if(raw) return Object.assign(defaultState(), JSON.parse(raw)); }
  catch(e){ console.warn('load falhou',e); }
  return defaultState();
}
function save(skipCloud){
  S.meta = S.meta || {};
  if(!skipCloud) S.meta.updatedAt = new Date().toISOString();
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(S)); }catch(e){}
  if(!skipCloud && window.schedulePush) window.schedulePush(S);  // sincroniza na nuvem (debounce)
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
function applyTheme(){
  try{
    const t = (S.settings && S.settings.tema==='azul') ? 'azul' : 'rose';
    document.documentElement.setAttribute('data-skin', t);
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', t==='azul' ? '#3f87bf' : '#c96a9e');
  }catch(e){}
}

/* ---------- Datas / ano de serviço ---------- */
const pad = n => String(n).padStart(2,'0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const parseISO = s => { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
function fmtDataBR(iso){ const d=parseISO(iso); return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`; }

// Ano de serviço: 1º de setembro a 31 de agosto.
function serviceYearBounds(ref=new Date()){
  const y = ref.getMonth() >= 8 ? ref.getFullYear() : ref.getFullYear()-1; // set(8)..dez -> começa neste ano
  return { start:new Date(y,8,1), end:new Date(y+1,7,31), label:`${y}/${y+1}` };
}
function daysBetween(a,b){ return Math.round((b-a)/86400000); }

/* ---------- Cálculos de horas ---------- */
const minToH = m => m/60;
const fmtH = m => { const h=Math.floor(m/60), mm=Math.round(m%60); return mm? `${h}h${pad(mm)}` : `${h}h`; };
const fmtHnum = m => (m/60).toFixed(1).replace('.',',');

function sessionsInRange(startISO,endISO){
  return S.sessions.filter(s => s.date>=startISO && s.date<=endISO);
}
function minutesInRange(startISO,endISO){
  return sessionsInRange(startISO,endISO).reduce((a,s)=>a+s.minutes,0);
}
// Horas históricas lançadas manualmente por mês (para quem começa no meio do ano de serviço).
function historicMin(monthKey){ return (S.historic && S.historic[monthKey]) || 0; }
function historicInRange(startISO,endISO){
  const a=startISO.slice(0,7), b=endISO.slice(0,7); let s=0;
  for(const k in (S.historic||{})){ if(k>=a && k<=b) s+=S.historic[k]; }
  return s;
}
// Horas abonadas (creditadas por doença) — contam para a meta como se tivessem sido feitas.
function abonoMin(monthKey){ return (S.abono && S.abono[monthKey]) || 0; }
function abonoInRange(startISO,endISO){
  const a=startISO.slice(0,7), b=endISO.slice(0,7); let s=0;
  for(const k in (S.abono||{})){ if(k>=a && k<=b) s+=S.abono[k]; }
  return s;
}
function isSick(monthKey){ return !!(S.sick && S.sick[monthKey]!=null); }
function currentMonthKey(d=new Date()){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}`; }
function monthBounds(d=new Date()){
  const s=new Date(d.getFullYear(),d.getMonth(),1);
  const e=new Date(d.getFullYear(),d.getMonth()+1,0);
  return {startISO:toISO(s), endISO:toISO(e), start:s, end:e};
}

// Painel do ano: total, projeção, se alcança a meta
function anoStats(ref=new Date()){
  const {start,end,label} = serviceYearBounds(ref);
  const startISO=toISO(start), endISO=toISO(end);
  const totalMin = minutesInRange(startISO,endISO) + historicInRange(startISO,endISO) + abonoInRange(startISO,endISO);
  const totalH = minToH(totalMin);
  const hoje = new Date(); const hojeC = hoje>end?end:(hoje<start?start:hoje);
  const diasDecorridos = Math.max(1, daysBetween(start,hojeC)+1);
  const diasTotais = daysBetween(start,end)+1;
  const diasRestantes = Math.max(0, daysBetween(hojeC,end));
  const ritmoDia = totalH/diasDecorridos;                 // h/dia atual
  const projecao = ritmoDia*diasTotais;                    // projeção fim do ano
  const restanteMeta = Math.max(0, metaAno()-totalH);
  const ritmoNecessario = diasRestantes>0 ? restanteMeta/diasRestantes : 0; // h/dia p/ fechar
  const noRitmo = projecao >= metaAno();
  return { label,startISO,endISO,totalMin,totalH,diasDecorridos,diasTotais,diasRestantes,
           ritmoDia,projecao,restanteMeta,ritmoNecessario,noRitmo,
           pct:Math.min(100, totalH/metaAno()*100) };
}
function mesStats(ref=new Date()){
  const {startISO,endISO,start,end}=monthBounds(ref);
  const totalMin=minutesInRange(startISO,endISO) + historicInRange(startISO,endISO) + abonoInRange(startISO,endISO);
  const totalH=minToH(totalMin);
  const hoje=new Date();
  const diaAtual = (hoje.getMonth()===ref.getMonth()&&hoje.getFullYear()===ref.getFullYear())?hoje.getDate():end.getDate();
  const diasNoMes=end.getDate();
  const restante=Math.max(0,metaMes()-totalH);
  const diasRest=Math.max(0,diasNoMes-diaAtual);
  return { totalH,totalMin,restante,diasRest,diasNoMes,pct:Math.min(100,totalH/metaMes()*100),
           mesNome:MESES_LONG[ref.getMonth()], ano:ref.getFullYear() };
}

/* ================================================================
   ROUTER
   ================================================================ */
let route = 'timer';
const app = () => document.getElementById('app');
function go(r){ route=r; render(); window.scrollTo(0,0); }

function chromeEl(){ let c=document.getElementById('chrome'); if(!c){ c=document.createElement('div'); c.id='chrome'; document.body.appendChild(c); } return c; }
let _lastRoute=null;
/* ---------- Animações (motion) ---------- */
let _pop=null;                                   // elemento da rotina que acabou de ser marcado
const reduzMov = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX_CORES=['#e39ec4','#b8a4e3','#d9b26a','#c96a9e','#8e6fd1'];
function confettiAt(x,y,n,spread){
  if(reduzMov()) return;
  for(let i=0;i<n;i++){ const s=document.createElement('i'); s.className='cf';
    const dx=(Math.random()-.5)*(spread||170), dy=-(Math.random()*90+20)+(spread>200?Math.random()*260:0);
    s.style.cssText=`left:${x}px;top:${y}px;background:${FX_CORES[i%5]};--x:${dx|0}px;--y:${dy|0}px;animation-duration:${(.8+Math.random()*.6).toFixed(2)}s`;
    document.body.appendChild(s); setTimeout(()=>s.remove(),1500); }
}
function runPop(){
  if(!_pop) return; const el=document.querySelector(_pop); _pop=null; if(!el) return;
  const alvo=el.querySelector('.rcheck')||el; alvo.classList.add('pop');
  const r=alvo.getBoundingClientRect(); confettiAt(r.left+r.width/2, r.top+r.height/2, 16);
}
// Preenche os gráficos só quando eles aparecem na tela (ao deslizar): .fx-wait = esperando, .fx-go = animando
let _fxObs=null, _riseObs=null, _reFx=false;      // _reFx: repete só os gráficos (troca de mês/visão), sem subir os cartões de novo
// Número contando do zero até o valor; no fim volta o texto original, exato
function countUp(el){
  const fim=+el.dataset.cnt||0, txt=el.textContent, dec=el.dataset.fmt==='dec', t0=performance.now(); if(!fim) return;
  const f=v=> el.dataset.fmt==='h' ? fmtH(Math.round(v)) : dec ? v.toFixed(1).replace('.',',') : String(Math.round(v));
  el.textContent=f(0);
  const iv=setInterval(()=>{ const p=Math.min(1,(performance.now()-t0)/1300); el.textContent = p>=1 ? txt : f(fim*(1-Math.pow(1-p,3))); if(p>=1) clearInterval(iv); },30);
}
// Cartões sobem de leve quando aparecem na tela
function riseFx(entering){
  if(_riseObs){ _riseObs.disconnect(); _riseObs=null; }
  if(!entering || reduzMov() || !('IntersectionObserver' in window)) return;
  const els=[...document.querySelectorAll('.screen>*')]; let viu=false;
  const obs=_riseObs=new IntersectionObserver(es=>{ viu=true; let n=0; es.forEach(e=>{ if(!e.isIntersecting) return; const el=e.target; obs.unobserve(el);
    el.style.animationDelay=Math.min(n++,6)*.07+'s'; el.classList.replace('rise-wait','rise-go');
    el.addEventListener('animationend',ev=>{ if(ev.target===el && ev.animationName==='rise'){ el.classList.remove('rise-go'); el.style.animationDelay=''; } }); }); }, { rootMargin:'0px 0px -60px 0px' });
  els.forEach(el=>{ el.classList.add('rise-wait'); obs.observe(el); });
  setTimeout(()=>{ if(!viu) els.forEach(el=>el.classList.remove('rise-wait')); },2500);   // segurança: nunca deixar a tela escondida
}
function scrollFx(entering){
  if(_fxObs){ _fxObs.disconnect(); _fxObs=null; }
  if(!entering || reduzMov() || !('IntersectionObserver' in window)) return;
  const els=document.querySelectorAll('.fxv'); if(!els.length) return;
  _fxObs=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) return;
    e.target.classList.replace('fx-wait','fx-go'); if(e.target.dataset.cnt) countUp(e.target); _fxObs && _fxObs.unobserve(e.target); }), { threshold:.35, rootMargin:'0px 0px -90px 0px' });   // -90px: barra de baixo
  els.forEach(el=>{ el.classList.add('fx-wait'); _fxObs.observe(el); });
}
function runEnterFx(){
  if(route==='ano' && !reduzMov()){ const n=document.getElementById('anoNum'); if(n){ const fim=+n.dataset.v||0, t0=performance.now();
    const iv=setInterval(()=>{ const p=Math.min(1,(performance.now()-t0)/1400), e=1-Math.pow(1-p,3); n.textContent=Math.round(fim*e); if(p>=1) clearInterval(iv); },30); } }
}
function rotinaSemanaPct(){
  if(!S.routine || !S.routine.tasks || !S.routine.tasks.length) return 0;
  const ref=new Date(), wk=weekKeyOf(ref), days=weekDaysOf(ref), ts=S.routine.tasks.filter(t=>t.freq!=='mensal'); if(!ts.length) return 0;
  return Math.round(ts.map(t=>weekRatio(t,days,wk).r).reduce((a,b)=>a+b,0)/ts.length*100);
}
function checkCelebrations(){
  if(!S.meta) S.meta={};
  if(S.routine && S.routine.tasks && !S.routine.habCeleb){ S.routine.habCeleb={}; S.routine.tasks.forEach(t=>{ const h=habitStatus(t); if(h&&(h.st==='habito'||h.st==='risco')) S.routine.habCeleb[t.id]=1; }); save(); }   // 1ª vez: registra os que já são hábito, sem festa
  if(S.routine && S.routine.tasks){
    for(const t of S.routine.tasks){ const h=habitStatus(t); if(!h) continue; const fixo=h.st==='habito'||h.st==='risco';
      if(fixo && !S.routine.habCeleb[t.id]){ S.routine.habCeleb[t.id]=1; save(); celebrate(`"${t.nome}" já faz parte da sua rotina! 🌱`); return; }
      if(!fixo && S.routine.habCeleb[t.id]){ delete S.routine.habCeleb[t.id]; save(); } } }
  const mk=currentMonthKey(), ms=mesStats();
  if(ms.pct>=100 && S.meta.celebMes!==mk){ S.meta.celebMes=mk; save(); celebrate(`Meta de ${metaMes()}h de ${ms.mesNome} alcançada! 🎉`); return; }
  const wk=weekKeyOf(new Date());
  if(rotinaSemanaPct()>=100 && S.meta.celebRot!==wk){ S.meta.celebRot=wk; save(); celebrate('Rotina da semana 100% cumprida! 🌟'); }
}
function celebrate(msg){
  const cr=document.querySelector('.topbar .crown'); if(cr){ cr.classList.remove('wiggle'); void cr.offsetWidth; cr.classList.add('wiggle'); }
  confettiAt(window.innerWidth/2, 70, 46, 340);
  const t=document.createElement('div'); t.className='toast celebrate'; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),3400);
}
function render(){
  applyTheme();
  if(!S.settings.onboardingDone){ renderOnboarding(); chromeEl().innerHTML=''; return; }
  const views = { timer:viewTimer, agenda:viewAgenda, rotina:viewRotina, metas:viewMetas, ano:viewAno, contatos:viewContatos, stats:viewStats };
  const view = views[route] || viewTimer;
  const entering = route!==_lastRoute; _lastRoute=route;
  app().innerHTML = topbar() + `<div class="screen ${entering?'enter':''}">${view()}</div>`;
  const nv=document.querySelector('.nav'), pl=nv&&nv.querySelector('.nav-pill'), navAntes=pl?{ x:pl.offsetLeft, w:pl.offsetWidth, s:nv.scrollLeft }:null;
  chromeEl().innerHTML = nav() + fabFor();   // barra e botão + no nível da página (ficam fixos de verdade)
  navFx(navAntes);
  bindCommon();
  const bind = { timer:bindTimer, agenda:bindAgenda, rotina:bindRotina, metas:bindMetas, ano:bindAno, contatos:bindContatos, stats:()=>{} }[route];
  bind && bind();
  riseFx(entering); scrollFx(entering||_reFx); _reFx=false; if(entering) runEnterFx(); runPop(); checkCelebrations();
  checkBanners();
}

function topbar(){
  const titles={ timer:['Ministério do Reino','Registre seu tempo com alegria 💛'],
                 agenda:['Minha Agenda','Programe suas modalidades'],
                 rotina:['Minha Rotina','Constância no espiritual, no corpo e na mente 🌱'],
                 metas:['Minhas Metas','O que eu quero viver neste ano 🌟'],
                 ano:['Ano de Serviço','Rumo às '+metaAno()+' horas'],
                 contatos:['Estudos e Revisitas','Cuide de cada pessoa'],
                 stats:['Estatísticas','Equilíbrio no serviço'] };
  const [t,s]=titles[route]||titles.timer;
  return `<div class="topbar"><span class="crown">👑</span><h1>${t}</h1><div class="sub">${s}</div></div>`;
}
// Botão colorido da seção atual: desliza da seção anterior até a nova
function navFx(antes){
  const n=document.querySelector('.nav'); if(!n) return; const p=n.querySelector('.nav-pill'), a=n.querySelector('a.active'); if(!a){ p.style.display='none'; return; }
  const x=a.offsetLeft, w=a.offsetWidth, meio=x-(n.clientWidth-w)/2;
  if(antes && antes.x!==x && !reduzMov()){
    n.scrollLeft=antes.s; p.style.left=antes.x+'px'; p.style.width=antes.w+'px'; void p.offsetWidth;
    p.classList.add('vai'); a.classList.add('chegou'); n.scrollTo({ left:meio, behavior:'smooth' });
  } else n.scrollLeft = antes ? Math.max(antes.s,0) : meio;
  p.style.left=x+'px'; p.style.width=w+'px';
}
window.addEventListener('resize',()=>navFx(null));
function nav(){
  const items=[['timer','⏱️','Início'],['agenda','📅','Agenda'],['rotina','📋','Rotina'],['metas','🌟','Metas'],['ano','🎯','Ano'],['contatos','👥','Pessoas'],['stats','📊','Balanço']];
  return `<div class="nav"><span class="nav-pill"></span>${items.map(([r,i,l])=>
    `<a data-go="${r}" class="${route===r?'active':''}" ${route===r?'aria-current="page"':''}><span class="ico">${i}</span>${l}</a>`).join('')}</div>`;
}
function fabFor(){
  if(route==='timer') return `<button class="fab" data-act="addManual" title="Adicionar horas">＋</button>`;
  if(route==='contatos') return `<button class="fab" data-act="addContact">＋</button>`;
  if(route==='agenda') return `<button class="fab" data-act="planDay">＋</button>`;
  return '';
}
function bindCommon(){
  document.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>go(el.dataset.go));
  const fab=document.querySelector('.fab');
  if(fab) fab.onclick=()=>({addManual:sheetManual,addContact:()=>sheetContact(),planDay:()=>sheetPlan()})[fab.dataset.act]();
}

/* ================================================================
   TELA 1 — TIMER / INÍCIO
   ================================================================ */
let timer = { running:false, mod:'campo', start:0, elapsed:0, tick:null };
// Persiste o cronômetro para continuar contando mesmo se o app for fechado (baseado no relógio).
function saveTimerState(){ S.timerState={running:timer.running, mod:timer.mod, start:timer.start, elapsed:timer.elapsed}; save(); }
function hydrateTimer(){ const t=S.timerState; if(t){ timer.running=!!t.running; timer.mod=t.mod||'campo'; timer.start=t.start||0; timer.elapsed=t.elapsed||0; } }
function updateTimerNotification(){
  if(!('Notification' in window) || Notification.permission!=='granted' || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(reg=>{
    if(timer.running){
      const m=modById(timer.mod); const ini=new Date(timer.start - timer.elapsed);
      reg.showNotification('⏱️ Cronômetro em andamento', {
        body:(()=>{ const a=timerAlvo(), rest=a?a.min*60000-currentElapsedMs():0;
          return `${m.nome} — contando desde ${pad(ini.getHours())}:${pad(ini.getMinutes())}.`+(rest>0?` Termina às ${hhmm(Date.now()+rest)}.`:'')+` Toque para voltar e registrar.`; })(),
        tag:'cronometro', requireInteraction:true, silent:true
      });
    } else { reg.getNotifications({tag:'cronometro'}).then(ns=>ns.forEach(n=>n.close())); }
  }).catch(()=>{});
}
function clearTimerNotification(){
  if(!navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(reg=>reg.getNotifications({tag:'cronometro'}).then(ns=>ns.forEach(n=>n.close()))).catch(()=>{});
}

function viewTimer(){
  const mes=mesStats(), ano=anoStats();
  const foco = S.settings.focus==='ano'
    ? {lbl:'Meta do ano', val:`${fmtHnum(ano.totalMin)} / ${metaAno()} h`, pct:ano.pct, ok:ano.noRitmo}
    : {lbl:`Meta de ${mes.mesNome}`, val:`${fmtHnum(mes.totalMin)} / ${metaMes()} h`, pct:mes.pct, ok:mes.pct>=100||mes.diasRest>0};
  const m=modById(timer.mod);
  return `
  <div class="card">
    <div class="timer-wrap" id="timerWrap">
      <div class="timer-ring"><div class="timer-inner">
        <div class="timer-time" id="tTime">00:00</div>
        <div class="timer-mod" id="tMod">${ic(m)} ${m.nome}</div>
      </div></div>
    </div>
    <div id="tFim"></div>
    <div class="section-title" style="margin-top:16px">Escolha a modalidade</div>
    <div class="grid2" id="modGrid" style="grid-template-columns:repeat(3,1fr)">
      ${MODALIDADES.map(x=>`
        <button class="chip ${x.id===timer.mod?'active':''}" data-mod="${x.id}"
          style="${x.id===timer.mod?`background:${x.cor}`:''}">
          <span class="emo">${ic(x)}</span>${x.nome}</button>`).join('')}
    </div>
    <div style="margin-top:16px" class="grid2">
      <button class="btn ${timer.running?'ghost':''}" id="btnStart">${timer.running?'⏸ Pausar':'▶ Iniciar'}</button>
      <button class="btn gold" id="btnStop" ${timer.running||timer.elapsed?'':'disabled'}>✓ Registrar</button>
    </div>
    ${(timer.running||timer.elapsed)?`<button class="btn soft" id="btnReset" style="margin-top:10px">✕ Zerar cronômetro</button>`:''}
  </div>

  <div class="card">
    <div class="row between">
      <div><div class="small muted">${foco.lbl}</div><div style="font-size:19px;font-weight:800">${foco.val}</div></div>
      <div class="pill">${foco.ok?'😊 No ritmo':'💪 Vamos lá'}</div>
    </div>
    <div class="progress" style="margin-top:12px"><span style="width:${foco.pct}%"></span></div>
  </div>

  ${goalReminderHTML()}
  <div class="section-title">Hoje</div>
  ${hojeResumo(todayISO())}
  ${sessionsHTMLdia(todayISO()) || `<div class="card flat empty"><span class="emo">🕊️</span>Nenhum registro hoje ainda.<br>Toque em <b>Iniciar</b> quando começar seu serviço.</div>`}
  `;
}

// Soma do dia: horas feitas (todas as modalidades) × horas planejadas na Agenda para hoje
function hojeResumo(iso){
  const ses=S.sessions.filter(s=>s.date===iso), plans=S.planned.filter(p=>p.date===iso);
  const feito=ses.reduce((a,s)=>a+(s.minutes||0),0), plano=plans.reduce((a,p)=>a+(p.plannedMin||0),0);
  if(!ses.length && !plano) return '';
  if(!plano) return `<div class="card hoje-sum"><div class="row between"><div><div class="small muted">Total de hoje</div><div class="hoje-big"><span class="fxv" data-cnt="${feito}" data-fmt="h">${fmtH(feito)}</span></div></div>
    <div class="small muted" style="text-align:right;max-width:55%">Nada planejado para hoje na Agenda</div></div></div>`;
  const pct=Math.min(100,Math.round(feito/plano*100)), falta=Math.max(0,plano-feito), ok=feito>=plano;
  const mods=[...new Set(plans.map(p=>p.mod).concat(ses.map(s=>s.mod)))];
  const linhas=mods.map(id=>{ const m=modById(id);
    const f=ses.filter(s=>s.mod===id).reduce((a,s)=>a+(s.minutes||0),0), p=plans.filter(x=>x.mod===id).reduce((a,x)=>a+(x.plannedMin||0),0);
    // vale o total do dia: modalidade planejada que foi feita = cumprida (não importa se durou um pouco menos)
    const st = !p ? `<span class="muted">fora do plano</span>` : f>0 ? `<span style="color:#1d8a5f">✓ feito</span>` : `<span class="muted">a fazer</span>`;
    return `<div class="hoje-row"><span class="hoje-m">${ic(m)} ${m.nome}</span><span><b>${f?fmtH(f):'—'}</b></span><span class="hoje-st">${st}</span></div>`; }).join('');
  // o que falta vai para uma modalidade planejada ainda não feita; se já fez todas, completa com Carta
  const pendentes=[...new Set(plans.map(p=>p.mod))].filter(id=>!ses.some(s=>s.mod===id));
  const comp = pendentes.length ? pendentes[0] : 'carta', mc=modById(comp);
  const sugestao = pendentes.length
    ? `Falta fazer ${pendentes.map(id=>`<b>${modById(id).nome}</b>`).join(', ')} — complete com ${pendentes.length>1?'elas':'ela'}.`
    : `Complete com <b>${ic(mc)} ${mc.nome}</b>.`;
  return `<div class="card hoje-sum">
    <div class="row between"><div><div class="small muted">Feito hoje × planejado</div><div class="hoje-big"><span class="fxv" data-cnt="${feito}" data-fmt="h">${fmtH(feito)}</span> <span class="muted" style="font-size:16px;font-weight:600">de ${fmtH(plano)}</span></div></div>
      <span class="pill">${pct}%</span></div>
    <div class="progress" style="margin-top:10px"><span style="width:${pct}%"></span></div>
    <div class="hoje-msg ${ok?'ok':''}">${ok?`🎉 Você alcançou as horas planejadas para hoje!${feito>plano?` (+${fmtH(feito-plano)} além do plano)`:''}`:`⏳ Faltam <b>${fmtH(falta)}</b> para completar as horas de hoje. ${sugestao}`}</div>
    ${ok?'':`<button class="btn soft sm" data-completar="${comp}" style="width:100%;margin-top:10px">▶ Completar ${fmtH(falta)} com ${mc.nome}</button>`}
    <div style="margin-top:10px">${linhas}</div>
  </div>`;
}
// Alvo do cronômetro: quanto desta modalidade falta para fechar o planejado de hoje
function timerAlvo(){
  const iso=todayISO(), ses=S.sessions.filter(s=>s.date===iso), plans=S.planned.filter(p=>p.date===iso);
  const plano=plans.reduce((a,p)=>a+(p.plannedMin||0),0); if(!plano) return null;
  const feito=ses.reduce((a,s)=>a+(s.minutes||0),0), falta=plano-feito; if(falta<=0) return null;
  const outras=[...new Set(plans.map(p=>p.mod))].filter(id=>id!==timer.mod && !ses.some(s=>s.mod===id));
  if(!outras.length) return {min:falta, total:true};          // é a última: completa o restante do dia
  const pm=plans.filter(p=>p.mod===timer.mod).reduce((a,p)=>a+(p.plannedMin||0),0);
  const fm=ses.filter(s=>s.mod===timer.mod).reduce((a,s)=>a+(s.minutes||0),0);
  const r=Math.min(falta,pm-fm); return r>0 ? {min:r, total:false} : null;  // ainda há outras: só o planejado desta
}
function hhmm(t){ const d=new Date(t); return pad(d.getHours())+':'+pad(d.getMinutes()); }
function paintFim(){
  const el=document.getElementById('tFim'); if(!el) return;
  const a=timerAlvo(), ms=currentElapsedMs(), nome=esc(modById(timer.mod).nome);
  if(!a){ el.innerHTML=''; return; }
  if(!timer.running && !ms){ el.innerHTML=`<div class="tfim">🎯 Para fechar hoje: <b>${fmtH(a.min)}</b> de ${nome}</div>`; return; }
  const rest=a.min*60000-ms;
  if(rest<=0){ el.innerHTML=`<div class="tfim ok">✅ ${a.total?'Horas de hoje completas':'Tempo planejado de '+nome+' cumprido'} — pode registrar.</div>`; return; }
  el.innerHTML = timer.running
    ? `<div class="tfim">Começou às <b>${hhmm(Date.now()-ms)}</b> · faça ${nome} até <b class="tfim-h">${hhmm(Date.now()+rest)}</b></div>`
    : `<div class="tfim">⏸ Pausado · faltam <b>${fmtH(Math.ceil(rest/60000))}</b> de ${nome}</div>`;
}
function sessionsHTMLdia(iso){
  const list=S.sessions.filter(s=>s.date===iso).sort((a,b)=>b.id.localeCompare(a.id));
  if(!list.length) return '';
  return `<div class="card">${list.map(s=>{const m=modById(s.mod);const c=s.contactId&&S.contacts.find(x=>x.id===s.contactId);
    return `<div class="list-item" data-del="${s.id}">
      <div class="avatar" style="background:${m.cor}">${ic(m)}</div>
      <div style="flex:1"><b>${m.nome}</b> · ${fmtH(s.minutes)}
        ${c?`<div class="small muted">com ${c.name}</div>`:''}
        ${s.note?`<div class="small muted">${esc(s.note)}</div>`:''}</div>
      <span class="muted small">✕</span>
    </div>`}).join('')}</div>`;
}

function bindTimer(){
  document.querySelectorAll('[data-completar]').forEach(b=>b.onclick=()=>{ if(timer.running){ toast('O cronômetro já está rodando ⏱️'); return; } timer.mod=b.dataset.completar; saveTimerState(); render(); window.scrollTo({top:0,behavior:'smooth'}); toast('Modalidade '+modById(timer.mod).nome+' selecionada — toque em Iniciar'); });
  document.querySelectorAll('#modGrid .chip').forEach(c=>c.onclick=()=>{ timer.mod=c.dataset.mod; saveTimerState(); render(); });
  document.getElementById('btnStart').onclick=toggleTimer;
  document.getElementById('btnStop').onclick=stopTimerSave;
  const br=document.getElementById('btnReset'); if(br) br.onclick=resetTimer;
  document.querySelectorAll('[data-del]').forEach(el=>el.onclick=()=>{
    confirmSheet('Apagar este registro?','Apagar',()=>{ S.sessions=S.sessions.filter(x=>x.id!==el.dataset.del); save(); render(); });
  });
  if(timer.running) startTick();
  paintTimer();
}
function renderTimerHeader(){}
function toggleTimer(){
  if(timer.running){ timer.elapsed+=Date.now()-timer.start; timer.running=false; stopTick(); clearTimerNotification(); }
  else { timer.start=Date.now(); timer.running=true; }
  saveTimerState();
  render();  // re-renderiza para mostrar/ocultar o botão Zerar e o estado correto
}
function startTick(){ stopTick(); document.getElementById('timerWrap')?.classList.add('timer-run'); timer.tick=setInterval(paintTimer,1000); }
function stopTick(){ if(timer.tick){clearInterval(timer.tick);timer.tick=null;} }
function currentElapsedMs(){ return timer.elapsed + (timer.running?Date.now()-timer.start:0); }
function paintTimer(){
  const ms=currentElapsedMs(); const tot=Math.floor(ms/1000);
  const h=Math.floor(tot/3600),mn=Math.floor(tot%3600/60),sc=tot%60;
  const el=document.getElementById('tTime'); if(!el)return;
  el.textContent = h? `${h}:${pad(mn)}:${pad(sc)}` : `${pad(mn)}:${pad(sc)}`;
  const m=modById(timer.mod); const md=document.getElementById('tMod'); if(md) md.innerHTML=`${ic(m)} ${esc(m.nome)}`;
  paintFim();
}
function stopTimerSave(){
  const ms=currentElapsedMs(); const minutes=Math.max(1,Math.round(ms/60000));
  stopTick(); timer.running=false; timer.elapsed=0; timer.start=0;
  saveTimerState(); clearTimerNotification();
  sheetConfirmSession(timer.mod, minutes);
}
function resetTimer(){
  const doIt=()=>{ stopTick(); timer.running=false; timer.elapsed=0; timer.start=0; saveTimerState(); clearTimerNotification(); render(); toast('Cronômetro zerado'); };
  if(currentElapsedMs()>=5000) confirmSheet('Zerar o cronômetro? O tempo atual será descartado.','Zerar',doIt);
  else doIt();
}

/* ================================================================
   ADICIONAR / EDITAR SESSÃO
   ================================================================ */
function sheetConfirmSession(mod,minutes){
  const contatos=S.contacts;
  let rows=[{mod:mod, min:minutes}];   // uma ou mais modalidades com seu tempo
  openSheet(`
    <h3>Registrar tempo</h3>
    <p class="muted small" style="margin:0 0 14px">Se fez mais de uma modalidade, separe o tempo de cada uma. 💛</p>
    <div id="rowsBox"></div>
    <button type="button" class="btn soft sm" id="addRow" style="width:auto;margin-bottom:6px">＋ Adicionar modalidade</button>
    <div id="allocInfo" class="small" style="margin:4px 2px 14px"></div>
    ${fieldDate('date','Data',todayISO())}
    <label class="field"><span class="flabel">Pessoa (opcional — vincula a revisita/estudo)</span>
      <select id="f-contact"><option value="">— nenhuma —</option>
      ${contatos.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
    <label class="field"><span class="flabel">Anotação (opcional)</span><textarea id="f-note" placeholder="Ex.: boa conversa sobre a Bíblia"></textarea></label>
    <button class="btn gold" id="saveSes">Salvar registro</button>
  `);
  const nextMod=()=>{ const used=rows.map(r=>r.mod); return (MODALIDADES.find(m=>!used.includes(m.id))||MODALIDADES[0]).id; };
  function readRows(){
    const box=document.getElementById('rowsBox'); if(!box) return;
    [...box.querySelectorAll('[data-row]')].forEach((el,i)=>{
      rows[i]={ mod:el.querySelector('.rmod').value,
        min:(+el.querySelector('.rh').value||0)*60+(+el.querySelector('.rm').value||0) };
    });
  }
  function updateAlloc(){
    const box=document.getElementById('rowsBox'); let sum=0;
    box.querySelectorAll('[data-row]').forEach(el=>{ sum+=(+el.querySelector('.rh').value||0)*60+(+el.querySelector('.rm').value||0); });
    const info=document.getElementById('allocInfo'); const diff=sum-minutes;
    info.innerHTML = `Somado: <b>${fmtH(sum)}</b> · Cronômetro: ${fmtH(minutes)}`
      + (rows.length<=1 ? '' : (diff===0 ? ' <span style="color:var(--ok)">✓ confere</span>'
          : ` <span style="color:var(--warn)">(${diff>0?'+':'−'}${fmtH(Math.abs(diff))})</span>`));
  }
  function renderRows(){
    const box=document.getElementById('rowsBox');
    box.innerHTML = rows.map((r,i)=>`
      <div class="row" data-row="${i}" style="gap:8px;align-items:flex-end;margin-bottom:10px">
        <label style="flex:1;margin:0"><span class="flabel">Modalidade</span>
          <select class="rmod">${MODALIDADES.map(m=>`<option value="${m.id}" ${m.id===r.mod?'selected':''}>${m.nome}</option>`).join('')}</select></label>
        <label style="width:62px;margin:0"><span class="flabel">Horas</span><input type="number" min="0" class="rh" value="${Math.floor(r.min/60)}"></label>
        <label style="width:62px;margin:0"><span class="flabel">Min</span><input type="number" min="0" max="59" class="rm" value="${r.min%60}"></label>
        ${rows.length>1?`<button type="button" class="btn soft sm rdel" data-i="${i}" style="width:auto;padding:12px 12px">✕</button>`:''}
      </div>`).join('');
    box.querySelectorAll('.rdel').forEach(b=>b.onclick=()=>{ readRows(); rows.splice(+b.dataset.i,1); renderRows(); });
    box.querySelectorAll('.rh,.rm').forEach(inp=>inp.oninput=updateAlloc);
    updateAlloc();
  }
  document.getElementById('addRow').onclick=()=>{ readRows();
    const used=rows.reduce((a,r)=>a+r.min,0); rows.push({mod:nextMod(), min:Math.max(0,minutes-used)}); renderRows(); };
  document.getElementById('saveSes').onclick=()=>{
    readRows();
    const valid=rows.filter(r=>r.min>0);
    if(!valid.length){ toast('Informe o tempo 🙂'); return; }
    const date=val('f-date'), note=val('f-note').trim(), contactId=val('f-contact')||null;
    valid.forEach(r=>{
      const attach=(contactId && (r.mod==='revisita'||r.mod==='estudo'))?contactId:null;
      S.sessions.push({ id:uid(), date, mod:r.mod, minutes:r.min, note, contactId:attach });
      if(attach){ const c=S.contacts.find(x=>x.id===attach);
        if(c){ c.history=c.history||[]; c.history.unshift({date,note:`${modById(r.mod).nome} · ${fmtH(r.min)}`}); } }
    });
    S.meta.lastNudge=''; save(); closeSheet();
    toast(valid.length>1?`${valid.length} modalidades registradas 🌸`:'Registrado! Continue assim 🌸'); render();
  };
  renderRows();
}
function sheetManual(){ sheetConfirmSession(timer.mod,60); }

let currentModSel='campo';
function fieldModSelect(mod){ currentModSel=mod;
  return `<label class="field"><span class="flabel">Modalidade</span>
    <div class="grid2" id="modSel" style="grid-template-columns:repeat(3,1fr)">
    ${MODALIDADES.map(x=>`<button type="button" class="chip ${x.id===mod?'active':''}" data-m="${x.id}"
      style="${x.id===mod?`background:${x.cor}`:''}"><span class="emo">${ic(x)}</span>${x.nome}</button>`).join('')}
    </div></label>`;
}
function bindModSelect(){
  document.querySelectorAll('#modSel .chip').forEach(c=>c.onclick=()=>{
    currentModSel=c.dataset.m;
    document.querySelectorAll('#modSel .chip').forEach(x=>{x.classList.remove('active');x.style.background='';});
    c.classList.add('active'); c.style.background=modById(currentModSel).cor;
  });
}

/* ================================================================
   TELA 2 — AGENDA / CALENDÁRIO
   ================================================================ */
let calRef = new Date();
// Programado × feito num dia (vale o total do dia, como no Início)
// st: 'all' cumpriu · 'part' fez uma parte · 'miss' o dia passou e não fez nada · '' sem programação ou ainda por vir
function agendaDia(iso){
  const plans=S.planned.filter(p=>p.date===iso), ses=S.sessions.filter(s=>s.date===iso);
  const plano=plans.reduce((a,p)=>a+(p.plannedMin||0),0), feito=ses.reduce((a,s)=>a+(s.minutes||0),0);
  const st = !plans.length ? '' : ses.length ? (feito>=plano?'all':'part') : (iso<todayISO()?'miss':'');
  return { plans, ses, st, falta:Math.max(0,plano-feito) };
}
// Programado que ainda falta fazer no período (desconta o que já foi feito em cada dia, para não contar duas vezes)
function progRestante(ini,fim){
  return [...new Set(S.planned.filter(p=>p.date>=ini && p.date<=fim).map(p=>p.date))].reduce((s,d)=>s+agendaDia(d).falta,0);
}
function viewAgenda(){
  const y=calRef.getFullYear(), mth=calRef.getMonth();
  const first=new Date(y,mth,1), startDow=first.getDay();
  const days=new Date(y,mth+1,0).getDate();
  const cells=[];
  for(let i=0;i<startDow;i++) cells.push(null);
  for(let d=1;d<=days;d++) cells.push(d);
  const tISO=todayISO();
  let progMin=0, perdidoMin=0;   // programado que ainda dá para fazer (de hoje em diante) × programado que passou sem fazer
  const grid=cells.map(d=>{
    if(d===null) return `<div class="cal-cell other"></div>`;
    const iso=`${y}-${pad(mth+1)}-${pad(d)}`;
    const {ses,plans,st,falta}=agendaDia(iso);
    if(iso<tISO) perdidoMin+=falta; else progMin+=falta;
    const dots=[...new Set([...ses.map(s=>s.mod),...plans.map(p=>p.mod)])].slice(0,3);
    return `<div class="cal-cell ${ses.length||plans.length?'has':''} ${iso===tISO?'today':''} ${st}" style="--i:${d}" data-day="${iso}">
      ${d}
      <div class="cal-dots">${dots.map(m=>`<i style="background:${modById(m).cor}"></i>`).join('')}</div>
    </div>`;
  }).join('');
  const prox = S.planned.filter(p=>p.date>=tISO).sort((a,b)=>a.date.localeCompare(b.date)||String(a.time||'').localeCompare(String(b.time||''))).slice(0,4);
  // Resumo de horas do mês exibido: já feitas + o que ainda está programado vs meta do mês
  const mStartISO=`${y}-${pad(mth+1)}-01`, mEndISO=`${y}-${pad(mth+1)}-${pad(days)}`;
  const feitoMin = minutesInRange(mStartISO,mEndISO)+historicInRange(mStartISO,mEndISO)+abonoInRange(mStartISO,mEndISO);
  const projMin = feitoMin+progMin; const metaMin=metaMes()*60;
  const projPct=Math.min(100, projMin/metaMin*100);
  const faltaMin=Math.max(0, metaMin-projMin);
  const pFeito=Math.min(100, feitoMin/metaMin*100), pProg=Math.min(100-pFeito, progMin/metaMin*100), pPerd=Math.min(100-pFeito-pProg, perdidoMin/metaMin*100);
  const mesAtual = tISO>=mStartISO && tISO<=mEndISO, passou = tISO>mEndISO;
  const periodo = mesAtual ? (tISO===mEndISO ? 'hoje' : `de ${+tISO.slice(8)} a ${days}`) : '';
  return `
  <div class="card">
    <div class="cal-head">
      <button class="btn soft sm" data-cal="-1">‹</button>
      <b>${MESES_LONG[mth]} ${y}</b>
      <button class="btn soft sm" data-cal="1">›</button>
    </div>
    <div class="cal-grid fxv">${DOW.map(d=>`<div class="cal-dow">${d}</div>`).join('')}${grid}</div>
    <div class="row small muted" style="gap:14px;margin-top:12px;justify-content:center"><span><i class="lg all"></i> fiz tudo</span><span><i class="lg part"></i> fiz uma parte</span><span><i class="lg miss"></i> não fiz</span></div>
    <div class="small muted center" style="margin-top:8px">Toque num dia para programar ou registrar</div>
  </div>

  <div class="card">
    <div class="row between"><b>${MESES_LONG[mth]}: previsão da meta</b><span class="pill">${projPct.toFixed(0)}%</span></div>
    <div class="progress seq fxv" style="margin-top:10px;display:flex">
      <span style="width:${pFeito}%;background:var(--grad-gold);border-radius:0"></span>
      <span style="width:${pProg}%;background:var(--lav);border-radius:0"></span>
      <span style="width:${pPerd}%;background:var(--miss);border-radius:0"></span>
    </div>
    <div class="ag-leg small">
      <div><span><i class="lg" style="background:var(--gold)"></i> Já feito</span><b>${fmtHnum(feitoMin)}h</b></div>
      <div><span><i class="lg" style="background:var(--lav)"></i> Programado${periodo?` <span class="muted">(${periodo})</span>`:''}</span><b>${fmtHnum(progMin)}h</b></div>
      <div><span><i class="lg miss"></i> Programado e não feito</span><b>${fmtHnum(perdidoMin)}h</b></div>
    </div>
    <div class="small muted" style="margin-top:8px">
      ${passou
        ? `Mês encerrado com <b>${fmtHnum(feitoMin)}h</b> de ${metaMes()}h.`
        : projMin>=metaMin
        ? `Com o que está programado, você alcança as ${metaMes()}h do mês! 🎉 (previsto ${fmtHnum(projMin)}h)`
        : `Feito + programado = <b>${fmtHnum(projMin)}h</b> de ${metaMes()}h. Ainda falta programar <b>${fmtHnum(faltaMin)}h</b> para bater a meta.`}
    </div>
  </div>

  <div class="section-title">Próximos compromissos</div>
  ${prox.length? `<div class="card">${prox.map(p=>{const m=modById(p.mod);
    const extras=[p.time?('🕐 '+p.time):'', p.plannedMin?('meta '+fmtH(p.plannedMin)):'', p.note, repLabel(p)].filter(Boolean).join(' · ');
    return `<div class="list-item" data-day="${p.date}">
      <div class="avatar" style="background:${m.cor}">${ic(m)}</div>
      <div style="flex:1"><b>${m.nome}</b><div class="small muted">${DOW[parseISO(p.date).getDay()]}, ${fmtDataBR(p.date)}${extras?' · '+esc(extras):''}</div></div>
    </div>`}).join('')}</div>`
    : `<div class="card flat empty"><span class="emo">🗓️</span>Nada programado.<br>Toque no <b>＋</b> para planejar um dia.</div>`}
  `;
}
function bindAgenda(){
  document.querySelectorAll('[data-cal]').forEach(b=>b.onclick=()=>{ calRef.setMonth(calRef.getMonth()+ +b.dataset.cal); _reFx=true; render(); });
  document.querySelectorAll('[data-day]').forEach(el=>el.onclick=()=>sheetDay(el.dataset.day));
}
function sheetDay(iso){
  const ses=S.sessions.filter(s=>s.date===iso);
  const plans=S.planned.filter(p=>p.date===iso);
  openSheet(`
    <h3>${DOW[parseISO(iso).getDay()]}, ${fmtDataBR(iso)}</h3>
    <div class="section-title" style="margin-top:14px">Programado</div>
    ${plans.length? plans.map(p=>{const m=modById(p.mod);
        const sub=[p.time?('🕐 '+p.time):'', p.note, repLabel(p)].filter(Boolean);
        return `<div class="list-item">
        <div class="avatar" style="background:${m.cor}">${ic(m)}</div>
        <div style="flex:1"><b>${m.nome}</b>${p.plannedMin?` · <span class="muted">meta ${fmtH(p.plannedMin)}</span>`:''}
          ${sub.length?`<div class="small muted">${sub.map(esc).join(' · ')}</div>`:''}</div>
        <button class="btn soft sm" data-delplan="${p.id}">✕</button></div>`}).join('')
      : `<div class="muted small" style="padding:4px 2px">Nada programado neste dia.</div>`}
    <div class="section-title">Registrado</div>
    ${ses.length? ses.map(s=>{const m=modById(s.mod);return `<div class="list-item">
        <div class="avatar" style="background:${m.cor}">${ic(m)}</div>
        <div style="flex:1"><b>${m.nome}</b> · ${fmtH(s.minutes)}</div></div>`}).join('')
      : `<div class="muted small" style="padding:4px 2px">Nenhum tempo registrado.</div>`}
    <div class="grid2" style="margin-top:18px">
      <button class="btn ghost" data-actplan>📅 Programar</button>
      <button class="btn gold" data-actreg>⏱️ Registrar horas</button>
    </div>
  `);
  document.querySelector('[data-actplan]').onclick=()=>{ closeSheet(); sheetPlan(iso); };
  document.querySelector('[data-actreg]').onclick=()=>{ closeSheet();
    const p0=plans[0];
    sheetConfirmSession(p0?p0.mod:'campo', (p0&&p0.plannedMin)?p0.plannedMin:60);
    setTimeout(()=>{const f=document.getElementById('f-date');if(f)f.value=iso;},50); };
  document.querySelectorAll('[data-delplan]').forEach(b=>b.onclick=()=>{ const p=S.planned.find(x=>x.id===b.dataset.delplan); if(!p) return;
    if(!p.serie){ S.planned=S.planned.filter(x=>x.id!==p.id); save(); closeSheet(); render(); return; }
    const prox=S.planned.filter(x=>x.serie===p.serie && x.date>=p.date).length;
    openSheet(`<h3>Remover programação</h3>
      <p class="muted small" style="margin:0 0 14px">${esc(modById(p.mod).nome)} · ${repLabel(p)}</p>
      <button class="btn soft" id="delUm">Só deste dia (${fmtDataBR(p.date)})</button>
      <button class="btn danger" id="delSerie" style="margin-top:10px">Deste dia em diante (${prox} dia${prox>1?'s':''})</button>`);
    document.getElementById('delUm').onclick=()=>{ S.planned=S.planned.filter(x=>x.id!==p.id); save(); closeSheet(); toast('Removido deste dia'); render(); };
    document.getElementById('delSerie').onclick=()=>{ S.planned=S.planned.filter(x=>!(x.serie===p.serie && x.date>=p.date)); save(); closeSheet(); toast(`${prox} dias removidos`); render(); };
  });
}
function sheetPlan(iso){
  iso=iso||todayISO();
  openSheet(`
    <h3>Programar dia</h3>
    ${fieldModSelect('campo')}
    ${fieldDate('date','Data',iso)}
    <div class="field"><span class="flabel">Horas planejadas</span>
      <div class="grid2">
        ${fieldNum('phoras','Horas',2)}
        ${fieldNum('pmins','Minutos',0)}
      </div></div>
    ${fieldText('time','Horário (opcional)','','time')}
    <label class="field"><span class="flabel">Observação (opcional)</span><input id="f-note" placeholder="Ex.: campo em Santa Maria"></label>
    <label class="repcheck"><input type="checkbox" id="f-rep"><span id="repTxt">🔁 Repetir toda semana</span></label>
    <div id="repWrap" style="display:none">
      ${fieldDate('repfim','Repetir até',repFimPadrao(iso))}
      <div class="small muted" id="repInfo" style="margin:-6px 2px 14px"></div>
    </div>
    <button class="btn gold" id="savePlan">Adicionar à agenda</button>
  `);
  bindModSelect();
  const repOn=()=>document.getElementById('f-rep').checked ? '1' : '';
  const upd=()=>{ const rep=repOn(), d=parseISO(val('f-date')||iso), dia=DOW_full(DOWK[d.getDay()]).toLowerCase();
    document.getElementById('repTxt').textContent=`🔁 Repetir toda ${dia}`;
    document.getElementById('repWrap').style.display=rep?'block':'none';
    if(rep){ const ds=repDates(val('f-date'),rep,val('f-repfim'));
      document.getElementById('repInfo').innerHTML=`Toda ${dia} — <b>${ds.length}</b> dia${ds.length>1?'s':''} na agenda`; } };
  ['f-rep','f-date','f-repfim'].forEach(id=>{ const e=document.getElementById(id); if(e){ e.onchange=upd; e.oninput=upd; } });
  upd();
  document.getElementById('savePlan').onclick=()=>{
    const plannedMin=(+val('f-phoras')||0)*60 + (+val('f-pmins')||0);
    const base={mod:currentModSel,note:val('f-note').trim(),plannedMin,time:val('f-time')};
    const rep=repOn(), date=val('f-date'); if(!date){ toast('Escolha a data 🙂'); return; }
    if(!rep){ S.planned.push(Object.assign({id:uid(),date},base)); save(); closeSheet(); toast('Programado! 📅'); render(); scheduleReminders(); return; }
    const ds=repDates(date,rep,val('f-repfim')), serie=uid();
    ds.forEach(d=>S.planned.push(Object.assign({id:uid(),date:d,serie,rep},base)));
    save(); closeSheet(); toast(`Programado em ${ds.length} dias 🔁`); render(); scheduleReminders();
  };
}
// datas da repetição: semanal (1), quinzenal (2) ou mensal (m), do dia inicial até a data final (máx. 1 ano)
function repDates(ini,rep,fim){
  if(!ini) return []; const start=parseISO(ini); let end=fim?parseISO(fim):parseISO(repFimPadrao(ini));
  const cap=new Date(start); cap.setFullYear(cap.getFullYear()+1); if(end>cap) end=cap; if(end<start) end=new Date(start);
  const out=[];
  if(rep==='m'){ const dia=start.getDate();
    for(let i=0;;i++){ const y=start.getFullYear(), m=start.getMonth()+i, dim=new Date(y,m+1,0).getDate(); const d=new Date(y,m,Math.min(dia,dim)); if(d>end) break; out.push(toISO(d)); } }
  else { const step=(+rep||1)*7; for(let d=new Date(start); d<=end; d.setDate(d.getDate()+step)) out.push(toISO(d)); }
  return out;
}
// padrão: até o fim do ano de serviço (31/ago); se faltar menos de 2 meses, mais 3 meses
function repFimPadrao(ini){ const s=parseISO(ini||todayISO()); const {end}=serviceYearBounds(s);
  const min=new Date(s); min.setMonth(min.getMonth()+2);
  if(end<min){ const e=new Date(s); e.setMonth(e.getMonth()+3); return toISO(e); } return toISO(end); }
function repLabel(p){ if(!p.serie) return ''; const d=parseISO(p.date);
  return p.rep==='m' ? `🔁 todo dia ${d.getDate()}` : `🔁 ${p.rep==='2'?'a cada 2 sem.':'toda '+DOW_full(DOWK[d.getDay()]).toLowerCase()}`; }

/* ================================================================
   TELA 3 — ANO DE SERVIÇO
   ================================================================ */
function viewAno(){
  const a=anoStats(), m=mesStats();
  const r=110, C=2*Math.PI*r, off=C*(1-a.pct/100);
  const falta = Math.max(0, metaAno()-a.projecao);
  const verdict = a.noRitmo
    ? {emo:'✅', bg:'#e6f6ee', fg:'#1d8a5f', title:'Sim, você vai alcançar a meta!', msg:`No seu ritmo atual, deve fechar o ano com <b>${a.projecao.toFixed(0)}h</b> (meta ${metaAno()}h). Continue firme! 🎉`}
    : {emo:'⚠️', bg:'#fdeceb', fg:'#c0392b', title:'Atenção: você não vai alcançar a meta no ritmo atual.', msg:`Assim você fecharia <b>${a.projecao.toFixed(0)}h</b> — faltariam <b>${falta.toFixed(0)}h</b>. Para alcançar, faça cerca de <b>${a.ritmoNecessario.toFixed(1).replace('.',',')}h por dia</b>.`};
  return `
  <div class="card center">
    <div class="small muted">Ano de serviço ${a.label}</div>
    <svg class="donut" viewBox="0 0 260 260" style="margin:8px auto">
      <circle cx="130" cy="130" r="${r}" fill="none" stroke="var(--bg-2)" stroke-width="22"/>
      <circle cx="130" cy="130" r="${r}" fill="none" stroke="url(#g)" stroke-width="22" stroke-linecap="round"
        stroke-dasharray="${C}" stroke-dashoffset="${off}" transform="rotate(-90 130 130)" class="arc" style="--c:${C};--off:${off}"/>
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="var(--rose)"/><stop offset="1" stop-color="var(--gold)"/></linearGradient></defs>
      <text id="anoNum" data-v="${a.totalH.toFixed(0)}" x="130" y="122" text-anchor="middle" font-size="40" font-weight="800" fill="var(--text)">${a.totalH.toFixed(0)}</text>
      <text x="130" y="150" text-anchor="middle" font-size="15" fill="var(--muted)">de ${metaAno()} h</text>
    </svg>
    <div class="pill" style="margin-top:4px">${a.pct.toFixed(0)}% concluído</div>
  </div>

  <div class="banner" style="background:${verdict.bg};color:${verdict.fg}"><span class="emo">${verdict.emo}</span>
    <div class="txt"><b>${verdict.title}</b> ${verdict.msg}</div></div>

  ${previsaoAgendaAno(a)}

  <div class="grid2">
    <div class="card center"><div class="small muted">Faltam</div><div class="big-num fxv" data-cnt="${a.restanteMeta}">${a.restanteMeta.toFixed(0)}</div><div class="small muted">horas</div></div>
    <div class="card center"><div class="small muted">Dias restantes</div><div class="big-num fxv" data-cnt="${a.diasRestantes}">${a.diasRestantes}</div><div class="small muted">até 31/ago</div></div>
  </div>
  <div class="grid2">
    <div class="card center"><div class="small muted">Seu ritmo</div><div class="big-num fxv" data-cnt="${a.ritmoDia}" data-fmt="dec" style="font-size:26px">${a.ritmoDia.toFixed(1).replace('.',',')}</div><div class="small muted">h/dia</div></div>
    <div class="card center"><div class="small muted">Ritmo p/ meta</div><div class="big-num fxv" data-cnt="${a.ritmoNecessario}" data-fmt="dec" style="font-size:26px">${a.ritmoNecessario.toFixed(1).replace('.',',')}</div><div class="small muted">h/dia</div></div>
  </div>

  <div class="section-title">Este mês — ${m.mesNome}</div>
  <div class="card">
    <div class="row between"><b>${fmtHnum(m.totalMin)} de ${metaMes()} h</b><span class="pill">${m.pct.toFixed(0)}%</span></div>
    <div class="progress" style="margin-top:10px"><span style="width:${m.pct}%;background:${corMes(m.totalMin,currentMonthKey())}"></span></div>
    <div class="small muted" style="margin-top:8px">${m.restante>0?`Faltam ${m.restante.toFixed(1).replace('.',',')}h em ${m.diasRest} dia(s).`:'Meta do mês alcançada! 🌟'}</div>
    ${ritmoMesHTML(m.totalMin)}
  </div>

  <div class="section-title">Mês a mês <span class="muted small" style="font-weight:500;margin-left:auto">toque p/ lançar horas</span></div>
  <div class="card">${monthlyBreakdown(a)}</div>

  <div class="section-title">Evolução do ano 📈</div>
  <div class="card">${chartAno()}
    <div class="mes-leg small muted"><span><i class="lg" style="background:var(--mes-mais)"></i> passou das ${metaMes()}h</span><span><i class="lg" style="background:var(--mes-ok)"></i> fez ${metaMes()}h</span><span><i class="lg" style="background:var(--mes-nao)"></i> não fez</span></div>
    <div class="small muted center" style="margin-top:6px">No mês atual, a cor é a previsão pelo seu ritmo: ${fmtHnum(metaMes()*15)}h por semana.<br>Linha pontilhada = meta de ${metaMes()}h por mês</div>
  </div>
  `;
}
// Previsão do mês atual pelo ritmo: a meta dividida em 4 semanas (1–7, 8–14, 15–21, 22–fim; 50h = 12,5h por semana)
// 'nao' = abaixo do que as semanas já fechadas pediam · 'ok' = no ritmo · 'mais' = já passou da parte desta semana
function ritmoMes(min, hoje=new Date()){
  const dia=hoje.getDate(), dim=new Date(hoje.getFullYear(),hoje.getMonth()+1,0).getDate();
  const sem=Math.min(4,Math.ceil(dia/7)), porSem=metaMes()*60/4, ideal=porSem*sem;
  const minimo=porSem*(sem-1) + (sem===4 ? porSem*(dia-22)/(dim-21) : 0);   // na última semana cobra dia a dia, senão só avisaria quando o mês acabasse
  const st = Math.round(min/6)>Math.round(ideal/6) ? 'mais' : min>=minimo ? 'ok' : 'nao';
  return { sem, porSem, ideal, minimo, st, ate: sem===4?dim:sem*7 };
}
function ritmoMesHTML(min){
  const r=ritmoMes(min), txt={
    nao:`<b>Abaixo do ritmo:</b> assim você não fecha as ${metaMes()}h. Já era para ter <b>${fmtHnum(r.minimo)}h</b> e você tem <b>${fmtHnum(min)}h</b>.`,
    ok:`<b>No ritmo para fechar as ${metaMes()}h.</b> Até dia ${r.ate}, o ideal é chegar a <b>${fmtHnum(r.ideal)}h</b>.`,
    mais:`<b>Acima do ritmo:</b> você vai passar das ${metaMes()}h.` }[r.st];
  return `<div class="ritmo ${r.st}"><span>Semana ${r.sem} de 4 · ${txt}</span></div>`;
}
// Cor do mês pela meta: azul passou · verde cumpriu · vermelho não cumpriu. No mês atual, vale a previsão pelo ritmo.
function corMes(min,key){
  const meta=metaMes()*60, atual=currentMonthKey();
  if(key===atual) return `var(--mes-${ritmoMes(min).st})`;
  if(min>=meta) return Math.round(min/6)>metaMes()*10 ? 'var(--mes-mais)' : 'var(--mes-ok)';   // compara como aparece na tela (0,1h)
  return key<atual ? 'var(--mes-nao)' : 'var(--lav)';
}
function chartAno(){
  const {start}=serviceYearBounds();
  const meta=metaMes();
  const rows=[];
  for(let i=0;i<12;i++){
    const d=new Date(start.getFullYear(),start.getMonth()+i,1);
    const key=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;
    const {startISO,endISO}=monthBounds(d);
    const min=minutesInRange(startISO,endISO)+historicMin(key)+abonoMin(key);
    rows.push({ mi:d.getMonth(), h:minToH(min), cor:corMes(min,key) });
  }
  const maxH=Math.max(meta, ...rows.map(r=>r.h), 1);
  const W=360,H=200,padL=22,padR=8,padT=16,padB=26;
  const plotW=W-padL-padR, plotH=H-padT-padB, slot=plotW/12;
  const yGoal=padT+plotH-(meta/maxH*plotH);
  const bars=rows.map((r,i)=>{
    const cx=padL+slot*i+slot/2, bw=slot*0.62;
    const bh=r.h/maxH*plotH, y=padT+plotH-bh;
    const vlabel=r.h>0?`<text x="${cx}" y="${y-3}" text-anchor="middle" font-size="7.5" font-weight="700" class="ev-n" style="--i:${i}" fill="${r.cor}">${r.h.toFixed(1).replace('.0','').replace('.',',')}</text>`:'';
    return `<rect x="${cx-bw/2}" y="${y}" width="${bw}" height="${Math.max(0,bh)}" rx="2.5" fill="${r.cor}" class="ev-b" style="--i:${i};transform-origin:0 ${padT+plotH}px"/>${vlabel}
      <text x="${cx}" y="${H-padB+12}" text-anchor="middle" font-size="7.5" fill="var(--muted)">${MESES[r.mi]}</text>`;
  }).join('');
  return `<svg class="fxv" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
    <line class="ev-l" style="transform-origin:${padL}px 0" x1="${padL}" y1="${yGoal}" x2="${W-padR}" y2="${yGoal}" stroke="var(--gold)" stroke-width="1.3" stroke-dasharray="4 3"/>
    <text x="${W-padR}" y="${Math.max(10,yGoal-3)}" text-anchor="end" font-size="8" fill="#c9a24e">meta ${meta}h</text>
    ${bars}
  </svg>`;
}
// Previsão do ano considerando o que já foi feito + o que está programado na Agenda (de hoje até 31/ago)
function previsaoAgendaAno(a){
  const tISO=todayISO();
  const progMin=progRestante(tISO,a.endISO);
  const metaMin=metaAno()*60, totMin=a.totalMin+progMin, faltaMin=Math.max(0,metaMin-totMin);
  const pFeito=Math.min(100,a.totalMin/metaMin*100), pProg=Math.min(100-pFeito,progMin/metaMin*100);
  const ok=totMin>=metaMin;
  // meses restantes do ano de serviço (do mês atual até agosto)
  const meses=[]; const end=parseISO(a.endISO); const hoje=new Date();
  for(let d=new Date(hoje.getFullYear(),hoje.getMonth(),1); d<=end; d=new Date(d.getFullYear(),d.getMonth()+1,1)){
    const y=d.getFullYear(), m=d.getMonth(), ini=`${y}-${pad(m+1)}-01`, fim=`${y}-${pad(m+1)}-${pad(new Date(y,m+1,0).getDate())}`;
    const feito=minutesInRange(ini,fim)+historicInRange(ini,fim)+abonoInRange(ini,fim);
    const pr=progRestante(ini>tISO?ini:tISO, fim);
    meses.push({nome:MESES[m], feito, pr, tot:feito+pr});
  }
  const mm=metaMes()*60;
  const linhas=meses.map(x=>{ const pf=Math.min(100,x.feito/mm*100), pp=Math.min(100-pf,x.pr/mm*100), bate=x.tot>=mm;
    return `<div class="pv-row fxv"><span class="pv-m">${x.nome}</span>
      <div class="pv-track"><i style="width:${pf}%;background:var(--grad-gold)"></i><i style="width:${pp}%;background:var(--lav)"></i></div>
      <span class="pv-v ${bate?'ok':''}">${fmtHnum(x.tot)}h${bate?' ✓':''}</span></div>`; }).join('');
  const semProg=meses.filter(x=>x.pr===0 && x.feito<mm).map(x=>x.nome);
  return `
  <div class="section-title">📅 Previsão com a sua agenda</div>
  <div class="card">
    <div class="row between"><b>${fmtHnum(totMin)} de ${metaAno()} h</b><span class="pill">${Math.round(totMin/metaMin*100)}%</span></div>
    <div class="progress" style="margin-top:10px;display:flex"><span style="width:${pFeito}%;border-radius:20px 0 0 20px"></span><span style="width:${pProg}%;background:var(--lav);border-radius:0 20px 20px 0"></span></div>
    <div class="row small muted" style="gap:14px;margin-top:8px"><span><i class="lg" style="background:var(--gold)"></i> feito ${fmtHnum(a.totalMin)}h</span><span><i class="lg" style="background:var(--lav)"></i> programado ${fmtHnum(progMin)}h</span></div>
    <div class="banner" style="margin:12px 0 0;background:${ok?'#e6f6ee':'#fff6e3'};color:${ok?'#1d8a5f':'#a8701b'}"><span class="emo">${ok?'🎉':'🗓️'}</span>
      <div class="txt">${ok
        ? `<b>Se cumprir tudo o que programou, você bate a meta do ano!</b> Fecharia com ${fmtHnum(totMin)}h.`
        : `<b>Com o que está programado, ainda faltam ${fmtHnum(faltaMin)}h</b> para as ${metaAno()}h. Programe mais na Agenda${semProg.length?` — ${semProg.length===1?'o mês':'os meses'} de <b>${semProg.join(', ')}</b> ainda ${semProg.length===1?'está':'estão'} sem nada programado`:''}.`}</div></div>
    <div class="small muted" style="margin:14px 0 6px">Mês a mês (feito + programado, meta ${metaMes()}h):</div>
    ${linhas}
  </div>`;
}

function monthlyBreakdown(a){
  const {start}=serviceYearBounds();
  let html='';
  for(let i=0;i<12;i++){
    const d=new Date(start.getFullYear(),start.getMonth()+i,1);
    const key=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;
    const {startISO,endISO}=monthBounds(d);
    const min=minutesInRange(startISO,endISO)+historicMin(key)+abonoMin(key); const h=minToH(min);
    const pct=Math.min(100,h/metaMes()*100);
    const fut = d>new Date();
    const sickMark = isSick(key)?' 🤒':'';
    html+=`<div class="barline fxv" data-histmonth="${key}" style="cursor:pointer">
      <div class="lbl"><span>${MESES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}${sickMark} <span class="muted" style="font-weight:400">✏️</span></span>
      <span ${min>0?`style="color:${corMes(min,key)}"`:'class="muted"'}>${fut&&min===0?'—':fmtHnum(min)+'h'}</span></div>
      <div class="track"><div class="fill" style="width:${pct}%;background:${corMes(min,key)}"></div></div></div>`;
  }
  return html;
}

function bindAno(){
  document.querySelectorAll('[data-histmonth]').forEach(el=>el.onclick=()=>sheetHistoric(el.dataset.histmonth));
}
// Lançar/editar horas de um mês + doença/abono (útil para quem começa no meio do ano)
function sheetHistoric(monthKey){
  const [y,m]=monthKey.split('-').map(Number);
  const label=`${MESES_LONG[m-1]} de ${y}`;
  const d=new Date(y,m-1,1); const {startISO,endISO}=monthBounds(d);
  const logged=minutesInRange(startISO,endISO);   // só cronômetro
  const hist=historicMin(monthKey);
  const notaAtual=(S.sick && S.sick[monthKey]) || '';
  let sick=isSick(monthKey);
  let abonar=abonoMin(monthKey)>0;
  openSheet(`
    <h3>${label}</h3>
    <p class="muted small" style="margin:0 0 14px">Lance as horas já realizadas e, se ficou doente, abone o que faltou para as ${metaMes()}h.</p>
    ${logged?`<div class="card flat small" style="margin-bottom:14px">⏱️ Registrado pelo cronômetro: <b>${fmtH(logged)}</b></div>`:''}
    <div class="field"><span class="flabel">Horas já realizadas (lançamento manual)</span>
      <div class="grid2">${fieldNum('hh','Horas',Math.floor(hist/60))}${fieldNum('hm','Minutos',hist%60)}</div></div>
    <div class="divider"></div>
    <label class="row" style="gap:10px;cursor:pointer;margin-bottom:2px"><input type="checkbox" id="f-sick" style="width:auto;transform:scale(1.3)" ${sick?'checked':''}><span style="font-weight:600">🤒 Estive doente neste mês</span></label>
    <div id="sickBox"></div>
    <div class="card flat small" style="margin:14px 0">Total do mês ficará: <b id="histTotal">—</b></div>
    <button class="btn gold" id="saveHist">Salvar</button>
  `);
  const manualNow=()=>(+val('f-hh')||0)*60+(+val('f-hm')||0);
  const faltamNow=()=>Math.max(0, metaMes()*60 - (logged+manualNow()));
  const totalNow=()=>logged+manualNow()+((document.getElementById('f-sick').checked && abonar)?faltamNow():0);
  const updTotal=()=>{ const t=document.getElementById('histTotal'); if(t) t.textContent=fmtH(totalNow()); };
  const renderSick=()=>{
    const box=document.getElementById('sickBox'); if(!box) return;
    const on=document.getElementById('f-sick').checked;
    if(!on){ box.innerHTML=''; return; }
    const falta=faltamNow();
    box.innerHTML=`
      <label class="field" style="margin-top:12px"><span class="flabel">Observação para o relatório</span>
        <input id="f-sicknote" value="${esc(notaAtual||'Estive doente parte do mês')}"></label>
      ${falta>0
        ? `<div class="banner" style="background:var(--bg-2);color:var(--lav-deep)"><span class="emo">🩹</span>
             <div class="txt">Faltaram <b>${fmtH(falta)}</b> para as ${metaMes()}h. Deseja <b>abonar</b> essas horas? Elas contam como feitas e o relatório levará a observação.
               <div class="grid2" style="margin-top:10px">
                 <button type="button" class="btn ${abonar?'gold':'soft'} sm" id="btnAbSim">${abonar?'✓ Vou abonar':'Sim, abonar'}</button>
                 <button type="button" class="btn ${abonar?'soft':'ghost'} sm" id="btnAbNao">Não abonar</button>
               </div></div></div>`
        : `<div class="card flat small">Você já tem ${metaMes()}h neste mês — não há horas a abonar. A observação de doença entrará no relatório.</div>`}`;
    const bs=document.getElementById('btnAbSim'), bn=document.getElementById('btnAbNao');
    if(bs) bs.onclick=()=>{ abonar=true; renderSick(); updTotal(); };
    if(bn) bn.onclick=()=>{ abonar=false; renderSick(); updTotal(); };
  };
  document.getElementById('f-sick').onchange=()=>{ if(!document.getElementById('f-sick').checked) abonar=false; renderSick(); updTotal(); };
  ['f-hh','f-hm'].forEach(id=>{ const e=document.getElementById(id); if(e) e.oninput=()=>{ renderSick(); updTotal(); }; });
  renderSick(); updTotal();
  document.getElementById('saveHist').onclick=()=>{
    const manual=manualNow();
    S.historic=S.historic||{}; S.abono=S.abono||{}; S.sick=S.sick||{};
    if(manual>0) S.historic[monthKey]=manual; else delete S.historic[monthKey];
    if(document.getElementById('f-sick').checked){
      S.sick[monthKey]=(val('f-sicknote')||'Estive doente parte do mês').trim();
      if(abonar) S.abono[monthKey]=faltamNow(); else delete S.abono[monthKey];
    } else { delete S.sick[monthKey]; delete S.abono[monthKey]; }
    save(); closeSheet(); toast('Mês atualizado 🌸'); render();
  };
}

/* ================================================================
   TELA — ROTINA (espiritual, física e mental) + CALENDÁRIO
   ================================================================ */
// Áreas da vida usadas na Rotina e nas Metas
const AREAS = {
  espiritual:{ nome:'Espiritual',         emo:'🙏', cor:'#9b7fd4', bg:'#efe7fb' },
  fisico:    { nome:'Física',             emo:'💪', cor:'#4fb487', bg:'#e2f4ea' },
  mental:    { nome:'Mental e emocional', emo:'🧠', cor:'#5a9fd6', bg:'#e3eff9' },
};
const areaOf = k => AREAS[k] || AREAS.espiritual;
const DOWK = ['dom','seg','ter','qua','qui','sex','sab'];
const DOWK_SEG = ['seg','ter','qua','qui','sex','sab','dom'];
const EMOS_AREA = { espiritual:['⭐','📖','🙏','🕊️','📘','✍️','🎤'], fisico:['🏃','💪','🚶','🏋️','🧘','🥗','💧'], mental:['🧠','🧘','💗','🗣️','📓','🌙','🌿'] };
let rotRef = new Date();     // semana/mês exibido no calendário da rotina
let rotSel = null;           // dia selecionado na visão mensal
let rotCat = 'todas';        // filtro de área no calendário

function ensureRoutine(){
  if(!S.routine) S.routine={tasks:[],prog:{},temas:{}};
  if(!S.routine.prog) S.routine.prog={};
  if(!S.routine.temas) S.routine.temas={};
  let changed=false;
  if(!S.routine.tasks || !S.routine.tasks.length){ S.routine.tasks=ROTINA_PADRAO.map(t=>Object.assign({},t)); changed=true; }
  // sincroniza nomes/ícones/prazos das atividades padrão (mantém ids e progresso)
  ROTINA_PADRAO.forEach(def=>{ const t=S.routine.tasks.find(x=>x.id===def.id);
    if(t){ if(t.nome!==def.nome){t.nome=def.nome;changed=true;}
      if(def.prazo && t.prazo!==def.prazo && !t.dia){t.prazo=def.prazo;changed=true;} } });
  // atividades antigas viram da área espiritual
  S.routine.tasks.forEach(t=>{ if(!t.cat){ t.cat='espiritual'; changed=true; } if(t.freq==='dias' && !Array.isArray(t.dias)){ t.dias=[]; changed=true; } });
  if(changed) save();
}
function startOfWeek(d){ const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); const dow=(x.getDay()+6)%7; x.setDate(x.getDate()-dow); return x; } // segunda
function weekKeyOf(d){ return toISO(startOfWeek(d)); }
function weekDaysOf(d){ const s=startOfWeek(d); return Array.from({length:7},(_,i)=>{ const x=new Date(s); x.setDate(s.getDate()+i); return toISO(x); }); }
function rProg(id,key){ return (S.routine.prog[id+'|'+key])||0; }
function rSet(id,key,v){ if(v<=0) delete S.routine.prog[id+'|'+key]; else S.routine.prog[id+'|'+key]=v; save(); }

/* ----- regras de quando cada atividade acontece ----- */
const isDayTask = t => t.freq==='diario' || t.freq==='dias';       // marcada dia a dia
const dowKeyISO = iso => DOWK[parseISO(iso).getDay()];
function rOccurs(t,iso){                                             // a atividade aparece neste dia do calendário?
  if(t.freq==='diario') return true;
  if(t.freq==='dias') return (t.dias||[]).includes(dowKeyISO(iso));
  if(t.freq==='mensal'){ if(!t.diaMes) return false; const d=parseISO(iso), dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    return d.getDate()===Math.min(t.diaMes,dim); }                  // mensal: no dia escolhido (ou no último dia, se o mês for menor)
  return !!t.dia && t.dia===dowKeyISO(iso);                          // semanal com dia fixo
}
const isMensal = t => t.freq==='mensal';
const monthKeyISO = iso => iso.slice(0,7);
function rDone(t,iso){
  if(isDayTask(t)) return rProg(t.id,iso)>=1;
  if(isMensal(t)) return rProg(t.id,monthKeyISO(iso))>=1;
  return rProg(t.id,weekKeyOf(parseISO(iso)))>=(t.partes||1);
}
function rToggle(t,iso){
  if(isDayTask(t)){ rSet(t.id,iso, rProg(t.id,iso)>=1?0:1); return; }
  if(isMensal(t)){ const mk=monthKeyISO(iso); rSet(t.id,mk, rProg(t.id,mk)>=1?0:1); return; }
  const wk=weekKeyOf(parseISO(iso)), parts=t.partes||1, d=rProg(t.id,wk);
  rSet(t.id,wk, d>=parts?0:d+1);                                     // semanal em partes: avança 1 parte por toque
}
function freqLabel(t){
  if(t.freq==='diario') return 'Diária';
  if(t.freq==='dias') return (t.dias||[]).length ? DOWK_SEG.filter(d=>t.dias.includes(d)).map(d=>DOW_full(d).slice(0,3)).join(', ') : 'Escolha os dias';
  if(isMensal(t)) return 'Mensal'+(t.diaMes?' · todo dia '+t.diaMes:'');
  return 'Semanal'+((t.partes||1)>1?' · '+t.partes+' partes':'');
}
// dias (ISO) do mês em que a atividade estava programada, até hoje
function monthSchedDays(t,ref){ const y=ref.getFullYear(),m=ref.getMonth(); const tt=new Date();
  const last=(tt.getFullYear()===y&&tt.getMonth()===m)?tt.getDate():new Date(y,m+1,0).getDate(); const arr=[];
  for(let d=1;d<=last;d++){ const iso=`${y}-${pad(m+1)}-${pad(d)}`; if(rOccurs(t,iso)) arr.push(iso); } return arr; }
function monthWeeks(ref){ const y=ref.getFullYear(),m=ref.getMonth(); const first=new Date(y,m,1),last=new Date(y,m+1,0); const t=new Date(); const cap=(t.getFullYear()===y&&t.getMonth()===m)?t:last; const seen={}, arr=[]; for(let d=new Date(first); d<=cap; d.setDate(d.getDate()+1)){ const k=weekKeyOf(d); if(!seen[k]){seen[k]=1;arr.push(k);} } return arr; }
function weekRatio(t,days,wk){
  if(isDayTask(t)){ const sd=days.filter(d=>rOccurs(t,d)); return { r: sd.length? sd.filter(d=>rProg(t.id,d)>=1).length/sd.length : 0, lbl:`${sd.filter(d=>rProg(t.id,d)>=1).length}/${sd.length} dias` }; }
  const parts=t.partes||1, dn=Math.min(rProg(t.id,wk),parts); return { r:dn/parts, lbl:`${dn}/${parts}` };
}
function monthRatio(t,ref){
  if(isMensal(t)){ const ok=rProg(t.id,toISO(ref).slice(0,7))>=1; return { r: ok?1:0, lbl: ok?'feito':'0/1' }; }
  if(isDayTask(t)){ const sd=monthSchedDays(t,ref), dc=sd.filter(d=>rProg(t.id,d)>=1).length; return { r: sd.length?dc/sd.length:0, lbl:`${dc}/${sd.length} dias` }; }
  const weeks=monthWeeks(ref), dn=weeks.filter(w=>rProg(t.id,w)>=(t.partes||1)).length; return { r: weeks.length?dn/weeks.length:0, lbl:`${dn}/${weeks.length} sem.` };
}
/* ----- Hábitos: 7 vezes seguidas = faz parte da rotina; mais de 2 falhas seguidas = perde ----- */
const HAB_META=7, HAB_TOLERA=2;
function habitStatus(t){
  if(isMensal(t)) return null;                       // mensal: não entra na contagem de hábito
  const pref=t.id+'|', keys=Object.keys(S.routine.prog).filter(k=>k.startsWith(pref)).map(k=>k.slice(pref.length)).sort();
  const un = isDayTask(t) ? 'dia' : 'semana', uns = isDayTask(t) ? 'dias' : 'semanas';
  if(!keys.length) return { st:'novo', run:0, miss:0, un, uns };
  const hoje=new Date(), tISO=todayISO();
  let lim=new Date(hoje); lim.setDate(lim.getDate()-180);
  let ini=parseISO(keys[0]); if(ini<lim) ini=lim;
  const occ=[];                                       // ocorrências programadas: {done, atual}
  if(isDayTask(t)){
    for(let d=new Date(ini); toISO(d)<=tISO; d.setDate(d.getDate()+1)){ const iso=toISO(d); if(!rOccurs(t,iso)) continue;
      occ.push({ done:rProg(t.id,iso)>=1, atual: iso===tISO }); }
  } else {
    const wkHoje=weekKeyOf(hoje);
    for(let d=startOfWeek(ini); toISO(d)<=wkHoje; d.setDate(d.getDate()+7)){ const wk=toISO(d);
      occ.push({ done:rProg(t.id,wk)>=(t.partes||1), atual: wk===wkHoje }); }
  }
  if(occ.length && occ[occ.length-1].atual && !occ[occ.length-1].done) occ.pop();   // hoje / esta semana ainda dá tempo
  let habit=false, run=0, miss=0, perdeu=false, best=0;
  occ.forEach(o=>{
    if(o.done){ run++; miss=0; if(run>best) best=run; if(run>=HAB_META){ habit=true; perdeu=false; } }
    else { miss++; run=0; if(habit && miss>HAB_TOLERA){ habit=false; perdeu=true; } }
  });
  const st = habit ? (miss>0 ? 'risco' : 'habito') : (perdeu ? 'perdeu' : 'formando');
  return { st, run, miss, un, uns, best };
}
function habitBadge(t){
  const h=habitStatus(t); if(!h) return '';
  const dots=(n)=>`<span class="hab-dots">${Array.from({length:HAB_META},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
  const plural=(n)=> n===1? h.un : h.uns;
  if(h.st==='habito') return `<div class="hab ok">✅ <b>Já faz parte da sua rotina</b> · ${h.run} ${plural(h.run)} seguid${h.un==='dia'?'os':'as'}</div>`;
  if(h.st==='risco')  return `<div class="hab risk">⚠️ <b>Em risco:</b> ${h.miss} ${plural(h.miss)} sem fazer — mais ${HAB_TOLERA-h.miss+1>1?HAB_TOLERA-h.miss+1+' '+h.uns:'1 '+h.un} e você perde o hábito</div>`;
  if(h.st==='perdeu') return `<div class="hab lost">🔄 <b>Estabilize de novo</b> ${dots(h.run)} ${h.run}/${HAB_META}</div>`;
  if(h.st==='novo')   return `<div class="hab new">🌱 <b>Criando hábito</b> ${dots(0)} 0/${HAB_META}</div>`;
  return `<div class="hab new">🌱 <b>Criando hábito</b> ${dots(h.run)} ${h.run}/${HAB_META}</div>`;
}
function habitResumo(){
  const hs=S.routine.tasks.map(t=>({t,h:habitStatus(t)})).filter(x=>x.h);
  if(!hs.length) return '';
  const c=k=>hs.filter(x=>x.h.st===k).length;
  const fixos=c('habito'), risco=c('risco'), form=c('formando')+c('novo'), perd=c('perdeu');
  return `<div class="card hab-sum">
    <div class="small muted" style="margin-bottom:8px">Seus hábitos (7 vezes seguidas = faz parte da rotina)</div>
    <div class="hab-grid">
      <div><b style="color:#1d8a5f">${fixos+risco}</b><span>na rotina</span></div>
      <div><b style="color:var(--lav-deep)">${form}</b><span>se formando</span></div>
      <div><b style="color:#c47f17">${risco}</b><span>em risco</span></div>
      <div><b style="color:var(--rose-deep)">${perd}</b><span>p/ estabilizar</span></div>
    </div>
    ${habListas(hs)}</div>`;
}
// nomes: o que já faz parte da rotina × o que ainda precisa melhorar
function habListas(hs,bolinhas){      // bolinhas: mostra as 7 seguidas acendendo (na meta)
  const nome=x=>`${x.t.emo} ${esc(x.t.nome)}`;
  const ok=hs.filter(x=>x.h.st==='habito'), risco=hs.filter(x=>x.h.st==='risco');
  const melhorar=hs.filter(x=>!['habito','risco'].includes(x.h.st)).sort((a,b)=>b.h.run-a.h.run);
  const pts=x=>bolinhas?`<div class="hab-dots fxv">${Array.from({length:HAB_META},(_,i)=>`<i class="${i<x.h.run?'on':''}" style="--i:${i}"></i>`).join('')}</div>`:'';
  const li=(x,extra,p)=>`<li><span>${nome(x)}</span><em>${extra}</em>${p||''}</li>`;
  return `<div class="hab-lists">
    <div class="hab-col ok"><div class="hab-h">✅ Já faz parte da sua rotina</div>
      ${ok.length||risco.length? `<ul>${ok.map(x=>li(x,`${x.h.run} ${x.h.run===1?x.h.un:x.h.uns}`)).join('')}${risco.map(x=>li(x,'⚠️ em risco')).join('')}</ul>`
        : `<div class="small muted">Nenhuma ainda — a primeira a chegar em 7 seguidas aparece aqui. 🌱</div>`}</div>
    <div class="hab-col imp"><div class="hab-h">💪 Ainda precisa melhorar</div>
      ${melhorar.length? `<ul>${melhorar.map(x=>li(x, x.h.st==='perdeu'?`recomeçar · ${x.h.run}/${HAB_META}`:`${x.h.run}/${HAB_META}`, pts(x))).join('')}</ul>`
        : `<div class="small muted">Tudo já faz parte da sua rotina! 🎉</div>`}</div>
  </div>`;
}

function rBar(t,ratio,label){ const pct=Math.round(Math.min(1,ratio)*100);
  return `<div class="barline"><div class="lbl"><span>${t.emo} ${esc(t.nome)}</span><span class="muted">${label} · ${pct}%</span></div>
    <div class="track"><div class="fill" style="width:${pct}%;background:${t.cor}"></div></div></div>`; }
function areaTag(k){ const a=areaOf(k); return `<span class="tag" style="background:${a.bg};color:${a.cor}">${a.emo} ${a.nome}</span>`; }

function viewRotina(){
  ensureRoutine();
  const modo=S.settings.rotView||'lista';
  const seg=`<div class="seg">${[['lista','📋 Lista'],['semana','🗓️ Semana'],['mes','📆 Mês']].map(([k,l])=>`<button data-rview="${k}" class="${modo===k?'on':''}">${l}</button>`).join('')}</div>`;
  const body = modo==='semana' ? rotinaSemana() : modo==='mes' ? rotinaMes() : rotinaLista();
  return seg + body;
}

/* ----- visão LISTA (formato tradicional) ----- */
function rotinaLista(){
  const ref=new Date(), wk=weekKeyOf(ref), days=weekDaysOf(ref);
  const tasks=S.routine.tasks, dl=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const ini=parseISO(days[0]), fim=parseISO(days[6]);
  const card=t=>{
    const edit=`<button class="btn soft sm" data-redit="${t.id}" style="width:auto;padding:8px 10px" title="Editar">✏️</button>`;
    const av=`<div class="avatar" style="width:38px;height:38px;font-size:17px;background:${t.cor}">${t.emo}</div>`;
    const hora=t.hora?` · 🕒 ${t.hora}`:'';
    if(isDayTask(t)){
      const strip=days.map((day,i)=>{ const occ=rOccurs(t,day), on=rProg(t.id,day)>=1, tod=day===todayISO();
        return `<button class="rdot ${on?'on':''} ${tod?'today':''} ${occ?'':'off'}" data-rtoggle="${t.id}|${day}" ${occ?'':'disabled'}>${dl[i][0]}</button>`; }).join('');
      const w=weekRatio(t,days,wk);
      return `<div class="card">
        <div class="row between"><div class="row" style="gap:10px">${av}<div><b>${esc(t.nome)}</b><div class="small muted">${freqLabel(t)}${hora} · ${w.lbl} nesta semana</div></div></div>${edit}</div>
        <div class="rstrip" style="margin-top:12px">${strip}</div>${habitBadge(t)}</div>`;
    }
    if(isMensal(t)){ const mk=toISO(ref).slice(0,7), ok=rProg(t.id,mk)>=1;
      return `<div class="card">
      <div class="row between"><div class="row" style="gap:10px">${av}<div><b>${esc(t.nome)}</b><div class="small muted">${freqLabel(t)}${hora}</div></div></div>${edit}</div>
      <button class="btn ${ok?'gold':'soft'} sm" data-rcal="${t.id}|${toISO(ref)}" style="width:100%;margin-top:12px">${ok?'✓ Concluído este mês':'Marcar como concluído este mês'}</button></div>`; }
    const parts=t.partes||1, done=rProg(t.id,wk);
    const sched = t.dia ? ` · 📅 ${DOW_full(t.dia)}${t.hora?' '+t.hora:''}` : (t.prazo?` · ⏰ ${t.prazo}`:'');
    const ctl = parts>1
      ? `<div class="row" style="gap:8px">${Array.from({length:parts},(_,i)=>`<button class="btn ${done>i?'gold':'soft'} sm" data-rpart="${t.id}|${wk}|${i+1}" style="flex:1">Parte ${i+1} ${done>i?'✓':''}</button>`).join('')}</div>`
      : `<button class="btn ${done>=1?'gold':'soft'} sm" data-rpart="${t.id}|${wk}|1" style="width:100%">${done>=1?'✓ Concluído esta semana':'Marcar como concluído'}</button>`;
    return `<div class="card">
      <div class="row between"><div class="row" style="gap:10px">${av}<div><b>${esc(t.nome)}</b><div class="small muted">${freqLabel(t)}${sched}</div></div></div>${edit}</div>
      <div style="margin-top:12px">${ctl}</div>${habitBadge(t)}</div>`;
  };
  const grupos=Object.keys(AREAS).map(k=>{ const ts=tasks.filter(t=>(t.cat||'espiritual')===k); if(!ts.length) return '';
    return `<div class="section-title">${AREAS[k].emo} ${AREAS[k].nome}</div>${ts.map(card).join('')}`; }).join('');

  const tW=tasks.filter(t=>!isMensal(t));   // mensais contam só no progresso do mês
  const barsW=tW.map(t=>{ const w=weekRatio(t,days,wk); return rBar(t,w.r,w.lbl); }).join('');
  const barsM=tasks.map(t=>{ const m=monthRatio(t,ref); return rBar(t,m.r,m.lbl); }).join('');
  const wR=tW.map(t=>weekRatio(t,days,wk).r), mR=tasks.map(t=>monthRatio(t,ref).r);
  const wOverall=Math.round((wR.reduce((a,b)=>a+b,0)/(wR.length||1))*100);
  const mOverall=Math.round((mR.reduce((a,b)=>a+b,0)/(mR.length||1))*100);

  const mk=currentMonthKey(), temas=S.routine.temas[mk]||[];
  const temasCard=`<div class="card">
    <div class="small muted" style="margin-bottom:10px">Liste os temas que quer estudar este mês (estudo pessoal é 1x por semana — cerca de 4 temas).</div>
    ${temas.length? temas.map((t,i)=>`<div class="list-item"><button class="rcheck ${t.feito?'on':''}" data-tema="${i}">${t.feito?'✓':''}</button><div style="flex:1" class="${t.feito?'muted':''}">${esc(t.nome)}</div><button class="btn soft sm" data-temadel="${i}" style="width:auto;padding:6px 10px">✕</button></div>`).join('')
      : `<div class="muted small" style="padding:4px 2px">Nenhum tema ainda.</div>`}
    <div class="row" style="gap:8px;margin-top:12px"><input id="f-tema" placeholder="Ex.: Livro de Daniel"><button class="btn gold sm" id="addTema" style="width:auto">Adicionar</button></div>
  </div>`;

  return `
  <div class="card center" style="background:var(--grad);color:#fff">
    <div class="small" style="opacity:.9">Semana de ${pad(ini.getDate())}/${pad(ini.getMonth()+1)} a ${pad(fim.getDate())}/${pad(fim.getMonth()+1)}</div>
    <div class="big-num" style="color:#fff;margin-top:4px">${wOverall}%</div>
    <div class="small" style="opacity:.9">da rotina cumprida nesta semana</div>
  </div>
  ${habitResumo()}
  ${grupos}
  <button class="btn ghost" id="addTask" style="margin:14px 0 6px">＋ Adicionar atividade</button>
  <div class="section-title">Progresso da semana</div>
  <div class="card">${barsW||'<div class="muted small">Sem atividades.</div>'}</div>
  <div class="section-title">Progresso do mês <span class="muted small" style="font-weight:500;margin-left:auto">${mOverall}%</span></div>
  <div class="card">${barsM||''}
    <div class="small muted" style="margin-top:8px">${mOverall>=80?'Você está mantendo bem a rotina este mês! 🌟':'Acompanhe aqui se precisa ajustar os dias para conseguir cumprir tudo até o fim do mês.'}</div>
  </div>
  <div class="section-title">📚 Temas de estudo — ${MESES_LONG[ref.getMonth()]}</div>
  ${temasCard}
  `;
}

/* ----- itens do calendário ----- */
const rFiltered = () => S.routine.tasks.filter(t=>rotCat==='todas' || (t.cat||'espiritual')===rotCat);
function rEventsOn(iso){            // atividades daquele dia, ordenadas (sem horário primeiro, depois por hora)
  return rFiltered().filter(t=>rOccurs(t,iso)).sort((a,b)=>(a.hora||'').localeCompare(b.hora||''));
}
function rEventRow(t,iso){
  const done=rDone(t,iso), a=areaOf(t.cat);
  let extra='';
  if(!isDayTask(t) && (t.partes||1)>1){ const d=Math.min(rProg(t.id,weekKeyOf(parseISO(iso))),t.partes); extra=` · ${d}/${t.partes} partes`; }
  return `<div class="rev ${done?'done':''}" style="border-left-color:${t.cor}" data-rcal="${t.id}|${iso}">
    <span class="rev-emo">${t.emo}</span>
    <div class="rev-txt"><b>${esc(t.nome)}</b><span>${t.hora?'🕒 '+t.hora:'Dia todo'} · ${a.emo} ${a.nome}${extra}</span></div>
    <span class="rcheck ${done?'on':''}">${done?'✓':''}</span></div>`;
}
function rFilterChips(){
  const opts=[['todas','Todas','🌈']].concat(Object.keys(AREAS).map(k=>[k,AREAS[k].nome.split(' ')[0],AREAS[k].emo]));
  return `<div class="rfilter">${opts.map(([k,l,e])=>`<button data-rcat="${k}" class="${rotCat===k?'on':''}">${e} ${l}</button>`).join('')}</div>`;
}
function rLooseWeekly(days){        // semanais sem dia fixo: aparecem como "para esta semana"
  const loose=rFiltered().filter(t=>t.freq==='semanal' && !t.dia); if(!loose.length) return '';
  return `<div class="card" style="padding:14px">
    <div class="small muted" style="margin-bottom:8px">📌 Para esta semana (sem dia fixo — toque em ✏️ na Lista para definir um dia)</div>
    ${loose.map(t=>rEventRow(t,days[0])).join('')}</div>`;
}
function rLooseMonthly(iso){        // mensais sem dia fixo: aparecem como "para este mês"
  const loose=rFiltered().filter(t=>isMensal(t) && !t.diaMes); if(!loose.length) return '';
  const d=parseISO(iso);
  return `<div class="card" style="padding:14px">
    <div class="small muted" style="margin-bottom:8px">🗓️ Para ${MESES_LONG[d.getMonth()]} (1x no mês, sem dia fixo)</div>
    ${loose.map(t=>rEventRow(t,iso)).join('')}</div>`;
}

/* ----- visão SEMANA ----- */
function rotinaSemana(){
  const days=weekDaysOf(rotRef), ini=parseISO(days[0]), fim=parseISO(days[6]), tISO=todayISO(), dl=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const isThis=days.includes(tISO);
  const blocks=days.map((iso,i)=>{ const ev=rEventsOn(iso), d=parseISO(iso);
    const feitos=ev.filter(t=>rDone(t,iso)).length;
    return `<div class="rday ${iso===tISO?'today':''}">
      <div class="rday-h"><div class="rday-n"><span>${dl[i]}</span><b>${d.getDate()}</b></div>
        <div class="small muted" style="margin-left:auto">${ev.length?`${feitos}/${ev.length} feitas`:'livre'}</div></div>
      ${ev.length? ev.map(t=>rEventRow(t,iso)).join('') : `<div class="small muted" style="padding:2px 0 4px 52px">Nada programado 🌤️</div>`}
    </div>`; }).join('');
  return `
  <div class="card" style="padding:14px">
    <div class="cal-head" style="margin-bottom:6px">
      <button class="btn soft sm" data-rnav="-1">‹</button>
      <div class="center"><b>${pad(ini.getDate())} ${MESES[ini.getMonth()]} – ${pad(fim.getDate())} ${MESES[fim.getMonth()]}</b>
        <div class="small muted">${isThis?'Esta semana':fim.getFullYear()}</div></div>
      <button class="btn soft sm" data-rnav="1">›</button>
    </div>
    ${isThis?'':`<button class="btn soft sm" data-rhoje="1" style="width:100%;margin-bottom:4px">Voltar para hoje</button>`}
    ${rFilterChips()}
  </div>
  ${rLooseWeekly(days)}
  ${rLooseMonthly(isThis?tISO:days[0])}
  <div class="card" style="padding:8px 14px">${blocks}</div>
  <div class="small muted center" style="margin:6px 8px 0">Toque numa atividade para marcar como feita ✓</div>`;
}

/* ----- visão MÊS ----- */
// Primeira marcação (de uma atividade, ou da rotina toda sem id). Dias anteriores ao começo não contam como "não feito".
function rPrimeiraMarca(id){
  return Object.keys(S.routine.prog).filter(k=>!id || k.startsWith(id+'|')).map(k=>k.slice(k.lastIndexOf('|')+1)).sort()[0] || '';
}
function rInicio(t){ const m=rPrimeiraMarca(t.id); return (t.desde && (!m || t.desde<m)) ? t.desde : (m || rPrimeiraMarca()); }
// 'all' fez tudo · 'part' fez uma parte · 'miss' o dia passou e não fez nada · '' livre ou ainda por vir
function rDiaStatus(ev,iso,inicio){
  if(!ev.length) return '';
  const feitos=ev.filter(t=>rDone(t,iso)).length;
  if(feitos===ev.length) return 'all';
  if(feitos || ev.some(t=>!isDayTask(t) && !isMensal(t) && rProg(t.id,weekKeyOf(parseISO(iso)))>0)) return 'part';
  return iso<todayISO() && ev.some(t=>inicio[t.id] && inicio[t.id]<=iso) ? 'miss' : '';
}
function rotinaMes(){
  const inicio={}; S.routine.tasks.forEach(t=>{ inicio[t.id]=rInicio(t); });
  const y=rotRef.getFullYear(), m=rotRef.getMonth(), tISO=todayISO();
  const first=new Date(y,m,1), lead=(first.getDay()+6)%7, dim=new Date(y,m+1,0).getDate();
  if(!rotSel || rotSel.slice(0,7)!==`${y}-${pad(m+1)}`) rotSel = tISO.slice(0,7)===`${y}-${pad(m+1)}` ? tISO : `${y}-${pad(m+1)}-01`;
  const cells=[]; for(let i=0;i<lead;i++) cells.push(`<div class="cal-cell other"></div>`);
  for(let d=1; d<=dim; d++){
    const iso=`${y}-${pad(m+1)}-${pad(d)}`, ev=rEventsOn(iso), st=rDiaStatus(ev,iso,inicio);
    const dots=ev.slice(0,4).map(t=>`<i style="background:${t.cor};${rDone(t,iso)?'':'opacity:.35'}"></i>`).join('');
    cells.push(`<div class="cal-cell rc ${ev.length?'has':''} ${iso===tISO?'today':''} ${iso===rotSel?'sel':''} ${st}" style="--i:${d}" data-rsel="${iso}">
      <span>${d}</span><div class="cal-dots">${dots}</div>${ev.length>4?`<small>+${ev.length-4}</small>`:''}</div>`);
  }
  const sel=parseISO(rotSel), evS=rEventsOn(rotSel);
  const selTitle = rotSel===tISO ? 'Hoje' : `${DOW[sel.getDay()]}, ${sel.getDate()} de ${MESES_LONG[sel.getMonth()]}`;
  // aproveitamento do mês (dias programados até hoje)
  let tot=0, ok=0; for(let d=1; d<=dim; d++){ const iso=`${y}-${pad(m+1)}-${pad(d)}`; if(iso>tISO) break; rEventsOn(iso).forEach(t=>{ tot++; if(rDone(t,iso)) ok++; }); }
  const pctM = tot? Math.round(ok/tot*100) : 0;
  return `
  <div class="card" style="padding:14px">
    <div class="cal-head">
      <button class="btn soft sm" data-rnav="-1">‹</button>
      <div class="center"><b>${MESES_LONG[m]} ${y}</b><div class="small muted">${tot?`${pctM}% cumprido até hoje`:'—'}</div></div>
      <button class="btn soft sm" data-rnav="1">›</button>
    </div>
    ${rFilterChips()}
    <div class="cal-grid fxv" style="margin-top:10px">${['S','T','Q','Q','S','S','D'].map(x=>`<div class="cal-dow">${x}</div>`).join('')}${cells.join('')}</div>
    <div class="row small muted" style="gap:14px;margin-top:10px;justify-content:center"><span><i class="lg all"></i> tudo feito</span><span><i class="lg part"></i> em parte</span><span><i class="lg miss"></i> não feito</span></div>
  </div>
  <div class="section-title">${selTitle}</div>
  <div class="card" style="padding:12px 14px">${evS.length? evS.map(t=>rEventRow(t,rotSel)).join('') : `<div class="muted small center" style="padding:8px">Nada programado neste dia 🌤️</div>`}</div>
  ${rLooseMonthly(rotSel)}
  ${rLooseWeekly(weekDaysOf(sel))}`;
}

function bindRotina(){
  document.querySelectorAll('[data-rview]').forEach(b=>b.onclick=()=>{ S.settings.rotView=b.dataset.rview; rotRef=new Date(); rotSel=null; save(); _reFx=true; render(); });
  document.querySelectorAll('[data-rcat]').forEach(b=>b.onclick=()=>{ rotCat=b.dataset.rcat; render(); });
  document.querySelectorAll('[data-rnav]').forEach(b=>b.onclick=()=>{ const n=+b.dataset.rnav;
    if((S.settings.rotView||'lista')==='mes') rotRef=new Date(rotRef.getFullYear(),rotRef.getMonth()+n,1);
    else { const x=new Date(rotRef); x.setDate(x.getDate()+7*n); rotRef=x; }
    rotSel=null; _reFx=true; render(); });
  document.querySelectorAll('[data-rhoje]').forEach(b=>b.onclick=()=>{ rotRef=new Date(); render(); });
  document.querySelectorAll('[data-rsel]').forEach(b=>b.onclick=()=>{ rotSel=b.dataset.rsel; render(); });
  document.querySelectorAll('[data-rcal]').forEach(b=>b.onclick=()=>{ const [id,iso]=b.dataset.rcal.split('|'); const t=S.routine.tasks.find(x=>x.id===id); if(!t) return;
    const was=rDone(t,iso); rToggle(t,iso); if(!was && rDone(t,iso)){ toast('Muito bem! ✓'); _pop='[data-rcal="'+b.dataset.rcal+'"]'; } render(); });
  document.querySelectorAll('[data-rtoggle]').forEach(b=>b.onclick=()=>{ const [id,day]=b.dataset.rtoggle.split('|'); const on=rProg(id,day)<1; rSet(id,day, on?1:0); if(on) _pop='[data-rtoggle="'+b.dataset.rtoggle+'"]'; render(); });
  document.querySelectorAll('[data-rpart]').forEach(b=>b.onclick=()=>{ const [id,w,n]=b.dataset.rpart.split('|'); const tg=+n; const up=rProg(id,w)<tg; rSet(id,w, up?tg:tg-1); if(up) _pop='[data-rpart="'+b.dataset.rpart+'"]'; render(); });
  document.querySelectorAll('[data-tema]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.tema, mk=currentMonthKey(); S.routine.temas[mk][i].feito=!S.routine.temas[mk][i].feito; save(); render(); });
  document.querySelectorAll('[data-temadel]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.temadel, mk=currentMonthKey(); S.routine.temas[mk].splice(i,1); save(); render(); });
  document.querySelectorAll('[data-redit]').forEach(b=>b.onclick=()=>sheetRoutineTask(b.dataset.redit));
  const at=document.getElementById('addTema'); if(at) at.onclick=()=>{ const v=val('f-tema').trim(); if(!v)return; const mk=currentMonthKey(); (S.routine.temas[mk]=S.routine.temas[mk]||[]).push({nome:v,feito:false}); save(); render(); };
  const ad=document.getElementById('addTask'); if(ad) ad.onclick=()=>sheetRoutineTask(null);
}

/* ----- criar / editar atividade ----- */
function sheetRoutineTask(id){
  const t = id ? S.routine.tasks.find(x=>x.id===id) : null;
  if(id && !t) return;
  const isPadrao = t && ROTINA_PADRAO.some(d=>d.id===t.id);
  let cat=(t&&t.cat)||'espiritual', freq=(t&&t.freq)||'diario', dias=t&&t.dias?t.dias.slice():[], emo=(t&&t.emo)||EMOS_AREA[cat][0];
  openSheet(`<h3>${t?'Editar atividade':'Nova atividade'}</h3>
    ${isPadrao?`<p class="muted small" style="margin:0 0 12px"><b>${esc(t.nome)}</b></p>`:fieldText('rnome','Nome da atividade',t?t.nome:'')}
    <div class="field"><span class="flabel">Área</span><div class="grid3" id="rcat">
      ${Object.keys(AREAS).map(k=>`<button type="button" class="chip" data-c="${k}"><span class="emo">${AREAS[k].emo}</span>${AREAS[k].nome.split(' ')[0]}</button>`).join('')}</div></div>
    <div class="field" id="remoWrap"></div>
    <div class="field"><span class="flabel">Frequência</span><div class="grid2" id="rfreq">
      <button type="button" class="chip" data-f="diario"><span class="emo">🔁</span>Todo dia</button>
      <button type="button" class="chip" data-f="dias"><span class="emo">📌</span>Dias certos</button>
      <button type="button" class="chip" data-f="semanal"><span class="emo">🗓️</span>1x por semana</button>
      <button type="button" class="chip" data-f="mensal"><span class="emo">📆</span>1x por mês</button></div></div>
    <div id="rmesWrap"><label class="field"><span class="flabel">Dia do mês (opcional, 1 a 31)</span>
      <input id="f-diames" type="number" inputmode="numeric" min="1" max="31" placeholder="Ex.: 15 — deixe vazio se não tiver dia fixo" value="${t&&t.diaMes||''}"></label></div>
    <div class="field" id="rdiasWrap"><span class="flabel">Quais dias?</span><div class="rstrip" id="rdias">
      ${DOWK_SEG.map(d=>`<button type="button" class="rdot" data-d="${d}">${DOW_full(d).slice(0,3)}</button>`).join('')}</div></div>
    <div id="rsemWrap">
      <label class="field"><span class="flabel">Dia fixo (opcional)</span>
        <select id="f-dia"><option value="">— sem dia fixo —</option>
        ${DOWK_SEG.map(d=>`<option value="${d}" ${t&&t.dia===d?'selected':''}>${DOW_full(d)}</option>`).join('')}</select></label>
      ${fieldNum('rpartes','Partes (para dividir uma preparação maior)',(t&&t.partes)||1)}
    </div>
    ${fieldText('hora','Horário (opcional — aparece no calendário)',t&&t.hora||'','time')}
    <button class="btn gold" id="saveTask">${t?'Salvar':'Adicionar à rotina'}</button>
    ${t?`<button class="btn soft" id="delTask" style="margin-top:10px">🗑️ Remover da rotina</button>`:''}`);
  const paint=()=>{
    document.querySelectorAll('#rcat .chip').forEach(b=>{ const on=b.dataset.c===cat; b.classList.toggle('active',on); b.style.background=on?AREAS[b.dataset.c].cor:''; });
    document.querySelectorAll('#rfreq .chip').forEach(b=>{ const on=b.dataset.f===freq; b.classList.toggle('active',on); b.style.background=on?'var(--lav-deep)':''; });
    document.querySelectorAll('#rdias .rdot').forEach(b=>b.classList.toggle('on',dias.includes(b.dataset.d)));
    document.getElementById('rdiasWrap').style.display=freq==='dias'?'block':'none';
    document.getElementById('rsemWrap').style.display=freq==='semanal'?'block':'none';
    document.getElementById('rmesWrap').style.display=freq==='mensal'?'block':'none';
    const opts=[...new Set([emo].concat(EMOS_AREA[cat]))];
    document.getElementById('remoWrap').innerHTML=`<span class="flabel">Ícone</span><div class="remo">${opts.map(e=>`<button type="button" data-e="${e}" class="${e===emo?'on':''}">${e}</button>`).join('')}</div>`;
    document.querySelectorAll('#remoWrap [data-e]').forEach(b=>b.onclick=()=>{ emo=b.dataset.e; paint(); });
  };
  document.querySelectorAll('#rcat .chip').forEach(b=>b.onclick=()=>{ if(!t || !isPadrao) { if(EMOS_AREA[cat].includes(emo)) emo=EMOS_AREA[b.dataset.c][0]; } cat=b.dataset.c; paint(); });
  document.querySelectorAll('#rfreq .chip').forEach(b=>b.onclick=()=>{ freq=b.dataset.f; paint(); });
  document.querySelectorAll('#rdias .rdot').forEach(b=>b.onclick=()=>{ const d=b.dataset.d; dias=dias.includes(d)?dias.filter(x=>x!==d):dias.concat(d); paint(); });
  paint();
  document.getElementById('saveTask').onclick=()=>{
    const nome=isPadrao?t.nome:val('rnome').trim(); if(!nome){ toast('Informe o nome 🙂'); return; }
    if(freq==='dias' && !dias.length){ toast('Escolha pelo menos um dia 🙂'); return; }
    const obj = t || { id:uid(), cor:AREAS[cat].cor };
    obj.nome=nome; obj.cat=cat; obj.freq=freq; obj.emo=emo; obj.hora=val('hora')||'';
    if(!t || !isPadrao) obj.cor=AREAS[cat].cor;
    if(freq==='dias') obj.dias=DOWK_SEG.filter(d=>dias.includes(d)); else delete obj.dias;
    if(freq==='semanal'){ obj.partes=Math.max(1,+val('rpartes')||1); obj.dia=val('dia')||''; if(obj.dia) delete obj.prazo; if(!obj.dia) delete obj.dia; }
    else { obj.partes=1; delete obj.dia; delete obj.prazo; }
    const dm=Math.round(+val('diames')||0);
    if(freq==='mensal' && dm>=1 && dm<=31) obj.diaMes=dm; else delete obj.diaMes;
    if(!obj.hora) delete obj.hora;
    if(!t){ obj.desde=todayISO(); S.routine.tasks.push(obj); }
    save(); closeSheet(); toast(t?'Atividade atualizada 🌸':'Atividade adicionada 🌱'); render();
  };
  const del=document.getElementById('delTask'); if(del) del.onclick=()=>{ closeSheet();
    confirmSheet(`Remover "${t.nome}" da rotina?`,'Remover',()=>{ S.routine.tasks=S.routine.tasks.filter(x=>x.id!==t.id); save(); render(); }); };
}

/* ================================================================
   TELA — METAS DO ANO (lembretes, não são marcadas)
   ================================================================ */
let metasAno = null;
const METAS_2027 = [
  { area:'mental',     emo:'🗣️', titulo:'Saber me posicionar e falar o que eu sinto' },
  { area:'mental',     emo:'🌱', titulo:'Desenvolver como ser humano' },
  { area:'mental',     emo:'💗', titulo:'Fazer terapia' },
  { area:'mental',     emo:'⏰', titulo:'Ter uma rotina inabalável', link:'rotina' },
  { area:'espiritual', emo:'🕊️', titulo:'Conquistar a pureza e uma consciência limpa' },
  { area:'espiritual', emo:'🍇', titulo:'Estudar as qualidades do fruto do espírito', tags:['Amor','Paciência','Tolerância','Empatia'] },
  { area:'espiritual', emo:'⏱️', titulo:'Cumprir minhas horas de pioneiro no ano de serviço', link:'horas' },
  { area:'fisico',     emo:'🏃', titulo:'Ter a rotina de exercício físico', nota:'Academia ou caminhada' },
];
function ensureGoals(){
  if(!S.goals || !Array.isArray(S.goals.items)) S.goals={ items:[], seeded:false };
  if(!S.goals.seeded){ S.goals.items=METAS_2027.map(g=>Object.assign({ id:uid(), ano:2027 }, g)); S.goals.seeded=true; S.goals.rotLink=true; save(); }
  if(!S.goals.rotLink){                              // uma vez só: "fé inquestionável" dá lugar a "rotina inabalável", ligada à Rotina
    const eh=(g,t)=>(g.titulo||'').trim().toLowerCase()===t;
    S.goals.items.filter(g=>eh(g,'ter uma fé inquestionável')).forEach(f=>{
      const r=S.goals.items.find(g=>g.ano===f.ano && eh(g,'ter uma rotina inabalável'));
      if(r){ if(f.nota && !r.nota) r.nota=f.nota; if(f.tags && !r.tags) r.tags=f.tags; S.goals.items=S.goals.items.filter(g=>g!==f); }   // já existe: não repete
      else { f.titulo='Ter uma rotina inabalável'; f.emo='⏰'; } });
    S.goals.items.forEach(g=>{ if(eh(g,'ter uma rotina inabalável')) g.link='rotina'; });
    S.goals.rotLink=true; save();
  }
}
// Progresso da meta "rotina inabalável": cada atividade vale até 7 seguidas; dentro da meta = todas já fazem parte da rotina
function metaRotinaHTML(){
  ensureRoutine();
  const hs=S.routine.tasks.map(t=>({t,h:habitStatus(t)})).filter(x=>x.h);
  if(!hs.length) return `<div class="small muted" style="margin-top:8px">Adicione atividades na aba Rotina para acompanhar aqui.</div>`;
  const fixa=x=>x.h.st==='habito'||x.h.st==='risco', n=hs.filter(fixa).length, risco=hs.filter(x=>x.h.st==='risco').length, falta=hs.length-n;
  const pct=Math.floor(hs.reduce((a,x)=>a+(fixa(x)?1:Math.min(x.h.run,HAB_META)/HAB_META),0)/hs.length*100);
  const st = falta ? ['lost',`<span>🔸 <b>Fora da meta por enquanto</b> · ${falta===1?'falta 1 atividade':`faltam ${falta} atividades`}</span>`]
    : risco ? ['risk',`<span>⚠️ <b>Dentro da meta, mas em risco</b> · ${risco===1?'1 atividade':risco+' atividades'} sem fazer</span>`]
    : ['ok','<span>✅ <b>Dentro da meta!</b> Sua rotina está inabalável</span>'];
  return `<div><div class="row between small"><span class="muted">${n} de ${hs.length} já fazem parte da rotina</span><b>${pct}%</b></div>
    <div class="progress" style="height:10px;margin-top:6px"><span style="width:${pct}%"></span></div></div>
    <div class="hab ${st[0]}">${st[1]}</div>${habListas(hs,true)}`;
}
function goalsOf(ano){ ensureGoals(); return S.goals.items.filter(g=>g.ano===ano); }
function anoMetasPadrao(){ const t=new Date(), y=t.getFullYear(); return (t.getMonth()===11 && goalsOf(y+1).length) || !goalsOf(y).length && goalsOf(y+1).length ? y+1 : y; }
function goalCard(g){
  const a=areaOf(g.area);
  let extra='';
  if(g.link==='horas'){ const ano=anoStats(); extra=`<div style="margin-top:10px"><div class="row between small"><span class="muted">Ano de serviço ${ano.label}</span><b>${fmtHnum(ano.totalMin)} / ${metaAno()} h</b></div>
    <div class="progress" style="height:10px;margin-top:6px"><span style="width:${ano.pct}%"></span></div></div>`; }
  const largo = g.link==='rotina' ? `<div class="goal-full">${metaRotinaHTML()}</div>` : '';   // ocupa a largura toda do cartão
  return `<div class="goal" style="${largo?'flex-wrap:wrap;':''}border-left-color:${a.cor}">
    <div class="goal-emo" style="background:${a.bg}">${g.emo||a.emo}</div>
    <div style="flex:1;min-width:0"><b>${esc(g.titulo)}</b>
      ${g.nota?`<div class="small muted" style="margin-top:2px">${esc(g.nota)}</div>`:''}
      ${(g.tags&&g.tags.length)?`<div class="goal-tags">${g.tags.map(x=>`<span style="background:${a.bg};color:${a.cor}">${esc(x)}</span>`).join('')}</div>`:''}
      ${extra}</div>
    <button class="btn soft sm" data-gedit="${g.id}" style="width:auto;padding:6px 9px;align-self:flex-start">✏️</button>${largo}</div>`;
}
function viewMetas(){
  ensureGoals();
  if(!metasAno) metasAno=anoMetasPadrao();
  const gs=goalsOf(metasAno);
  const grupos=Object.keys(AREAS).map(k=>{ const g=gs.filter(x=>x.area===k); if(!g.length) return '';
    return `<div class="section-title">${AREAS[k].emo} ${AREAS[k].nome}</div><div class="card" style="padding:6px 14px">${g.map(goalCard).join('')}</div>`; }).join('');
  return `
  <div class="card center" style="background:var(--grad);color:#fff">
    <div class="row between"><button class="btn sm" data-gano="-1" style="background:rgba(255,255,255,.25);box-shadow:none">‹</button>
      <div><div class="small" style="opacity:.9">Minhas metas para</div><div class="big-num" style="color:#fff">${metasAno}</div></div>
      <button class="btn sm" data-gano="1" style="background:rgba(255,255,255,.25);box-shadow:none">›</button></div>
    <div class="small" style="opacity:.95;margin-top:8px">${gs.length? `${gs.length} metas para lembrar todos os dias 💛` : 'Nenhuma meta ainda — que tal começar?'}</div>
  </div>
  ${grupos || `<div class="card flat empty"><span class="emo">🌟</span>Adicione as metas que quer viver neste ano.</div>`}
  <button class="btn ghost" id="addGoal" style="margin-top:14px">＋ Nova meta</button>
  <div class="small muted center" style="margin:12px 8px 0">As metas são lembretes: elas aparecem também na tela de Início, uma por dia. 🌷</div>`;
}
function bindMetas(){
  document.querySelectorAll('[data-gano]').forEach(b=>b.onclick=()=>{ metasAno+= +b.dataset.gano; render(); });
  document.querySelectorAll('[data-gedit]').forEach(b=>b.onclick=()=>sheetGoal(b.dataset.gedit));
  const ad=document.getElementById('addGoal'); if(ad) ad.onclick=()=>sheetGoal(null);
}
function sheetGoal(id){
  const g = id ? S.goals.items.find(x=>x.id===id) : null; if(id && !g) return;
  let area=(g&&g.area)||'espiritual';
  openSheet(`<h3>${g?'Editar meta':'Nova meta'} — ${g?g.ano:metasAno}</h3>
    ${fieldText('gtit','Qual é a meta?',g?g.titulo:'')}
    <div class="field"><span class="flabel">Área</span><div class="grid3" id="garea">
      ${Object.keys(AREAS).map(k=>`<button type="button" class="chip" data-a="${k}"><span class="emo">${AREAS[k].emo}</span>${AREAS[k].nome.split(' ')[0]}</button>`).join('')}</div></div>
    ${fieldText('gnota','Detalhe / como vou fazer (opcional)',g&&g.nota||'')}
    ${fieldText('gtags','Itens (opcional, separados por vírgula)',g&&g.tags?g.tags.join(', '):'')}
    ${fieldText('gemo','Ícone (emoji, opcional)',g&&g.emo||'')}
    <button class="btn gold" id="saveGoal">${g?'Salvar':'Adicionar meta'}</button>
    ${g?`<button class="btn soft" id="delGoal" style="margin-top:10px">🗑️ Remover meta</button>`:''}`);
  const paint=()=>document.querySelectorAll('#garea .chip').forEach(b=>{ const on=b.dataset.a===area; b.classList.toggle('active',on); b.style.background=on?AREAS[b.dataset.a].cor:''; });
  document.querySelectorAll('#garea .chip').forEach(b=>b.onclick=()=>{ area=b.dataset.a; paint(); }); paint();
  document.getElementById('saveGoal').onclick=()=>{
    const titulo=val('gtit').trim(); if(!titulo){ toast('Escreva a meta 🙂'); return; }
    const obj=g||{ id:uid(), ano:metasAno };
    obj.titulo=titulo; obj.area=area; obj.nota=val('gnota').trim(); obj.emo=val('gemo').trim();
    obj.tags=val('gtags').split(',').map(s=>s.trim()).filter(Boolean);
    if(!obj.nota) delete obj.nota; if(!obj.emo) delete obj.emo; if(!obj.tags.length) delete obj.tags;
    if(!g) S.goals.items.push(obj);
    save(); closeSheet(); toast(g?'Meta atualizada 🌟':'Meta adicionada 🌟'); render();
  };
  const del=document.getElementById('delGoal'); if(del) del.onclick=()=>{ closeSheet();
    confirmSheet(`Remover a meta "${g.titulo}"?`,'Remover',()=>{ S.goals.items=S.goals.items.filter(x=>x.id!==g.id); save(); render(); }); };
}
// Lembrete de uma meta por dia na tela de Início
function goalReminderHTML(){
  ensureGoals();
  const ano=anoMetasPadrao(), gs=goalsOf(ano); if(!gs.length) return '';
  const t=new Date(), doy=Math.floor((t-new Date(t.getFullYear(),0,1))/864e5);
  const g=gs[doy%gs.length], a=areaOf(g.area);
  return `<div class="card goal-rem" data-go="metas" style="border-left:5px solid ${a.cor}">
    <div class="small muted">🌟 Lembrete da minha meta para ${ano}</div>
    <div class="row" style="gap:10px;margin-top:6px"><span style="font-size:24px">${g.emo||a.emo}</span><b style="flex:1">${esc(g.titulo)}</b><span class="muted">›</span></div></div>`;
}

/* ================================================================
   TELA 4 — CONTATOS (revisitas e estudos)
   ================================================================ */
function viewContatos(){
  if(!S.contacts.length) return `<div class="card flat empty"><span class="emo">👥</span>
    Nenhuma pessoa cadastrada ainda.<br>Toque no <b>＋</b> para adicionar uma revisita ou estudo.</div>`;
  const grupos={estudo:[],revisita:[]};
  S.contacts.forEach(c=>(grupos[c.type]||grupos.revisita).push(c));
  const bloco=(tipo,titulo)=>{ const arr=grupos[tipo]; if(!arr.length) return '';
    return `<div class="section-title">${titulo} (${arr.length})</div><div class="card">
      ${arr.map(c=>`<div class="list-item" data-contact="${c.id}">
        <div class="avatar">${initials(c.name)}</div>
        <div style="flex:1"><b>${esc(c.name)}</b> <span class="tag ${c.type}">${c.type==='estudo'?'Estudo':'Revisita'}</span>
          <div class="small muted">${c.day?DOW_full(c.day)+(c.time?' · '+c.time:''):(c.phone||'sem telefone')}</div></div>
        <span class="muted">›</span></div>`).join('')}</div>`;
  };
  return bloco('estudo','📖 Estudos') + bloco('revisita','🔁 Revisitas');
}
function DOW_full(d){ const map={dom:'Domingo',seg:'Segunda',ter:'Terça',qua:'Quarta',qui:'Quinta',sex:'Sexta',sab:'Sábado'}; return map[d]||d; }
function bindContatos(){ document.querySelectorAll('[data-contact]').forEach(el=>el.onclick=()=>sheetContactDetail(el.dataset.contact)); }

function sheetContact(c){
  const isNew=!c; c=c||{type:'revisita',history:[]};
  openSheet(`
    <h3>${isNew?'Nova pessoa':'Editar'}</h3>
    <label class="field"><span class="flabel">Tipo</span>
      <div class="grid2" id="typeSel">
        <button type="button" class="chip ${c.type==='revisita'?'active':''}" data-t="revisita" style="${c.type==='revisita'?'background:var(--m-revisita)':''}"><span class="emo">🔁</span>Revisita</button>
        <button type="button" class="chip ${c.type==='estudo'?'active':''}" data-t="estudo" style="${c.type==='estudo'?'background:var(--m-estudo)':''}"><span class="emo">📖</span>Estudo</button>
      </div></label>
    ${fieldText('name','Nome',c.name)}
    ${fieldText('phone','Telefone',c.phone,'tel')}
    ${fieldText('address','Endereço',c.address)}
    <div class="grid2">
      <label class="field"><span class="flabel">Dia do estudo</span>
        <select id="f-day"><option value="">—</option>
        ${['dom','seg','ter','qua','qui','sex','sab'].map(d=>`<option value="${d}" ${c.day===d?'selected':''}>${DOW_full(d)}</option>`).join('')}</select></label>
      ${fieldText('time','Horário',c.time,'time')}
    </div>
    <label class="field"><span class="flabel">Anotações</span><textarea id="f-notes" placeholder="Assunto, publicação estudada, orações...">${esc(c.notes||'')}</textarea></label>
    <button class="btn gold" id="saveC">Salvar</button>
    ${!isNew?`<button class="btn danger" id="delC" style="margin-top:10px">Excluir pessoa</button>`:''}
  `);
  let type=c.type;
  document.querySelectorAll('#typeSel .chip').forEach(b=>b.onclick=()=>{ type=b.dataset.t;
    document.querySelectorAll('#typeSel .chip').forEach(x=>{x.classList.remove('active');x.style.background='';});
    b.classList.add('active'); b.style.background = type==='estudo'?'var(--m-estudo)':'var(--m-revisita)'; });
  document.getElementById('saveC').onclick=()=>{
    if(!val('f-name').trim()){ toast('Informe o nome 🙂'); return; }
    const nome=val('f-name').trim(), fone=val('f-phone').trim();
    const dup=findDuplicateContact(nome,fone,isNew?null:c.id);
    if(dup){ toast('Essa pessoa já está cadastrada 🙂'); closeSheet(); sheetContactDetail(dup.id); return; }
    const data={ type, name:nome, phone:fone, address:val('f-address').trim(),
      day:val('f-day'), time:val('f-time'), notes:val('f-notes').trim() };
    if(isNew){ S.contacts.push(Object.assign({id:uid(),history:[]},data)); }
    else { Object.assign(S.contacts.find(x=>x.id===c.id),data); }
    save(); closeSheet(); toast('Salvo! 🌸'); scheduleReminders(); render();
  };
  const del=document.getElementById('delC');
  if(del) del.onclick=()=>confirmSheet(`Excluir ${c.name}?`,'Excluir',()=>{ S.contacts=S.contacts.filter(x=>x.id!==c.id); save(); closeSheet(); render(); });
}
function sheetContactDetail(id){
  const c=S.contacts.find(x=>x.id===id); if(!c)return;
  const hist=(c.history||[]);
  openSheet(`
    <div class="row" style="gap:14px"><div class="avatar" style="width:56px;height:56px;font-size:22px">${initials(c.name)}</div>
      <div><h3 style="margin:0">${esc(c.name)}</h3><span class="tag ${c.type}">${c.type==='estudo'?'Estudo':'Revisita'}</span></div></div>
    <div class="card flat" style="margin-top:16px">
      ${c.phone?`<div class="list-item" data-call="${c.phone}"><span>📞</span><div style="flex:1">${esc(c.phone)}</div><span class="muted small">ligar</span></div>`:''}
      ${c.phone?`<div class="list-item" data-wa="${c.phone}"><span>💬</span><div style="flex:1">WhatsApp</div><span class="muted small">abrir</span></div>`:''}
      ${c.address?`<div class="list-item"><span>📍</span><div style="flex:1">${esc(c.address)}</div></div>`:''}
      ${c.day?`<div class="list-item"><span>🗓️</span><div style="flex:1">${DOW_full(c.day)}${c.time?' às '+c.time:''}</div></div>`:''}
    </div>
    ${c.notes?`<div class="section-title">Anotações</div><div class="card flat"><div class="small" style="white-space:pre-wrap">${esc(c.notes)}</div></div>`:''}
    <div class="section-title">Histórico de atividade</div>
    ${hist.length?`<div class="card flat">${hist.slice(0,20).map(h=>`<div class="list-item"><span>•</span><div style="flex:1"><div class="small"><b>${fmtDataBR(h.date)}</b></div><div class="small muted">${esc(h.note)}</div></div></div>`).join('')}</div>`
      :`<div class="muted small" style="padding:2px">Sem registros ainda. Ao registrar horas você pode vincular esta pessoa.</div>`}
    <div class="grid2" style="margin-top:16px">
      <button class="btn ghost" id="editC">✏️ Editar</button>
      <button class="btn gold" id="addHist">＋ Atividade</button>
    </div>
  `);
  document.getElementById('editC').onclick=()=>{ closeSheet(); sheetContact(c); };
  document.getElementById('addHist').onclick=()=>{ closeSheet(); sheetAddHistory(c.id); };
  document.querySelectorAll('[data-call]').forEach(el=>el.onclick=()=>location.href='tel:'+el.dataset.call.replace(/\D/g,''));
  document.querySelectorAll('[data-wa]').forEach(el=>el.onclick=()=>window.open('https://wa.me/'+waNumber(el.dataset.wa),'_blank'));
}
function sheetAddHistory(id){
  openSheet(`<h3>Registrar atividade</h3>
    ${fieldDate('date','Data',todayISO())}
    <label class="field"><span class="flabel">O que aconteceu</span><textarea id="f-note" placeholder="Ex.: estudamos o capítulo 3; boa participação"></textarea></label>
    <button class="btn gold" id="saveH">Salvar</button>`);
  document.getElementById('saveH').onclick=()=>{
    const c=S.contacts.find(x=>x.id===id); c.history=c.history||[];
    c.history.unshift({date:val('f-date'),note:val('f-note').trim()||'Visita realizada'});
    save(); closeSheet(); toast('Registrado 🌸'); render();
  };
}

/* ================================================================
   TELA 5 — ESTATÍSTICAS / BALANÇO
   ================================================================ */
function viewStats(){
  const a=anoStats();
  const porMod={}; MODALIDADES.forEach(m=>porMod[m.id]=0);
  sessionsInRange(a.startISO,a.endISO).forEach(s=>porMod[s.mod]=(porMod[s.mod]||0)+s.minutes);
  const total=Object.values(porMod).reduce((x,y)=>x+y,0);
  const ativos=MODALIDADES.filter(m=>porMod[m.id]>0).length;
  const arr=MODALIDADES.map(m=>({m,min:porMod[m.id],pct:total?porMod[m.id]/total*100:0})).sort((x,y)=>y.min-x.min);
  // índice de diversidade (0-100): quão distribuído entre as 6 modalidades
  const N=MODALIDADES.length;
  const diversidade = total? Math.round((1 - Math.sqrt(arr.reduce((a,x)=>a+Math.pow(x.pct/100 - 1/N,2),0)/(1-1/N)))*100):0;
  const maior=arr[0];
  let msg;
  if(!total) msg={emo:'🌱',t:'Comece a registrar para ver seu equilíbrio aqui.'};
  else if(diversidade>=70) msg={emo:'🌈',t:`Belo equilíbrio! Você atua bem em ${ativos} modalidades. Continue variando.`};
  else if(maior.pct>55) msg={emo:'⚖️',t:`Você está bastante concentrada em <b>${maior.m.nome}</b> (${maior.pct.toFixed(0)}%). Que tal experimentar outra modalidade esta semana?`};
  else msg={emo:'👍',t:`Boa variedade se formando. Tente incluir as modalidades menos usadas.`};

  const menos=arr.filter(x=>x.min===0).map(x=>x.m);
  return `
  <div class="card center">
    <div class="small muted">Diversidade no serviço</div>
    <div class="big-num" style="color:var(--lav-deep)">${diversidade}<span style="font-size:18px">/100</span></div>
    <div class="progress" style="margin-top:10px"><span style="width:${diversidade}%;background:var(--grad)"></span></div>
    <div class="small muted" style="margin-top:6px">${ativos} de ${MODALIDADES.length} modalidades ativas</div>
  </div>
  <div class="banner"><span class="emo">${msg.emo}</span><div class="txt">${msg.t}</div></div>
  <div class="section-title">Distribuição (ano ${a.label})</div>
  <div class="card">
    ${total? arr.map(x=>`<div class="barline">
        <div class="lbl"><span>${ic(x.m)} ${x.m.nome}</span><span class="muted">${x.min?fmtH(x.min):'—'} · ${x.pct.toFixed(0)}%</span></div>
        <div class="track"><div class="fill" style="width:${x.pct}%;background:${x.m.cor}"></div></div></div>`).join('')
      : `<div class="empty"><span class="emo">📊</span>Sem dados ainda.</div>`}
  </div>
  ${menos.length&&total?`<div class="banner"><span class="emo">💡</span><div class="txt">Você ainda não registrou: <b>${menos.map(m=>m.nome).join(', ')}</b>. Uma pequena participação já ajuda no equilíbrio!</div></div>`:''}
  `;
}

/* ================================================================
   NOTIFICAÇÕES E LEMBRETES
   ================================================================ */
async function askNotif(){
  if(!('Notification' in window)) return false;
  try{ const p=await Notification.requestPermission(); S.settings.notifOn=(p==='granted'); save(); return S.settings.notifOn; }
  catch(e){ return false; }
}
function notify(title,body,tag){
  if(!('Notification' in window) || Notification.permission!=='granted') return;
  try{
    if(navigator.serviceWorker && navigator.serviceWorker.ready){
      navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,{body,icon:'icon-180.png',badge:'icon-180.png',tag}));
    } else { new Notification(title,{body,icon:'icon-180.png',tag}); }
  }catch(e){ console.warn(e); }
}

// Verifica ao abrir o app e mostra banners internos + notificações
function checkBanners(){
  // rodar no máx 1x por render de rota principal
}
function runDailyChecks(){
  const hoje=new Date(), hojeISO=todayISO();
  // 1) Nenhum registro nos últimos 4 dias
  const ult = S.sessions.map(s=>s.date).sort().pop();
  const diasSem = ult? daysBetween(parseISO(ult),hoje) : 99;
  if(S.sessions.length && diasSem>=4 && S.meta.lastNudge!==hojeISO){
    notify('Sentimos sua falta 🌸', `Faz ${diasSem} dias sem registrar serviço. Que tal um pouquinho hoje? Jeová vê seu esforço!`, 'nudge');
    S.meta.lastNudge=hojeISO; save();
  }
  // 2) Meta em risco
  const a=anoStats(), m=mesStats();
  const risco = S.settings.focus==='ano' ? !a.noRitmo : (m.restante>0 && m.diasRest<=7 && m.pct<80);
  if(risco && S.sessions.length && S.meta.lastRisk!==hojeISO){
    const txt = S.settings.focus==='ano'
      ? `Para as ${metaAno()}h, mantenha ~${a.ritmoNecessario.toFixed(1).replace('.',',')}h/dia. Você consegue, não desista! 💪`
      : `Faltam ${m.restante.toFixed(1).replace('.',',')}h para as ${metaMes()}h do mês, em ${m.diasRest} dia(s). Vamos juntas! 💪`;
    notify('Rumo à sua meta 🎯', txt, 'risco');
    S.meta.lastRisk=hojeISO; save();
  }
  // 3) Dia 1º — relatório
  const mesKey=currentMonthKey();
  if(hoje.getDate()===1 && S.meta.lastReportMonth!==mesKey){
    notify('Dia do relatório 📤', 'Toque para enviar seu relatório de horas pelo WhatsApp.', 'relatorio');
  }
  // 4) Lembrete de revisita/estudo amanhã
  const amanha=new Date(hoje); amanha.setDate(hoje.getDate()+1); const amISO=toISO(amanha);
  const planAmanha=S.planned.filter(p=>p.date===amISO);
  const dowAm=['dom','seg','ter','qua','qui','sex','sab'][amanha.getDay()];
  const estudoAmanha=S.contacts.filter(c=>c.day===dowAm);
  if((planAmanha.length||estudoAmanha.length) && S.meta.lastRemind!==hojeISO){
    const nomes=[...estudoAmanha.map(c=>c.name),...planAmanha.map(p=>modById(p.mod).nome)].slice(0,3).join(', ');
    notify('Compromisso amanhã 🗓️', `Amanhã: ${nomes}. Prepare-se com carinho!`, 'lembrete');
    S.meta.lastRemind=hojeISO; save();
  }
}
// Agenda notificações com o app aberto (setTimeout) + registra p/ verificação
function scheduleReminders(){ /* verificação principal ocorre em runDailyChecks ao abrir */ }

/* ---------- Banner interno do relatório (dia 1º) ---------- */
function reportBannerHTML(){
  const mesKey=currentMonthKey();
  if(new Date().getDate()!==1 || S.meta.lastReportMonth===mesKey) return '';
  return `<div class="banner" id="repBanner"><span class="emo">📤</span>
    <div class="txt">Hoje é dia de relatório! Envie suas horas do mês passado pelo WhatsApp.
      <button class="btn gold sm" id="sendRep" style="margin-top:8px">Enviar relatório</button></div></div>`;
}

/* ================================================================
   RELATÓRIO WHATSAPP
   ================================================================ */
function buildReport(refDate){
  const {startISO,endISO,mesNome,ano} = (()=>{ const {startISO,endISO}=monthBounds(refDate);
    return {startISO,endISO,mesNome:MESES_LONG[refDate.getMonth()],ano:refDate.getFullYear()}; })();
  const mk=`${refDate.getFullYear()}-${pad(refDate.getMonth()+1)}`;
  const ses=sessionsInRange(startISO,endISO);
  const totalMin=ses.reduce((a,s)=>a+s.minutes,0) + historicMin(mk);
  const estudos=S.contacts.filter(c=>c.type==='estudo').length;
  let txt=`*Relatório de Serviço — Pioneiro ${tipoPio()==='auxiliar'?'Auxiliar':'Regular'}*\n${mesNome} de ${ano}\n\n`;
  txt+=`⏱️ *Total de horas: ${fmtH(totalMin)}*\n`;
  txt+=`📚 Estudos bíblicos: ${estudos}`;
  if(isSick(mk)){
    txt+=`\n\n📌 Observação: ${S.sick[mk]}`;
    if(abonoMin(mk)>0) txt+=` — solicitar crédito de ${fmtHnum(abonoMin(mk))}h.`;
  }
  return txt;
}
function sendReport(){
  const last=new Date(); last.setDate(0); // último dia do mês anterior
  const txt=buildReport(last);
  const num=waNumber(S.settings.whatsapp);
  S.meta.lastReportMonth=currentMonthKey(); save();
  const url = num? `https://wa.me/${num}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
  window.open(url,'_blank');
  render();
}
function previewReportSheet(){
  const ref=new Date();
  openSheet(`<h3>Relatório do mês</h3>
    <label class="field"><span class="flabel">Mês de referência</span>
      <select id="f-ref">
        <option value="0">${MESES_LONG[ref.getMonth()]} ${ref.getFullYear()} (atual)</option>
        <option value="1" selected>${MESES_LONG[(ref.getMonth()+11)%12]} (mês passado)</option>
      </select></label>
    <div class="card flat"><pre id="repPrev" style="white-space:pre-wrap;font-family:inherit;font-size:13px;margin:0"></pre></div>
    <button class="btn gold" id="doSend" style="margin-top:14px">📤 Abrir no WhatsApp</button>
    <div class="small muted center" style="margin-top:8px">O app abre o WhatsApp com tudo pronto. Você confere e toca em enviar.</div>`);
  const upd=()=>{ const off=+val('f-ref'); const d=new Date(); d.setMonth(d.getMonth()-off); if(off) d.setDate(1);
    const dd = off? (()=>{const x=new Date(); x.setDate(0); return x;})() : new Date();
    document.getElementById('repPrev').textContent=buildReport(dd); document.getElementById('doSend').dataset.off=off; };
  document.getElementById('f-ref').onchange=upd; upd();
  document.getElementById('doSend').onclick=()=>{ const off=+val('f-ref'); const dd= off?(()=>{const x=new Date();x.setDate(0);return x;})():new Date();
    const txt=buildReport(dd); const num=waNumber(S.settings.whatsapp);
    if(off) { S.meta.lastReportMonth=currentMonthKey(); save(); }
    window.open((num?`https://wa.me/${num}`:'https://wa.me/')+`?text=${encodeURIComponent(txt)}`,'_blank'); closeSheet(); render(); };
}

/* ================================================================
   ONBOARDING (primeiro acesso)
   ================================================================ */
let onbStep=0, onbData={tipo:'regular',focus:'ano',whatsapp:'',addContact:null};
function renderOnboarding(){
  const steps=[stepWelcome,stepTipo,stepFocus,stepWhats,stepContact];
  app().innerHTML=`<div class="onb">${steps[onbStep]()}<div class="dots">${steps.map((_,i)=>`<i class="${i<=onbStep?'on':''}"></i>`).join('')}</div></div>`;
  bindOnb();
}
function stepWelcome(){ return `<img class="logo-img" src="icon-192.png" alt="Ministério do Reino"><h2>Ministério do Reino</h2>
  <p class="lead">Um app feito com carinho para acompanhar seu serviço a Jeová, com fé e organização. 🌸</p>
  <div class="card flat"><div class="small" style="line-height:1.7">
    ⏱️ Cronômetro por modalidade<br>📅 Agenda e calendário<br>🎯 Metas de horas do serviço<br>👥 Estudos e revisitas<br>📊 Equilíbrio no serviço<br>📤 Relatório pelo WhatsApp</div></div>
  <button class="btn gold" data-onb="next" style="margin-top:20px">Começar ✨</button>`;
}
function stepTipo(){ return `<h2 style="margin-top:20px">Tipo de pioneiro</h2>
  <p class="lead">Qual é a sua modalidade? Isso define suas metas de horas.</p>
  <div class="grid2">
    <button class="chip ${onbData.tipo!=='auxiliar'?'active':''}" data-tipo="regular" style="${onbData.tipo!=='auxiliar'?'background:var(--m-revisita)':''};padding:22px 12px"><span class="emo">👑</span>Regular<br><small>50h/mês · 600h/ano</small></button>
    <button class="chip ${onbData.tipo==='auxiliar'?'active':''}" data-tipo="auxiliar" style="${onbData.tipo==='auxiliar'?'background:var(--m-campo)':''};padding:22px 12px"><span class="emo">🌱</span>Auxiliar<br><small>30h/mês · 360h/ano</small></button>
  </div>
  <div class="row" style="gap:10px;margin-top:20px"><button class="btn soft" data-onb="back">Voltar</button><button class="btn gold" data-onb="next">Continuar</button></div>`;
}
function stepFocus(){ return `<h2 style="margin-top:20px">Seu foco</h2>
  <p class="lead">Você prefere acompanhar a meta pelo <b>ano</b> ou por <b>mês</b>?</p>
  <div class="grid2">
    <button class="chip ${onbData.focus==='ano'?'active':''}" data-focus="ano" style="${onbData.focus==='ano'?'background:var(--m-revisita)':''};padding:22px 12px"><span class="emo">🎯</span>Meta do ano<br><small>${metaAno()} horas</small></button>
    <button class="chip ${onbData.focus==='mes'?'active':''}" data-focus="mes" style="${onbData.focus==='mes'?'background:var(--m-campo)':''};padding:22px 12px"><span class="emo">📆</span>Meta do mês<br><small>${metaMes()} horas</small></button>
  </div>
  <div class="row" style="gap:10px;margin-top:20px"><button class="btn soft" data-onb="back">Voltar</button><button class="btn gold" data-onb="next">Continuar</button></div>`;
}
function stepWhats(){ return `<h2 style="margin-top:20px">Relatório mensal</h2>
  <p class="lead">Todo dia 1º o app prepara seu relatório de horas. Qual WhatsApp vai recebê-lo? (Ex.: o do superintendente de serviço.)</p>
  <label class="field"><span class="flabel">Número do WhatsApp (com DDD)</span>
    <input id="f-whats" type="tel" placeholder="(11) 91234-5678" value="${onbData.whatsapp}"></label>
  <p class="small muted">Você pode deixar em branco e definir depois em Ajustes.</p>
  <div class="row" style="gap:10px;margin-top:16px"><button class="btn soft" data-onb="back">Voltar</button><button class="btn gold" data-onb="next">Continuar</button></div>`;
}
function stepContact(){ return `<h2 style="margin-top:20px">Primeira pessoa</h2>
  <p class="lead">Quer já cadastrar um estudo ou revisita? (Opcional — pode fazer depois.)</p>
  <label class="field"><span class="flabel">Tipo</span>
    <div class="grid2" id="typeSel">
      <button type="button" class="chip active" data-t="estudo" style="background:var(--m-estudo)"><span class="emo">📖</span>Estudo</button>
      <button type="button" class="chip" data-t="revisita"><span class="emo">🔁</span>Revisita</button>
    </div></label>
  ${fieldText('cname','Nome (opcional)','')}
  ${fieldText('cphone','Telefone','', 'tel')}
  <div class="row" style="gap:10px;margin-top:8px"><button class="btn soft" data-onb="back">Voltar</button><button class="btn gold" data-onb="finish">Concluir 🎉</button></div>`;
}
function bindOnb(){
  document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{ onbData.focus=b.dataset.focus; renderOnboarding(); });
  document.querySelectorAll('[data-tipo]').forEach(b=>b.onclick=()=>{ onbData.tipo=b.dataset.tipo; S.settings.tipo=b.dataset.tipo; save(); renderOnboarding(); });
  let ctype='estudo';
  document.querySelectorAll('#typeSel .chip').forEach(b=>b.onclick=()=>{ ctype=b.dataset.t;
    document.querySelectorAll('#typeSel .chip').forEach(x=>{x.classList.remove('active');x.style.background='';});
    b.classList.add('active'); b.style.background= ctype==='estudo'?'var(--m-estudo)':'var(--m-revisita)'; });
  document.querySelectorAll('[data-onb]').forEach(b=>b.onclick=async()=>{
    const a=b.dataset.onb;
    if(a==='next'){
      if(document.getElementById('f-whats')){ onbData.whatsapp=val('f-whats'); }  // captura o WhatsApp se estiver nesse passo
      onbStep++; renderOnboarding();
    } else if(a==='back'){ onbStep--; renderOnboarding(); }
    else if(a==='finish'){
      onbData.whatsapp = onbData.whatsapp || (document.getElementById('f-whats')?document.getElementById('f-whats').value:'');
      S.settings.tipo=onbData.tipo; S.settings.focus=onbData.focus; S.settings.whatsapp=onbData.whatsapp; S.settings.onboardingDone=true;
      const cname=val('cname'); if(cname&&cname.trim() && !findDuplicateContact(cname.trim(),val('cphone').trim(),null)){ S.contacts.push({id:uid(),type:ctype,name:cname.trim(),phone:val('cphone').trim(),history:[]}); }
      save();
      route='timer'; render();                 // avança PRIMEIRO (não trava esperando permissão)
      setTimeout(()=>{ try{ askNotif(); }catch(e){} }, 400);  // pede notificação depois, sem bloquear
    }
  });
}

/* ================================================================
   AJUSTES
   ================================================================ */
function sheetSettings(){
  openSheet(`<h3>Ajustes ⚙️</h3>
    <label class="field"><span class="flabel">Tipo de pioneiro</span>
      <select id="s-tipo">
        <option value="regular" ${tipoPio()==='regular'?'selected':''}>Regular — 50h/mês · 600h/ano</option>
        <option value="auxiliar" ${tipoPio()==='auxiliar'?'selected':''}>Auxiliar — 30h/mês · 360h/ano</option>
      </select></label>
    <label class="field"><span class="flabel">Tema do app</span>
      <select id="s-tema">
        <option value="rose" ${(S.settings.tema||'rose')==='rose'?'selected':''}>Rosé (padrão) 🌸</option>
        <option value="azul" ${S.settings.tema==='azul'?'selected':''}>Azul bebê 🩵</option>
      </select></label>
    <label class="field"><span class="flabel">Foco da meta</span>
      <select id="s-focus"><option value="ano" ${S.settings.focus==='ano'?'selected':''}>Ano (${metaAno()}h)</option>
      <option value="mes" ${S.settings.focus==='mes'?'selected':''}>Mês (${metaMes()}h)</option></select></label>
    <label class="field"><span class="flabel">WhatsApp do relatório</span>
      <input id="s-whats" type="tel" value="${esc(S.settings.whatsapp||'')}" placeholder="(11) 91234-5678"></label>
    <button class="btn ${S.settings.notifOn?'soft':'ghost'}" id="s-notif">${S.settings.notifOn?'🔔 Notificações ativas':'🔕 Ativar notificações'}</button>
    <div class="divider"></div>
    <button class="btn gold" id="s-report">📤 Enviar relatório agora</button>
    <button class="btn soft" id="s-save" style="margin-top:10px">Salvar ajustes</button>
    <div class="divider"></div>
    <div class="small muted" style="margin:0 2px 10px">Backup de segurança — guarde o arquivo em local seguro (e-mail, nuvem).</div>
    <button class="btn soft" id="s-export">⬇️ Exportar meus dados (backup)</button>
    <button class="btn soft" id="s-import" style="margin-top:10px">⬆️ Restaurar backup</button>
    <input type="file" id="s-importfile" accept="application/json,.json" style="display:none">
    ${(window.cloudEnabled && window.cloudEnabled() && window.cloudLoggedIn && window.cloudLoggedIn())?`
      <div class="divider"></div>
      <div class="small muted" style="margin-bottom:8px">☁️ Conta: <b>${esc(window.cloudUserEmail())}</b> — ${temPendencia()?'há mudanças salvas no celular, aguardando internet para enviar.':'dados sincronizados na nuvem.'}</div>
      <button class="btn soft" id="s-logout">Sair da conta</button>`:''}
    <div class="small muted center" style="margin-top:14px">Feito com 💛 para a obra de Jeová</div>`);
  { const lo=document.getElementById('s-logout'); if(lo) lo.onclick=()=>confirmSheet('Sair da conta? Seus dados ficam salvos na nuvem.','Sair',async()=>{
    toast('Conferindo se está tudo salvo…'); const ok=await comLimite(sincroniza(),8000).catch(()=>false); if(!ok || temPendencia()){ toast('Conecte à internet para sair sem perder nada 📶'); return; }
    await window.cloudSignOut(); location.reload(); }); }
  document.getElementById('s-notif').onclick=async()=>{ await askNotif(); closeSheet(); toast(S.settings.notifOn?'Notificações ativadas 🔔':'Permissão não concedida'); };
  document.getElementById('s-report').onclick=()=>{ closeSheet(); previewReportSheet(); };
  document.getElementById('s-tema').onchange=(e)=>{ S.settings.tema=e.target.value; applyTheme(); };  // preview na hora
  document.getElementById('s-save').onclick=()=>{ S.settings.tipo=val('s-tipo'); S.settings.tema=val('s-tema'); S.settings.focus=val('s-focus'); S.settings.whatsapp=val('s-whats'); save(); closeSheet(); toast('Ajustes salvos 🌸'); render(); };
  document.getElementById('s-export').onclick=exportData;
  document.getElementById('s-import').onclick=()=>document.getElementById('s-importfile').click();
  document.getElementById('s-importfile').onchange=(e)=>{ const f=e.target.files&&e.target.files[0]; if(f) importData(f); };
}
function exportData(){
  const blob=new Blob([JSON.stringify(S,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob); const a=document.createElement('a');
  a.href=url; a.download=`meu-servico-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url);
  toast('Backup baixado 💾');
}
function importData(file){
  const reader=new FileReader();
  reader.onload=()=>{
    let data; try{ data=JSON.parse(reader.result); }catch(e){ toast('Arquivo inválido 🙁'); return; }
    if(!data || typeof data!=='object' || !data.settings){ toast('Este arquivo não é um backup válido'); return; }
    confirmSheet('Restaurar este backup? Os dados atuais no aparelho serão substituídos.','Restaurar',()=>{
      S=Object.assign(defaultState(), data); save(); closeSheet(); toast('Dados restaurados 🌸'); route='timer'; render();
    });
  };
  reader.readAsText(file);
}

/* ================================================================
   UI helpers (sheet, campos, toast)
   ================================================================ */
function openSheet(html){ closeSheet();
  const o=document.createElement('div'); o.className='overlay'; o.id='sheet';
  o.innerHTML=`<div class="sheet"><div class="grabber"></div>${html}</div>`;
  o.onclick=e=>{ if(e.target===o) closeSheet(); };
  document.body.appendChild(o);
}
function closeSheet(){ const o=document.getElementById('sheet'); if(o) o.remove(); }
function confirmSheet(msg,okLabel,fn){
  openSheet(`<h3 style="margin-bottom:16px">${msg}</h3>
    <button class="btn danger" id="cy">${okLabel}</button>
    <button class="btn soft" id="cn" style="margin-top:10px">Cancelar</button>`);
  document.getElementById('cy').onclick=()=>{ closeSheet(); fn(); };
  document.getElementById('cn').onclick=closeSheet;
}
function fieldText(id,label,v='',type='text'){ return `<label class="field"><span class="flabel">${label}</span><input id="f-${id}" type="${type}" value="${esc(v||'')}"></label>`; }
function fieldNum(id,label,v){ return `<label class="field"><span class="flabel">${label}</span><input id="f-${id}" type="number" min="0" value="${v}"></label>`; }
function fieldDate(id,label,v){ return `<label class="field"><span class="flabel">${label}</span><input id="f-${id}" type="date" value="${v}"></label>`; }
const val=id=>{ const e=document.getElementById('f-'+id)||document.getElementById(id); return e?e.value:''; };
function toast(msg){ const t=document.createElement('div'); t.className='toast'; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function initials(n){ return (n||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase(); }
function waNumber(raw){ let d=String(raw||'').replace(/\D/g,''); if(!d) return ''; if(d.length<=11) d='55'+d; return d; }

// ----- Controle de estudantes/revisitas duplicados -----
// Mesma pessoa = mesmo nome (ignorando maiúsculas/acentos) + mesmo telefone normalizado.
function normName(n){ return String(n||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); }
function contactKey(name,phone){ return normName(name)+'|'+waNumber(phone); }
function findDuplicateContact(name,phone,exceptId){
  const k=contactKey(name,phone);
  return S.contacts.find(c=>c.id!==exceptId && contactKey(c.name,c.phone)===k);
}
function dedupeContacts(){
  const seen={}, out=[];
  for(const c of S.contacts){ const k=contactKey(c.name,c.phone);
    if(k in seen){ const t=out[seen[k]];
      t.history=[...(t.history||[]),...(c.history||[])];
      t.address=t.address||c.address; t.day=t.day||c.day; t.time=t.time||c.time; t.phone=t.phone||c.phone;
      t.notes=[t.notes,c.notes].filter(Boolean).join('\n').trim()||t.notes;
    } else { seen[k]=out.length; out.push(Object.assign({},c)); } }
  if(out.length!==S.contacts.length){ S.contacts=out; save(); return true; }
  return false;
}

/* ---------- Banner do relatório + botão ajustes na topbar ---------- */
const _render=render;
render=function(){ _render();
  // injeta banner de relatório no topo da tela (fora do onboarding)
  if(S.settings.onboardingDone){
    const scr=document.querySelector('.screen');
    const bh=reportBannerHTML();
    if(scr && bh){ scr.insertAdjacentHTML('afterbegin',bh);
      const b=document.getElementById('sendRep'); if(b) b.onclick=()=>previewReportSheet(); }
    // botão de ajustes na topbar
    const tb=document.querySelector('.topbar .crown');
    if(tb){ tb.style.cursor='pointer'; tb.title='Ajustes'; tb.onclick=sheetSettings; }
  }
};

/* ================================================================
   INICIALIZAÇÃO
   ================================================================ */
if('serviceWorker' in navigator){
  let hadController = !!navigator.serviceWorker.controller;
  // Quando uma versão nova assume o controle, recarrega sozinho (dados ficam salvos no aparelho).
  navigator.serviceWorker.addEventListener('controllerchange', ()=>{ if(hadController) location.reload(); hadController=true; });
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').then(reg=>{ try{ reg.update(); }catch(e){} }).catch(()=>{});
  });
  // Ao reabrir/voltar o foco, procura atualização
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) navigator.serviceWorker.getRegistration().then(r=>{ r&&r.update(); }).catch(()=>{}); });
}
/* ================================================================
   LOGIN (Supabase) + SINCRONIZAÇÃO NA NUVEM
   ================================================================ */
let authMode='login';
function traduzErroAuth(m){
  m=(m||'').toLowerCase();
  if(m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if(m.includes('already registered')||m.includes('user already')) return 'Este e-mail já tem conta. Toque em "Já tem conta? Entrar".';
  if(m.includes('email not confirmed')) return 'Confirme seu e-mail (veja a caixa de entrada) antes de entrar.';
  if(m.includes('rate limit')) return 'Muitas tentativas. Aguarde um pouquinho.';
  if(m.includes('password')) return 'Senha inválida (mínimo 6 caracteres).';
  if(m.includes('fetch')||m.includes('network')) return 'Sem internet. Para entrar na conta é preciso estar conectado.';
  if(m.includes('cloud off')) return 'Nuvem ainda não configurada.';
  return 'Não foi possível. ('+m+')';
}
function renderAuth(){
  chromeEl().innerHTML='';
  const signup = authMode==='signup';
  app().innerHTML = `<div class="onb">
    <img class="logo-img" src="icon-192.png" alt="Ministério do Reino">
    <h2>Ministério do Reino</h2>
    <p class="lead">${signup?'Crie sua conta — seus dados ficam salvos na nuvem e sincronizados entre aparelhos. ☁️':'Entre para acessar seu serviço. 🌸'}</p>
    <label class="field"><span class="flabel">E-mail</span><input id="au-email" type="email" inputmode="email" autocapitalize="off" placeholder="voce@email.com"></label>
    <label class="field"><span class="flabel">Senha</span><input id="au-pass" type="password" placeholder="mínimo 6 caracteres"></label>
    <div id="au-msg" class="small" style="min-height:18px;margin:0 2px 8px"></div>
    <button class="btn gold" id="au-go">${signup?'Criar conta':'Entrar'}</button>
    <button class="btn soft" id="au-switch" style="margin-top:10px">${signup?'Já tem conta? Entrar':'Não tem conta? Criar conta'}</button>
    ${signup?'':`<button class="btn soft" id="au-forgot" style="margin-top:10px">Esqueci minha senha</button>`}
    <div class="dots" style="margin-top:22px"><i class="on"></i></div>
  </div>`;
  const msg=(t,ok)=>{ const e=document.getElementById('au-msg'); if(e){ e.style.color=ok?'var(--ok)':'var(--danger)'; e.textContent=t||''; } };
  document.getElementById('au-switch').onclick=()=>{ authMode=signup?'login':'signup'; renderAuth(); };
  const fg=document.getElementById('au-forgot');
  if(fg) fg.onclick=async()=>{ const email=(document.getElementById('au-email').value||'').trim();
    if(!email){ msg('Digite seu e-mail primeiro.'); return; }
    await window.cloudReset(email); msg('Se houver conta com esse e-mail, enviamos um link de recuperação.',true); };
  document.getElementById('au-go').onclick=async()=>{
    const email=(document.getElementById('au-email').value||'').trim();
    const pass=document.getElementById('au-pass').value||'';
    if(!email||!pass){ msg('Preencha e-mail e senha.'); return; }
    if(pass.length<6){ msg('A senha precisa ter ao menos 6 caracteres.'); return; }
    msg('Aguarde…',true);
    const { data, error } = await (signup?window.cloudSignUp:window.cloudSignIn)(email,pass);
    if(error){ msg(traduzErroAuth(error.message)); return; }
    if(signup && (!data || !data.session)){ msg('Conta criada! Confirme pelo e-mail e depois entre.',true); authMode='login'; setTimeout(renderAuth,1500); return; }
    // sucesso: o onCloudAuth cuida de carregar o app
  };
}
/* ---------- Inicialização ---------- */
function startApp(){
  dedupeContacts();   // limpa duplicados antigos
  hydrateTimer();     // restaura o cronômetro
  applyTheme(); render();
  setTimeout(runDailyChecks, 1200);
}
let _booted=false;
async function bootWith(user){
  window.setCloudUser(user);
  if(_booted) return; _booted=true;
  abreLocal(user.id);
  if(!(S.meta && S.meta.updatedAt)) await Promise.race([ sincroniza(), new Promise(r=>setTimeout(r,12000)) ]);   // aparelho novo: espera a nuvem
  startApp(); _iniciado=true;
  sincroniza();                                      // já aberto com os dados do aparelho: atualiza em segundo plano
}
(function bootstrap(){
  if(window.initCloud) window.initCloud();
  if(!(window.cloudEnabled && window.cloudEnabled())){ startApp(); return; }   // nuvem não configurada -> funciona local
  const salvo=window.cloudStoredUser(); if(salvo) bootWith(salvo);             // já entrou antes: abre na hora, mesmo sem internet
  const trata=(event,session)=>{
    if(session && session.user) bootWith(session.user);
    else if(event==='SIGNED_OUT' || !window.cloudStoredUser()){ _booted=false; _iniciado=false; const r=document.getElementById('rede'); if(r) r.remove(); window.setCloudUser(null); renderAuth(); }
    // sessão vencida e sem internet: continua com os dados do aparelho
  };
  window.onCloudAuth((event,session)=>setTimeout(()=>trata(event,session),0));   // fora do retorno do Supabase, para não travar o login
  if(!salvo) window.cloudGetSession().then(s=>trata('',s));
})();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(timer.running) updateTimerNotification();   // ao sair com o cronômetro rodando, mostra a notificação
  } else {
    clearTimerNotification(); runDailyChecks(); render();   // ao voltar: recalcula o tempo (não zerou) e limpa o aviso
  }
});
