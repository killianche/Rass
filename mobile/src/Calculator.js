import { rubles } from "./rubles.mjs";
import { useFormKeyboard } from "./FormKeyboard";
import { usePricing } from "./Pricing";
import { weekday } from "./store.mjs";
import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Input } from "./Controls";
import { Plus } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Bar,
  Heading,
  Page,
  Button,
  Link,
  Field,
  SearchBox,
  Sheet,
  Options,
  Pair,
  useStore,
  counted,
  rust,
  ink,
  white,
  Tabs,
} from "./ui";
import { day, date, money, quote, dayAfterMonths } from "./store.mjs";
import { ProductRow } from "./Catalog";
function result(...args) {
  try {
    return quote(...args);
  } catch (e) {
    return { error: e.message, field: e.field };
  }
}
import { defaultPlan, salePlans } from "./shops.mjs";
import { PlanChoices } from "./Checkout";
import { Tools } from "./WorkdayScreens";
export function Calculator(props) {
  const { db } = useStore();
  const primary = defaultPlan(db);
  return (
    <Estimate {...props} key={JSON.stringify(primary)} primary={primary} />
  );
}
function Estimate({ navigation, route, primary }) {
  const { db } = useStore(),
    plans = salePlans(db),
    [id, choose] = useState(null),
    [price, setPrice] = useState(60000),
    [prior, compare] = useState(null),
    [deposit, setA] = useState(null),
    [plan, setPlan] = useState(primary.id),
    [custom, setCustom] = useState(null);
  const form = useFormKeyboard(4);
  const ownForm = useFormKeyboard(2);
  const typing = form.active !== null;
  const selected = plans.find((t) => t.id === plan) ?? primary;
  const pricing = usePricing(db, primary.pricing);
  function choosePlan(id) {
    pricing.select(plans.find((t) => t.id === id)?.pricing);
    setPlan(id);
    setCustom(null);
    setA(null);
  }
  const [modal, show] = useState(""),
    [input, set] = useState(""),
    [rate, change] = useState(""),
    [error, issue] = useState(""),
    [v, variant] = useState(0);
  const item = db.items.find((x) => x.id === id && !x.archivedAt),
    actualV = item?.variants[v] ? v : 0;
  const cost = item ? item.variants[actualV][1] : price;
  const amount = (x) => (/^\d+$/.test(String(x)) ? Number(x) : NaN);
  const p = rubles(cost),
    advance =
      deposit ?? (p <= 1e9 ? Math.round((p * selected.deposit) / 100) : "");
  const months = custom?.months ?? selected.months,
    percent = custom?.pct ?? selected.pct;
  const a = rubles(advance),
    term = amount(months),
    pct = /^\d+([.,]\d{1,2})?$/.test(percent)
      ? Number(String(percent).replace(",", "."))
      : NaN;
  const q = result(
    p,
    a,
    term,
    pricing.manual ? 0 : pct,
    pricing.mode,
    pricing.fixed,
  );
  const resetDeposit = Math.round((p * primary.deposit) / 100);
  const standard =
    modal === "reset" &&
    result(p, resetDeposit, primary.months, primary.pct, primary.pricing);
  function hint(field) {
    if (q.field !== field) return undefined;
    return typing && field === "months" && !(term >= 1 && term <= 120)
      ? "От 1 до 120"
      : q.error;
  }
  function warning(field) {
    return (
      <View style={{ minHeight: 22 }}>
        {hint(field) && (
          <Small
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            color={rust}
          >
            {hint(field)}
          </Small>
        )}
      </View>
    );
  }
  function open(m, val = "") {
    if (typing) form.finish();
    show(m);
    if (m === "catalog") filter(0);
    set(String(val));
    issue("");
    change(String(percent));
  }
  // Simulator capture only. Drive the same modal state as the two user actions.
  React.useEffect(() => {
    if (
      process.env.EXPO_PUBLIC_SCREENSHOTS !== "1" ||
      !route?.params?.captureSheet
    )
      return;
    // The simulator can take minutes to boot. Wait for the recorder and
    // let it capture the fully opened sheet before requesting dismissal.
    const { File, Paths } = require("expo-file-system");
    const signal = (name) => new File(Paths.document, "preview-" + name);
    signal("ready").write("1");
    let opened = false;
    const poll = setInterval(() => {
      if (!opened && signal("open").exists) {
        opened = true;
        open("own", months);
        signal("shown").write("1");
      } else if (opened && signal("close").exists) {
        clearInterval(poll);
        show("");
        signal("closing").write("1");
      }
    }, 200);
    return () => clearInterval(poll);
  }, []);
  const close = () => {
    if (modal === "own") ownForm.finish();
    show("");
  };
  function apply() {
    const r = Number(rate.replace(",", ".")),
      n = Number(input);
    if (
      !/^\d+([.,]\d{1,2})?$/.test(rate) ||
      !/^\d+$/.test(input) ||
      n < 1 ||
      n > 120 ||
      r > 100
    )
      return issue("Введите срок 1–120 месяцев и наценку 0–100%.");
    setCustom({ months: n, pct: r });
    close();
  }
  const [kind, filter] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 355;
  const search = input.trim().toLowerCase();
  const matchVariant = (x) =>
    Math.max(
      0,
      x.variants.findIndex(([label]) => label.toLowerCase().includes(search)),
    );
  const options = db.items.filter(
    (x) =>
      !x.archivedAt &&
      (!kind || kind === (x.service ? 2 : 1)) &&
      [x.name, ...x.variants.map(([title]) => title)].some((text) =>
        text.toLowerCase().includes(search),
      ),
  );
  return (
    <Page form={form}>
      {!typing && (
        <Bar>
          <Small>
            {date(day)} · {weekday()}
          </Small>
        </Bar>
      )}
      <Row adapt>
        <Heading size={32}>Калькулятор</Heading>
        <Tools navigation={navigation} />
      </Row>
      <PlanChoices
        plans={plans}
        selected={custom ? null : plan}
        choose={choosePlan}
      />
      {pricing.chooser}
      {q.error && !q.field && <T color={rust}>{q.error}</T>}
      <View
        style={{
          padding: 16,
          gap: 8,
          borderRadius: 12,
          backgroundColor: ink,
          marginVertical: 12,
        }}
      >
        <Row adapt>
          <Small color={white}>Платёж в месяц</Small>
          <Small b color={white}>
            {q.error
              ? "Проверьте поля"
              : counted(term, "платёж", "платежа", "платежей")}
          </Small>
        </Row>
        <T color={white} b size={34} numberOfLines={1} adjustsFontSizeToFit>
          {q.error ? "—" : money(q.parts[0])}
        </T>
        {!typing &&
          !q.error &&
          [
            ...(q.parts.at(-1) !== q.parts[0]
              ? [["Последний платёж", q.parts.at(-1)]]
              : []),
            [
              pricing.manual
                ? q.extra < 0
                  ? "Ниже цены товара на"
                  : "Разница с ценой товара"
                : "Наценка",
              Math.abs(q.extra),
            ],
            ["После первого взноса", q.total - a],
            ["Итого к оплате", q.total],
          ].map(([label, value]) => (
            <Row adapt key={label}>
              <Small color={white}>{label}</Small>
              <T b color={white}>
                {money(value)}
              </T>
            </Row>
          ))}
      </View>
      {item && (
        <Link onPress={() => open("catalog")}>{item.name} · Сменить товар</Link>
      )}
      {item && item.variants.length > 1 && (
        <Link onPress={() => open("variant")}>
          {item.variants[actualV][0]} ⌄
        </Link>
      )}
      <View
        style={{
          flexDirection: compact ? "column" : "row",
          gap: 12,
          alignItems: "stretch",
        }}
      >
        <View style={!compact && { flex: 1 }}>
          <Input
            numeric
            selectTextOnFocus
            label="Стоимость, ₽"
            {...form.input(0)}
            accessibilityHint={hint("price")}
            testID="estimate-price"
            maxLength={undefined}
            value={cost}
            set={(v) => {
              pricing.clear();
              setPrice(v);
              choose(null);
            }}
          />
          {warning("price")}
        </View>
        <View style={!compact && { flex: 1 }}>
          <Input
            numeric
            selectTextOnFocus
            label="Первый взнос, ₽"
            {...form.input(1)}
            accessibilityHint={hint("deposit")}
            testID="estimate-deposit"
            maxLength={undefined}
            value={advance}
            set={setA}
          />
          {warning("deposit")}
        </View>
      </View>
      <View
        style={{
          flexDirection: compact ? "column" : "row",
          gap: 12,
          alignItems: "stretch",
        }}
      >
        <View style={!compact && { flex: 1 }}>
          <Input
            numeric
            selectTextOnFocus
            label="Платежей"
            {...form.input(2)}
            accessibilityHint={hint("months")}
            testID="estimate-months"
            autoFocus={
              process.env.EXPO_PUBLIC_SCREENSHOTS === "1" &&
              !!route?.params?.captureEntry
            }
            value={months}
            set={(v) => setCustom({ months: v, pct: percent })}
          />
          {warning("months")}
        </View>
        <View style={!compact && { flex: 1 }}>
          {pricing.manual ? (
            React.cloneElement(pricing.field, {
              ...form.input(3),
              accessibilityHint: hint("fixed"),
            })
          ) : (
            <Input
              keyboardType="decimal-pad"
              selectTextOnFocus
              label="Наценка за срок, %"
              {...form.input(3)}
              accessibilityHint={hint("percent")}
              testID="estimate-percent"
              value={percent}
              set={(v) => setCustom({ months, pct: v })}
            />
          )}
          {warning(pricing.manual ? "fixed" : "percent")}
        </View>
      </View>
      {item && <Small>Изменение цены вернёт ручной расчёт.</Small>}
      <Row adapt>
        {!q.error && (
          <Link onPress={() => open("schedule")}>График платежей</Link>
        )}
        {!pricing.manual && (
          <Link onPress={() => open("own", months)}>Свои условия</Link>
        )}
      </Row>
      {!!(item && prior && prior !== cost) && (
        <>
          <Pair
            label="Цена изменилась"
            value={money(prior) + " → " + money(cost)}
          />
          <Link onPress={() => compare(null)}>Подтвердить цену каталога</Link>
        </>
      )}
      <Button
        disabled={!!q.error || !!(item && prior && prior !== cost)}
        style={{ marginVertical: 12 }}
        onPress={() =>
          item
            ? navigation.push("Clients", {
                pick: true,
                product: {
                  item: item.id,
                  expectedPrice: p,
                  qty: 1,
                  variant: actualV,
                  deposit: a,
                  months: term,
                  pct: pricing.manual ? 0 : pct,
                  ...pricing.params,
                  plan,
                  custom: custom != null,
                },
              })
            : open("catalog")
        }
      >
        {item ? "Оформить по расчёту" : "Выбрать товар или услугу"}
      </Button>
      <Small center>
        {item
          ? "Нажмите на название, чтобы сменить товар"
          : "Выберите позицию из каталога, чтобы оформить рассрочку по расчёту."}
      </Small>
      <Link onPress={() => open("reset")}>Начать заново</Link>
      <Sheet show={modal === "reset"} title="Сбросить условия?" close={close}>
        <Small>
          Стоимость останется прежней. Шаблон «{primary.name}» заменит текущие
          условия.
        </Small>
        <Pair
          label="Сейчас"
          value={q.error ? "Проверьте поля" : money(q.total)}
        />
        {standard && !standard.error ? (
          <>
            <Pair label="Первый взнос" value={money(resetDeposit)} />
            <Pair label="Платежей" value={String(primary.months)} />
            <Pair label="Итого по шаблону" value={money(standard.total)} b />
          </>
        ) : (
          <Small>
            {primary.pricing === "fixed"
              ? "Итоговую цену нужно будет ввести заново."
              : "Для нового расчёта проверьте стоимость и условия."}
          </Small>
        )}
        <Button
          style={{ marginVertical: 12 }}
          onPress={() => {
            choosePlan(primary.id);
            close();
          }}
        >
          Применить шаблон
        </Button>
        <Link onPress={close}>Оставить расчёт</Link>
      </Sheet>
      <Options
        title="Вариант"
        show={modal === "variant"}
        close={close}
        labels={item?.variants.map(([l, v]) => l + " · " + money(v))}
        index={actualV}
        choose={(n) => {
          if (item.variants[n][1] !== p) {
            compare(p);
            pricing.clear();
          }
          variant(n);
        }}
      />
      <Sheet show={modal === "catalog"} close={close} title="Выбрать товар">
        <SearchBox text={input} set={set} placeholder="Название или вариант" />
        <Tabs labels={["Все", "Товары", "Услуги"]} index={kind} set={filter} />
        {options.map((x) => (
          <ProductRow
            key={x.id}
            picker
            variant={matchVariant(x)}
            item={x}
            choose={() => {
              if (x.variants[matchVariant(x)][1] !== p) {
                compare(p);
                pricing.clear();
              }
              choose(x.id);
              variant(matchVariant(x));
              close();
            }}
          />
        ))}
        {!options.length && <Small>Ничего не найдено</Small>}
        <Link
          icon={Plus}
          style={{ alignSelf: "flex-start", marginVertical: 10 }}
          onPress={() => {
            close();
            navigation.push("Editor", { fromCalc: true });
          }}
        >
          Добавить товар
        </Link>
        <Small>
          Взнос по шаблону пересчитается от цены товара. Введённая вручную сумма
          сохранится.
        </Small>
      </Sheet>
      <Sheet show={modal === "schedule"} close={close} title="График платежей">
        {q.parts?.map((value, i) => (
          <Pair
            key={i}
            line
            label={date(dayAfterMonths(day, i + 1), true)}
            value={money(value)}
          />
        ))}
      </Sheet>
      <Sheet
        form={ownForm}
        show={modal === "own"}
        title="Свои условия"
        close={close}
      >
        <Small>Срок в месяцах</Small>
        <Field
          autoFocus
          selectTextOnFocus
          numeric
          {...ownForm.input(0)}
          label="Срок в месяцах"
          value={input}
          set={set}
          style={{ marginVertical: 10 }}
        />

        <Small style={{ marginBottom: 8 }}>
          {pricing.mode === "base"
            ? "Наценка от полной цены, %"
            : "Наценка на остаток, %"}
        </Small>
        <Field
          {...ownForm.input(1)}
          label="Наценка"
          keyboardType="decimal-pad"
          value={rate}
          set={change}
        />
        {!!error && (
          <T accessibilityRole="alert" color={rust}>
            {error}
          </T>
        )}
        <Button style={{ marginTop: 16 }} onPress={apply}>
          Применить
        </Button>
      </Sheet>
    </Page>
  );
}
