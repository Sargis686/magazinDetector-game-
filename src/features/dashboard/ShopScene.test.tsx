import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseCustomerProduct, finishShopDay, seedState } from "../../domain";
import { useGame } from "../../store";
import ShopScene from "./ShopScene";

afterEach(() => { vi.useRealTimers(); localStorage.clear(); useGame.getState().reset(); });

describe("Игровая сцена магазина", () => {
  it("покупатель выбирает только товар, который есть в наличии", () => {
    const state=seedState();
    state.products=state.products.map((p)=>p.id==="p-1"?{...p,stock:0}:p);
    expect(chooseCustomerProduct(state,0)?.id).not.toBe("p-1");
    expect(chooseCustomerProduct({...state,products:state.products.map(p=>({...p,stock:0}))},.5)).toBeUndefined();
  });
  it("завершает смену, адаптирует спрос и переводит счётчик дня", () => {
    const state=seedState();
    const next=finishShopDay(state,{"p-1":2},6);
    expect(next.gameDay).toBe(2);
    expect(next.products[0].demandScore).not.toBe(state.products[0].demandScore);
    expect(next.adaptationEvents.length).toBe(state.products.length);
    expect(next.transactions).toHaveLength(0);
  });
  it("визуальная смена проводит реальные продажи и меняет полки и кассу", async () => {
    vi.useFakeTimers();
    useGame.getState().reset();
    const initialCash=useGame.getState().stores[0].cashBalance;
    const initialUnits=useGame.getState().products.reduce((n,p)=>n+p.stock,0);
    const onNotice=vi.fn();
    render(<ShopScene game={useGame.getState()} onBulkSimulation={vi.fn()} onNotice={onNotice} runnerRef={{current:null}}/>);
    await act(async()=>{
      fireEvent.click(screen.getByRole("button",{name:"Симулировать день"}));
      await vi.runAllTimersAsync();
    });
    const state=useGame.getState();
    const sales=state.transactions.filter(t=>t.type==="sale");
    expect(sales).toHaveLength(6);
    expect(state.stores[0].cashBalance).toBeGreaterThan(initialCash);
    expect(state.products.reduce((n,p)=>n+p.stock,0)).toBe(initialUnits-6);
    expect(state.gameDay).toBe(2);
    expect(screen.getByRole("status").textContent).toContain("6 продаж");
    expect(onNotice).not.toHaveBeenCalled();
  });
});

