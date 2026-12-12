import { afterEach, describe, expect, it } from 'vitest';
import { adapt, expense, financials, progress, purchase, replenish, resetAdaptation, sale, seedState, simulate, withdraw } from './domain';
import { useGame } from './store';

afterEach(() => localStorage.clear());

describe('Финансовые операции', () => {
  it('успешно принимает закупку и уменьшает кассу', () => {
    const s=seedState(), n=purchase(s,'p-1',2);
    expect(n.products[0].stock).toBe(24);
    expect(n.stores[0].cashBalance).toBe(s.stores[0].cashBalance-37000);
    expect(n.transactions[0].type).toBe('purchase');
  });
  it('отклоняет закупку при нехватке денег атомарно', () => {
    const s=seedState(), poor={...s,stores:[{...s.stores[0],cashBalance:1}]};
    expect(()=>purchase(poor,'p-1',1)).toThrow();
    expect(poor.products[0].stock).toBe(22);
    expect(poor.transactions).toHaveLength(0);
  });
  it('не использует общий баланс сети для закупки из кассы другой точки', () => {
    const base = seedState();
    const secondStore = { ...base.stores[0], id: 'store-2', name: 'Вторая точка', cashBalance: 0 };
    const multi = {
      ...base,
      stores: [{ ...base.stores[0], cashBalance: 100 }, secondStore],
      products: base.products.map((item) => item.id === 'p-1' ? { ...item, storeId: secondStore.id } : item),
    };
    expect(financials(multi).storeCash).toBe(100);
    expect(() => purchase(multi, 'p-1', 1)).toThrow(/Вторая точка/);
    expect(multi.products.find((item) => item.id === 'p-1')?.stock).toBe(22);
  });
  it('успешно проводит продажу с COGS', () => {
    const s=seedState(), n=sale(s,'p-1',2);
    expect(n.products[0].stock).toBe(20);
    expect(n.stores[0].cashBalance).toBe(2565800);
    expect(n.transactions[0].cogs).toBe(37000);
  });
  it('проводит продажу и записывает кассу именно магазина товара', () => {
    const base = seedState();
    const other = { ...base.stores[0], id: 'store-2', name: 'Вторая точка', cashBalance: 7500 };
    const multi = {
      ...base,
      stores: [base.stores[0], other],
      products: base.products.map((item) => item.id === 'p-1' ? { ...item, storeId: other.id } : item),
    };
    const result = sale(multi, 'p-1');
    expect(result.stores[0].cashBalance).toBe(base.stores[0].cashBalance);
    expect(result.stores[1].cashBalance).toBe(40400);
    expect(result.transactions[0].storeId).toBe('store-2');
    expect(result.transactions[0].cashBefore).toBe(7500);
  });
  it('отклоняет продажу при нехватке остатка атомарно', () => {
    const s=seedState(), empty={...s,products:s.products.map(x=>({...x,stock:0}))};
    expect(()=>sale(empty,'p-1',1)).toThrow();
    expect(empty.stores[0].cashBalance).toBe(s.stores[0].cashBalance);
    expect(empty.transactions).toHaveLength(0);
  });
  it('учитывает вывод владельца отдельно от расходов бизнеса', () => {
    const n=withdraw(seedState(),'store-1',10000);
    expect(n.ownerBalance).toBe(10000);
    expect(financials(n).expenses).toBe(0);
  });
  it('списывает вывод владельца с указанного магазина', () => {
    const base = seedState();
    const other = { ...base.stores[0], id: 'store-2', cashBalance: 90000 };
    const result = withdraw({ ...base, stores: [base.stores[0], other] }, 'store-2', 20000);
    expect(result.stores[0].cashBalance).toBe(base.stores[0].cashBalance);
    expect(result.stores[1].cashBalance).toBe(70000);
    expect(result.transactions[0].storeId).toBe('store-2');
  });
  it('проводит операционный расход и включает его в расходы', () => {
    const n=expense(seedState(),'store-1',5000,'Аренда');
    expect(n.stores[0].cashBalance).toBe(2495000);
    expect(financials(n).expenses).toBe(5000);
  });
  it('считает выручку, COGS и прибыль по транзакциям', () => {
    const s=expense(sale(seedState(),'p-2',2),'store-1',10000,'Свет'), f=financials(s);
    expect(f.revenue).toBe(27800); expect(f.cogs).toBe(13000);
    expect(f.grossProfit).toBe(14800); expect(f.netProfit).toBe(4800);
  });
  it('сверяет остаток кассы с начальным капиталом и журналом', () => {
    const s=withdraw(expense(purchase(sale(seedState(),'p-2',2),'p-1',3),'store-1',10000,'Свет'),'store-1',20000);
    const f=financials(s);
    expect(f.storeCash).toBe(s.initialCapital+f.revenue-55500-10000-20000);
  });
});

describe('Спрос, автоматизация и прогресс', () => {
  it('обновляет оценку спроса по EMA', () => {
    const s=seedState(), n=adapt(s,'p-1',1);
    expect(n.products[0].demandScore).toBeCloseTo(.79);
    expect(n.adaptationEvents[0].gameDay).toBe(s.gameDay);
  });
  it('сбрасывает спрос, не меняя историю транзакций', () => {
    const s=sale(adapt(seedState(),'p-1',1),'p-1',1), n=resetAdaptation(s);
    expect(n.products[0].demandScore).toBe(.72);
    expect(n.transactions).toEqual(s.transactions);
    expect(n.adaptationEvents).toHaveLength(0);
  });
  it('автопополняет товар до цели и записывает событие', () => {
    const s={...seedState(),products:seedState().products.map(p=>p.id==='p-1'?{...p,stock:1}:p)};
    const {state}=replenish(s,{id:'r',productId:'p-1',minimum:5,target:12,enabled:true});
    expect(state.products[0].stock).toBe(12);
    expect(state.automationEvents[0].success).toBe(true);
  });
  it('записывает неудачу автозаказа без отрицательной кассы', () => {
    const base=seedState(), s={...base,stores:[{...base.stores[0],cashBalance:0}],products:base.products.map(p=>p.id==='p-1'?{...p,stock:1}:p)};
    const {state,message}=replenish(s,{id:'r',productId:'p-1',minimum:5,target:12,enabled:true});
    expect(message).toContain('Не хватило'); expect(state.products[0].stock).toBe(1);
    expect(state.stores[0].cashBalance).toBe(0); expect(state.automationEvents[0].success).toBe(false);
  });
  it('симулирует продажи детерминированно, обновляя день и спрос', () => {
    const s=seedState(), a=simulate(s,3,8,3), b=simulate(s,3,8,3);
    const trace=(x:any)=>x.state.transactions.map(({productId,gameDay,cashBefore,stockBefore}:any)=>({productId,gameDay,cashBefore,stockBefore}));
    expect(trace(a)).toEqual(trace(b)); expect(a.state.gameDay).toBe(4);
    expect(a.state.adaptationEvents.length).toBeGreaterThan(0);
    expect(progress(a.state).sales).toBeGreaterThan(0);
  });
  it('разрешает развитие после выполнения обоих требований', () => {
    let s=seedState(); expect(progress(s).canExpand).toBe(false);
    s={...s,transactions:Array.from({length:30},(_,i)=>({id:String(i),type:'sale' as const,storeId:'store-1',unitPrice:100,totalAmount:100,cogs:50,cashBefore:5000000,cashAfter:5000100,gameDay:1,timestamp:''})),stores:[{...s.stores[0],cashBalance:5000000}]};
    expect(progress(s).canExpand).toBe(true);
  });
  it('считает прогресс киоска до цели открытия магазина', () => {
    const s = { ...seedState(), transactions: salesHistory(29) };
    const p = progress(s);
    expect(p.goalTitle).toBe('Превратить киоск в магазин');
    expect(p.requiredSales).toBe(30);
    expect(p.requiredCash).toBe(5000000);
    expect(p.salesPercent).toBe(97);
    expect(p.salesRemaining).toBe(1);
    expect(p.canAdvance).toBe(false);
  });
  it('после перехода в магазин считает новую цель по 100 продажам', () => {
    const base = { ...seedState(), transactions: salesHistory(30), stage: 'shop' as const };
    const p = progress(base);
    expect(p.goalTitle).toBe('Развить сеть');
    expect(p.requiredSales).toBe(100);
    expect(p.requiredCash).toBe(15000000);
    expect(p.salesPercent).toBe(30);
    expect(p.salesRemaining).toBe(70);
    expect(p.canAdvance).toBe(false);
    const ready = progress({
      ...base,
      transactions: salesHistory(100),
      stores: [{ ...base.stores[0], cashBalance: 15000000 }],
    });
    expect(ready.salesPercent).toBe(100);
    expect(ready.salesRemaining).toBe(0);
    expect(ready.canAdvance).toBe(true);
  });
  it('на этапе сети сообщает о максимуме, не меняя баланс и этап', () => {
    const s = { ...seedState(), transactions: salesHistory(100), stage: 'chain' as const };
    const cashBefore = s.stores[0].cashBalance;
    const p = progress(s);
    expect(p.goalTitle).toBe('Максимальный этап достигнут');
    expect(p.hasNextStage).toBe(false);
    expect(p.nextStage).toBeNull();
    expect(p.salesPercent).toBeNull();
    expect(p.salesRemaining).toBeNull();
    expect(p.canAdvance).toBe(false);
    expect(s.stores[0].cashBalance).toBe(cashBefore);
    expect(s.stage).toBe('chain');
  });
});

function salesHistory(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i), type: 'sale' as const, storeId: 'store-1', unitPrice: 100,
    totalAmount: 100, cogs: 50, cashBefore: 5000000, cashAfter: 5000100,
    gameDay: 1, timestamp: '',
  }));
}

it('сохраняет и восстанавливает состояние в версионированном LocalStorage', () => {
  useGame.getState().reset(); useGame.getState().buy('p-1',2);
  const raw=localStorage.getItem('storeflow-v1')!, saved=JSON.parse(raw);
  expect(saved.version).toBe(1); expect(saved.state.products.find((x:any)=>x.id==='p-1').stock).toBe(24);
  useGame.setState(seedState()); localStorage.setItem('storeflow-v1',raw); useGame.persist.rehydrate();
  expect(useGame.getState().products.find(x=>x.id==='p-1')?.stock).toBe(24);
});

