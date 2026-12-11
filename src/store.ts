import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  State,
  seedState,
  purchase,
  sale,
  withdraw,
  expense,
  adapt,
  resetAdaptation,
  simulate,
  AutomationRule,
  replenish,
  finishShopDay,
} from "./domain";
interface Game extends State {
  buy: (id: string, n: number) => void;
  sell: (id: string, n: number) => void;
  take: (id: string, n: number) => void;
  spend: (id: string, n: number, label: string) => void;
  changeDemand: (id: string, n: number) => void;
  resetDemand: () => void;
  runSimulation: (
    days: number,
    attempts: number,
    seed: number,
  ) => { rejected: number };
  finishShopDay: (observedSales: Record<string, number>, attempts: number) => void;
  addRule: (r: AutomationRule) => void;
  updateProduct: (id: string, patch: Partial<Game["products"][number]>) => void;
  addProduct: (p: Game["products"][number]) => void;
  addStore: () => void;
  reset: () => void;
}
const initial = seedState();
export const useGame = create<Game>()(
  persist(
    (set, get) => ({
      ...initial,
      buy: (id, n) => set((s) => purchase(s, id, n)),
      sell: (id, n) =>
        set((s) => {
          let next = sale(s, id, n);
          for (const rule of next.automation)
            next = replenish(next, rule).state;
          return next;
        }),
      take: (_id, n) => set((s) => withdraw(s, s.stores[0].id, n)),
      spend: (id, n, label) => set((s) => expense(s, id, n, label)),
      changeDemand: (id, n) => set((s) => adapt(s, id, n)),
      resetDemand: () => set((s) => resetAdaptation(s)),
      runSimulation: (days, attempts, seed) => {
        const out = simulate(get(), days, attempts, seed);
        set(out.state);
        return { rejected: out.rejected };
      },
      finishShopDay: (observedSales, attempts) =>
        set((s) => finishShopDay(s, observedSales, attempts)),
      addRule: (r) =>
        set((s) => ({
          ...s,
          automation: [
            ...s.automation.filter((x) => x.productId !== r.productId),
            r,
          ],
        })),
      updateProduct: (id, patch) =>
        set((s) => ({
          ...s,
          products: s.products.map((p) =>
            p.id === id ? { ...p, ...patch } : p,
          ),
        })),
      addProduct: (p) =>
        set((s) => ({
          ...s,
          products: [p, ...s.products],
          baseline: { ...s.baseline, [p.id]: p.demandScore },
        })),
      addStore: () =>
        set((s) => {
          const st = {
            id: `store-${Date.now()}`,
            name: `Филиал ${s.stores.length + 1}`,
            type: "chain" as const,
            cashBalance: 1000000,
            createdAt: new Date().toISOString(),
          };
          return {
            ...s,
            stage: "chain",
            initialCapital: s.initialCapital + 1000000,
            stores: [...s.stores, st],
            products: [
              ...s.products.map((p) => ({
                ...p,
                id: `${p.id}-${st.id}`,
                storeId: st.id,
              })),
              ...s.products,
            ],
          };
        }),
      reset: () => set(seedState()),
    }),
    {
      name: "storeflow-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) =>
        Object.fromEntries(
          Object.keys(initial).map((k) => [
            k,
            (s as unknown as Record<string, unknown>)[k],
          ]),
        ) as unknown as Game,
    },
  ),
);
