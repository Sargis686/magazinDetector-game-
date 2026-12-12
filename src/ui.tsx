import { useRef, useState } from "react";
import { useGame } from "./store";
import { financials, progress } from "./domain";
import ShopScene from "./features/dashboard/ShopScene";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Coins,
  Home,
  Leaf,
  Package,
  
  Plus,
 
  Receipt,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Store,
  Wallet,
  Workflow,
} from "lucide-react";
const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(n / 100);
const nav = [
  ["Обзор", Home],
  ["Магазины", Store],
  ["Товары", Package],
  ["Операции", Receipt],
  ["Финансы", ChartNoAxesCombined],
  ["Автоматизация", Workflow],
  ["Адаптация", Activity],
  ["Развитие", Sparkles],
  ["Настройки", Settings],
] as const;
export default function App() {
  const shopDayRunner = useRef<(() => Promise<void>) | null>(null);
  const [active, setActive] = useState("Обзор"),
    [notice, setNotice] = useState(""),
    [query, setQuery] = useState(""),
    [modal, setModal] = useState("");
  const game = useGame();
  const f = financials(game),
    p = progress(game);
  const toast = (m: string) => {
    setNotice(m);
    setTimeout(() => setNotice(""), 3200);
  };
  const action = (fn: () => void) => {
    try {
      fn();
      toast("Операция записана в журнал.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Не удалось выполнить действие.");
    }
  };
  const labels = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const chart = labels.map((day, i) => {
    const dayNumber = game.gameDay - 6 + i;
    const sales = game.transactions.filter(
      (t) => t.type === "sale" && t.gameDay === dayNumber,
    );
    return {
      day,
      Выручка: sales.reduce((a, t) => a + t.totalAmount / 100, 0),
      Себестоимость: sales.reduce((a, t) => a + (t.cogs ?? 0) / 100, 0),
    };
  });
  const section = () => {
    switch (active) {
      case "Товары":
        return (
          <Products
            onAction={action}
            onQuery={setQuery}
            query={query}
            onModal={setModal}
          />
        );
      case "Операции":
        return <Transactions game={game} onQuery={setQuery} query={query} />;
      case "Финансы":
        return <Finance f={f} game={game} onModal={setModal} />;
      case "Автоматизация":
        return <Automation game={game} onAction={action} onModal={setModal} />;
      case "Адаптация":
        return <Adaptation game={game} onAction={action} />;
      case "Развитие":
        return <Progress game={game} p={p} onAction={action} />;
      case "Магазины":
        return <Stores game={game} onAction={action} />;
      case "Настройки":
        return <SettingsPage game={game} onAction={action} />;
      default:
        return (
          <Dashboard
            game={game}
            p={p}
            f={f}
            chart={chart}
            onAction={action}
            onModal={setModal}
            shopDayRunner={shopDayRunner}
            onNotice={toast}
          />
        );
    }
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Store size={19} />
          </div>
          <span>storeflow</span>
          <small>SIMULATOR</small>
        </div>
        <div className="side-label">РАБОЧИЙ СТОЛ</div>
        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              aria-label={name}
              onClick={() => {
                setActive(name);
                setQuery("");
              }}
              className={`nav-item ${active === name ? "selected" : ""}`}
            >
              <Icon size={18} />
              <span>{name}</span>
              {name === "Товары" && (
                <span className="nav-count">{game.products.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="stage-mini">
            <span className="mini-icon">
              <Leaf size={17} />
            </span>
            <div>
              <strong>
                {game.stage === "kiosk"
                  ? "Первый киоск"
                  : game.stage === "shop"
                    ? "Уютная лавка"
                    : "Сеть магазинов"}
              </strong>
              <span>ДЕНЬ {game.gameDay}</span>
            </div>
            <ChevronDown size={15} />
          </div>
          <div className="profile">
            <div className="avatar">С</div>
            <div>
              <strong>Саша</strong>
              <span>Владелец магазина</span>
            </div>
            <button
              aria-label="Настройки профиля"
              onClick={() => setActive("Настройки")}
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            <span>StoreFlow</span>
            <b>/</b>
            {active}
          </div>
          <div className="top-actions">
            <button className="day-chip">
              <span className="live-dot" /> Магазин открыт
            </button>
          <button className="cash-chip" onClick={() => setActive("Финансы")} aria-label={`Деньги всей сети: ${money(f.storeCash)}`}>
              <Wallet size={16} />
            Деньги сети&nbsp;
              {money(f.storeCash)}
            </button>
            <button className="user-chip">
              <div className="avatar">С</div>
              <span>
                Саша
                <br />
                <small>Владелец</small>
              </span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>
        <div className="content">
          <div className="page-head">
            <div>
              <div className="eyebrow">
                ЧЕТВЕРГ, 16 АПРЕЛЯ · ДЕНЬ {game.gameDay}
              </div>
              <h1>{active === "Обзор" ? "Доброе утро, Саша" : active}</h1>
              <p>
                {active === "Обзор"
                  ? "Вот как идут дела в вашем магазине сегодня."
                  : "Управляйте магазином и развивайте своё дело."}
              </p>
            </div>
            {/* {active === "Обзор" && (
              <button className="primary" onClick={() => void shopDayRunner.current?.()}>
                <Play size={16} /> Симулировать день
              </button>
            )} */}
          </div>
          {section()}
          <footer>
            StoreFlow <span>•</span> Маленькие шаги — большой бизнес
          </footer>
        </div>
      </main>
      {notice && (
        <div className="toast">
          <span className="toast-dot" />
          {notice}
        </div>
      )}
      {modal && (
        <Modal
          kind={modal}
          game={game}
          onClose={() => setModal("")}
          onAction={action}
        />
      )}
    </div>
  );
}
function Dashboard({
  game,
  p,
  f,
  chart,
  onAction,
  onModal,
  shopDayRunner,
  onNotice,
}: {
  game: any;
  p: ReturnType<typeof progress>;
  f: any;
  chart: any[];
  onAction: (fn: () => void) => void;
  onModal: (s: string) => void;
  shopDayRunner: React.MutableRefObject<(() => Promise<void>) | null>;
  onNotice: (message: string) => void;
}) {
  return (
    <>

      <div className="stats-grid">
        <Stat
          icon={Wallet}
          label="Деньги сети"
          value={money(f.storeCash)}
          change="стартовый баланс + операции"
          tint="mint"
        />
        <Stat
          icon={ArrowUpRight}
          label="Выручка"
          value={money(f.revenue)}
          change="за всё время"
          tint="blue"
        />
        <Stat
          icon={Coins}
          label="Чистая прибыль"
          value={money(f.netProfit)}
          change="после расходов"
          tint="peach"
        />
        <Stat
          icon={Boxes}
          label="Запас товаров"
          value={`${game.products.reduce((a: number, p: any) => a + p.stock, 0)} шт.`}
          change="в наличии"
          tint="lavender"
        />
      </div>
      <div className="dashboard-grid">
        <section className="card sales-card">
          <div className="card-head">
            <div>
              <div className="title-line">
                <h2>Динамика продаж</h2>
                <span className="period">
                  <span /> Эта неделя
                </span>
              </div>
              <p>Выручка и себестоимость по игровым дням</p>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} barGap={8}>
                <CartesianGrid vertical={false} stroke="#edf0ec" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#929b94", fontSize: 12 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#929b94", fontSize: 11 }}
                  tickFormatter={(v) => `${v / 1000}к`}
                  width={36}
                />
                <Tooltip
                  formatter={(v: any) => money(v * 100)}
                  contentStyle={{
                    border: "0",
                    borderRadius: 12,
                    boxShadow: "0 8px 30px #20352a1a",
                  }}
                />
                <Bar
                  dataKey="Себестоимость"
                  fill="#d7ecc2"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={21}
                />
                <Bar
                  dataKey="Выручка"
                  fill="#176a60"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={21}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-pale" /> Себестоимость
            </span>
            <span>
              <i className="legend-teal" /> Выручка
            </span>
            <strong>
              {money(f.revenue)} <small>итого</small>
            </strong>
          </div>
        </section>
             <img
      src="/images/shop.png"
      alt="StoreFlow — магазин"
      className="dashboard-shop-image"
      style={{
    width: "100%",
    maxWidth: "530px",
    height: "auto",
    borderRadius: "20px",
    objectFit: "cover",
    boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
  }}
    />
        <ShopScene shopDayRunner={shopDayRunner} game={game} onBulkSimulation={() => onModal("simulation")} onNotice={onNotice} runnerRef={shopDayRunner} />
        <section className="card inventory-card">
          <div className="card-head">
            <div>
              <h2>Нужно пополнить</h2>
              <p>Товары с небольшим остатком</p>
            </div>
            <button className="text-button" onClick={() => onModal("purchase")}>
              Закупить <ArrowUpRight size={14} />
            </button>
          </div>
          {game.products
            .filter((x: any) => x.stock < 20)
            .slice(0, 4)
            .map((x: any) => (
              <div className="stock-row" key={x.id}>
                <div
                  className={`product-thumb thumb-${game.products.indexOf(x) % 4}`}
                >
                  <Package size={17} />
                </div>
                <div className="stock-info">
                  <strong>{x.name}</strong>
                  <span>{x.category}</span>
                </div>
                <div className="stock-level">
                  <b>{x.stock} шт.</b>
                  <div>
                    <i
                      style={{
                        width: `${Math.max(15, Math.min(100, x.stock * 4))}%`,
                      }}
                    />
                  </div>
                </div>
                <button
                  className="quick-add"
                  aria-label={`Закупить ${x.name}`}
                  onClick={() => onAction(() => game.buy(x.id, 10))}
                >
                  <Plus size={16} />
                </button>
              </div>
            ))}
          {game.products.every((x: any) => x.stock >= 20) && (
            <div className="empty">Запасов хватает — отличная работа!</div>
          )}
        </section>
        <section className="card progress-card">
          <div className="card-head">
            <div>
              <h2>{p.hasNextStage ? "Следующая цель" : "Этапы бизнеса"}</h2>
              <p>
                {p.hasNextStage
                  ? game.stage === "kiosk" ? "Открой уютную лавку" : "Открой торговую сеть"
                  : "Финальный этап развития"}
              </p>
            </div>
            <span className="goal-icon">
              <Sparkles size={17} />
            </span>
          </div>
          <div className="goal-title">{p.goalTitle}</div>
          {p.hasNextStage ? (
            <>
              <div className="goal-line">
                <span>Продажи · {p.sales} / {p.requiredSales}</span>
                <b>{p.salesPercent}%</b>
              </div>
              <div className="progress-bar">
                <i style={{ width: `${p.salesPercent}%` }} />
              </div>
              <div className="goal-desc">
                Ещё {p.salesRemaining} успешных продаж до нового этапа.
              </div>
            </>
          ) : (
            <div className="goal-desc">
              Новые точки можно открывать по условиям расширения.
            </div>
          )}
          <button
            className="wide-link"
            onClick={() =>
              onAction(() => {
                if (game.stage !== "chain" || !progress(game).canExpand)
                  throw Error("Сначала выполните цель текущего этапа.");
                game.addStore();
              })
            }
          >
            <Plus size={15} /> Открыть новую точку{" "}
            <span className="locked">{game.stage === "chain" ? `ПОСЛЕ ${p.requiredSales} ПРОДАЖ` : "ПОСЛЕ ОТКРЫТИЯ СЕТИ"}</span>
          </button>
        </section>
      </div>
    </>
  );
}
function Stat({
  icon: Icon,
  label,
  value,
  change,
  tint,
}: {
  icon: any;
  label: string;
  value: string;
  change: string;
  tint: string;
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tint}`}>
        <Icon size={18} />
      </div>
      <div className="stat-label">{label}</div>
      <strong>{value}</strong>
      <span className="stat-change">
        <i />{" "}
        {label === "Деньги сети" ? "сумма касс всех магазинов" : change}
      </span>
      <div className="sparkline">
        <svg viewBox="0 0 88 30" preserveAspectRatio="none">
          <path d="M1 24 C12 24 12 12 22 15 S33 26 44 12 S59 20 68 8 S79 16 87 3" />
        </svg>
      </div>
    </div>
  );
}
function Products({
  onAction,
  onQuery,
  query,
  onModal,
}: {
  onAction: (fn: () => void) => void;
  onQuery: (s: string) => void;
  query: string;
  onModal: (s: string) => void;
}) {
  const products = useGame((s) => s.products),
    game = useGame();
  const [category, setCategory] = useState("Все категории");
  const filtered = products.filter(
    (x) =>
      x.name.toLowerCase().includes(query.toLowerCase()) &&
      (category === "Все категории" || category === x.category),
  );
  return (
    <section className="card table-card">
      <div className="table-toolbar">
        <label className="search">
          <span>⌕</span>
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Найти товар..."
          />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option>Все категории</option>
          {Array.from(new Set(products.map((p) => p.category))).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="primary" onClick={() => onModal("new-product")}>
          <Plus size={16} /> Новый товар
        </button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ТОВАР</th>
              <th>МАГАЗИН</th>
              <th>КАТЕГОРИЯ</th>
              <th>ЗАПАС</th>
              <th>ЗАКУПКА</th>
              <th>ЦЕНА</th>
              <th>СПРОС</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((x, i) => (
              <tr key={x.id}>
                <td>
                  <div className="table-product">
                    <div className={`product-thumb thumb-${i % 4}`}>
                      <Package size={16} />
                    </div>
                    <strong>{x.name}</strong>
                  </div>
                </td>
                <td>{game.stores.find((store: any) => store.id === x.storeId)?.name ?? "—"}</td>
                <td>
                  <span className="category-pill">{x.category}</span>
                </td>
                <td>
                  <strong>{x.stock} шт.</strong>
                </td>
                <td>{money(x.purchasePrice)}</td>
                <td>
                  <strong>{money(x.sellingPrice)}</strong>
                </td>
                <td>
                  <div className="demand">
                    <i style={{ width: `${x.demandScore * 100}%` }} />
                    <span>{Math.round(x.demandScore * 100)}%</span>
                  </div>
                </td>
                <td>
                  <button
                    className="small-action"
                    onClick={() => onAction(() => game.sell(x.id, 1))}
                  >
                    Продать
                  </button>
                  <button
                    className="icon-button"
                    title="Изменить цену"
                    onClick={() => {
                      const raw = prompt(
                        `Новая цена продажи для ${x.name}, ₽`,
                        String(x.sellingPrice / 100),
                      );
                      if (raw !== null) {
                        const value = Math.round(Number(raw) * 100);
                        if (!Number.isFinite(value) || value <= 0)
                          alert("Цена должна быть больше нуля.");
                        else game.updateProduct(x.id, { sellingPrice: value });
                      }
                    }}
                  >
                    <Settings size={15} />
                  </button>
                  <button
                    className="icon-button"
                    title="Закупить 10"
                    onClick={() => onAction(() => game.buy(x.id, 10))}
                  >
                    <ArrowDownLeft size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="empty">Товары не найдены</div>
        )}
      </div>
      <div className="table-footer">
        Показано {filtered.length} из {products.length} товаров{" "}
        <span>Остаток оценивается отдельно от прибыли</span>
      </div>
    </section>
  );
}
function Transactions({
  game,
  onQuery,
  query,
}: {
  game: any;
  onQuery: (s: string) => void;
  query: string;
}) {
  const rows = game.transactions
    .filter((t: any) => {
      const productName = game.products.find((x: any) => x.id === t.productId)?.name || "";
      const storeName = game.stores.find((x: any) => x.id === t.storeId)?.name || "";
      return `${t.type} ${t.metadata || ""} ${productName} ${storeName}`
        .toLowerCase().includes(query.toLowerCase());
    })
    .slice(0, 50);
  const names: any = {
    sale: "Продажа",
    purchase: "Закупка",
    expense: "Расход",
    withdrawal: "Вывод владельца",
  };
  return (
    <section className="card table-card">
      <div className="table-toolbar">
        <label className="search">
          <span>⌕</span>
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Поиск в журнале..."
          />
        </label>
        <span className="filter-label">
          <SlidersHorizontal size={15} /> Все операции
        </span>
        <span className="rows-note">{game.transactions.length} записей</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ОПЕРАЦИЯ</th>
              <th>МАГАЗИН</th>
              <th>ТОВАР / ДЕТАЛИ</th>
              <th>КОЛ-ВО</th>
              <th>ДЕНЬ</th>
              <th>СУММА</th>
              <th>КАССА ДО → ПОСЛЕ</th>
              <th>ОСТАТОК ДО → ПОСЛЕ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t: any) => (
              <tr key={t.id}>
                <td>
                  <span className={`tx-pill ${t.type}`}>{names[t.type]}</span>
                </td>
                <td>{game.stores.find((x: any) => x.id === t.storeId)?.name || "Магазин удалён"}</td>
                <td>
                  {game.products.find((x: any) => x.id === t.productId)?.name ||
                    t.metadata ||
                    "—"}
                </td>
                <td>{t.quantity ? `${t.quantity} шт.` : "—"}</td>
                <td>День {t.gameDay}</td>
                <td className={t.type === "sale" ? "positive" : "negative"}>
                  {t.type === "sale" ? "+" : "−"}
                  {money(t.totalAmount)}
                </td>
                <td>
                  {money(t.cashBefore)} → {money(t.cashAfter)}
                </td>
                <td>
                  {t.stockBefore === undefined
                    ? "—"
                    : `${t.stockBefore} → ${t.stockAfter}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty">
            Операций пока нет. Продайте товар или запустите симуляцию.
          </div>
        )}
      </div>
      <div className="table-footer">
        Отображены последние {rows.length} операций{" "}
        <span>История не изменяется при адаптации спроса</span>
      </div>
    </section>
  );
}
function Finance({
  f,
  game,
  onModal,
}: {
  f: any;
  game: any;
  onModal: (s: string) => void;
}) {
  const rows = [
    ["Начальный капитал", game.initialCapital],
    ["Продажи", f.revenue],
    [
      "Закупки запасов",
      -game.transactions
        .filter((t: any) => t.type === "purchase")
        .reduce((a: number, t: any) => a + t.totalAmount, 0),
    ],
    ["Расходы бизнеса", -f.expenses],
    ["Вывод владельца", -f.ownerBalance],
  ];
  return (
    <div className="finance-layout">
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Сверка кассы</h2>
            <p>Каждый рубль можно проследить до операции</p>
          </div>
          <span className="open-pill">
            <i /> Сверено
          </span>
        </div>
        <div className="finance-actions">
          <button className="ghost" onClick={() => onModal("expense")}>
            <ArrowUpRight size={14} /> Записать расход
          </button>
          <button className="ghost" onClick={() => onModal("withdraw")}>
            <ArrowDownLeft size={14} /> Вывести владельцу
          </button>
        </div>
        <div className="reconcile">
          {rows.map(([l, v]) => (
            <div key={String(l)}>
              <span>{l}</span>
              <b className={Number(v) < 0 ? "negative" : ""}>
                {money(Number(v))}
              </b>
            </div>
          ))}
          <div className="reconcile-total">
            <span>Текущая касса</span>
            <b>{money(f.storeCash)}</b>
          </div>
          <p>
            Закупка создаёт запас и уменьшает кассу, но не считается расходом до
            продажи товара.
          </p>
        </div>
        <div className="store-balances">
          <h3>Деньги по магазинам</h3>
          {game.stores.map((store: any) => (
            <div className="setting-row" key={store.id}>
              <span>{store.name}</span>
              <b>{money(store.cashBalance)}</b>
            </div>
          ))}
          <div className="setting-row">
            <span>Всего в сети</span>
            <b>{money(f.storeCash)}</b>
          </div>
        </div>
      </section>
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Прибыль бизнеса</h2>
            <p>Накопительный итог по операциям</p>
          </div>
          <span className="stat-icon mint">
            <ChartNoAxesCombined size={17} />
          </span>
        </div>
        <div className="profit-stack">
          <div>
            <span>Выручка</span>
            <b>{money(f.revenue)}</b>
          </div>
          <div>
            <span>Себестоимость проданного (COGS)</span>
            <b>− {money(f.cogs)}</b>
          </div>
          <div className="profit-sub">
            <span>Валовая прибыль</span>
            <b>{money(f.grossProfit)}</b>
          </div>
          <div>
            <span>Операционные расходы</span>
            <b>− {money(f.expenses)}</b>
          </div>
          <div className="profit-total">
            <span>Чистая прибыль</span>
            <b>{money(f.netProfit)}</b>
          </div>
          <div>
            <span>Оценка запаса (отдельно)</span>
            <b>{money(f.inventory)}</b>
          </div>
          <div>
            <span>Личные деньги владельца</span>
            <b>{money(f.ownerBalance)}</b>
          </div>
        </div>
      </section>
    </div>
  );
}
function Automation({
  game,
  onAction,
  onModal,
}: {
  game: any;
  onAction: (fn: () => void) => void;
  onModal: (s: string) => void;
}) {
  return (
    <div className="two-col">
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Автопополнение</h2>
            <p>Система сама закажет товар до целевого остатка</p>
          </div>
          <button className="primary" onClick={() => onModal("rule")}>
            <Plus size={15} /> Новое правило
          </button>
        </div>
        {game.automation.map((r: any) => (
          <div className="rule-row" key={r.id}>
            <div className="rule-check">✓</div>
            <div>
              <strong>
                {game.products.find((x: any) => x.id === r.productId)?.name}
              </strong>
              <span>
                Если меньше {r.minimum} шт. → заказать до {r.target} шт.
              </span>
            </div>
            <span className={`rule-state ${r.enabled ? "active" : ""}`}>
              {r.enabled ? "Включено" : "Выключено"}
            </span>
            <button
              className="small-action"
              onClick={() =>
                onAction(() => {
                  const p = game.products.find(
                    (x: any) => x.id === r.productId,
                  );
                  if (p.stock < r.minimum) game.buy(p.id, r.target - p.stock);
                })
              }
            >
              Проверить
            </button>
          </div>
        ))}
        {!game.automation.length && (
          <div className="empty">
            Добавьте правило, чтобы не упустить продажи из-за пустой полки.
          </div>
        )}
        <div className="callout">
          <Workflow size={17} />
          <span>
            <b>Без повторных заказов</b> — правило срабатывает только при
            остатке ниже минимума; заказ доводит его до цели.
          </span>
        </div>
      </section>
      <section className="card">
        <h2>Журнал автоматизации</h2>
        <p>Все закупки записываются в общую историю операций.</p>
        <div className="automation-metric">
          <strong>{game.automation.length}</strong>
          <span>правил пополнения</span>
        </div>
        {game.automationEvents.slice(0, 5).map((e: any) => (
          <div className="event-row" key={e.id}>
            {game.products.find((x: any) => x.id === e.productId)?.name}
            <span className={e.success ? "positive" : "negative"}>
              {e.message} · день {e.gameDay}
            </span>
          </div>
        ))}
        <button
          className="wide-link"
          onClick={() =>
            onAction(() => {
              if (game.automation[0]) {
                const p = game.products.find(
                  (x: any) => x.id === game.automation[0].productId,
                );
                if (p.stock < game.automation[0].minimum)
                  game.buy(p.id, game.automation[0].target - p.stock);
              }
            })
          }
        >
          Проверить правила сейчас <ArrowDownLeft size={15} />
        </button>
      </section>
    </div>
  );
}
function Adaptation({
  game,
  onAction,
}: {
  game: any;
  onAction: (fn: () => void) => void;
}) {
  return (
    <div className="two-col">
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Чувствительность спроса</h2>
            <p>Насколько быстро меняется оценка популярности</p>
          </div>
          <span className="stat-icon mint">
            <Activity size={17} />
          </span>
        </div>
        <div className="alpha-control">
          <span>Медленно</span>
          <input
            type="range"
            min="0.05"
            max="0.8"
            step="0.05"
            value={game.alpha}
            onChange={(e) =>
              useGame.setState({ alpha: Number(e.target.value) })
            }
          />
          <span>Быстро</span>
          <b>{Math.round(game.alpha * 100)}%</b>
        </div>
        <div className="callout">
          <Leaf size={17} />
          <span>
            Алгоритм EMA: <b>новый спрос = (1 − α) × старый + α × наблюдение</b>
            . Продажи повышают интерес, а отсутствие продаж постепенно снижает
            его. Оценка влияет на выбор товара в симуляции.
          </span>
        </div>
        <button
          className="danger-outline"
          onClick={() => {
            if (
              confirm(
                "Вернуть исходные оценки спроса? История продаж сохранится.",
              )
            )
              onAction(() => game.resetDemand());
          }}
        >
          <RotateCcw size={15} /> Сбросить адаптацию
        </button>
      </section>
      <section className="card">
        <h2>Популярность товаров</h2>
        <p>Начальные значения: от 0,55 до 0,86. Выше — чаще выбирают.</p>
        {game.products.map((x: any) => (
          <div className="demand-row" key={x.id}>
            <span>{x.name}</span>
            <div className="demand">
              <i style={{ width: `${x.demandScore * 100}%` }} />
            </div>
            <b>{Math.round(x.demandScore * 100)}%</b>
          </div>
        ))}
        <h3>Последние изменения</h3>
        {game.adaptationEvents.slice(0, 6).map((e: any) => (
          <div className="event-row" key={e.id}>
            {game.products.find((p: any) => p.id === e.productId)?.name}
            <span>
              {Math.round(e.oldScore * 100)}% → {Math.round(e.newScore * 100)}%
              · день {e.gameDay}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
function Progress({
  game,
  p,
  onAction,
}: {
  game: any;
  p: any;
  onAction: (fn: () => void) => void;
}) {
  return (
    <section className="card progression">
      <div className="progress-hero">
        <span className="goal-icon">
          <Sparkles size={20} />
        </span>
        <div>
          <div className="eyebrow">
            ЭТАП{" "}
            {game.stage === "kiosk"
              ? "01"
              : game.stage === "shop"
                ? "02"
                : "03"}{" "}
            / 03
          </div>
          <h2>
            {game.stage === "kiosk"
              ? "Первый киоск"
              : game.stage === "shop"
                ? "Уютная лавка"
                : "Розничная сеть"}
          </h2>
          <p>
            {game.stage === "kiosk"
              ? "Уже есть своя точка — теперь наращивайте оборот и ассортимент."
              : "Ваш бизнес уверенно растёт. Открывайте новые локации."}
          </p>
        </div>
      </div>
      {p.hasNextStage ? (
        <>
          <div className="requirements">
            <div>
              <div>
                <span>Продажи</span>
                <b>{p.sales} / {p.requiredSales} · {p.salesPercent}%</b>
              </div>
              <div className="progress-bar">
                <i style={{ width: `${p.salesPercent}%` }} />
              </div>
            </div>
            <div>
              <div>
                <span>Деньги сети</span>
                <b>{money(p.cash)} / {money(p.requiredCash)}</b>
              </div>
              <div className="progress-bar">
                <i style={{ width: `${Math.min(100, (p.cash / p.requiredCash) * 100)}%` }} />
              </div>
            </div>
          </div>
          <div className="unlock-row">
            <div>
              <Sparkles size={18} />
              <span>
                <b>Новая ступень</b>
                <small>{game.stage === "kiosk" ? "Категории, автоматизация и статус магазина" : "Новые точки и общий обзор бизнеса"}</small>
              </span>
            </div>
            <button
              className="primary"
              disabled={!p.canAdvance}
              onClick={() => onAction(() => {
                if (!p.canAdvance) return;
                if (game.stage === "kiosk")
                  useGame.setState({ stage: "shop", stores: game.stores.map((s: any) => ({ ...s, type: "shop" })) });
                else game.addStore();
              })}
            >
              {p.canAdvance ? "Перейти на следующий этап" : "Продолжайте продажи"}
            </button>
          </div>
        </>
      ) : (
        <div className="unlock-row">
          <div>
            <Sparkles size={18} />
            <span>
              <b>Максимальный этап достигнут</b>
              <small>Торговая сеть открыта. Можно продолжить расширение новыми точками.</small>
            </span>
          </div>
          <button className="primary" disabled={!p.canExpand} onClick={() => onAction(() => {
            if (!p.canExpand) throw Error("Условия открытия новой точки ещё не выполнены.");
            game.addStore();
          })}>
            {p.canExpand ? "Открыть новую точку" : "Продолжайте развивать сеть"}
          </button>
        </div>
      )}
    </section>
  );
}
function Stores({
  game,
  onAction,
}: {
  game: any;
  onAction: (fn: () => void) => void;
}) {
  return (
    <div className="store-list">
      {game.stores.map((s: any, i: number) => (
        <section className="card store-list-card" key={s.id}>
          <div className="store-list-art">
            <div className="mini-store">
              <Store size={40} />
            </div>
            <span className="open-pill">
              <i /> Открыт
            </span>
          </div>
          <div className="store-list-info">
            <div className="eyebrow">
              ТОЧКА {String(i + 1).padStart(2, "0")}
            </div>
            <h2>{s.name}</h2>
            <p>
              {s.type === "kiosk"
                ? "Киоск"
                : s.type === "shop"
                  ? "Магазин"
                  : "Розничная сеть"}{" "}
              · с первого дня
            </p>
            <div>
              <span>Касса</span>
              <b>{money(s.cashBalance)}</b>
              <span>Товаров</span>
              <b>
                {game.products.filter((p: any) => p.storeId === s.id).length}
              </b>
            </div>
          </div>
        </section>
      ))}
      <button
        className="add-store-card"
        disabled={game.stage !== "chain" || !progress(game).canExpand}
        onClick={() =>
          onAction(() => {
            if (game.stage !== "chain" || !progress(game).canExpand)
              throw Error("Сначала выполните цель текущего этапа.");
            game.addStore();
          })
        }
      >
        <Plus size={20} /> Открыть новую точку{" "}
        <small>Начальный капитал 10 000 ₽</small>
      </button>
    </div>
  );
}
function SettingsPage({
  game,
  onAction,
}: {
  game: any;
  onAction: (fn: () => void) => void;
}) {
  return (
    <div className="two-col">
      <section className="card">
        <h2>Сохранение игры</h2>
        <p>Прогресс автоматически хранится в этом браузере.</p>
        <div className="setting-row">
          <span>Версия сохранения</span>
          <b>1.0</b>
        </div>
        <div className="setting-row">
          <span>Игровой день</span>
          <b>{game.gameDay}</b>
        </div>
        <button
          className="danger-outline"
          onClick={() => {
            if (
              confirm("Сбросить весь прогресс? Это действие нельзя отменить.")
            )
              onAction(() => game.reset());
          }}
        >
          <RotateCcw size={15} /> Начать новую игру
        </button>
      </section>
      <section className="card">
        <h2>О StoreFlow</h2>
        <p>
          Симулятор розничного бизнеса: планируйте закупки, следите за финансами
          и растите от киоска до сети.
        </p>
        <div className="setting-row">
          <span>Владелец</span>
          <b>Саша</b>
        </div>
        <div className="setting-row">
          <span>Валюта</span>
          <b>Российский рубль (₽)</b>
        </div>
        <div className="setting-row">
          <span>Данные</span>
          <b>Только на этом устройстве</b>
        </div>
        <span className="support">
          <CircleHelp size={15} /> Финансовые операции доступны в разделе
          «Финансы»
        </span>
      </section>
    </div>
  );
}
function Modal({
  kind,
  game,
  onClose,
  onAction,
}: {
  kind: string;
  game: any;
  onClose: () => void;
  onAction: (fn: () => void) => void;
}) {
  const [product, setProduct] = useState(game.products[0]?.id || ""),
    [storeId, setStoreId] = useState(game.stores[0]?.id || ""),
    [amount, setAmount] = useState(
      kind === "simulation" ? "5" : kind === "new-product" ? "" : "10",
    ),
    [days, setDays] = useState("3"),
    [attempts, setAttempts] = useState("12"),
    [seed, setSeed] = useState("42"),
    [title, setTitle] = useState(""),
    [category, setCategory] = useState("Продукты"),
    [price, setPrice] = useState("");
  const selectedProduct = game.products.find((item: any) => item.id === product);
  const submit = () => {
    const q = Number(amount);
    onAction(() => {
      if (kind === "purchase") game.buy(product, q);
      else if (kind === "rule")
        game.addRule({
          id: crypto.randomUUID(),
          productId: product,
          minimum: Math.max(1, q),
          target: Math.max(q + 1, Number(attempts)),
          enabled: true,
        });
      else if (kind === "withdraw") game.take(storeId, q * 100);
      else if (kind === "expense")
        game.spend(storeId, q * 100, title || "Операционный расход");
      else if (kind === "new-product") {
        const n = Number(price) * 100;
        if (!title || !Number.isFinite(n) || n <= 0)
          throw Error("Укажите название и цену товара.");
        game.addProduct({
          id: crypto.randomUUID(),
          name: title,
          category,
          purchasePrice: Math.floor(n * 0.55),
          sellingPrice: n,
          stock: 0,
          demandScore: 0.5,
          storeId,
        });
      } else {
        const res = game.runSimulation(
          Number(days),
          Number(attempts),
          Number(seed),
        );
        toastSimulation(res.rejected);
      }
    });
    onClose();
  };
  function toastSimulation(rejected: number) {
    setTimeout(
      () =>
        alert(
          `Симуляция завершена. Отклонено продаж: ${rejected}. Успешные продажи записаны в операции.`,
        ),
      50,
    );
  }
  const isSimulation = kind === "simulation";
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal">
        <button className="modal-close" onClick={onClose}>
          ×
        </button>
        <div className="modal-kicker">STOREFLOW · ИГРА</div>
        <h2>
          {kind === "purchase"
            ? "Закупка товара"
            : kind === "rule"
              ? "Правило автопополнения"
              : kind === "new-product"
                ? "Новый товар"
                : kind === "withdraw"
                  ? "Вывод владельцу"
                  : kind === "expense"
                    ? "Операционный расход"
                    : "Симуляция продаж"}
        </h2>
        <p>
          {isSimulation
            ? "Создайте игровые дни, используя текущий спрос и остатки на полках."
            : kind === "rule"
              ? "Задайте порог, при котором магазин пополнит полку."
              : kind === "new-product"
                ? "Добавьте позицию в ассортимент магазина."
                : kind === "withdraw"
                  ? "Личный вывод не относится к бизнес-расходам."
                  : kind === "expense"
                    ? "Расход уменьшает кассу и чистую прибыль."
                    : "Закупка уменьшает кассу и увеличивает товарный запас."}
        </p>
        {(kind === "purchase" || kind === "rule") && (
          <label className="field">
            Товар
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
            >
              {game.products.map((x: any) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {game.stores.find((store: any) => store.id === x.storeId)?.name ?? "без магазина"} · остаток {x.stock}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === "purchase" && selectedProduct && (
          <div className="field-hint" role="status">
            Оплата из кассы «{game.stores.find((store: any) => store.id === selectedProduct.storeId)?.name ?? "магазина товара"}»: {money(game.stores.find((store: any) => store.id === selectedProduct.storeId)?.cashBalance ?? 0)}.
          </div>
        )}
        {(kind === "expense" || kind === "withdraw" || kind === "new-product") && (
          <label className="field">
            Магазин
            <select value={storeId} onChange={(event) => setStoreId(event.target.value)}>
              {game.stores.map((store: any) => (
                <option key={store.id} value={store.id}>{store.name} · {money(store.cashBalance)}</option>
              ))}
            </select>
          </label>
        )}
        {(kind === "expense" || kind === "withdraw") && kind === "expense" && (
          <label className="field">
            Описание
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например, аренда"
            />
          </label>
        )}
        {kind === "new-product" && (
          <>
            <label className="field">
              Название
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например, яблочный сок"
              />
            </label>
            <label className="field">
              Категория
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option>Продукты</option>
                <option>Напитки</option>
                <option>Сладости</option>
                <option>Выпечка</option>
                <option>Дом и быт</option>
              </select>
            </label>
            <label className="field">
              Цена продажи, ₽
              <input
                type="number"
                min="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="199"
              />
            </label>
          </>
        )}
        {kind === "simulation" ? (
          <div className="form-grid">
            <label className="field">
              Игровые дни
              <input
                type="number"
                min="1"
                max="30"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </label>
            <label className="field">
              Попыток в день
              <input
                type="number"
                min="1"
                max="500"
                value={attempts}
                onChange={(e) => setAttempts(e.target.value)}
              />
            </label>
            <label className="field">
              Случайный seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
              />
            </label>
          </div>
        ) : (
          kind !== "new-product" && (
            <label className="field">
              {kind === "withdraw" || kind === "expense"
                ? "Сумма, ₽"
                : "Количество, шт."}
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )
        )}
        {kind === "rule" && (
          <label className="field">
            Целевой остаток
            <input
              type="number"
              min="2"
              value={attempts}
              onChange={(e) => setAttempts(e.target.value)}
            />
          </label>
        )}
        <div className="modal-actions">
          <button className="ghost" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" onClick={submit}>
            {isSimulation
              ? "Запустить игру"
              : kind === "new-product"
                ? "Добавить товар"
                : kind === "rule"
                  ? "Сохранить правило"
                  : kind === "withdraw"
                    ? "Вывести деньги"
                    : kind === "expense"
                      ? "Записать расход"
                      : "Подтвердить закупку"}
          </button>
        </div>
      </div>
    </div>
  );
}
