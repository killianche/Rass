import { weekday } from "./store.mjs";
import React, { useState } from "react";
import { View } from "react-native";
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
  rust,
  soft,
} from "./ui";
import { day, date, money, quote, dayAfterMonths } from "./store.mjs";
import { ProductRow } from "./Catalog";
function result(...args) {
  try {
    return quote(...args);
  } catch (e) {
    return { error: e.message };
  }
}
import { defaultPlan, templates } from "./shops.mjs";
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
    plans = templates(db),
    [id, choose] = useState(null),
    [price, setPrice] = useState(60000),
    [deposit, setA] = useState(null),
    [plan, setPlan] = useState(primary.id),
    [custom, setCustom] = useState(null);
  const selected = plans.find((t) => t.id === plan) ?? primary;
  function choosePlan(id) {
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
  const p = amount(cost),
    advance =
      deposit ?? (p <= 1e9 ? Math.round((p * selected.deposit) / 100) : "");
  const months = custom?.months ?? selected.months,
    percent = custom?.pct ?? selected.pct;
  const a = amount(advance),
    term = amount(months),
    pct = /^\d+([.,]\d{1,2})?$/.test(percent)
      ? Number(String(percent).replace(",", "."))
      : NaN;
  const q = result(p, a, term, pct);
  function open(m, val = "") {
    show(m);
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
  const close = () => show("");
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
  const options = db.items.filter(
    (x) =>
      !x.archivedAt &&
      x.name.toLowerCase().includes(input.trim().toLowerCase()),
  );
  return (
    <Page>
      <Bar>
        <Small>
          {date(day)} · {weekday()}
        </Small>
      </Bar>
      <Row adapt>
        <Heading size={32}>Калькулятор</Heading>
        <Tools navigation={navigation} />
      </Row>
      <PlanChoices
        plans={plans}
        selected={custom ? null : plan}
        choose={choosePlan}
      />
      {item && (
        <Link onPress={() => open("catalog")}>{item.name} · Сменить товар</Link>
      )}
      {item && item.variants.length > 1 && (
        <Link onPress={() => open("variant")}>
          {item.variants[actualV][0]} ⌄
        </Link>
      )}
      <Input
        numeric
        selectTextOnFocus
        label="Стоимость, ₽"
        value={cost}
        set={(v) => {
          setPrice(v.replace(/\s/g, ""));
          choose(null);
        }}
      />
      {item && <Small>Изменение цены вернёт ручной расчёт.</Small>}
      <Input
        numeric
        selectTextOnFocus
        label="Первый взнос, ₽"
        value={advance}
        set={(v) => setA(v.replace(/\s/g, ""))}
      />
      <Input
        numeric
        selectTextOnFocus
        label="Платежей"
        value={months}
        set={(v) => setCustom({ months: v, pct: percent })}
      />
      <Input
        keyboardType="decimal-pad"
        selectTextOnFocus
        label="Наценка за весь срок, %"
        value={percent}
        set={(v) => setCustom({ months, pct: v })}
      />
      <Link onPress={() => open("own", months)}>Свои условия</Link>
      {q.error ? (
        <T color={rust}>{q.error}</T>
      ) : (
        <View
          style={{
            padding: 16,
            gap: 8,
            borderRadius: 16,
            backgroundColor: soft,
          }}
        >
          <Small>Платёж в месяц</Small>
          <T size={36} b>
            {money(q.parts[0])}
          </T>
          <Pair small label="Последний платёж" value={money(q.parts.at(-1))} />
          <Pair small label="Наценка на остаток" value={money(q.extra)} />
          <Pair small label="Цена по договору" value={money(q.total)} />
          <Link onPress={() => open("schedule")}>График платежей</Link>
        </View>
      )}
      <Button
        disabled={!!q.error}
        style={{ marginVertical: 12 }}
        onPress={() =>
          item
            ? navigation.push("Clients", {
                pick: true,
                product: {
                  item: item.id,
                  qty: 1,
                  variant: actualV,
                  deposit: a,
                  months: term,
                  pct,
                  plan,
                  custom: custom != null,
                },
              })
            : navigation.push("Clients", { pick: true })
        }
      >
        {item ? "Оформить рассрочку" : "Новая рассрочка"}
      </Button>
      <Small center>
        {item
          ? "Нажмите на название, чтобы сменить товар"
          : "Быстрый расчёт. Новая продажа начнётся с выбора клиента и товара по цене каталога."}
      </Small>
      {!item && <Link onPress={() => open("catalog")}>Выбрать товар</Link>}
      <Options
        title="Вариант"
        show={modal === "variant"}
        close={close}
        labels={item?.variants.map(([l, v]) => l + " · " + money(v))}
        index={actualV}
        choose={variant}
      />
      <Sheet show={modal === "catalog"} close={close} title="Выбрать товар">
        <SearchBox text={input} set={set} />
        {options.map((x) => (
          <ProductRow
            key={x.id}
            picker
            item={x}
            choose={() => {
              choose(x.id);
              variant(0);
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
      <Sheet show={modal === "own"} title="Свои условия" close={close}>
        <Small>Срок в месяцах</Small>
        <Field
          autoFocus
          selectTextOnFocus
          numeric
          label="Срок в месяцах"
          value={input}
          set={set}
          style={{ marginVertical: 10 }}
        />

        <Small style={{ marginBottom: 8 }}>Наценка на остаток, %</Small>
        <Field
          label="Наценка"
          keyboardType="decimal-pad"
          value={rate}
          set={change}
        />
        {!!error && <T color={rust}>{error}</T>}
        <Button style={{ marginTop: 16 }} onPress={apply}>
          Применить
        </Button>
      </Sheet>
    </Page>
  );
}
