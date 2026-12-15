import React, { useState, useRef } from "react";
import { View, Alert } from "react-native";
import Slider from "@react-native-community/slider";
import { Pencil, Plus, ArrowRight } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Hr,
  Bar,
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
  styles,
  flex,
  rust,
  ink,
  paper,
  sub,
  soft,
} from "./ui";
import {
  day,
  date,
  money,
  quote,
  rates,
  create,
  dayAfterMonths,
  key,
} from "./store.mjs";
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
            ? navigation.push("Checkout", {
                item: item.id,
                qty: 1,
                variant: actualV,
                deposit: a,
                months: term,
                pct,
                plan,
                custom: custom != null,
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
export function Checkout({ navigation, route }) {
  const { db, commit } = useStore(),
    a = route.params,
    x = db.items.find((i) => i.id === a.item),
    clients = [...new Set(db.deals.map((d) => d.client))];
  const price = x.variants[a.variant][1] * a.qty;
  const [client, choose] = useState(clients[0]),
    [deposit, set] = useState(String(a.deposit ?? Math.round(price * 0.2))),
    [months, term] = useState(a.months || 6),
    [modal, open] = useState(""),
    [name, type] = useState("");
  const token = useRef(key());
  const ratesByTerm = rates[plans[a.plan || 0]],
    terms = [
      ...new Set([months, ...Object.keys(ratesByTerm).map(Number)]),
    ].sort((x, y) => x - y);
  const pct = months === a.months ? a.pct : ratesByTerm[months],
    amount = /^\d+$/.test(deposit) ? Number(deposit) : NaN,
    q = result(price, amount, months, pct);
  function post() {
    try {
      const next = commit((current) =>
        create(current, {
          ...a,
          client,
          months,
          pct,
          deposit: amount,
          key: token.current,
        }),
      );
      const d = next.deals.find((x) => x.key === token.current);
      navigation.popToTop();
      navigation.navigate("Рассрочки", {
        screen: "Deal",
        params: { id: d.id },
        initial: false,
      });
    } catch (e) {
      Alert.alert("Запись не добавлена", e.message);
    }
  }
  return (
    <Page>
      <Bar back={a.plan == null ? "К позиции" : "Калькулятор"} />
      <Heading>Рассрочка</Heading>
      <ProductRow item={x} qty={a.qty} variant={a.variant} />
      <Tap onPress={() => open("client")} style={styles.line}>
        <Pair label="Клиент" value={client + " ⌄"} />
      </Tap>
      <Row line>
        <T>Первый взнос, ₽</T>
        <Field
          label="Первый взнос"
          numeric
          value={deposit}
          set={set}
          selectTextOnFocus
          style={{
            width: "47%",
            backgroundColor: paper,
            textAlign: "right",
            fontFamily: "Bold",
            paddingHorizontal: 0,
          }}
        />
      </Row>
      <Tap style={styles.line} onPress={() => open("term")}>
        <Pair label="Срок" value={months + " мес. ⌄"} />
      </Tap>
      {q.error ? (
        <T color={rust}>{q.error}</T>
      ) : (
        <>
          <Pair
            label={"Наценка на остаток · " + pct + "%"}
            value={money(q.extra)}
          />
          <Pair label="Цена по договору" value={money(q.total)} line />
          <Small center style={{ marginTop: 22 }}>
            Ежемесячный платёж
          </Small>
          <T center b size={39}>
            {money(q.parts[0])}
          </T>
          <Link onPress={() => open("schedule")}>
            {q.parts.at(-1) === q.parts[0]
              ? months + " × " + money(q.parts[0])
              : "Проверить график по датам"}
          </Link>
        </>
      )}
      <Button
        icon={ArrowRight}
        disabled={!!q.error}
        style={{ marginVertical: 16 }}
        onPress={post}
      >
        Записать рассрочку
      </Button>
      <Small>Демонстрация учёта. Деньги не списываются.</Small>
      <Options
        title="Срок"
        show={modal === "term"}
        labels={terms.map((m) => m + " мес.")}
        choose={(i) => term(terms[i])}
        index={terms.indexOf(months)}
        close={() => open("")}
      />
      <Sheet title="Клиент" show={modal === "client"} close={() => open("")}>
        <SearchBox placeholder="Имя покупателя" text={name} set={type} />
        {name.trim() && !clients.includes(name.trim()) && (
          <Link
            icon={Plus}
            onPress={() => {
              choose(name.trim());
              open("");
            }}
          >
            Выбрать «{name.trim()}»
          </Link>
        )}
        {clients
          .filter((c) => c.toLowerCase().includes(name.toLowerCase()))
          .map((c) => (
            <Tap
              style={styles.line}
              key={c}
              onPress={() => {
                choose(c);
                open("");
              }}
            >
              <T b={client === c}>{c}</T>
            </Tap>
          ))}
      </Sheet>
      <Sheet title="График" show={modal === "schedule"} close={() => open("")}>
        {q.parts?.map((v, i) => (
          <Pair
            line
            key={i}
            label={date(dayAfterMonths(day, i + 1), true)}
            value={money(v)}
          />
        ))}
      </Sheet>
    </Page>
  );
}
