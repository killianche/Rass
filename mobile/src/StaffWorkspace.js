import { PickSeveral } from "./Basket";
import { useFormKeyboard } from "./FormKeyboard";
import { rubles } from "./rubles.mjs";
import {
  quantityPrice,
  exactDealNumber,
  quantityInput,
  validQuantity,
  measured,
} from "./store.mjs";
import { usePricing } from "./Pricing";
import { PendingRow, PaymentCheck } from "./Safety";
import React, { useState } from "react";
import { View, Image, useWindowDimensions } from "react-native";
import {
  Box,
  CircleCheck,
  LockKeyhole,
  Plus,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react-native";
import {
  Page,
  Bar,
  Heading,
  T,
  Link,
  Small,
  Button,
  useStore,
  SearchBox,
  PassportButton,
  PassportHeading,
  PassportActions,
  Add,
  Tap,
  Row,
  Thumb,
  Tabs,
  flex,
  styles,
  ink,
  white,
  gold,
  rust,
  sub,
  border,
} from "./ui";
import { Payment, deadlineText } from "./Payments";
import { Brand, Stamp } from "./Welcome";
import { Locked, labels } from "./Team";
import { MenuRow, Input } from "./Controls";
import { Problem, sale, Avatar, Step } from "./SaleUI";
import { money, date, day, quote, summary } from "./store.mjs";
import { rightsList } from "./team.mjs";
import { salePlans, defaultPlan } from "./shops.mjs";

export function staffTabs(rights) {
  const has = (k) => rights.includes(k);
  const tabs = [];
  if (has("sales") || has("payments")) tabs.push("deals");
  if (has("reports")) tabs.push("reports");
  if (has("sales")) tabs.push("calc");
  if (!has("sales") && !has("payments")) {
    if (has("catalog")) tabs.push("catalog");
    if (has("clients")) tabs.push("clients");
  }
  return [...tabs, "access"];
}
export function StaffTitle({ children }) {
  const { width } = useWindowDimensions();
  return (
    <Heading size={Math.min(36, Math.max(30, Math.round(width * 0.088)))}>
      {children}
    </Heading>
  );
}
function Header({ navigation }) {
  const {
    db: { shop, member },
  } = useStore();
  return (
    <Row style={{ marginBottom: 4 }}>
      <Image
        source={require("../assets/mark.png")}
        resizeMode="contain"
        style={{ width: 40, height: 40, marginLeft: -6 }}
      />
      <T title size={20} style={flex}>
        {shop.name}
      </T>
      <Tap label="Мой доступ" onPress={() => navigation.navigate("access")}>
        <Avatar client={{ id: 1, name: member.name }} />
      </Tap>
    </Row>
  );
}
function Banner({ children }) {
  return (
    <T
      b
      size={14}
      accessibilityRole="alert"
      style={{
        backgroundColor: "#e4ebdf",
        padding: 13,
        borderRadius: 12,
        marginBottom: 10,
      }}
      color="#31593e"
    >
      {children}
    </T>
  );
}
export function StaffHome({ navigation }) {
  const {
    db: { member },
    logout,
  } = useStore();
  const has = (k) => member.rights.includes(k);
  const open = (k) => {
    if (k === "correctOwn") return navigation.navigate("deals");
    if (k === "payments" && navigation.getParent?.())
      return navigation.navigate("deals");
    if (k === "reports") return navigation.navigate("reports");
    navigation.push(
      {
        sales: "StaffSale",
        payments: "StaffPayment",
        catalog: "StaffCatalog",
        clients: "ClientForm",
      }[k],
    );
  };
  return (
    <Page refresh>
      <Header navigation={navigation} />
      <StaffTitle>Мой доступ</StaffTitle>
      <Locked name={member.name} detail={member.login} employee />
      {has("catalog") && (
        <MenuRow
          icon={Box}
          title="Каталог"
          detail="Товары, услуги и цены"
          onPress={() => open("catalog")}
        />
      )}
      {has("clients") && (
        <MenuRow
          icon={UsersRound}
          title="Клиенты"
          detail="Добавление покупателей"
          onPress={() => navigation.push("StaffClients")}
        />
      )}
      <Small b style={sale.label}>
        РАЗРЕШЕНО
      </Small>
      {rightsList.map(
        (k, i) =>
          has(k) && (
            <Tap style={styles.line} key={k} onPress={() => open(k)}>
              <Row
                style={{ justifyContent: "flex-start", paddingVertical: 10 }}
              >
                <CircleCheck color={rust} size={17} />
                <T b size={16}>
                  {labels[i][0]}
                </T>
              </Row>
            </Tap>
          ),
      )}
      <Link style={{ alignSelf: "flex-start", marginTop: 10 }} onPress={logout}>
        Выйти
      </Link>
    </Page>
  );
}
export function StaffNotice({ closed, done, correction }) {
  return (
    <Page>
      <View style={{ marginTop: 32, marginBottom: 18 }}>
        <Brand />
      </View>
      <Stamp icon={closed ? LockKeyhole : SlidersHorizontal} />
      <StaffTitle>{closed ? "Доступ закрыт" : "Права изменились"}</StaffTitle>
      <T style={sale.gap}>
        {closed
          ? "Администратор закрыл доступ к магазину. Чтобы вернуться, свяжитесь с ним."
          : correction
            ? "Исправление недоступно. Проверьте разрешение и срок 24 часа у владельца. Исходный платёж сохранён."
            : "Платёж не записан. Администратор отключил запись платежей."}
      </T>
      <Button onPress={done}>
        {closed ? "Ко входу" : "К доступным разделам"}
      </Button>
    </Page>
  );
}
const clean = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase()
    .replace(/[ ()+\-]/g, "");
const match = (query, ...fields) =>
  fields.some((s) => clean(s).includes(clean(query)));
function Line({ picture, title, detail, amount, hint, late, onPress, from }) {
  const { width, fontScale } = useWindowDimensions();
  const vertical = width / fontScale < 344;
  const end = amount != null && (
    <View
      style={{ alignItems: "flex-end", maxWidth: vertical ? "100%" : "46%" }}
    >
      <T size={17} b color={late ? rust : ink}>
        {from ? "от " : ""}
        {money(amount)}
      </T>
      {!!hint && (
        <Small
          size={13}
          style={{ marginTop: 3, textAlign: "right" }}
          color={late ? rust : sub}
        >
          {hint}
        </Small>
      )}
    </View>
  );
  const content = (
    <View style={[styles.line, { paddingVertical: 12, gap: 6 }]}>
      <Row>
        {picture}
        <View style={[flex, { gap: 4 }]}>
          <T b size={16}>
            {title}
          </T>
          <Small size={14}>{detail}</Small>
        </View>
        {!vertical && end}
      </Row>
      {vertical && end}
    </View>
  );
  return onPress ? <Tap onPress={onPress}>{content}</Tap> : content;
}
export function StaffDeals({ navigation, route }) {
  const { db } = useStore(),
    can = (k) => db.member.rights.includes(k);
  const [q, search] = useState(""),
    [index, tab] = useState(0);
  const start = () => navigation.push("StaffSale");
  const sales = db.sales ?? [];
  const number = exactDealNumber(q);
  const all = (db.queue ?? [])
    .filter((d) =>
      number !== null
        ? String(d.id) === number
        : match(q, d.client, d.phone, d.name, d.spec, d.id),
    )
    .map((d) => ({ d, s: summary(d) }))
    .sort((a, b) => a.s.next.date.localeCompare(b.s.next.date));
  const groups = [
    all,
    all.filter((r) => r.s.late),
    all.filter((r) => r.s.rows.some((x) => x.date === day && x.rest)),
  ];
  const { receipt } = useStore();
  const notice = receipt
    ? "Записано " + money(receipt.value ?? receipt)
    : route.params?.notice;
  const mine =
    receipt?.key &&
    can("correctOwn") &&
    db.queue
      ?.find((d) => d.id === receipt.dealId)
      ?.events.find(
        (e) => e.key === receipt.key && e.editableUntil > Date.now(),
      );
  return (
    <Page refresh>
      <Header navigation={navigation} />
      {can("payments") && can("sales") ? (
        <PassportHeading title="Рассрочки">
          <PassportActions
            navigation={navigation}
            params={{ back: "Рассрочки" }}
            label="Новая рассрочка"
            onAdd={start}
          />
        </PassportHeading>
      ) : (
        <StaffTitle>{can("sales") ? "Рассрочки" : "Платежи"}</StaffTitle>
      )}
      {!!notice && <Banner>{notice}</Banner>}
      {!!mine && (
        <Link
          onPress={() =>
            navigation.push("StaffPayment", {
              id: receipt.dealId,
              edit: mine.key,
            })
          }
        >
          Исправить до {deadlineText(mine.editableUntil, db)}
        </Link>
      )}
      {can("payments") && <PendingRow navigation={navigation} />}
      {can("payments") ? (
        <>
          {!can("sales") && (
            <Small style={{ marginBottom: 14 }}>
              Выберите рассрочку, чтобы записать полученную сумму.
            </Small>
          )}
          <SearchBox
            text={q}
            set={search}
            placeholder="Клиент, телефон или товар"
          />
          {!can("sales") && can("clients") && (
            <PassportButton
              navigation={navigation}
              params={{ back: "Платежи" }}
            />
          )}
          <Tabs
            labels={["Все", "Просрочка", "Сегодня"]}
            counts={groups.map((g) => g.length)}
            index={index}
            set={tab}
            style={{ columnGap: 10, flexWrap: "wrap" }}
          />
          <Row style={{ marginTop: 16 }}>
            <Small b size={12}>
              КЛИЕНТ И ТОВАР
            </Small>
            <Small b size={12}>
              К ОПЛАТЕ
            </Small>
          </Row>
          {groups[index].map(({ d, s }) => (
            <Line
              key={d.id}
              title={d.client}
              detail={d.name}
              amount={s.due}
              late={!!s.late}
              hint={
                s.late ? "Просрочено · " + s.overdue.length : date(s.next.date)
              }
              onPress={() => navigation.push("StaffPayment", { id: d.id })}
            />
          ))}
          {!groups[index].length && (
            <Small style={sale.gap}>
              {q ? "Ничего не найдено" : "Нет платежей в этом разделе"}
            </Small>
          )}
        </>
      ) : (
        <>
          <Tap
            onPress={start}
            label="Новая рассрочка"
            style={{ padding: 18, backgroundColor: ink, borderRadius: 20 }}
          >
            <Row>
              <View style={[flex, { gap: 4 }]}>
                <Small color={gold}>{db.member.name}</Small>
                <T title color={white} size={24}>
                  Новая рассрочка
                </T>
                <Small color={gold}>Выбрать покупателя и товар</Small>
              </View>
              <View style={[styles.circle, { backgroundColor: gold }]}>
                <Plus size={22} color={ink} />
              </View>
            </Row>
          </Tap>
          {can("sales") && (
            <View style={{ marginTop: 12 }}>
              <PassportButton
                navigation={navigation}
                params={{ back: "Рассрочки" }}
              />
            </View>
          )}
          <Small b size={13} style={sale.label}>
            МОИ ПРОДАЖИ · {sales.length}
          </Small>
          {sales.map((d) => (
            <Line
              key={d.id}
              title={d.client}
              detail={d.name}
              picture={<Thumb item={d} size={50} />}
              amount={d.total}
              hint={date(d.start)}
            />
          ))}
          {!sales.length && <Small>Здесь появятся ваши продажи.</Small>}
        </>
      )}
    </Page>
  );
}
export function StaffReports({ navigation }) {
  const {
    db: { reports: r },
  } = useStore();
  if (!r) return null;
  return (
    <Page refresh>
      <Header navigation={navigation} />
      <StaffTitle>Отчёты</StaffTitle>
      <View
        style={[
          sale.block,
          {
            backgroundColor: ink,
            borderRadius: 20,
            padding: 18,
            marginTop: 0,
            gap: 8,
          },
        ]}
      >
        <Small color={white}>Получено за {date(day)}</Small>
        <T b color={white} size={34}>
          {money(r.today)}
        </T>
        <Small color={gold}>С учётом первых взносов</Small>
      </View>
      <Small size={12} b style={sale.label}>
        СОСТОЯНИЕ НА {date(day).toUpperCase()}
      </Small>
      {[
        ["Открыто рассрочек", r.open],
        ["Осталось получить", money(r.debt)],
        ["Из них просрочено", money(r.late)],
        ["С просрочкой", r.overdue],
      ].map(([label, v], i) => (
        <Row key={label} adapt style={sale.line}>
          <T size={16}>{label}</T>
          <T b color={i > 1 && r.late ? rust : ink}>
            {v}
          </T>
        </Row>
      ))}
    </Page>
  );
}
function People({ navigation, pick, params }) {
  const { db } = useStore();
  const [q, set] = useState("");
  const add = () =>
    navigation.push("ClientForm", {
      staffPick: pick,
      estimate: params?.estimate,
    });
  const list = db.clients.filter((c) => match(q, c.name, c.phone));
  return (
    <Page refresh={!pick}>
      {pick ? (
        <>
          <Step n={1} />
          <StaffTitle>Покупатель</StaffTitle>
          {db.member.rights.includes("clients") && (
            <Link style={{ alignSelf: "flex-start" }} onPress={add}>
              Новый клиент
            </Link>
          )}
        </>
      ) : (
        <>
          {params?.nested ? (
            <Bar back="Мой доступ" />
          ) : (
            <Header navigation={navigation} />
          )}
          <PassportHeading title="Клиенты">
            <PassportActions
              navigation={navigation}
              label="Новый клиент"
              onAdd={add}
            />
          </PassportHeading>
        </>
      )}
      <SearchBox text={q} set={set} placeholder="Имя или телефон" />
      {pick && (
        <PassportButton
          navigation={navigation}
          params={{ pick, estimate: params?.estimate }}
        />
      )}
      {list.map((c) => (
        <Line
          key={c.id}
          title={c.name}
          detail={c.phone}
          picture={<Avatar client={c} />}
          onPress={
            pick
              ? () =>
                  navigation.push("StaffItems", { ...params, clientId: c.id })
              : undefined
          }
        />
      ))}
      {!list.length && (
        <Small style={sale.gap}>
          {q ? "Ничего не найдено" : "В магазине пока нет клиентов."}
        </Small>
      )}
    </Page>
  );
}
export function StaffClients(props) {
  return (
    <People
      {...props}
      params={{ nested: props.route.name === "StaffClients" }}
    />
  );
}
export function StaffSale(props) {
  return <People {...props} pick params={props.route.params} />;
}
function Products({ navigation, route, pick }) {
  const { db } = useStore();
  const [q, set] = useState(""),
    [index, choose] = useState(0);
  const list = db.items.filter(
    (i) =>
      (!index || i.service === (index === 2)) &&
      match(q, i.name, ...i.variants.map((v) => v[0])),
  );
  const add = () => navigation.push("Editor");
  return (
    <Page refresh={!pick}>
      {pick ? (
        <>
          <Step n={2} />
          <StaffTitle>Товар или услуга</StaffTitle>
          <PickSeveral
            navigation={navigation}
            clientId={route.params.clientId}
            estimate={route.params.estimate}
          />
        </>
      ) : (
        <>
          {route.name === "StaffCatalog" ? (
            <Bar back="Мой доступ" />
          ) : (
            <Header navigation={navigation} />
          )}
          <Row>
            <StaffTitle>Каталог</StaffTitle>
            <Add label="Добавить позицию" onPress={add} />
          </Row>
        </>
      )}
      <SearchBox text={q} set={set} placeholder="Товар или услуга" />
      <Tabs labels={["Все", "Товары", "Услуги"]} index={index} set={choose} />
      {list.map((i) => (
        <Line
          key={i.id}
          title={i.name}
          detail={
            (i.service ? "Услуга" : "Товар") +
            (i.variants.length > 1 ? " · " + i.variants.length + " вар." : "")
          }
          picture={<Thumb item={i} size={50} />}
          from={i.variants.length > 1}
          amount={Math.min(...i.variants.map((v) => v[1]))}
          hint={"за " + i.unit}
          onPress={() =>
            pick
              ? navigation.push("StaffVariant", { ...route.params, item: i.id })
              : navigation.push("Editor", { id: i.id })
          }
        />
      ))}
      {!list.length && <Small style={sale.gap}>Нет подходящих позиций.</Small>}
      {pick && db.member.rights.includes("catalog") && (
        <Link onPress={add}>Добавить в каталог</Link>
      )}
    </Page>
  );
}
export function StaffCatalog(props) {
  return <Products {...props} />;
}
export function StaffItems(props) {
  return <Products {...props} pick />;
}
export function StaffVariant({ navigation, route }) {
  const { db } = useStore(),
    { clientId, item, estimate } = route.params;
  const product = db.items.find((i) => i.id === item);
  const [qty, count] = useState("1"),
    [v, select] = useState(0);
  const form = useFormKeyboard(1);
  if (!product) return null;
  const price = quantityPrice(product.variants[v][1], quantityInput(qty));
  const valid =
    validQuantity(quantityInput(qty), product.unit) &&
    price >= 1 &&
    price <= 1e9;
  const begin = () => {
    const params = { clientId, item, qty: quantityInput(qty), variant: v };
    if (estimate)
      Object.assign(params, {
        ...estimate,
        expectedPrice: product.variants[v][1],
        deposit:
          estimate.depositRate == null
            ? estimate.deposit
            : Math.round((estimate.depositRate * price) / 100),
      });
    if (estimate && estimate.base !== price) delete params.fixed;
    delete params.base;

    navigation.push("Checkout", params);
  };
  return (
    <Page form={form}>
      <Step n={2} />
      <StaffTitle>{product.name}</StaffTitle>
      {product.variants.map(([label, value], i) => (
        <Tap
          key={i}
          accessibilityRole="radio"
          accessibilityState={{ checked: i === v }}
          onPress={() => select(i)}
        >
          <Row style={sale.line}>
            <T>{label || product.unit}</T>
            <T b color={i === v ? rust : ink}>
              {money(value)}
            </T>
          </Row>
        </Tap>
      ))}
      {product.unit === "услуга" ? (
        <T>1 услуга</T>
      ) : (
        <Input
          {...form.input(0)}
          label="Количество"
          value={qty}
          keyboardType={measured(product.unit) ? "decimal-pad" : "number-pad"}
          set={count}
        />
      )}
      {valid ? (
        <T b style={sale.gap}>
          {money(price)}
        </T>
      ) : (
        <Problem message="Проверьте количество и стоимость." />
      )}
      {estimate && valid && estimate.base !== price && (
        <Small>
          Цена изменилась · {money(estimate.base)} → {money(price)}. Подтвердите
          новые условия. Свою цену введите заново.
        </Small>
      )}
      <Button disabled={!valid} onPress={begin}>
        Выбрать условия
      </Button>
    </Page>
  );
}
export function StaffCalculator({ navigation }) {
  const form = useFormKeyboard(4);
  const { db } = useStore(),
    plans = salePlans(db),
    plan = defaultPlan(db);
  const pricing = usePricing(db, plan.pricing);
  const [selected, select] = useState(plan.id),
    [depositRate, setDepositRate] = useState(plan.deposit),
    [values, change] = useState({
      base: "60000",
      deposit: String(Math.round(600 * plan.deposit)),
      months: String(plan.months),
      pct: String(plan.pct),
    });
  const { width, fontScale } = useWindowDimensions();
  const col = width / fontScale >= 320;
  const n = (k) => {
    if (k === "base" || k === "deposit") return rubles(values[k]);
    const value = values[k].replace(",", ".");
    return (k === "pct" ? /^\d+(\.\d{1,2})?$/ : /^\d+$/).test(value)
      ? Number(value)
      : NaN;
  };
  let terms, problem;
  try {
    terms = quote(
      n("base"),
      n("deposit"),
      n("months"),
      pricing.manual ? 0 : n("pct"),
      pricing.mode,
      pricing.fixed,
    );
  } catch (e) {
    problem = e.message;
  }
  const usePlan = (p) => {
    setDepositRate(p.deposit);
    pricing.select(p.pricing);
    select(p.id);
    change({
      ...values,
      deposit: String(Math.round(((n("base") || 0) * p.deposit) / 100)),
      months: String(p.months),
      pct: String(p.pct),
    });
  };
  const field = (k, label) => (
    <View style={col ? flex : undefined}>
      <Input
        {...form.input(["base", "deposit", "months", "pct"].indexOf(k))}
        label={label}
        numeric
        maxLength={undefined}
        keyboardType={k === "pct" ? "decimal-pad" : "number-pad"}
        value={values[k]}
        selectTextOnFocus
        set={(v) => {
          const next = { ...values, [k]: v };
          if (k === "deposit") setDepositRate(null);
          if (k === "base") {
            pricing.clear();
            if (depositRate != null) {
              const price = rubles(v);
              next.deposit =
                price <= 1e9
                  ? String(Math.round((price * depositRate) / 100))
                  : "";
            }
          }
          select(null);
          change(next);
        }}
      />
    </View>
  );
  return (
    <Page form={form}>
      <Header navigation={navigation} />
      <StaffTitle>Калькулятор</StaffTitle>
      <Row style={{ flexWrap: "wrap", gap: 6 }}>
        {plans.map((p) => (
          <Tap
            key={p.id}
            onPress={() => usePlan(p)}
            accessibilityState={{ selected: p.id === selected }}
            style={{
              flexGrow: 1,
              padding: 9,
              justifyContent: "center",
              borderRadius: 25,
              borderWidth: 1,
              borderColor: border,
              backgroundColor: p.id === selected ? ink : "transparent",
            }}
          >
            <T size={14} b center color={p.id === selected ? white : ink}>
              {p.name}
            </T>
          </Tap>
        ))}
      </Row>
      {pricing.chooser}
      {terms ? (
        <View
          style={[
            sale.block,
            { backgroundColor: ink, borderRadius: 20, gap: 8, padding: 18 },
          ]}
        >
          <Small color={white}>Платёж в месяц</Small>
          <T size={36} b color={white}>
            {money(terms.parts[0])}
          </T>
          {[
            [
              pricing.manual
                ? terms.extra < 0
                  ? "Ниже цены товара на"
                  : "Разница с ценой товара"
                : "Наценка",
              Math.abs(terms.extra),
            ],
            ["После первого взноса", terms.total - terms.deposit],
            ["Итого к оплате", terms.total],
          ].map(([k, v]) => (
            <Row key={k} adapt>
              <Small color={gold}>{k}</Small>
              <T b color={white}>
                {money(v)}
              </T>
            </Row>
          ))}
        </View>
      ) : (
        <Problem message={problem} />
      )}
      <View style={{ flexDirection: col ? "row" : "column", gap: 10 }}>
        {field("base", "Стоимость, ₽")}
        {field("deposit", "Первый взнос, ₽")}
      </View>
      <View style={{ flexDirection: col ? "row" : "column", gap: 10 }}>
        {field("months", "Платежей")}
        {pricing.manual ? (
          <View style={flex}>
            {React.cloneElement(pricing.field, form.input(3))}
          </View>
        ) : (
          field("pct", "Наценка за срок, %")
        )}
      </View>
      <Button
        style={sale.gap}
        disabled={!terms}
        onPress={() =>
          navigation.push("StaffSale", {
            estimate: {
              base: n("base"),
              deposit: n("deposit"),
              months: n("months"),
              ...pricing.params,
              depositRate,
              pct: pricing.manual ? 0 : n("pct"),
              custom: !selected,
              plan: selected,
            },
          })
        }
      >
        Выбрать товар или услугу
      </Button>
      <Small>
        При смене цены взнос по шаблону пересчитается. Введённая вручную сумма
        сохранится.
      </Small>
    </Page>
  );
}

export function StaffPayment({ navigation, route }) {
  const { db, rightsUpdated, paid, pending, verified } = useStore();
  const initial = React.useRef(rightsUpdated);
  if (!db.member.rights.includes("payments"))
    return <StaffNotice done={() => navigation.popToTop()} />;
  const deal = db.queue?.find((d) => d.id === route.params.id);
  const edit = route.params.edit;
  if (
    edit &&
    pending?.dealId !== route.params.id &&
    (!db.member.rights.includes("correctOwn") ||
      !deal?.events.some((e) => e.key === edit))
  )
    return <StaffNotice correction done={() => navigation.popToTop()} />;
  if (
    !deal &&
    (pending?.dealId === route.params.id ||
      verified?.dealId === route.params.id)
  )
    return <PaymentCheck navigation={navigation} route={route} />;
  if (!deal)
    return (
      <Page>
        <Bar back="Назад" />
        <StaffTitle>Нет открытого платежа</StaffTitle>
        <Button onPress={() => navigation.popToTop()}>
          К доступным разделам
        </Button>
      </Page>
    );
  return (
    <Payment
      key={String(deal.id) + (edit || "")}
      staffDeal={deal}
      navigation={navigation}
      route={{
        ...route,
        params: {
          id: deal.id,
          edit,
          initialAmount: route.params.initialAmount,
          draft: route.params.draft,
          rightsUpdated:
            !!route.params.updated || rightsUpdated !== initial.current,
        },
      }}
      completed={(value, key) => {
        if (!edit) paid?.({ value, key, dealId: deal.id });
        navigation.popToTop();
      }}
    />
  );
}
