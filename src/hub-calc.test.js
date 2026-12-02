import test from 'node:test';import assert from 'node:assert/strict';
import {detectSubscriptions,monthCalendar,cardView,normName} from './hub-calc.js';
test('normaliza nome ignorando acento, números e parcela',()=>{
 assert.equal(normName('Netflix 12/2026'),'netflix');assert.equal(normName('  PIX Açaí 3/10 '),'pix acai');
});
test('detecta assinatura que se repete em meses diferentes',()=>{
 const tx=[{type:'gasto',description:'Netflix',amount:55.9,date:'2026-09-10'},{type:'gasto',description:'netflix',amount:55.9,date:'2026-10-10'},{type:'gasto',description:'Mercado',amount:200,date:'2026-10-02'},{type:'gasto',description:'Mercado',amount:90,date:'2026-11-02'},{type:'entrada',description:'Salário',amount:3000,date:'2026-10-05'},{type:'entrada',description:'Salário',amount:3000,date:'2026-11-05'}];
 const r=detectSubscriptions(tx,[]);assert.equal(r.length,1);assert.equal(r[0].amount,55.9);assert.equal(r[0].nextDate,'2026-11-10');
 assert.equal(detectSubscriptions(tx,[{name:'Netflix'}]).length,0);
});
test('mesma cobrança no mesmo mês não é assinatura',()=>{
 assert.equal(detectSubscriptions([{type:'gasto',description:'Uber',amount:20,date:'2026-10-01'},{type:'gasto',description:'Uber',amount:20,date:'2026-10-09'}]).length,0);
});
test('calendário soma entradas e saídas por dia',()=>{
 const c=monthCalendar([{type:'entrada',amount:100,date:'2026-10-04'},{type:'gasto',amount:30,date:'2026-10-04'},{type:'gasto',amount:5,date:'2026-11-01'}],2026,10);
 assert.equal(c.days.length,31);assert.equal(c.days[3].in,100);assert.equal(c.days[3].out,30);assert.equal(c.balance,70);
});
test('cartão: uso, vencimento e parcelas',()=>{
 const v=cardView({id:'a',limit_amount:1000,used:510,due_day:4},[{card_id:'a',total_amount:300,installment_count:3,paid_count:1}],new Date(2026,9,25));
 assert.equal(v.pct,51);assert.equal(v.tone,'warn');assert.equal(v.days,10);assert.equal(v.monthly,100);assert.equal(v.available,490);
});
