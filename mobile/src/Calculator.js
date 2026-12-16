import React, { useState } from "react";
import { View } from "react-native";
import Slider from "@react-native-community/slider";
import { Pencil, Plus } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Hr,
  Heading,
  Page,
  Button,
  Link,
  Field,
  SearchBox,
  Tap,
  Sheet,
  Options,
  Pair,
  useStore,
  flex,
  rust,
  ink,
  paper,
  sub,
  soft,
} from "./ui";
import { day, date, money, quote, rates, dayAfterMonths } from "./store.mjs";
import { ProductRow } from "./Catalog";
function result(...args) {
  try {
    return quote(...args);
  } catch (e) {
    return { error: e.message };
  }
}
const plans = Object.keys(rates);
export function Calculator({ navigation, route }) {
  const { db } = useStore(),
    [id, choose] = useState(null),
    [price, setPrice] = useState(60000),
    [a, setA] = useState(12000),
    [term, setTerm] = useState(6),
    [plan, setPlan] = useState(0),
    [custom, setCustom] = useState(null);
  const [modal, show] = useState(""),
    [input, set] = useState(""),
    [rate, change] = useState(""),
    [error, issue] = useState(""),
    [v, variant] = useState(0);
  const item = db.items.find((x) => x.id === id),
    actualV = item?.variants[v] ? v : 0;
  const p = item ? item.variants[actualV][1] : price,
    terms = rates[plans[plan]],
    pct = custom ?? terms[term],
    q = result(p, a, term, pct);
  function open(m, val = "") {
    show(m);
    set(String(val));
    issue("");
    change(String(pct));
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
        open("own", term);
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
    if (modal === "own") {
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
      setTerm(n);
      setCustom(r);
    } else {
      const n = Number(input.replace(/\s/g, ""));
      if (
        !/^\d+$/.test(input.replace(/\s/g, "")) ||
        n > 1e9 ||
        (modal === "price" ? n === 0 : n >= p)
      )
        return issue("Проверьте сумму в рублях.");
      if (modal === "price") {
        setPrice(n);
        choose(null);
      } else setA(n);
    }
    close();
  }
  const options = db.items.filter((x) =>
    x.name.toLowerCase().includes(input.trim().toLowerCase()),
  );
  return (
    <Page>
      <Row line adapt>
        <Heading size={32}>Калькулятор</Heading>
        <Link style={{ gap: 4 }} onPress={() => open("plan")}>
          {custom == null ? plans[plan] : "Свои условия"} ⌄
        </Link>
      </Row>
      <Row style={{ minHeight: 67 }} line adapt>
        <Tap
          style={{ flexShrink: 1 }}
          onPress={() => open(item ? "catalog" : "price")}
        >
          <T b>{item ? item.name + "  ⌄" : "Цена товара"}</T>
        </Tap>
        <Tap label="Изменить цену" onPress={() => open("price", p)}>
          <Row>
            <T b size={18}>
              {money(p)}
            </T>
            {!item && <Pencil color={ink} size={15} />}
          </Row>
        </Tap>
      </Row>
      {item && item.variants.length > 1 && (
        <Link onPress={() => open("variant")}>
          {item.variants[actualV][0]} ⌄
        </Link>
      )}
      <View
        style={{
          alignItems: "center",
          marginTop: 20,
          marginBottom: 13,
          gap: 4,
        }}
      >
        <Small>Платёж в месяц</Small>
        <T b size={46} style={{ letterSpacing: -2.4 }}>
          {q.error ? "—" : money(q.parts[0])}
        </T>
        <Link end disabled={!!q.error} onPress={() => open("schedule")}>
          График · {term}{" "}
          {term % 10 === 1 && term % 100 !== 11
            ? "платёж"
            : [2, 3, 4].includes(term % 10) &&
                ![12, 13, 14].includes(term % 100)
              ? "платежа"
              : "платежей"}
        </Link>
      </View>
      <Tap label="Изменить первый взнос" onPress={() => open("deposit", a)}>
        <Row adapt>
          <T b>Первый взнос</T>
          <T b size={18}>
            {money(a)}
          </T>
        </Row>
      </Tap>
      <Slider
        style={{ height: 44 }}
        accessibilityLabel="Первый взнос"
        value={Math.min(p, a)}
        onValueChange={(x) => setA(Math.round(x))}
        minimumValue={0}
        maximumValue={p}
        step={p % 100 === 0 && p > 1000 ? 100 : 1}
        minimumTrackTintColor={rust}
        maximumTrackTintColor="#ded9cd"
      />
      <Row>
        <Small>0 ₽</Small>
        <Small>{money(p)}</Small>
      </Row>
      <Row adapt style={{ marginTop: 18, marginBottom: 7 }}>
        <T b>Срок, мес.</T>
        <Link onPress={() => open("own", term)}>Свои условия</Link>
      </Row>
      <Row>
        {[...new Set([...Object.keys(terms).map(Number), term])].map((n) => (
          <Tap
            key={n}
            accessibilityState={{ selected: n === term }}
            onPress={() => {
              setTerm(n);
              if (terms[n] != null) setCustom(null);
            }}
            style={[
              flex,
              { backgroundColor: n === term ? ink : soft, borderRadius: 13 },
            ]}
          >
            <T b center color={n === term ? paper : ink}>
              {n}
            </T>
          </Tap>
        ))}
      </Row>
      <Hr space={16} />
      {q.error ? (
        <T color={rust}>{q.error}</T>
      ) : (
        <>
          <Pair
            small
            color={sub}
            label={"Наценка " + pct + "% на остаток"}
            value={money(q.extra)}
          />
          <Pair label="Итого с первым взносом" value={money(q.total)} b />
        </>
      )}
      <Button
        disabled={!!q.error && !!item}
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
            : open("catalog")
        }
      >
        {item ? "Оформить рассрочку" : "Выбрать товар"}
      </Button>
      <Small center>
        {item
          ? "Нажмите на название, чтобы сменить товар"
          : "Для оформления выберите товар"}
      </Small>
      <Options
        title="Условия рассрочки"
        labels={plans}
        show={modal === "plan"}
        close={close}
        index={plan}
        choose={(i) => {
          setPlan(i);
          setCustom(null);
          if (rates[plans[i]][term] == null) setTerm(6);
        }}
      />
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
        <Small>Цена подставится из каталога. Взнос и срок сохранятся.</Small>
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
        show={["own", "price", "deposit"].includes(modal)}
        title={
          modal === "own"
            ? "Свои условия"
            : modal === "price"
              ? "Цена товара"
              : "Первый взнос"
        }
        close={close}
      >
        <Small>
          {modal === "own"
            ? "Срок в месяцах"
            : modal === "price" && item
              ? "Изменение цены вернёт ручной расчёт"
              : "Сумма в рублях"}
        </Small>
        <Field
          autoFocus
          selectTextOnFocus
          numeric
          label={modal === "own" ? "Срок в месяцах" : "Сумма в рублях"}
          value={input}
          set={set}
          style={{ marginVertical: 10 }}
        />
        {modal === "own" && (
          <>
            <Small style={{ marginBottom: 8 }}>Наценка на остаток, %</Small>
            <Field
              label="Наценка"
              keyboardType="decimal-pad"
              value={rate}
              set={change}
            />
          </>
        )}
        {!!error && <T color={rust}>{error}</T>}
        <Button style={{ marginTop: 16 }} onPress={apply}>
          Применить
        </Button>
      </Sheet>
    </Page>
  );
}
