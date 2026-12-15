import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  SlidersHorizontal,
  Search,
  Ellipsis,
  UserRound,
  Check,
  Plus,
} from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Pair,
  Hr,
  Bar,
  Add,
  Heading,
  Page,
  Button,
  Link,
  Field,
  SearchBox,
  Thumb,
  Tap,
  Sheet,
  Tabs,
  Options,
  useStore,
  styles,
  flex,
  rust,
  ink,
  sub,
  soft,
  good,
} from "./ui";
import { day, date, money, summary, record, key, findDeals } from "./store.mjs";
const when = (d) =>
  d === day
    ? "Сегодня, " + date(d)
    : d === "2026-12-15"
      ? "Завтра, " + date(d)
      : date(d, d.slice(0, 4) !== "2026");
export const initials = (n) =>
  n
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
const orders = [
  "По умолчанию",
  "По дате взноса",
  "Сначала крупные суммы",
  "По имени",
];
export function Deals({ navigation }) {
  const { db } = useStore();
  const [index, tab] = useState(0),
    [search, show] = useState(false),
    [query, set] = useState(""),
    [sort, order] = useState(0),
    [modal, pick] = useState(false);
  const list = findDeals(db, ["open", "late", "closed"][index], query).map(
    (d) => ({ ...d, s: summary(d) }),
  );
  if (sort)
    list.sort((a, b) =>
      sort === 1
        ? (a.s.next?.date || a.start).localeCompare(b.s.next?.date || b.start)
        : sort === 2
          ? b.s.due - a.s.due
          : a.client.localeCompare(b.client, "ru"),
    );
  return (
    <Page bg="#f8f5ee">
      <Bar>
        <Row>
          <Tap
            label="Сортировка"
            style={{ width: 40, alignItems: "center" }}
            onPress={() => pick(true)}
          >
            <SlidersHorizontal size={20} color={sort ? rust : ink} />
          </Tap>
          <Tap
            label="Поиск"
            hitSlop={8}
            onPress={() => {
              show(!search);
              set("");
            }}
          >
            <Search size={22} color={ink} />
          </Tap>
        </Row>
      </Bar>
      <Row style={{ marginTop: 5, marginBottom: 6 }}>
        <Heading size={42} style={{ marginVertical: 0, marginBottom: 0 }}>
          Рассрочки
        </Heading>
        <Add
          label="Новая рассрочка"
          onPress={() => navigation.push("Catalog", { newDeal: true })}
        />
      </Row>
      {search && (
        <SearchBox
          text={query}
          set={set}
          placeholder="Клиент, товар или № договора"
        />
      )}
      <Tabs
        labels={["Открытые", "Просрочка", "Архив"]}
        counts={[findDeals(db, "open").length, findDeals(db, "late").length]}
        index={index}
        set={tab}
      />
      <Row style={{ marginTop: 18, marginBottom: 5 }}>
        {["КЛИЕНТ И ТОВАР", index === 2 ? "ПО ДОГОВОРУ" : "К ОПЛАТЕ"].map(
          (x) => (
            <T key={x} size={11} color={sub} style={{ letterSpacing: 1.1 }}>
              {x}
            </T>
          ),
        )}
      </Row>
      {list.map(({ id, s, name, total, client }) => {
        const n = s.overdue.length;
        return (
          <Tap
            key={id}
            style={[styles.line, { minHeight: 80, paddingVertical: 13 }]}
            onPress={() => navigation.push("Deal", { id })}
          >
            <Row adapt>
              <View style={{ flexShrink: 1, gap: 5 }}>
                <T b size={16}>
                  {client}
                </T>
                <Small>{name}</Small>
              </View>
              <View style={{ alignItems: "flex-end", gap: 5, flexShrink: 1 }}>
                <T b size={17} color={s.late ? rust : ink}>
                  {money(s.rest ? s.due : total)}
                </T>
                <Small color={s.late ? rust : s.rest ? sub : good}>
                  {s.late
                    ? n +
                      (n === 1
                        ? " взнос просрочен"
                        : n < 5
                          ? " взноса просрочены"
                          : " взносов просрочено")
                    : s.next
                      ? when(s.next.date)
                      : "Погашено"}
                </Small>
              </View>
            </Row>
          </Tap>
        );
      })}
      {!list.length && (
        <T center color={sub} style={{ marginTop: 35 }}>
          Здесь пока нет рассрочек
        </T>
      )}
      <Options
        title="Сортировка"
        labels={orders}
        index={sort}
        show={modal}
        close={() => pick(false)}
        choose={order}
      />
    </Page>
  );
}
function Schedule({ d, s }) {
  return (
    <>
      <Row style={{ marginTop: 13 }}>
        <Small>Дата взноса</Small>
        <Small>По графику</Small>
      </Row>
      {[
        ...(d.deposit
          ? [{ date: d.start, value: d.deposit, rest: 0, first: true }]
          : []),
        ...s.rows,
      ].map((r, i) => {
        const paid = !r.rest,
          late = !paid && r.date < day,
          c = paid ? good : late ? rust : ink;
        return (
          <Row
            key={r.date}
            adapt
            line
            style={{ paddingVertical: 10, minHeight: 58 }}
          >
            <Row style={{ flexShrink: 1 }}>
              <View
                style={[
                  styles.center,
                  {
                    width: 25,
                    height: 25,
                    borderRadius: 13,
                    backgroundColor: paid ? "#dfede4" : late ? "#f7e5dc" : soft,
                  },
                ]}
              >
                {paid ? (
                  <Check size={13} color={c} />
                ) : (
                  <Small color={c}>{s.rows.indexOf(r) + 1}</Small>
                )}
              </View>
              <View style={{ gap: 4, flexShrink: 1 }}>
                <T b>{date(r.date, r.date.slice(0, 4) !== "2026")}</T>
                <Small color={paid || late ? c : sub}>
                  {r.first
                    ? "Первый взнос · получено"
                    : paid
                      ? "Получено"
                      : late
                        ? "Просрочено"
                        : r.date === day
                          ? "Сегодня"
                          : "По плану"}
                  {!paid && r.rest !== r.value
                    ? " · осталось из " + money(r.value)
                    : ""}
                </Small>
              </View>
            </Row>
            <T b color={c}>
              {money(r.rest || r.value)}
            </T>
          </Row>
        );
      })}
      <Pair label="Остаток по договору" value={money(s.rest)} b />
    </>
  );
}
export function Deal({ route, navigation }) {
  const { db, commit } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  const [tab, select] = useState(route.params.schedule ? 1 : 0),
    [modal, show] = useState(""),
    [value, set] = useState(""),
    [token, renew] = useState(""),
    [error, msg] = useState(""),
    [photo, pick] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const close = () => show("");
  if (!d)
    return (
      <Page>
        <Bar back="Рассрочки" />
      </Page>
    );
  const s = summary(d),
    note = d.events.find((e) => e.note),
    progress = s.paid / d.total;
  const titleSize =
    d.title.length > 23 ? 22 : width / fontScale < 365 ? 26 : 30;
  function form(which) {
    msg("");
    set(which === "pay" ? String(s.due) : "");
    renew(key());
    show(which);
  }
  function submit() {
    try {
      const data =
        modal === "pay"
          ? { value: Number(value.replace(/\s/g, "")) }
          : { note: value.trim() };
      if (modal === "pay" && !/^\d+$/.test(value.replace(/\s/g, "")))
        throw Error("Введите целую сумму в рублях.");
      commit((old) => record(old, d.id, { ...data, date: day, key: token }));
      close();
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Рассрочки">
        <Tap
          label="Данные договора"
          onPress={() => show("details")}
          style={[styles.circle, { backgroundColor: soft, width: 38 }]}
        >
          <Ellipsis size={22} color={ink} />
        </Tap>
      </Bar>
      <Row
        line
        style={{
          gap: 14,
          paddingBottom: tab ? 10 : 18,
          paddingTop: tab ? 0 : 9,
        }}
      >
        <Thumb
          item={d}
          size={tab ? 54 : width < 375 ? 84 : 100}
          style={{ height: tab ? 58 : 110 }}
        />
        <View style={flex}>
          {!tab && (
            <T color="#775a46" size={11} style={{ letterSpacing: 1.1 }}>
              РАССРОЧКА · {s.rest ? "ОТКРЫТА" : "ЗАКРЫТА"}
            </T>
          )}
          <T title size={tab ? 23 : titleSize} numberOfLines={tab ? 2 : 3}>
            {d.title}
          </T>
          <Link
            style={{ alignSelf: "flex-start", minHeight: 30 }}
            hitSlop={5}
            onPress={() => show("details")}
          >
            Полное название
          </Link>
          {!tab && d.spec && <Small>{d.spec}</Small>}
        </View>
      </Row>
      <Tap
        label={"Профиль · " + d.client}
        style={{ minHeight: 57 }}
        onPress={() => navigation.push("Profile", { client: d.client })}
      >
        <Row>
          <View
            style={[
              styles.center,
              {
                width: 34,
                height: 34,
                borderRadius: 19,
                backgroundColor: "#ebe4d8",
              },
            ]}
          >
            <T b size={13}>
              {initials(d.client)}
            </T>
          </View>
          <T style={flex} b>
            {d.client}
          </T>
          <UserRound size={16} color={rust} />
          <T b color={rust} size={14}>
            Профиль
          </T>
        </Row>
      </Tap>
      <Tabs
        labels={["Обзор", "График", "История", "Товар"]}
        index={tab}
        set={select}
      />
      {tab === 0 && (
        <View style={{ paddingTop: 17 }}>
          <T b color={s.late ? rust : ink}>
            {s.late
              ? "Просрочено · " +
                (s.overdue.length === 1
                  ? "1 взнос"
                  : s.overdue.length + " взн.")
              : s.rest
                ? "Ближайший платёж"
                : "Договор закрыт"}
          </T>
          <T
            size={40}
            b
            color={s.late ? rust : ink}
            style={{ letterSpacing: -2, marginVertical: 3 }}
          >
            {money(s.due)}
          </T>
          {s.next && (
            <Small>
              {s.late
                ? "Срок был " +
                  date(s.next.date) +
                  " · " +
                  Math.round(
                    (Date.parse(day) - Date.parse(s.next.date)) / 86400000,
                  ) +
                  " дн. просрочки"
                : when(s.next.date)}
            </Small>
          )}
          {s.rest > 0 && (
            <Button
              icon={Plus}
              style={{ marginTop: 15 }}
              onPress={() => form("pay")}
            >
              Записать платёж
            </Button>
          )}
          <Hr space={16} />
          <Row>
            <Small>Получено</Small>
            <Small>Остаток по договору</Small>
          </Row>
          <Row adapt style={{ marginTop: 7 }}>
            <T size={21} b>
              {money(s.paid)}
            </T>
            <T size={21} b>
              {money(s.rest)}
            </T>
          </Row>
          <View
            style={{
              height: 7,
              borderRadius: 9,
              backgroundColor: "#e5dfd4",
              marginTop: 14,
              marginBottom: 10,
            }}
          >
            <View
              style={{
                height: 7,
                width: progress * 100 + "%",
                backgroundColor: "#484634",
                borderRadius: 9,
              }}
            />
          </View>
          <Row>
            <Small>Всего {money(d.total)}</Small>
            <Small>{Math.round(progress * 100)}% получено</Small>
          </Row>
          <Hr space={14} />
          <Row>
            <T b size={17}>
              Последний разговор
            </T>
            {note && <Small>{date(note.date)}</Small>}
          </Row>
          <Small style={{ marginTop: 5 }}>
            {note?.note || "Записей пока нет"}
          </Small>
          <Link
            icon={Plus}
            style={{ alignSelf: "flex-start" }}
            onPress={() => form("note")}
          >
            Записать разговор
          </Link>
        </View>
      )}
      {tab === 1 && <Schedule d={d} s={s} />}
      {tab === 2 &&
        [...d.events, { key: "initial", date: d.start, value: d.deposit }].map(
          (e, i) => (
            <View
              key={e.key}
              style={[styles.line, { paddingVertical: 13, gap: 6 }]}
            >
              <Row>
                <T b>
                  {e.note
                    ? "Разговор"
                    : e.key === "initial"
                      ? e.value
                        ? "Первый взнос · " + money(e.value)
                        : "Без первого взноса"
                      : "Платёж · " + money(e.value)}
                </T>
                <Small>{date(e.date)}</Small>
              </Row>
              <Small>
                {e.note ||
                  (e.key === "initial"
                    ? "Открыта рассрочка"
                    : e.date === day
                      ? "Взнос записан"
                      : "Получено наличными")}
              </Small>
            </View>
          ),
        )}
      {tab === 3 && (
        <View style={{ gap: 9, marginTop: 16 }}>
          <Row>
            <T b size={18}>
              {d.name}
            </T>
            <Small>{d.spec || "1 шт."}</Small>
          </Row>
          <Row>
            {(d.photo === 0 ? [0, 1, 2] : [d.photo]).map((p, i) => (
              <Tap
                key={i}
                style={[flex, { maxWidth: 112 }]}
                onPress={() => {
                  pick(p);
                  show("photo");
                }}
              >
                <Thumb
                  item={{ ...d, photo: p }}
                  size={80}
                  style={{ width: "100%", borderWidth: 1, borderColor: soft }}
                />
              </Tap>
            ))}
          </Row>
          <Small>
            Договор № {d.id} · {date(d.start, true)}
          </Small>
          <T>
            {d.title}
            {d.spec ? ", " + d.spec : ""}
          </T>
          <Small>{d.desc}</Small>
          <Hr />
          <Pair small label="Цена товара" value={money(d.price)} />
          <Pair small label="Наценка" value={money(d.extra)} />
          <Hr />
          <Pair label="Цена по договору" value={money(d.total)} b />
          <Hr />
          <Pair small label="Первый взнос" value={money(d.deposit)} />
          <Pair small label="После взноса" value={money(d.total - d.deposit)} />
          <Pair
            small
            label="Платежи"
            value={
              d.parts.length +
              " × " +
              money(d.parts[0]) +
              (d.parts.at(-1) !== d.parts[0] ? "*" : "")
            }
          />
          {d.parts.at(-1) !== d.parts[0] && (
            <Small>* Точные суммы по датам указаны в графике.</Small>
          )}
          {d.code && (
            <>
              <Hr />
              <Pair small label="Артикул" value={d.code} />
              <Pair small label="Серийный номер" value={d.serial} />
            </>
          )}
        </View>
      )}
      <Sheet
        show={modal}
        close={close}
        title={
          modal === "pay"
            ? "Записать платёж"
            : modal === "note"
              ? "Записать разговор"
              : modal === "photo"
                ? d.name
                : "Договор № " + d.id
        }
      >
        {modal === "details" ? (
          <>
            <T size={19} b>
              {d.title}
            </T>
            <Pair label="Клиент" value={d.client} />
            <Pair label="Дата" value={date(d.start, true)} />
            <Pair label="Цена" value={money(d.total)} />
            <Pair label="Остаток" value={money(s.rest)} />
          </>
        ) : modal === "photo" ? (
          <Thumb item={{ ...d, photo }} size={Math.min(width - 44, 380)} />
        ) : (
          <>
            <T b>
              {d.client} · {d.name}
            </T>
            <Small style={{ marginVertical: 12 }}>
              {modal === "pay"
                ? "Сумма, уже полученная вне Rass. Остаток " + money(s.rest)
                : "О чём договорились с клиентом?"}
            </Small>
            <Field
              label={modal === "pay" ? "Сумма в рублях" : "Разговор"}
              value={value}
              set={set}
              numeric={modal === "pay"}
              multiline={modal === "note"}
              autoFocus
              selectTextOnFocus
              maxLength={modal === "pay" ? 12 : 1200}
            />
            {!!error && <T color={rust}>{error}</T>}
            <Button style={{ marginTop: 16 }} onPress={submit}>
              {modal === "pay" ? "Записать платёж" : "Сохранить разговор"}
            </Button>
          </>
        )}
      </Sheet>
    </Page>
  );
}
