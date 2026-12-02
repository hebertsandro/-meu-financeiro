import React,{useEffect,useMemo,useState} from 'react';
import {CreditCard,Landmark,Link2,RefreshCw,Sparkles,ChevronLeft,ChevronRight,Plus,ShieldCheck} from 'lucide-react';
import {supabase} from './supabase';
import {detectSubscriptions,monthCalendar,cardView} from './hub-calc';
import './nexus-hub.css';

const brl=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const short=v=>{v=Number(v)||0;return v>=1000?(v/1000).toFixed(v>=10000?0:1).replace('.',',')+'k':String(Math.round(v))};
const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const PLUGGY_JS='https://cdn.pluggy.ai/pluggy-connect/v2.8.2/pluggy-connect.js';
const loadScript=src=>new Promise((ok,no)=>{if(window.PluggyConnect)return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('script'));document.head.appendChild(s)});

export default function NexusFinanceHub({data,session,onAddSubscription,onAddCard,onRefresh}){
 const now=new Date(),[ym,setYm]=useState({y:now.getFullYear(),m:now.getMonth()+1}),[sel,setSel]=useState(null),[conns,setConns]=useState([]),[accs,setAccs]=useState([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[adding,setAdding]=useState('');
 const uid=session?.user?.id;
 const load=async()=>{if(!supabase||!uid)return;const [c,a]=await Promise.all([supabase.from('of_connections').select('*').eq('user_id',uid).order('created_at',{ascending:false}),supabase.from('of_accounts').select('*').eq('user_id',uid).order('name')]);if(!c.error)setConns(c.data||[]);if(!a.error)setAccs(a.data||[])};
 useEffect(()=>{load()},[uid]);// eslint-disable-line
 const cards=useMemo(()=>(data.cards||[]).map(c=>({c,v:cardView(c,data.installments||[])})),[data.cards,data.installments]);
 const subsActive=(data.subscriptions||[]).filter(s=>s.status==='Ativa');
 const sugg=useMemo(()=>detectSubscriptions(data.transactions||[],data.subscriptions||[]),[data.transactions,data.subscriptions]);
 const cal=useMemo(()=>monthCalendar(data.transactions||[],ym.y,ym.m),[data.transactions,ym]);
 const maxDay=Math.max(1,...cal.days.map(d=>Math.max(d.in,d.out)));
 const move=d=>setYm(p=>{const t=new Date(p.y,p.m-1+d,1);return {y:t.getFullYear(),m:t.getMonth()+1}});
 const selDay=sel?cal.days[sel-1]:null;
 const addSug=async s=>{setAdding(s.key);const ok=await onAddSubscription({name:s.name,amount:s.amount,frequency:'mensal',next_charge_date:s.nextDate,card_id:null,status:'Ativa'});setAdding('');if(ok)onRefresh?.()};
 const connect=async()=>{
  setMsg('');setBusy(true);
  try{
   const {data:r,error}=await supabase.functions.invoke('of-connect',{body:{action:'token'}});
   if(error||!r?.accessToken){const code=r?.error||error?.context?.error||'';setMsg(code==='not_configured'||/not_configured/.test(String(error?.message||''))?'O Open Finance ainda não foi ativado neste app: falta cadastrar a chave do provedor (Pluggy). Seus dados não foram enviados a ninguém.':'Não consegui iniciar a conexão agora. Tente de novo em instantes.');setBusy(false);return}
   await loadScript(PLUGGY_JS);
   const w=new window.PluggyConnect({connectToken:r.accessToken,includeSandbox:false,onSuccess:async({item})=>{setMsg('Conectado. Importando suas contas…');const s=await supabase.functions.invoke('of-connect',{body:{action:'sync',itemId:item.id}});setMsg(s.error?'Conectou, mas a importação falhou. Tente atualizar.':'Contas importadas.');await load();onRefresh?.()},onError:()=>setMsg('A conexão foi cancelada ou falhou.')});
   w.init();
  }catch{setMsg('Não consegui abrir a conexão com o banco neste aparelho.')}
  setBusy(false);
 };
 const resync=async c=>{setBusy(true);const s=await supabase.functions.invoke('of-connect',{body:{action:'sync',itemId:c.item_id}});setMsg(s.error?'Não foi possível atualizar agora.':'Atualizado.');await load();onRefresh?.();setBusy(false)};
 const pad=Array.from({length:cal.firstWeekday});
 return <div className="nxh">
  <section className="nxh-sec nxh-of">
   <div className="nxh-ofi"><Landmark size={22}/></div>
   <div className="nxh-oft"><b>{conns.length?'Bancos conectados':'Conecte seus bancos'}</b><small>{conns.length?conns.map(c=>c.institution_name||'Banco').join(' · '):'Open Finance: veja contas e cartões reais, sem digitar nada.'}</small></div>
   <button type="button" className="nxh-btn" onClick={connect} disabled={busy}><Link2 size={15}/> {conns.length?'Adicionar':'Conectar'}</button>
   {msg&&<p className="nxh-msg" role="status">{msg}</p>}
   <p className="nxh-sec-note"><ShieldCheck size={13}/> Conexão feita pelo Open Finance regulado pelo Banco Central, somente leitura. Você escolhe o que compartilhar e pode revogar no seu banco.</p>
   {accs.length>0&&<div className="nxh-accs">{accs.map(a=><div key={a.id}><span>{a.kind==='credit'?<CreditCard size={15}/>:<Landmark size={15}/>}</span><b>{a.name}</b><em>{a.kind==='credit'?'Fatura '+brl(a.balance):brl(a.balance)}</em></div>)}</div>}
   {conns.length>0&&<button type="button" className="nxh-link" onClick={()=>conns.forEach(resync)} disabled={busy}><RefreshCw size={13}/> Atualizar dados</button>}
  </section>

  <section className="nxh-sec">
   <header><h3>Seus cartões</h3><button type="button" className="nxh-mini" onClick={onAddCard}><Plus size={14}/> Cartão</button></header>
   {cards.length?<div className="nxh-cards">{cards.map(({c,v})=><article key={c.id} className={'nxh-card '+v.tone}><div className="top"><CreditCard size={18}/><b>{c.name}</b></div><strong>{brl(c.used)}</strong><div className="bar"><i style={{width:v.pct+'%'}}/></div><div className="row"><span>{v.pct}% do limite</span><span>{brl(v.available)} livre</span></div>{v.due&&<small className={v.days<=3?'soon':''}>Vence {v.due.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}{v.days===0?' · hoje':v.days===1?' · amanhã':' · em '+v.days+' dias'}</small>}{v.openCount>0&&<small>{v.openCount} parcelada(s) · {brl(v.monthly)}/mês</small>}</article>)}</div>:<p className="nxh-empty">Nenhum cartão ainda. Adicione um para ver limite, fatura e vencimento aqui.</p>}
  </section>

  <section className="nxh-sec">
   <header><h3>Suas assinaturas</h3><small>{subsActive.length} ativas · {sugg.length} sugestões</small></header>
   {subsActive.length>0&&<div className="nxh-subs">{subsActive.map(s=><div key={s.id}><b>{s.name}</b><strong>{brl(s.amount)}</strong><small>{new Date(s.next_charge_date+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','')}</small></div>)}</div>}
   {sugg.length>0?<div className="nxh-sugg"><p><Sparkles size={14}/> Achei cobranças que se repetem nos seus gastos:</p>{sugg.slice(0,6).map(s=><div key={s.key}><span><b>{s.name}</b><small>{s.months} meses seguidos · {brl(s.amount)}</small></span><button type="button" className="nxh-mini" disabled={adding===s.key} onClick={()=>addSug(s)}>{adding===s.key?'…':'Adicionar'}</button></div>)}</div>:!subsActive.length&&<p className="nxh-empty">Quando o mesmo gasto aparecer em meses diferentes (Netflix, Spotify…), eu sugiro cadastrar aqui.</p>}
  </section>

  <section className="nxh-sec">
   <header><h3>Calendário</h3><div className="nxh-mon"><button type="button" onClick={()=>move(-1)} aria-label="Mês anterior"><ChevronLeft size={16}/></button><b>{MONTHS[ym.m-1]} {ym.y}</b><button type="button" onClick={()=>move(1)} aria-label="Próximo mês"><ChevronRight size={16}/></button></div></header>
   <div className="nxh-tot"><span>Entrada <b className="in">{brl(cal.totalIn)}</b></span><span>Saída <b className="out">{brl(cal.totalOut)}</b></span><span>Saldo <b>{brl(cal.balance)}</b></span></div>
   <div className="nxh-cal">{['D','S','T','Q','Q','S','S'].map((w,i)=><i key={i} className="w">{w}</i>)}{pad.map((_,i)=><i key={'p'+i}/>)}{cal.days.map(d=>{const h=d.in||d.out;const k=d.out>=d.in?'out':'in';return <button type="button" key={d.d} className={(h?'has '+k:'')+(sel===d.d?' sel':'')+(ym.y===now.getFullYear()&&ym.m===now.getMonth()+1&&d.d===now.getDate()?' today':'')} style={h?{'--a':.25+.6*Math.max(d.in,d.out)/maxDay}:undefined} onClick={()=>setSel(sel===d.d?null:d.d)}>{d.d}</button>})}</div>
   {selDay&&<p className="nxh-day"><b>Dia {sel}</b> · entrou {brl(selDay.in)} · saiu {brl(selDay.out)}</p>}
  </section>
 </div>;
}
