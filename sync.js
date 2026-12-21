/* sync.js — modo offline: o app abre com os dados do aparelho e sincroniza quando houver internet.
   A junção é de três vias: compara o que está no aparelho e o que está na nuvem com a última versão
   sincronizada ("base"), item por item, para não perder o que foi feito em dois aparelhos. */
'use strict';

/* ---------- Junção (funções puras) ---------- */
const isObj = x => !!x && typeof x==='object' && !Array.isArray(x);
function eqD(a,b){                                   // igualdade profunda, sem depender da ordem das chaves (o banco reordena)
  if(a===b) return true;
  if(Array.isArray(a)&&Array.isArray(b)) return a.length===b.length && a.every((x,i)=>eqD(x,b[i]));
  if(!isObj(a)||!isObj(b)) return false;
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(!eqD(a[k],b[k])) return false;
  return true;
}
function chaveItem(x){ return !isObj(x) ? null : x.id!=null ? 'i:'+x.id : x.nome!=null ? 'n:'+x.nome : x.date!=null ? 'd:'+x.date+'|'+(x.note||'') : null; }
function porChave(arr){ const m=new Map(); for(const x of arr||[]){ const k=chaveItem(x); if(k===null||m.has(k)) return null; m.set(k,x); } return m; }
function junta(b,l,c,pref,nome){                     // b=base, l=aparelho, c=nuvem; undefined = não existe
  if(eqD(l,c)) return l;
  if(eqD(l,b)) return c;                             // só a nuvem mudou
  if(eqD(c,b)) return l;                             // só o aparelho mudou
  if(l===undefined) return c; if(c===undefined) return l;   // apagado de um lado e alterado do outro: mantém
  const lado = pref==='l' ? l : c;
  if(nome==='timerState'||nome==='cron') return lado;   // o cronômetro só faz sentido inteiro
  if(Array.isArray(l)&&Array.isArray(c)){
    const L=porChave(l), C=porChave(c), B=porChave(Array.isArray(b)?b:[])||new Map(); if(!L||!C) return lado;
    const out=[]; for(const k of new Set([...(pref==='l'?L:C).keys(),...(pref==='l'?C:L).keys()])){ const v=junta(B.get(k),L.get(k),C.get(k),pref); if(v!==undefined) out.push(v); }
    if(nome==='history') out.sort((x,y)=>String(y.date).localeCompare(String(x.date)));
    return out;
  }
  if(isObj(l)&&isObj(c)){
    const B=isObj(b)?b:{}, out={}; for(const k of new Set([...Object.keys(l),...Object.keys(c)])){ const v=junta(B[k],l[k],c[k],pref,k); if(v!==undefined) out[k]=v; }
    return out;
  }
  return lado;
}
const semHora = s => Object.assign({},s,{ meta:Object.assign({},s.meta,{updatedAt:0}) });
const mesmoConteudo = (a,b) => eqD(semHora(a),semHora(b));
const horaDe = s => (s && s.meta && s.meta.updatedAt) || '';
function juntaEstados(base,local,nuvem){
  if(local.casa && nuvem.casa && !!local.casa.novo!==!!nuvem.casa.novo){   // lista inicial intocada nunca passa por cima da que já foi usada
    if(local.casa.novo) local=Object.assign({},local,{casa:nuvem.casa}); else nuvem=Object.assign({},nuvem,{casa:local.casa});
  }
  const m=junta(base,local,nuvem, horaDe(local)>=horaDe(nuvem)?'l':'c');
  if(m.goals && Array.isArray(m.goals.items)){       // metas padrão criadas em dois aparelhos: não repete
    const vistas=new Set(); m.goals=Object.assign({},m.goals,{ items:m.goals.items.filter(g=>{ const k=JSON.stringify([g.ano,g.titulo,g.area,g.nota||'']); if(vistas.has(k)) return false; vistas.add(k); return true; }) });
  }
  m.meta=Object.assign({},m.meta,{ updatedAt: mesmoConteudo(m,nuvem) ? horaDe(nuvem) : new Date().toISOString() });
  return m;
}
if(typeof module!=='undefined') module.exports={ junta, juntaEstados, eqD, mesmoConteudo };

/* ---------- Aparelho: dono dos dados, base e pendências ---------- */
const K_BASE='ministerio.base', K_DONO='ministerio.dono', K_PEND='ministerio.pend';
const lsGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const lsSet = (k,v) => { try{ v==null ? localStorage.removeItem(k) : localStorage.setItem(k,v); return true; }catch(e){ return false; } };
const lsJson = k => { try{ return JSON.parse(lsGet(k)); }catch(e){ return null; } };
const copia = x => JSON.parse(JSON.stringify(x));
const temPendencia = () => !!lsGet(K_PEND);
function gravaBase(s){ if(!lsSet(K_BASE, JSON.stringify({s}))) lsSet(K_BASE,null); }

// Prepara os dados do aparelho para este usuário. Outra conta no mesmo aparelho: guarda os dados de cada uma separados.
function abreLocal(userId){
  const dono=lsGet(K_DONO);
  if(dono && dono!==userId){
    [STORE_KEY,K_BASE,K_PEND].forEach(k=>{ lsSet(k+':'+dono, lsGet(k)); lsSet(k, lsGet(k+':'+userId)); lsSet(k+':'+userId,null); });
    S=load();
  }
  lsSet(K_DONO,userId);
  if(!lsGet(K_BASE)) lsSet(K_BASE, JSON.stringify({ prov:1, s:lsJson(STORE_KEY)||{} }));   // ainda sem base: parte do que havia no aparelho
  try{ navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(()=>{}); }catch(e){}
}
function baseContra(nuvem){
  const b=lsJson(K_BASE); if(!b||!b.s) return nuvem;
  if(!b.prov) return b.s;
  if(!horaDe(b.s)) return defaultState();                      // aparelho novo: tudo o que está na nuvem é novidade
  return horaDe(nuvem)>=horaDe(b.s) ? b.s : nuvem;             // vale o mais recente, como sempre foi
}

/* ---------- Sincronização ---------- */
let _sinc=null, _denovo=false, _tSinc=null, _iniciado=false, _semNet=false;
const comLimite = (p,ms) => Promise.race([p, new Promise((_,r)=>setTimeout(()=>r(new Error('tempo esgotado')),ms))]);
// não troca os dados por baixo de uma janela aberta ou de um campo sendo digitado
const ocupada = () => _iniciado && (!!document.getElementById('sheet') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||''));
function agendaSinc(ms){ clearTimeout(_tSinc); _tSinc=setTimeout(sincroniza,ms); }
window.schedulePush = function(){ if(!lsGet(K_DONO) || !window.cloudLoggedIn()) return; lsSet(K_PEND,'1'); agendaSinc(1500); };
function sincroniza(){
  if(_sinc){ _denovo=true; return _sinc; }
  clearTimeout(_tSinc);
  _sinc=umaSinc().catch(e=>{ console.warn('sincroniza',e); return false; }).then(ok=>{ _sinc=null; mostraRede(ok); if(_denovo){ _denovo=false; agendaSinc(300); } return ok; });
  return _sinc;
}
async function umaSinc(){
  const dono=lsGet(K_DONO); if(!dono) return false;
  if(navigator.onLine===false) return false;
  const ses=await comLimite(window.cloudGetSession(),15000);
  if(!ses || !ses.user || ses.user.id!==dono) return false;
  for(let i=0;i<4;i++){
    const res=await comLimite(window.cloudPull(),15000);
    if(res.status!=='ok' && res.status!=='none') return false;
    if(lsGet(K_DONO)!==dono) return false;                     // trocou de conta no meio do caminho
    const antes=copia(S), nuvem=res.status==='ok' ? res.row.data : null;
    const novo = nuvem ? copia(juntaEstados(baseContra(nuvem),antes,nuvem)) : antes;
    if(!nuvem || !mesmoConteudo(novo,nuvem)){
      const r=await comLimite(window.cloudSave(novo, nuvem?res.row.updated_at:null),15000);
      if(r==='conflito') continue;                             // outro aparelho gravou agora: lê de novo e junta
      if(r!=='ok') return false;
    }
    if(lsGet(K_DONO)!==dono) return false;
    const mudou=!mesmoConteudo(copia(S),antes);                // mexeu no app enquanto enviava
    const alvo = mudou ? copia(juntaEstados(antes,copia(S),novo)) : novo;
    if(!mesmoConteudo(alvo,copia(S))){
      if(ocupada()){ agendaSinc(3000); return true; }          // aplica depois; a base antiga continua valendo
      const crono=!eqD(alvo.timerState,S.timerState);
      S=Object.assign(defaultState(),alvo); save(true);
      if(_iniciado){ if(crono){ stopTick(); hydrateTimer(); } render(); }
    } else { S.meta=S.meta||{}; S.meta.updatedAt=horaDe(alvo); save(true); }
    gravaBase(novo);
    if(mudou){ lsSet(K_PEND,'1'); agendaSinc(1500); } else lsSet(K_PEND,null);
    return true;
  }
  agendaSinc(5000); return true;
}

/* ---------- Aviso discreto ---------- */
function mostraRede(ok){
  if(!_iniciado) return;
  let el=document.getElementById('rede');
  if(ok && !_semNet) return;
  if(!el){ el=document.createElement('div'); el.id='rede'; el.setAttribute('role','status'); document.body.appendChild(el); }
  if(ok){ _semNet=false; el.className='ok'; el.textContent='☁️ Sincronizado'; setTimeout(()=>{ if(!_semNet) el.remove(); },2600); }
  else { _semNet=true; el.className=''; el.textContent=(navigator.onLine===false?'📴 Sem internet':'📶 Sem conexão')+' · salvo no celular'; }
}
window.addEventListener('offline',()=>mostraRede(false));
window.addEventListener('online',()=>{ if(_iniciado) agendaSinc(500); });
document.addEventListener('visibilitychange',()=>{ if(!_iniciado) return; if(!document.hidden || temPendencia()) sincroniza(); });
setInterval(()=>{ if(_iniciado && !document.hidden && (_semNet||temPendencia())) sincroniza(); },30000);
