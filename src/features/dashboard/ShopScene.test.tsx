import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseCustomerProduct, finishShopDay, seedState } from "../../domain";
import { useGame } from "../../store";
import ShopScene from "./ShopScene";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  useGame.getState().reset();
});

describe("Игровая сцена магазина", () => {
  it("показывает на полках только фактический остаток и убирает товар при нуле", () => {
    const state = seedState();
    state.products = state.products.map((p) =>
      p.id === "p-1"
        ? { ...p, stock: 0 }
        : p.id === "p-2"
          ? { ...p, stock: 2 }
          : p,
    );
    render(
      <ShopScene
        game={state as ReturnType<typeof useGame.getState>}
        onBulkSimulation={vi.fn()}
        onNotice={vi.fn()}
        runnerRef={{ current: null }}
      />,
    );
    expect(screen.queryByText("Кофе в зёрнах")).toBeNull();
    expect(
      screen
        .getByLabelText("Лимонад домашний: 2 шт. в наличии")
        .querySelectorAll(".shelf-unit"),
    ).toHaveLength(2);
    expect(screen.getByText("2 шт.")).toBeTruthy();
  });

  it("показывает товары выбранного магазина, а не соседней точки", () => {
    const state = seedState();
    const second = { ...state.stores[0], id: "store-2", name: "Вторая точка" };
    state.stores = [...state.stores, second];
    state.products = [...state.products, ...state.products.map((product) => ({
      ...product,
      id: `second-${product.id}`,
      storeId: second.id,
      name: `Вторая: ${product.name}`,
    }))];
    render(
      <ShopScene
        game={state as ReturnType<typeof useGame.getState>}
        onBulkSimulation={vi.fn()}
        onNotice={vi.fn()}
        runnerRef={{ current: null }}
      />,
    );
    const selector = screen.getByRole("combobox", { name: "Магазин на сцене" });
    expect(screen.getByText("Кофе в зёрнах")).toBeTruthy();
    expect(screen.queryByText("Вторая: Кофе в зёрнах")).toBeNull();
    fireEvent.change(selector, { target: { value: "store-2" } });
    expect(screen.getByText("Вторая: Кофе в зёрнах")).toBeTruthy();
    expect(screen.queryByText("Кофе в зёрнах")).toBeNull();
  });

  it("проводит визуальные продажи только в выбранной точке", async () => {
    vi.useFakeTimers();
    const base = seedState();
    const second = { ...base.stores[0], id: "store-2", name: "Вторая точка" };
    const secondProducts = base.products.map((product) => ({
      ...product,
      id: `second-${product.id}`,
      storeId: second.id,
    }));
    const state = {
      ...base,
      stores: [...base.stores, second],
      products: [...base.products, ...secondProducts],
    };
    useGame.setState(state);
    const firstStoreCash = state.stores[0].cashBalance;
    const runnerRef = { current: null as (() => Promise<void>) | null };
    const { container } = render(
      <ShopScene
        game={useGame.getState()}
        onBulkSimulation={vi.fn()}
        onNotice={vi.fn()}
        runnerRef={runnerRef}
      />,
    );
    const selector = container.querySelector('select[aria-label="Магазин на сцене"]')!;
    fireEvent.change(selector, {
      target: { value: second.id },
    });
    await act(async () => {
      const running = runnerRef.current?.();
      await vi.runAllTimersAsync();
      await running;
    });
    const result = useGame.getState();
    const sales = result.transactions.filter((transaction) => transaction.type === "sale");
    expect(sales).toHaveLength(6);
    expect(sales.every((transaction) => transaction.storeId === second.id)).toBe(true);
    expect(result.stores[0].cashBalance).toBe(firstStoreCash);
    expect(result.stores[1].cashBalance).toBeGreaterThan(firstStoreCash);
  });

  it("покупатель выбирает только товар, который есть в наличии", () => {
    const state = seedState();
    state.products = state.products.map((p) =>
      p.id === "p-1" ? { ...p, stock: 0 } : p,
    );
    expect(chooseCustomerProduct(state, 0)?.id).not.toBe("p-1");
    expect(
      chooseCustomerProduct(
        { ...state, products: state.products.map((p) => ({ ...p, stock: 0 })) },
        0.5,
      ),
    ).toBeUndefined();
  });
  it("завершает смену, адаптирует спрос и переводит счётчик дня", () => {
    const state = seedState();
    const next = finishShopDay(state, { "p-1": 2 }, 6);
    expect(next.gameDay).toBe(2);
    expect(next.products[0].demandScore).not.toBe(
      state.products[0].demandScore,
    );
    expect(next.adaptationEvents.length).toBe(state.products.length);
    expect(next.transactions).toHaveLength(0);
  });
  it("визуальная смена проводит реальные продажи и меняет полки и кассу", async () => {
    vi.useFakeTimers();
    useGame.getState().reset();
    const initialCash = useGame.getState().stores[0].cashBalance;
    const initialUnits = useGame
      .getState()
      .products.reduce((n, p) => n + p.stock, 0);
    const onNotice = vi.fn();
    const runnerRef = { current: null as (() => Promise<void>) | null };
    render(
      <ShopScene
        game={useGame.getState()}
        onBulkSimulation={vi.fn()}
        onNotice={onNotice}
        runnerRef={runnerRef}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Симулировать день" }),
    ).toBeNull();
    await act(async () => {
      const running = runnerRef.current?.();
      await vi.runAllTimersAsync();
      await running;
    });
    const state = useGame.getState();
    const sales = state.transactions.filter((t) => t.type === "sale");
    expect(sales).toHaveLength(6);
    expect(state.stores[0].cashBalance).toBeGreaterThan(initialCash);
    expect(state.products.reduce((n, p) => n + p.stock, 0)).toBe(
      initialUnits - 6,
    );
    expect(state.gameDay).toBe(2);
    expect(screen.getByRole("status").textContent).toContain("6 продаж");
    expect(onNotice).not.toHaveBeenCalled();
  });
});
