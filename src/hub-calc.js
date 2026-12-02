// Cálculos da central "Cartões e contas" (sem rede, testáveis).
const ym=d=>String(d).slice(0,7);
export const normName=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\d+\s*\/\s*\d+/g,' ').replace(/[^a-z\s]/g,' ').replace(/\s+/g,' ').trim().split(' ').slice(0,3).join(' ');
const addMonth=iso=>{const [y,m,d]=iso.split('-').map(Number);const t=new Date(Date.UTC(y,m,1));const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10)};
const median=a=>{const s=[...a].sort((x,y)=>x-y);const h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};

// Cobranças que se repetem em meses diferentes com valor parecido.
export function detectSubscriptions(txs,existing=[]){
 const known=new Set(existing.map(s=>normName(s.name)).filter(Boolean));
 const groups=new Map();
 for(const t of txs||[]){
  if(t.type!=='gasto'||!t.date||!(Number(t.amount)>0))continue;
  const k=normName(t.description);if(!k||k.length<3||known.has(k))continue;
  (groups.get(k)||groups.set(k,[]).get(k)).push(t);
 }
 const out=[];
 for(const [key,list] of groups){
  const months=new Set(list.map(t=>ym(t.date)));if(months.size<2)continue;
  const amts=list.map(t=>Number(t.amount)),med=median(amts);
  if(!amts.every(a=>Math.abs(a-med)<=med*.15))continue;
  const last=[...list].sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  out.push({key,name:last.description,amount:Number(last.amount),months:months.size,lastDate:last.date,nextDate:addMonth(String(last.date))});
 }
 return out.sort((a,b)=>b.amount-a.amount);
}

// Entradas e saídas por dia de um mês (month: 1-12).
export function monthCalendar(txs,year,month){
 const key=`${year}-${String(month).padStart(2,'0')}`,n=new Date(year,month,0).getDate();
 const days=Array.from({length:n},(_,i)=>({d:i+1,in:0,out:0}));
 let tin=0,tout=0;
 for(const t of txs||[]){
  if(!t.date||!String(t.date).startsWith(key))continue;
  const day=Number(String(t.date).slice(8,10)),a=Number(t.amount)||0,x=days[day-1];if(!x)continue;
  if(t.type==='entrada'){x.in+=a;tin+=a}else if(t.type==='gasto'){x.out+=a;tout+=a}
 }
 return {days,firstWeekday:new Date(year,month-1,1).getDay(),totalIn:tin,totalOut:tout,balance:tin-tout};
}

// Uso do limite e próximo vencimento de um cartão.
export function cardView(card,installments=[],today=new Date()){
 const limit=Number(card.limit_amount)||0,used=Number(card.used)||0;
 const pct=limit>0?Math.min(100,Math.round(used/limit*100)):0;
 let due=null,days=null;
 if(card.due_day){
  const dd=Number(card.due_day);let d=new Date(today.getFullYear(),today.getMonth(),dd);
  const t0=new Date(today.getFullYear(),today.getMonth(),today.getDate());
  if(d<t0)d=new Date(today.getFullYear(),today.getMonth()+1,dd);
  due=d;days=Math.round((d-t0)/864e5);
 }
 const open=installments.filter(i=>i.card_id===card.id&&Number(i.paid_count||0)<Number(i.installment_count||0));
 const monthly=open.reduce((s,i)=>s+Number(i.total_amount||0)/Math.max(1,Number(i.installment_count||1)),0);
 return {pct,limit,used,available:Math.max(0,limit-used),due,days,openCount:open.length,monthly,tone:pct>=80?'hot':pct>=50?'warn':'ok'};
}
