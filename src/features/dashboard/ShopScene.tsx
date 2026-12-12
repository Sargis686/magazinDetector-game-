import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Banknote,
  DoorOpen,
  Package,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Wallet,
  Play
} from "lucide-react";
import { chooseCustomerProduct, Product } from "../../domain";
import { useGame } from "../../store";

type Game = ReturnType<typeof useGame.getState>;
type Phase = "entering" | "browsing" | "checkout" | "leaving" | "waiting";

interface Customer {
  id: number;
  phase: Phase;
  product?: Product;
  x: number;
  itemId: string;
}

const rubles = (kopecks: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(kopecks / 100);

const pause = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export default function ShopScene({
  game,
  onBulkSimulation,
  onNotice,
  runnerRef,
    shopDayRunner,
}: {
  game: Game;
  onBulkSimulation: () => void;
  onNotice: (message: string) => void;
  runnerRef: React.MutableRefObject<(() => Promise<void>) | null>;
    shopDayRunner: React.MutableRefObject<(() => Promise<void>) | null>;
}) {
  const [selectedStoreId, setSelectedStoreId] = useState(
    game.stores[0]?.id ?? "",
  );
    const [active, setActive] = useState("Обзор");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{
    sales: number;
    rejected: number;
    revenue: number;
  } | null>(null);
  const [flashProduct, setFlashProduct] = useState("");
  const busyRef = useRef(false);

  const currentStore =
    game.stores.find((store) => store.id === selectedStoreId) ?? game.stores[0];
  const products = game.products.filter((p) => p.storeId === currentStore?.id);
  const stockedProducts = products.filter((p) => p.stock > 0).slice(0, 8);
  const latestTransaction = game.transactions[0];

  useEffect(() => {
    if (latestTransaction?.type !== "purchase" || !latestTransaction.productId)
      return;

    setFlashProduct(latestTransaction.productId);
    const timer = window.setTimeout(() => setFlashProduct(""), 1100);

    return () => window.clearTimeout(timer);
  }, [
    latestTransaction?.id,
    latestTransaction?.productId,
    latestTransaction?.type,
  ]);

  const simulateDay = useCallback(async () => {
    if (busyRef.current) {
      onNotice("Покупатели уже обслуживаются — дождитесь конца смены.");
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setSummary(null);

    let rng = (useGame.getState().gameDay * 2654435761) >>> 0 || 12345;

    const random = () => {
      rng = (1664525 * rng + 1013904223) >>> 0;
      return rng / 4294967296;
    };

    const attempts = 6;
    const observed: Record<string, number> = {};
    let sales = 0;
    let rejected = 0;
    let revenue = 0;

    try {
      for (let i = 0; i < attempts; i++) {
        setCustomer({
          id: i,
          phase: "entering",
          x: 96,
          itemId: `visitor-${i}`,
        });

        await pause(320);

        const state = useGame.getState();
        const activeStoreId = state.stores.find(
          (store) => store.id === currentStore?.id,
        )?.id;

        // Покупатели выбирают товары только из магазина на сцене.
        const activeStoreProducts = state.products.filter(
          (p) => p.storeId === activeStoreId,
        );

        const selected = chooseCustomerProduct(
          { ...state, products: activeStoreProducts },
          random(),
        );

        const shelfIndex = selected
          ? activeStoreProducts.findIndex((p) => p.id === selected.id)
          : -1;

        const shelfX = shelfIndex < 0 ? 35 : 18 + (shelfIndex % 4) * 12;

        setCustomer({
          id: i,
          phase: selected ? "browsing" : "waiting",
          product: selected,
          x: shelfX,
          itemId: `visitor-${i}`,
        });

        await pause(420);

        if (selected) {
          setCustomer({
            id: i,
            phase: "checkout",
            product: selected,
            x: 69,
            itemId: `visitor-${i}`,
          });

          await pause(300);

          try {
            useGame.getState().sell(selected.id, 1);
            observed[selected.id] = (observed[selected.id] ?? 0) + 1;
            sales++;
            revenue += selected.sellingPrice;
          } catch {
            rejected++;
          }
        } else {
          rejected++;
        }

        setCustomer((current) =>
          current ? { ...current, phase: "leaving", x: 105 } : current,
        );

        await pause(360);
        setCustomer(null);
      }

      useGame.getState().finishShopDay(observed, attempts);
      setSummary({ sales, rejected, revenue });
    } finally {
      setCustomer(null);
      setBusy(false);
      busyRef.current = false;
    }
  }, [currentStore?.id, onNotice]);

  useEffect(() => {
    runnerRef.current = simulateDay;

    return () => {
      runnerRef.current = null;
    };
  }, [runnerRef, simulateDay]);

  return (
    <section
      className="card playable-shop-card"
      id="shop-game"
      aria-label="Игровая сцена магазина"
    >
      <div className="card-head shop-game-head">
        <div>
          <div className="shop-title-row">
            <span className="shop-heading-icon">
              <Store size={17} />
            </span>
            <h2>Магазин в работе</h2>wee
            <span className="open-pill">
              <i /> Открыт
            </span>
          </div>
          <p>
            Покупатели выбирают товары с полок, касса и остатки обновляются при
            каждой продаже.
          </p>
        </div>
        <div className="shop-controls">
          {game.stores.length > 1 && (
            <label className="scene-store-select">
              <span>Точка</span>
              <select
                aria-label="Магазин на сцене"
                value={currentStore?.id ?? ""}
                onChange={(event) => setSelectedStoreId(event.target.value)}
              >
                {game.stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </label>
          )}
            {active === "Обзор" && (
              <button className="primary" onClick={() => void shopDayRunner.current?.()}>
                <Play size={16} /> Симулировать день
              </button>
            )}
          <button className="ghost" onClick={onBulkSimulation}>
            <Users size={15} /> Несколько дней
          </button>
        </div>
      </div>
 
      <div className={`shop-world stage-${game.stage}`}>
    
        <div className="world-window">
          <span />
          <span />
          <span />
        </div>

        <div className="world-sign">
          <small>
            {game.stage === "kiosk"
              ? "ТОРГОВАЯ ТОЧКА"
              : game.stage === "shop"
                ? "МАГАЗИН У ДОМА"
                : "МАГАЗИНЫ ГОРОДА"}
          </small>
          <strong>{currentStore?.name ?? "Магазин"}</strong>
        </div>

        <div className="world-lamp lamp-left" />
        <div className="world-lamp lamp-right" />

        <div className="shop-rack rack-main">
          <div className="rack-label">
            <Package size={13} /> ТОВАРЫ НА ПОЛКАХ
          </div>

          <div className="shelf-products">
            {stockedProducts.map((p, index) => (
              <ShelfProduct
                key={p.id}
                product={p}
                index={index}
                highlighted={flashProduct === p.id}
                picked={
                  customer?.phase === "checkout" &&
                  customer.product?.id === p.id
                }
              />
            ))}
          </div>

          {stockedProducts.length === 0 && (
            <div className="shelves-empty">
              Полки пока пусты. Закупите товар, чтобы открыть магазин.
            </div>
          )}
        </div>

        {game.stage !== "kiosk" && (
          <div className="shop-rack rack-side">
            <div className="side-rack-top" />
            <div className="side-rack-items">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <span>НОВЫЙ ОТДЕЛ</span>
          </div>
        )}

        {game.stage === "chain" && (
          <div className="chain-window">
            <div />
            <div />
            <div />
            <small>2-я точка</small>
          </div>
        )}

        <div className="entrance">
          <DoorOpen size={23} />
          <b>ВХОД</b>
          <span className="door-knob" />
        </div>

        <div
          className={`cashier-counter ${latestTransaction?.type === "sale" && busy ? "cashier-sale" : ""}`}
        >
          <div className="cashier-person">
            <div className="cashier-head">
              <span />
            </div>
            <div className="cashier-body" />
          </div>

          <div className="counter-top">
            <span>КАССА</span>
            <div className="register-display">
              <Banknote size={13} />
              {rubles(currentStore?.cashBalance ?? 0)}
            </div>
          </div>

          <div className="counter-front">
            <span>ЗЕЛЁНЫЙ УГОЛ</span>
            <i />
            <i />
            <i />
          </div>
        </div>

        {customer && (
          <div
            key={customer.itemId}
            className={`scene-customer phase-${customer.phase}`}
            style={{ left: `${customer.x}%` }}
            aria-label={
              customer.product
                ? `Покупатель: ${customer.product.name}`
                : "Покупатель в магазине"
            }
          >
            <div className="customer-shadow" />

            <div className={`customer-person visitor-${customer.id % 4}`}>
              <div className="customer-hair" />
              <div className="customer-face">
                <i />
                <i />
              </div>
              <div className="customer-shirt" />
              <div className="customer-arm arm-left" />
              <div className="customer-arm arm-right" />
              <div className="customer-leg leg-left" />
              <div className="customer-leg leg-right" />
            </div>

            {customer.phase === "checkout" && customer.product && (
              <div className="customer-item">
                <Package size={13} />
                <span>{customer.product.name}</span>
                <b>{rubles(customer.product.sellingPrice)}</b>
              </div>
            )}

            {customer.phase === "waiting" && (
              <div className="customer-item no-stock">На полке пусто</div>
            )}
          </div>
        )}

        <div className="floor-line" />
        <div className="entrance-mat" />

        <div className="scene-status">
          <span className="live-dot" />
          {busy ? "Покупатели в магазине" : "Ждём покупателей"}

          <span className="scene-stage">
            {game.stage === "kiosk"
              ? "Киоск"
              : game.stage === "shop"
                ? "Магазин"
                : "Торговая сеть"}
          </span>
        </div>
      </div>

      <div className="scene-footer">
        <div className="scene-stat">
          <Wallet size={15} />
          <span>Касса</span>
          <b>{rubles(currentStore?.cashBalance ?? 0)}</b>
        </div>

        <div className="scene-stat">
          <ShoppingBag size={15} />
          <span>Товары на полках</span>
          <b>{products.reduce((total, p) => total + p.stock, 0)} шт.</b>
        </div>

        <div className="scene-stat">
          <ReceiptText size={15} />
          <span>День {game.gameDay}</span>
          <b>
            {
              game.transactions.filter(
                (t) => t.type === "sale" && t.gameDay === game.gameDay,
              ).length
            }{" "}
            продаж сегодня
          </b>
        </div>

        {summary && (
          <div className="scene-result" role="status">
            <Sparkles size={15} />
            <span>
              Смена завершена: <b>{summary.sales} продаж</b>, {summary.rejected}{" "}
              без покупки · выручка {rubles(summary.revenue)}
            </span>
          </div>
        )}
      </div>

      <div className="scene-note">
        <ArrowDownToLine size={13} /> Закупки тоже видны здесь: новые упаковки
        подсвечиваются после проведения поставки.
      </div>
    </section>
  );
}

function ShelfProduct({
  product,
  index,
  highlighted,
  picked,
}: {
  product: Product;
  index: number;
  highlighted: boolean;
  picked: boolean;
}) {
  const visibleUnits = Math.min(product.stock, 48);

  return (
    <div
      className={`shelf-product shelf-tone-${index % 4} ${highlighted ? "stock-flash" : ""} ${picked ? "picked-product" : ""}`}
    >
      <div className="shelf-product-name" title={product.name}>
        {product.name}
      </div>

      <div
        className="shelf-units"
        aria-label={`${product.name}: ${product.stock} шт. в наличии`}
      >
        {Array.from({ length: visibleUnits }, (_, i) => (
          <i key={`${product.id}-${i}`} className="shelf-unit" />
        ))}
      </div>

      <div className="shelf-product-foot">
        <span>{product.stock ? `${product.stock} шт.` : "Пусто"}</span>
        <b>{rubles(product.sellingPrice)}</b>
      </div>
    </div>
  );
}
