export type Stage = "kiosk" | "shop" | "chain";
export type TxType = "sale" | "purchase" | "withdrawal" | "expense";
export interface Store {
  id: string;
  name: string;
  type: Stage;
  cashBalance: number;
  createdAt: string;
}
export interface Product {
  id: string;
  name: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  demandScore: number;
  storeId: string;
}
export interface Transaction {
  id: string;
  type: TxType;
  storeId: string;
  productId?: string;
  quantity?: number;
  unitPrice: number;
  totalAmount: number;
  cogs?: number;
  stockBefore?: number;
  stockAfter?: number;
  cashBefore: number;
  cashAfter: number;
  gameDay: number;
  timestamp: string;
  metadata?: string;
}
export interface AutomationRule {
  id: string;
  productId: string;
  minimum: number;
  target: number;
  enabled: boolean;
}
export interface AdaptationEvent {
  id: string;
  productId: string;
  oldScore: number;
  newScore: number;
  observed: number;
  reason: string;
  gameDay: number;
}
export interface AutomationEvent {
  id: string;
  productId: string;
  gameDay: number;
  quantity: number;
  success: boolean;
  message: string;
}
export interface State {
  stores: Store[];
  products: Product[];
  transactions: Transaction[];
  ownerBalance: number;
  initialCapital: number;
  gameDay: number;
  stage: Stage;
  automation: AutomationRule[];
  automationEvents: AutomationEvent[];
  adaptationEvents: AdaptationEvent[];
  alpha: number;
  baseline: Record<string, number>;
}
const uid = () => Math.random().toString(36).slice(2, 10);
export const seedState = (): State => {
  const store: Store = {
    id: "store-1",
    name: "Зелёный угол",
    type: "kiosk",
    cashBalance: 2500000,
    createdAt: new Date().toISOString(),
  };
  const defs = [
    ["Кофе в зёрнах", "Напитки", 18500, 32900, 22, 0.72],
    ["Лимонад домашний", "Напитки", 6500, 13900, 36, 0.86],
    ["Шоколад горький", "Сладости", 7200, 15900, 28, 0.68],
    ["Круассан", "Выпечка", 4900, 11900, 18, 0.81],
    ["Чай листовой", "Напитки", 9200, 18900, 14, 0.61],
    ["Печенье овсяное", "Сладости", 3800, 8900, 25, 0.55],
  ] as const;
  const products: Product[] = defs.map((d, i) => ({
    id: `p-${i + 1}`,
    name: d[0],
    category: d[1],
    purchasePrice: d[2],
    sellingPrice: d[3],
    stock: d[4],
    demandScore: d[5],
    storeId: store.id,
  }));
  return {
    stores: [store],
    products,
    transactions: [],
    ownerBalance: 0,
    initialCapital: 2500000,
    gameDay: 1,
    stage: "kiosk",
    automation: [],
    automationEvents: [],
    adaptationEvents: [],
    alpha: 0.25,
    baseline: Object.fromEntries(products.map((p) => [p.id, p.demandScore])),
  };
};
const tx = (
  s: State,
  t: Omit<Transaction, "id" | "timestamp" | "gameDay">,
): Transaction => ({
  ...t,
  id: uid(),
  timestamp: new Date().toISOString(),
  gameDay: s.gameDay,
});
export function purchase(s: State, productId: string, quantity: number): State {
  const p = s.products.find((x) => x.id === productId);
  if (!p || !Number.isInteger(quantity) || quantity <= 0)
    throw Error("Проверьте товар и количество.");
  const store = s.stores.find((x) => x.id === p.storeId);
  if (!store) throw Error("Для товара не найден магазин. Проверьте его карточку.");
  const total = p.purchasePrice * quantity;
  if (store.cashBalance < total)
    throw Error(
      `В кассе магазина «${store.name}» недостаточно денег: нужно ${formatRubles(total)}, доступно ${formatRubles(store.cashBalance)}. Уменьшите количество или пополните кассу этой точки.`,
    );
  return {
    ...s,
    stores: s.stores.map((x) =>
      x.id === store.id ? { ...x, cashBalance: x.cashBalance - total } : x,
    ),
    products: s.products.map((x) =>
      x.id === p.id ? { ...x, stock: x.stock + quantity } : x,
    ),
    transactions: [
      tx(s, {
        type: "purchase",
        storeId: store.id,
        productId: p.id,
        quantity,
        unitPrice: p.purchasePrice,
        totalAmount: total,
        stockBefore: p.stock,
        stockAfter: p.stock + quantity,
        cashBefore: store.cashBalance,
        cashAfter: store.cashBalance - total,
      }),
      ...s.transactions,
    ],
  };
}
export function sale(s: State, productId: string, quantity = 1): State {
  const p = s.products.find((x) => x.id === productId);
  if (!p || !Number.isInteger(quantity) || quantity <= 0)
    throw Error("Проверьте товар и количество.");
  if (p.stock < quantity) throw Error("Недостаточно товара на складе.");
  const store = s.stores.find((x) => x.id === p.storeId);
  if (!store) throw Error("Для товара не найден магазин. Проверьте его карточку.");
  const total = p.sellingPrice * quantity;
  return {
    ...s,
    stores: s.stores.map((x) =>
      x.id === store.id ? { ...x, cashBalance: x.cashBalance + total } : x,
    ),
    products: s.products.map((x) =>
      x.id === p.id ? { ...x, stock: x.stock - quantity } : x,
    ),
    transactions: [
      tx(s, {
        type: "sale",
        storeId: store.id,
        productId: p.id,
        quantity,
        unitPrice: p.sellingPrice,
        totalAmount: total,
        cogs: p.purchasePrice * quantity,
        stockBefore: p.stock,
        stockAfter: p.stock - quantity,
        cashBefore: store.cashBalance,
        cashAfter: store.cashBalance + total,
      }),
      ...s.transactions,
    ],
  };
}
const formatRubles = (kopecks: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(kopecks / 100);
/** Selects one in-stock SKU by its current demand weight. random must be in [0, 1). */
export function chooseCustomerProduct(
  s: State,
  random: number,
): Product | undefined {
  const available = s.products.filter((p) => p.stock > 0);
  if (!available.length) return undefined;
  const weights = available.map((p) => Math.max(0.01, p.demandScore));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let point = Math.min(0.999999999, Math.max(0, random)) * total;
  for (let i = 0; i < available.length; i++) {
    point -= weights[i];
    if (point < 0) return available[i];
  }
  return available[available.length - 1];
}
/** Completes a visual shop day after its individual sales have been committed. */
export function finishShopDay(
  s: State,
  observedSales: Record<string, number>,
  attempts: number,
): State {
  let next = s;
  for (const product of s.products) {
    const observed = Math.max(
      0.05,
      Math.min(
        1,
        (observedSales[product.id] ?? 0) / Math.max(1, attempts * 0.2),
      ),
    );
    next = adapt(next, product.id, observed);
  }
  return { ...next, gameDay: s.gameDay + 1 };
}
export function withdraw(s: State, storeId: string, amount: number): State {
  const st = s.stores.find((x) => x.id === storeId);
  if (
    !st ||
    !Number.isInteger(amount) ||
    amount <= 0 ||
    amount > st.cashBalance
  )
    throw Error("Сумма вывода недоступна.");
  return {
    ...s,
    stores: s.stores.map((x) =>
      x.id === storeId ? { ...x, cashBalance: x.cashBalance - amount } : x,
    ),
    ownerBalance: s.ownerBalance + amount,
    transactions: [
      tx(s, {
        type: "withdrawal",
        storeId,
        totalAmount: amount,
        unitPrice: amount,
        cashBefore: st.cashBalance,
        cashAfter: st.cashBalance - amount,
      }),
      ...s.transactions,
    ],
  };
}
export function expense(
  s: State,
  storeId: string,
  amount: number,
  label = "Расход",
): State {
  const st = s.stores.find((x) => x.id === storeId);
  if (
    !st ||
    !Number.isInteger(amount) ||
    amount <= 0 ||
    amount > st.cashBalance
  )
    throw Error("Недостаточно денег для расхода.");
  return {
    ...s,
    stores: s.stores.map((x) =>
      x.id === storeId ? { ...x, cashBalance: x.cashBalance - amount } : x,
    ),
    transactions: [
      tx(s, {
        type: "expense",
        storeId,
        totalAmount: amount,
        unitPrice: amount,
        cashBefore: st.cashBalance,
        cashAfter: st.cashBalance - amount,
        metadata: label,
      }),
      ...s.transactions,
    ],
  };
}
export function financials(s: State) {
  const revenue = s.transactions
      .filter((x) => x.type === "sale")
      .reduce((a, x) => a + x.totalAmount, 0),
    cogs = s.transactions.reduce((a, x) => a + (x.cogs || 0), 0),
    expenses = s.transactions
      .filter((x) => x.type === "expense")
      .reduce((a, x) => a + x.totalAmount, 0),
    inventory = s.products.reduce((a, p) => a + p.purchasePrice * p.stock, 0);
  return {
    revenue,
    cogs,
    grossProfit: revenue - cogs,
    expenses,
    netProfit: revenue - cogs - expenses,
    storeCash: s.stores.reduce((a, x) => a + x.cashBalance, 0),
    ownerBalance: s.ownerBalance,
    inventory,
  };
}
export function adapt(s: State, productId: string, observed: number): State {
  const p = s.products.find((x) => x.id === productId);
  if (!p) return s;
  const n = Math.max(
    0.05,
    Math.min(1, (1 - s.alpha) * p.demandScore + s.alpha * observed),
  );
  return {
    ...s,
    products: s.products.map((x) =>
      x.id === productId ? { ...x, demandScore: n } : x,
    ),
    adaptationEvents: [
      {
        id: uid(),
        productId,
        oldScore: p.demandScore,
        newScore: n,
        observed,
        reason: "Сглаживание фактического спроса",
        gameDay: s.gameDay,
      },
      ...s.adaptationEvents,
    ],
  };
}
export function resetAdaptation(s: State): State {
  return {
    ...s,
    products: s.products.map((p) => ({
      ...p,
      demandScore: s.baseline[p.id] ?? 0.5,
    })),
    adaptationEvents: [],
  };
}
export function replenish(
  s: State,
  rule: AutomationRule,
): { state: State; message: string } {
  const p = s.products.find((x) => x.id === rule.productId);
  if (!rule.enabled || !p || p.stock >= rule.minimum)
    return { state: s, message: "Пополнение не требуется." };
  const qty = Math.max(0, rule.target - p.stock);
  let state = s,
    message = `Автозаказ: ${qty} шт.`,
    success = true;
  try {
    state = purchase(s, p.id, qty);
  } catch {
    message = "Не хватило денег на автоматический заказ.";
    success = false;
  }
  state = {
    ...state,
    automationEvents: [
      {
        id: uid(),
        productId: p.id,
        gameDay: s.gameDay,
        quantity: qty,
        success,
        message,
      },
      ...state.automationEvents,
    ],
  };
  return { state, message };
}
export function simulate(s: State, days: number, attempts: number, seed = 7) {
  let state = s;
  let rng = seed >>> 0;
  const rand = () => {
    rng = (1664525 * rng + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  let rejected = 0;
  for (let d = 0; d < days; d++) {
    state = { ...state, gameDay: state.gameDay + 1 };
    const observed: Record<string, number> = {};
    for (let i = 0; i < attempts; i++) {
      const candidates = state.products.filter((p) => p.stock > 0);
      if (!candidates.length) {
        rejected++;
        continue;
      }
      const weights = candidates.map((p) => p.demandScore);
      let r = rand() * weights.reduce((a, b) => a + b, 0),
        ix = 0;
      while (ix < weights.length - 1 && r > weights[ix]) r -= weights[ix++];
      try {
        const chosen = candidates[ix];
        state = sale(state, chosen.id, 1);
        observed[chosen.id] = (observed[chosen.id] || 0) + 1;
        for (const rule of state.automation) {
          if (
            rule.enabled &&
            state.products.find((p) => p.id === rule.productId)!.stock <
              rule.minimum
          )
            state = replenish(state, rule).state;
        }
      } catch {
        rejected++;
      }
    }
    for (const p of state.products) {
      const signal = Math.max(
        0.05,
        Math.min(1, (observed[p.id] || 0) / Math.max(1, attempts * 0.2)),
      );
      state = adapt(state, p.id, signal);
    }
  }
  return { state, rejected, days };
}
export function progress(s: State) {
  const sales = s.transactions.filter((t) => t.type === "sale").length;
  const targets = {
    kiosk: { title: "Превратить киоск в магазин", nextStage: "shop" as const, sales: 30, cash: 5000000 },
    shop: { title: "Развить сеть", nextStage: "chain" as const, sales: 100, cash: 15000000 },
    chain: { title: "Максимальный этап достигнут", nextStage: null, sales: 100, cash: 15000000 },
  };
  const target = targets[s.stage];
  const cash = s.stores.reduce((a, x) => a + x.cashBalance, 0);
  const canExpand = sales >= target.sales && cash >= target.cash;
  const hasNextStage = target.nextStage !== null;
  return {
    sales,
    cash,
    requiredSales: target.sales,
    requiredCash: target.cash,
    goalTitle: target.title,
    nextStage: target.nextStage,
    hasNextStage,
    salesRemaining: hasNextStage ? Math.max(0, target.sales - sales) : null,
    salesPercent: hasNextStage ? Math.min(100, Math.round((sales / target.sales) * 100)) : null,
    canAdvance: hasNextStage && canExpand,
    // Keep the existing branch-opening condition at the chain stage.
    canExpand,
  };
}
