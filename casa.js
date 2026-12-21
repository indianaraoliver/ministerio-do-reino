/* casa.js — aba Casa: atividades domésticas por período.
   S.casa = { desde, tarefas:[{id,nome,comodo,freq,dias,dia,prox,min,obs,essencial,vespera,depois,cobre,desde}],
              feitas:{'id|dia': próxima data que valia antes (ou 1)}, tempo:{'id|dia':ms}, aberto:{'id|dia':ms}, cron:{id,ini}, corrido:'dia' }
   freq: 'diaria' · 'dias' (dias certos da semana) · 'quando' (quando precisar) · número + d/s/m (ex.: '3d', '1s', '3m') */
'use strict';
const COMODOS={ 'Cozinha':['🍳','#e0a76a'], 'Banheiro':['🚿','#5fb0c9'], 'Quarto':['🛏️','#9b7fd4'], 'Roupas':['🧺','#e08fb4'], 'Casa toda':['🏠','#7fb5e6'], 'Área externa':['🌿','#7bc49a'], 'Cachorras':['🐶','#c98b5f'], 'Manutenção':['🔧','#8f8a9c'] };
const CASA_FREQ=[['diaria','Todo dia'],['dias','Dias certos da semana'],['2d','Dia sim, dia não'],['3d','De 3 em 3 dias'],['1s','1 vez por semana'],['15d','A cada 15 dias'],['1m','1 vez por mês'],['2m','A cada 2 meses'],['3m','A cada 3 meses'],['6m','A cada 6 meses'],['12m','1 vez por ano'],['outro','Outro período…'],['quando','Quando precisar']];
const CASA_MIN=60;                                                    // minutos por dia, além das fixas, antes de virar "se sobrar tempo"
let casaView='hoje', casaRef=new Date(), casaSel=null, _casaUlt={};

/* ---------- datas e períodos ---------- */
const cMais=(iso,n)=>{ const d=parseISO(iso); d.setDate(d.getDate()+n); return toISO(d); };
const cDif=(a,b)=>daysBetween(parseISO(a),parseISO(b));
const cRod=t=>/^\d+[dsm]$/.test(t.freq);                              // atividade que volta de tempos em tempos
const cNum=f=>[parseInt(f,10),f.slice(-1)];
const cDias=t=>{ const [n,u]=cNum(t.freq); return n*(u==='d'?1:u==='s'?7:30); };
function cFreq(f){ const p=CASA_FREQ.find(x=>x[0]===f); if(p) return p[1];
  const [n,u]=cNum(f), nome={d:['dia','dias'],s:['semana','semanas'],m:['mês','meses']}[u]; return `A cada ${n} ${nome[n===1?0:1]}`; }
function cSoma(t,iso){                                                // dia em que volta, contando de quando foi feita
  const [n,u]=cNum(t.freq); let r;
  if(u==='m'){ const d=parseISO(iso), alvo=new Date(d.getFullYear(),d.getMonth()+n,1), fim=new Date(alvo.getFullYear(),alvo.getMonth()+1,0).getDate(); alvo.setDate(Math.min(d.getDate(),fim)); r=toISO(alvo); }
  else r=cMais(iso,n*(u==='s'?7:1));
  if(t.dia==null || cDias(t)<7) return r;
  let k=(t.dia-parseISO(r).getDay()+7)%7; if(k>3) k-=7;               // encosta no dia da semana preferido
  return cMais(r,k);
}
const cT=id=>S.casa.tarefas.find(t=>t.id===id);
const cFeita=(t,iso)=>S.casa.feitas[t.id+'|'+iso]!=null;
function cIndice(){ _casaUlt={};                                      // última vez que cada atividade foi feita
  const poe=(id,d)=>{ if(!(_casaUlt[id]>=d)) _casaUlt[id]=d; };
  const cobre={}; S.casa.tarefas.forEach(t=>{ if(t.cobre) cobre[t.id]=t.cobre; });
  Object.keys(S.casa.feitas).forEach(k=>{ const i=k.lastIndexOf('|'), id=k.slice(0,i), d=k.slice(i+1); poe(id,d); if(cobre[id]) poe(cobre[id],d); });
}
function cProx(t){
  const u=_casaUlt[t.id]||'', h=todayISO();
  if(t.prox && t.prox>u) return t.prox;                               // data escolhida ou adiada
  const m=t.depois && cT(t.depois);
  if(m && cRod(m)){ const lm=_casaUlt[m.id]||''; if(lm>u) return cMais(lm,1); const p=cProx(m); return cMais(p>h?p:h,1); }   // ex.: passar só depois de lavar
  return u ? cSoma(t,u) : h;
}
const cFixa=(t,iso)=>(t.freq==='diaria'||(t.freq==='dias'&&(t.dias||[]).includes(parseISO(iso).getDay()))) && (t.desde||S.casa.desde)<=iso;

/* ---------- lista inicial: atividades que a Indianara passou em 17/12/2026 ---------- */
function ensureCasa(){
  if(S.casa && Array.isArray(S.casa.tarefas)){ ['feitas','tempo','aberto'].forEach(k=>{ S.casa[k]=S.casa[k]||{}; }); return; }
  const h=todayISO(), T=[];
  const add=(id,nome,comodo,freq,min,o={})=>{ const t=Object.assign({id,nome,comodo,freq,min},o);
    if(o.em!=null || (cRod(t)&&o.dia!=null)) t.prox=cMais(h, o.em!=null?o.em:(o.dia-parseISO(h).getDay()+7)%7); delete t.em; T.push(t); };
  add('vasilha','Lavar e guardar a vasilha','Cozinha','diaria',20,{essencial:true});
  add('lixo','Colocar o lixo na rua','Casa toda','dias',5,{dias:[1,5],vespera:true,essencial:true,obs:'O lixeiro passa de manhã. Veja também o lixo do banheiro.'});
  add('lixoban','Tirar o lixo do banheiro','Banheiro','quando',3);
  add('organizar','Organizar a casa','Casa toda','2d',20,{em:1,obs:'Só guardar o que está fora do lugar. Deu 20 minutos, acabou.'});
  add('arrumar','Arrumar a casa','Casa toda','3d',50,{em:0,obs:'1. Tirar a poeira  2. Passar pano  3. Lavar a varanda'});
  add('roupa','Lavar a roupa','Roupas','1s',10,{dia:6});
  add('passar','Passar e guardar a roupa','Roupas','1s',40,{depois:'roupa'});
  add('cama','Tirar a roupa de cama e lavar','Quarto','1s',10,{dia:2});
  add('banheiro','Lavar o banheiro','Banheiro','1s',25,{dia:3});
  add('garagem','Lavar a garagem (só água)','Área externa','1s',15,{dia:0});
  add('portas','Limpar janelas e portas por dentro','Casa toda','1m',20,{em:4,obs:'Na época da seca, troque para a cada 15 dias.'});
  add('geladeira','Limpar a geladeira por dentro','Cozinha','1m',25,{em:8});
  add('armarios','Limpar os armários da cozinha por dentro','Cozinha','1m',30,{em:13});
  add('janelas','Lavar as janelas','Casa toda','1m',30,{em:18});
  add('guardaroupa','Limpar o guarda-roupa por dentro','Quarto','1m',30,{em:23});
  add('capina','Contratar a capina do lote','Área externa','3m',10,{em:0,obs:'Outra pessoa faz: é só chamar e combinar o dia.'});
  add('bomba','Lavar a garagem com a bomba','Área externa','3m',90,{em:33,dia:6,cobre:'garagem',obs:'Para tirar limo e musgo.'});
  add('cobertas','Lavar as cobertas e cobertores','Roupas','3m',20,{em:20});
  add('soda','Soda cáustica nas pias e ralos','Manutenção','6m',30,{em:27,obs:'Use luvas e óculos, com a janela aberta. Coloque a soda na água, nunca a água na soda. Não misture com água sanitária nem outro produto.'});
  add('filtro','Trocar a vela do filtro de barro','Manutenção','6m',15,{em:34});
  add('banho','Dar banho nas 3 cachorras','Cachorras','1m',60,{em:12,dia:6});
  add('remedio','Dar o remédio de carrapato e pulga às 3 cachorras','Cachorras','6m',5,{em:0,obs:'Confira na embalagem por quanto tempo o remédio protege.'});
  S.casa={ novo:1, desde:h, tarefas:T, feitas:{}, tempo:{}, aberto:{}, cron:null }; save();
}
function cSalva(){ delete S.casa.novo; save(); }                      // "novo" = lista ainda como veio, sem nada mexido

/* ---------- marcar, adiar e medir o tempo ---------- */
const cSomaTempo=(o,f)=>Object.keys(o).reduce((s,k)=>{ const i=k.lastIndexOf('|'); return f(k.slice(0,i),k.slice(i+1))?s+o[k]:s; },0);
const cRodando=id=>S.casa.cron&&S.casa.cron.id===id ? Date.now()-S.casa.cron.ini : 0;
const cAberto=id=>cSomaTempo(S.casa.aberto,x=>x===id)+cRodando(id);
function cMedia(id){ const n=Object.keys(S.casa.tempo).filter(k=>k.startsWith(id+'|')).length; return n ? cSomaTempo(S.casa.tempo,x=>x===id)/n : 0; }
const cHoje=()=>{ const h=todayISO(), f=(_,d)=>d===h; return cSomaTempo(S.casa.tempo,f)+cSomaTempo(S.casa.aberto,f)+(S.casa.cron?Date.now()-S.casa.cron.ini:0); };
const cDur=ms=>{ const m=Math.max(1,Math.round(ms/60000)); return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?pad(m%60):''); };
const cRel=ms=>{ const s=Math.floor(ms/1000), h=Math.floor(s/3600); return (h?h+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60); };
function cPausa(){ const c=S.casa.cron; if(!c) return; const k=c.id+'|'+toISO(new Date(c.ini)); S.casa.aberto[k]=(S.casa.aberto[k]||0)+Date.now()-c.ini; S.casa.cron=null; }
function cPlay(id){ const era=S.casa.cron&&S.casa.cron.id===id; cPausa(); if(!era) S.casa.cron={id,ini:Date.now()}; cSalva(); }
function cMarca(t,iso){
  const c=S.casa, k=t.id+'|'+iso;
  if(c.feitas[k]!=null){                                              // desmarcar: volta a data e o tempo como estavam
    const ant=c.feitas[k]; delete c.feitas[k]; cIndice();
    if(cRod(t) && !(_casaUlt[t.id]>iso)) t.prox = ant===1 ? '' : ant;
    if(c.tempo[k]){ c.aberto[k]=(c.aberto[k]||0)+c.tempo[k]; delete c.tempo[k]; }
  } else {
    if(c.cron&&c.cron.id===t.id) cPausa();
    c.feitas[k]=t.prox||1; if(cRod(t)) t.prox='';
    const ms=cAberto(t.id); if(ms){ c.tempo[k]=ms; Object.keys(c.aberto).forEach(x=>{ if(x.startsWith(t.id+'|')) delete c.aberto[x]; }); }
  }
  cIndice(); cSalva();
}
function cAdia(t){ if(S.casa.cron&&S.casa.cron.id===t.id) cPausa(); t.prox=cMais(todayISO(),1); cSalva(); }

/* ---------- o que cai em cada dia ---------- */
function cDoDia(){                                                    // hoje: o que cabe no dia e o que pode esperar
  const h=todayISO(), corrido=S.casa.corrido===h;
  const fixas=S.casa.tarefas.filter(t=>cFixa(t,h)), feitas=S.casa.tarefas.filter(t=>cRod(t)&&cFeita(t,h));
  const urg=t=>(cDif(cProx(t),h)+1)/cDias(t), est=t=>cMedia(t.id)/60000||t.min||15;
  const venc=S.casa.tarefas.filter(t=>cRod(t)&&!cFeita(t,h)&&cProx(t)<=h).sort((a,b)=>urg(b)-urg(a));
  let soma=feitas.reduce((s,t)=>s+est(t),0); const cabe=[], sobra=[];
  venc.forEach(t=>{ if(!corrido && (est(t)<=5 || !soma || soma+est(t)<=CASA_MIN)){ cabe.push(t); soma+=est(t); } else sobra.push(t); });
  return { h, corrido, fixas: corrido?fixas.filter(t=>t.essencial||cFeita(t,h)):fixas, feitas, cabe, sobra };
}
function cProjecao(ate){                                              // previsão: dia -> atividades que voltam
  const h=todayISO(), out={}, vai={};
  const datas=t=>{ if(vai[t.id]) return vai[t.id]; const r=vai[t.id]=[]; let d=cProx(t); if(d<h) d=h;
    const m=t.depois&&cT(t.depois);
    if(m&&cRod(m)){ if(d<=ate) r.push(d); datas(m).forEach(x=>{ const y=cMais(x,1); if(y>d&&y<=ate) r.push(y); }); return r; }
    for(let i=0;d<=ate&&i<400;i++){ r.push(d); d=cSoma(t,d); } return r; };
  S.casa.tarefas.filter(cRod).forEach(t=>datas(t).forEach(d=>(out[d]=out[d]||[]).push(t)));
  return out;
}
function cEventos(iso,proj){                                          // sem as de todo dia
  const h=todayISO(), l=S.casa.tarefas.filter(t=>(t.freq==='dias'&&cFixa(t,iso)) || (t.freq!=='diaria'&&t.freq!=='dias'&&cFeita(t,iso)));
  return iso>=h ? l.concat((proj[iso]||[]).filter(t=>!l.includes(t))) : l;
}
function cStatus(iso){                                                // cor do dia, pelas fixas (mesma regra da Rotina)
  const h=todayISO(), fx=S.casa.tarefas.filter(t=>cFixa(t,iso)), n=fx.filter(t=>cFeita(t,iso)).length;
  if(iso>h || !fx.length) return '';
  if(n===fx.length) return 'all';
  if(n || S.casa.tarefas.some(t=>cRod(t)&&cFeita(t,iso))) return 'part';
  return iso<h ? 'miss' : '';
}
function cQuando(t){                                                  // "hoje", "amanhã", "2 dias de atraso"…
  const h=todayISO();
  if(t.freq==='quando'){ const u=_casaUlt[t.id]; if(!u) return 'ainda não marcada'; const n=cDif(u,h); return n===0?'feita hoje':n===1?'feita ontem':`feita há ${n} dias`; }
  if(t.freq==='diaria') return cFeita(t,h)?'feita hoje':'hoje';
  if(t.freq==='dias') return (t.dias||[]).slice().sort((a,b)=>(a||7)-(b||7)).map(d=>DOW[d]).join(' e ');
  const p=cProx(t), n=cDif(h,p); if(n<0) return `${-n} ${n===-1?'dia':'dias'} de atraso`;
  return n===0?'hoje':n===1?'amanhã':n<7?DOW[parseISO(p).getDay()]:`${p.slice(8)}/${p.slice(5,7)}${p.slice(0,4)===h.slice(0,4)?'':'/'+p.slice(0,4)}`;
}

/* ---------- telas ---------- */
function cLinha(t,iso,op={}){
  const ok=cFeita(t,iso), hoje=iso===todayISO(), [emo,cor]=COMODOS[t.comodo]||COMODOS['Casa toda'], q=cQuando(t), md=cMedia(t.id), ab=op.play?cAberto(t.id):0, on=!!(S.casa.cron&&S.casa.cron.id===t.id);
  const feito=S.casa.tempo[t.id+'|'+iso];
  const sub=[t.freq==='dias'?'Toda '+q:cFreq(t.freq), ok&&feito?'levou '+cDur(feito):md?'média '+cDur(md):'', t.freq==='quando'?q:''].filter(Boolean).join(' · ');
  return `<div class="rev casa ${ok?'done':''}" style="border-left-color:${cor}" data-cck="${t.id}|${iso}" role="checkbox" aria-checked="${ok}">
    <span class="rev-emo">${emo}</span>
    <div class="rev-txt"><b>${esc(t.nome)}</b><span>${sub}</span>
      ${!ok&&hoje&&/atraso/.test(q)?`<em class="atr">⏰ ${q}</em>`:''}${t.obs&&!ok&&op.play?`<span class="obs">${esc(t.obs)}</span>`:''}
      ${ab||on?`<strong class="cron ${on?'on':''}" ${ok?'':`data-ccr="${t.id}"`}>${cRel(ab)}</strong>`:''}
      ${op.adia&&!ok&&!on?`<button class="lk" data-cad="${t.id}">Deixar para amanhã ›</button>`:''}</div>
    ${op.play&&!ok?`<button class="pl ${on?'on':''}" data-cpl="${t.id}" aria-label="${on?'Pausar':'Contar o tempo'}: ${esc(t.nome)}">${on?'❚❚':'▶'}</button>`:''}
    <span class="rcheck ${ok?'on':''}">${ok?'✓':''}</span></div>`;
}
function viewCasa(){
  ensureCasa(); cIndice();
  const seg=`<div class="seg">${[['hoje','✅ Hoje'],['semana','🗓️ Semana'],['mes','📆 Mês'],['todas','📋 Todas']].map(([k,l])=>`<button data-cview="${k}" class="${casaView===k?'on':''}">${l}</button>`).join('')}</div>`;
  return seg+{hoje:casaHoje,semana:casaSemana,mes:casaMes,todas:casaTodas}[casaView]();
}
function casaHoje(){
  const D=cDoDia(), h=D.h, d=new Date(), am=cMais(h,1), l=D.fixas.concat(D.feitas,D.cabe), n=l.filter(t=>cFeita(t,h)).length, pct=l.length?Math.round(n/l.length*100):0, tot=cHoje();
  const vesp=S.casa.tarefas.filter(t=>t.vespera&&t.freq==='dias'&&cFixa(t,am)), qd=S.casa.tarefas.filter(t=>t.freq==='quando');
  const rot=D.cabe.concat(D.feitas), ln=(t,adia)=>cLinha(t,h,{play:1,adia});
  return `
  <div class="card center" style="background:var(--grad);color:#fff">
    <div class="small" style="opacity:.95">${DOW_full(DOWK_SEG[(d.getDay()+6)%7])}, ${pad(d.getDate())}/${pad(d.getMonth()+1)}</div>
    <div class="big-num" style="color:#fff;margin:4px 0 10px">${n} de ${l.length}</div>
    <div class="progress" style="height:10px;background:rgba(255,255,255,.35)"><span style="width:${pct}%;background:#fff"></span></div>
    <div class="small" style="opacity:.95;margin-top:8px">${pct===100&&l.length?'Tudo feito por hoje! 🎉':'atividades da casa feitas hoje'}${tot||S.casa.cron?` · ⏱️ <b data-ctot>${cRel(tot)}</b>`:''}</div>
  </div>
  ${vesp.length?`<div class="banner"><span class="emo">🔔</span><div class="txt"><b>Amanhã:</b> ${vesp.map(t=>esc(t.nome)).join(', ')}. Deixe pronto hoje à noite.</div></div>`:''}
  <button class="btn ${D.corrido?'gold':'soft'} sm" data-ccor="1" style="width:100%">${D.corrido?'🏃 Dia corrido: só o essencial (toque para voltar)':'🏃 Hoje o dia está corrido: só o essencial'}</button>
  <div class="section-title">Fixas do dia</div>
  <div class="card casa-l">${D.fixas.map(t=>ln(t)).join('')||'<div class="muted small center">Nenhuma atividade fixa hoje.</div>'}</div>
  ${D.corrido&&!rot.length?'':`<div class="section-title">Para hoje</div>
  <div class="card casa-l">${rot.map(t=>ln(t,1)).join('')||'<div class="muted small center">Nada mais para hoje. A casa está em dia! ✨</div>'}</div>`}
  ${D.sobra.length?`<div class="section-title">${D.corrido?'Podem esperar':'Se sobrar tempo'}</div>
  <div class="card casa-l">${D.sobra.map(t=>ln(t,1)).join('')}</div>`:''}
  ${qd.length?`<div class="section-title">Quando precisar</div><div class="card casa-l">${qd.map(t=>ln(t)).join('')}</div>`:''}
  <button class="btn ghost" data-cnew="1" style="margin:14px 0 6px">＋ Nova atividade</button>`;
}
function cNav(titulo,sub,hoje){ return `<div class="cal-head" style="margin-bottom:6px"><button class="btn soft sm" data-cnav="-1">‹</button><div class="center"><b>${titulo}</b><div class="small muted">${sub}</div></div><button class="btn soft sm" data-cnav="1">›</button></div>${hoje?'':'<button class="btn soft sm" data-chj="1" style="width:100%;margin-bottom:4px">Voltar para hoje</button>'}`; }
function casaSemana(){
  const days=weekDaysOf(casaRef), h=todayISO(), a=parseISO(days[0]), b=parseISO(days[6]), proj=cProjecao(days[6]), dl=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'], esta=days.includes(h);
  return `<div class="card" style="padding:14px">${cNav(`${pad(a.getDate())} ${MESES[a.getMonth()]} – ${pad(b.getDate())} ${MESES[b.getMonth()]}`,esta?'Esta semana':b.getFullYear(),esta)}
    <div class="small muted center">As de todo dia ficam em Hoje. Os próximos dias são previsão.</div></div>
  <div class="card" style="padding:8px 14px">${days.map((iso,i)=>{ const ev=cEventos(iso,proj), n=ev.filter(t=>cFeita(t,iso)).length;
    return `<div class="rday ${iso===h?'today':''}"><div class="rday-h"><div class="rday-n"><span>${dl[i]}</span><b>${parseISO(iso).getDate()}</b></div><div class="small muted" style="margin-left:auto">${ev.length?(iso>h?`${ev.length} prevista${ev.length>1?'s':''}`:`${n}/${ev.length} feitas`):'livre'}</div></div>${ev.map(t=>cLinha(t,iso)).join('')}</div>`; }).join('')}</div>`;
}
function casaMes(){
  const y=casaRef.getFullYear(), m=casaRef.getMonth(), mk=`${y}-${pad(m+1)}`, h=todayISO(), lead=(new Date(y,m,1).getDay()+6)%7, dim=new Date(y,m+1,0).getDate(), proj=cProjecao(`${mk}-${pad(dim)}`);
  if(!casaSel || casaSel.slice(0,7)!==mk) casaSel=h.slice(0,7)===mk?h:`${mk}-01`;
  let cells='<div class="cal-cell other"></div>'.repeat(lead);
  for(let d=1;d<=dim;d++){ const iso=`${mk}-${pad(d)}`, ev=cEventos(iso,proj);
    cells+=`<div class="cal-cell rc ${ev.length?'has':''} ${iso===h?'today':''} ${iso===casaSel?'sel':''} ${cStatus(iso)}" style="--i:${d}" data-csel="${iso}"><span>${d}</span><div class="cal-dots">${ev.slice(0,4).map(t=>`<i style="background:${(COMODOS[t.comodo]||COMODOS['Casa toda'])[1]};${cFeita(t,iso)?'':'opacity:.4'}"></i>`).join('')}</div>${ev.length>4?`<small>+${ev.length-4}</small>`:''}</div>`; }
  const s=parseISO(casaSel), evS=S.casa.tarefas.filter(t=>t.freq==='diaria'&&cFixa(t,casaSel)).concat(cEventos(casaSel,proj));
  return `<div class="card" style="padding:14px">${cNav(`${MESES_LONG[m]} ${y}`,'Toque num dia para ver',h.slice(0,7)===mk)}
    <div class="cal-grid fxv" style="margin-top:10px">${['S','T','Q','Q','S','S','D'].map(x=>`<div class="cal-dow">${x}</div>`).join('')}${cells}</div>
    <div class="row small muted" style="gap:14px;margin-top:10px;justify-content:center"><span><i class="lg all"></i> fixas feitas</span><span><i class="lg part"></i> em parte</span><span><i class="lg miss"></i> não feito</span></div></div>
  <div class="section-title">${casaSel===h?'Hoje':`${DOW[s.getDay()]}, ${s.getDate()} de ${MESES_LONG[s.getMonth()]}`}</div>
  <div class="card casa-l">${evS.map(t=>cLinha(t,casaSel)).join('')||'<div class="muted small center" style="padding:8px">Nada neste dia 🌤️</div>'}</div>`;
}
function casaTodas(){
  const peso=t=>t.freq==='diaria'?0:t.freq==='dias'?.5:t.freq==='quando'?1e6:cDias(t), g=new Map();
  S.casa.tarefas.slice().sort((a,b)=>peso(a)-peso(b)||(cRod(a)&&cRod(b)?cProx(a).localeCompare(cProx(b)):0)).forEach(t=>g.set(t.freq,(g.get(t.freq)||[]).concat(t)));
  return `<button class="btn gold" data-cnew="1" style="margin-bottom:4px">＋ Nova atividade</button>`+[...g].map(([f,l])=>`<div class="section-title">${cFreq(f)} <span class="muted small" style="margin-left:auto;font-weight:500">${l.length}</span></div>
  <div class="card casa-l">${l.map(t=>{ const [emo,cor]=COMODOS[t.comodo]||COMODOS['Casa toda'], q=cQuando(t), md=cMedia(t.id);
    return `<div class="rev casa" style="border-left-color:${cor}" data-ced="${t.id}" role="button"><span class="rev-emo">${emo}</span><div class="rev-txt"><b>${esc(t.nome)}</b><span>${/atraso/.test(q)?`<em class="atr">${q}</em>`:(cRod(t)?'Próxima: ':'')+q}${md?' · média '+cDur(md):''}</span></div><span>✏️</span></div>`; }).join('')}</div>`).join('');
}
function bindCasa(){
  const on=(a,f)=>document.querySelectorAll(`[data-${a}]`).forEach(b=>b.onclick=e=>{ e.stopPropagation(); f(b.dataset[a],b); });
  on('cview',v=>{ casaView=v; casaRef=new Date(); casaSel=null; _reFx=true; render(); window.scrollTo(0,0); });
  on('cnav',n=>{ casaRef = casaView==='mes' ? new Date(casaRef.getFullYear(),casaRef.getMonth()+Number(n),1) : parseISO(cMais(toISO(casaRef),7*n)); casaSel=null; _reFx=true; render(); });
  on('chj',()=>{ casaRef=new Date(); casaSel=null; _reFx=true; render(); });
  on('csel',v=>{ casaSel=v; render(); });
  on('cck',v=>{ const i=v.lastIndexOf('|'), iso=v.slice(i+1), t=cT(v.slice(0,i)); if(!t) return;
    if(iso>todayISO()){ toast('Esse dia ainda não chegou 🙂'); return; }
    const era=cFeita(t,iso); cMarca(t,iso); if(!era){ toast('Muito bem! ✓'); _pop=`[data-cck="${v}"]`; } render(); });
  on('cpl',id=>{ cPlay(id); render(); });
  on('cad',id=>{ cAdia(cT(id)); toast('Ficou para amanhã 🌙'); render(); });
  on('ccor',()=>{ const h=todayISO(); S.casa.corrido=S.casa.corrido===h?'':h; cSalva(); render(); });
  on('ced',id=>sheetCasa(id)); on('cnew',()=>sheetCasa());
}
setInterval(()=>{ if(route!=='casa' || !S.casa || !S.casa.cron) return;
  document.querySelectorAll('[data-ccr]').forEach(e=>{ e.textContent=cRel(cAberto(e.dataset.ccr)); });
  const t=document.querySelector('[data-ctot]'); if(t) t.textContent=cRel(cHoje()); },1000);

/* ---------- criar / editar ---------- */
function sheetCasa(id){
  ensureCasa(); cIndice();
  const t=id?cT(id):null; if(id&&!t) return;
  const f0=t?t.freq:'1s', padrao=CASA_FREQ.some(x=>x[0]===f0), [n0,u0]=!padrao?cNum(f0):[4,'s'], prox0=t&&cRod(t)?cProx(t):todayISO(); let dias=(t&&t.dias||[]).slice();
  const op=(l,v)=>l.map(([a,b])=>`<option value="${a}" ${String(v)===String(a)?'selected':''}>${b}</option>`).join(''), dw=[1,2,3,4,5,6,0];
  openSheet(`<h3>${t?'Editar atividade da casa':'Nova atividade da casa'}</h3>
    ${fieldText('cnome','O que fazer',t?t.nome:'')}
    <label class="field"><span class="flabel">Onde</span><select id="f-ccom">${op(Object.keys(COMODOS).map(c=>[c,COMODOS[c][0]+' '+c]),t?t.comodo:'Casa toda')}</select></label>
    <label class="field"><span class="flabel">De quanto em quanto tempo</span><select id="f-cfreq">${op(CASA_FREQ,padrao?f0:'outro')}</select></label>
    <div id="cOutro" class="grid2">${fieldNum('cn','A cada',n0)}<label class="field"><span class="flabel">Período</span><select id="f-cu">${op([['d','dias'],['s','semanas'],['m','meses']],u0)}</select></label></div>
    <div id="cDiasW"><div class="field"><span class="flabel">Quais dias?</span><div class="rstrip" id="cDias">${dw.map(d=>`<button type="button" class="rdot" data-d="${d}">${DOW[d]}</button>`).join('')}</div></div>
      <label class="repcheck"><input type="checkbox" id="f-cvesp" ${t&&t.vespera?'checked':''}> Lembrar na véspera</label></div>
    <div id="cProxW">${fieldDate('cprox','Próxima vez',prox0)}</div>
    <div id="cPrefW"><label class="field"><span class="flabel">Dia da semana preferido (opcional)</span><select id="f-cdia">${op([['','Qualquer dia']].concat(dw.map(d=>[d,DOW[d]])),t&&t.dia!=null?t.dia:'')}</select></label></div>
    ${fieldText('cobs','Observação (opcional)',t?t.obs:'')}
    <label class="repcheck" id="cEssW"><input type="checkbox" id="f-cess" ${t&&t.essencial?'checked':''}> Essencial: aparece até no dia corrido</label>
    <button class="btn gold" id="cSave">${t?'Salvar':'Adicionar'}</button>
    ${t?'<button class="btn soft" id="cDel" style="margin-top:10px">🗑️ Remover</button>':''}`);
  const $=x=>document.getElementById(x), freq=()=>{ const v=$('f-cfreq').value; return v==='outro' ? Math.min(365,Math.max(1,Math.round(+$('f-cn').value)||1))+$('f-cu').value : v; };
  const pinta=()=>{ const f=freq(), r=cRod({freq:f}), v=(x,s)=>{ $(x).style.display=s?'':'none'; };
    v('cOutro',$('f-cfreq').value==='outro'); v('cDiasW',f==='dias'); v('cProxW',r); v('cPrefW',r&&cDias({freq:f})>=7); v('cEssW',f==='diaria'||f==='dias');
    document.querySelectorAll('#cDias .rdot').forEach(b=>b.classList.toggle('on',dias.includes(+b.dataset.d))); };
  ['f-cfreq','f-cu','f-cn'].forEach(x=>{ $(x).onchange=pinta; });
  document.querySelectorAll('#cDias .rdot').forEach(b=>b.onclick=()=>{ const d=+b.dataset.d; dias=dias.includes(d)?dias.filter(x=>x!==d):dias.concat(d); pinta(); });
  pinta();
  $('cSave').onclick=()=>{
    const nome=$('f-cnome').value.trim(), f=freq(), r=cRod({freq:f}); if(!nome){ toast('Escreva a atividade 🙂'); return; }
    if(f==='dias'&&!dias.length){ toast('Escolha pelo menos um dia 🙂'); return; }
    const o=t||{ id:uid(), min:15, desde:todayISO() }, dia=$('f-cdia').value, prox=$('f-cprox').value||todayISO();
    if(!r) delete o.prox; else if(!t||prox!==prox0||f!==f0) o.prox=prox;
    Object.assign(o,{ nome, comodo:$('f-ccom').value, freq:f, obs:$('f-cobs').value.trim() });
    const fx=f==='diaria'||f==='dias', poe=(k,c,v)=>{ if(c) o[k]=v; else delete o[k]; };
    poe('dias',f==='dias',dias.slice().sort()); poe('vespera',f==='dias'&&$('f-cvesp').checked,true); poe('essencial',fx&&$('f-cess').checked,true); poe('dia',r&&cDias({freq:f})>=7&&dia!=='',+dia);
    if(!t) S.casa.tarefas.push(o);
    cSalva(); closeSheet(); toast(t?'Atividade atualizada 🏠':'Atividade adicionada 🏠'); render();
  };
  if(t) $('cDel').onclick=()=>{ closeSheet(); confirmSheet(`Remover "${esc(t.nome)}" da casa?`,'Remover',()=>{ if(S.casa.cron&&S.casa.cron.id===t.id) S.casa.cron=null; S.casa.tarefas=S.casa.tarefas.filter(x=>x.id!==t.id); cSalva(); render(); }); };
}
