import React, { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { ChevronRight, Check, Search } from "lucide-react-native";
import {
  T,
  Small,
  Tap,
  Field,
  Row,
  Button,
  Link,
  Sheet,
  flex,
  styles,
  ink,
  rust,
  sub,
} from "./ui";
import { normalize, matches, reference } from "./market.mjs";
import data from "./market.json";
export const groups = data.products,
  areas = data.areas,
  phones = data.db;
export const categories = groups.flatMap(([, cats]) => cats);
const palette = {
  ...data.paints,
  "Чёрный титан": "#403f3d",
  "Натуральный титан": "#bdb6aa",
  "Пустынный титан": "#ceaf96",
  "Белый титан": "#ebe8e2",
  "Синий титан": "#41485a",
};
export const gray = "#f5f5f5",
  dark = "#232323",
  line = "#e7e7e7",
  muted = "#656565";
export const primary = {
  backgroundColor: dark,
  minHeight: 57,
  borderRadius: 9,
  marginVertical: 14,
};
export const box = { backgroundColor: gray, borderRadius: 10 };
export function Title({ children }) {
  return (
    <T
      size={19}
      b
      style={{ marginTop: 24, marginBottom: 9, letterSpacing: -0.6 }}
    >
      {children}
    </T>
  );
}
export function SearchField({ label, value, set, hint }) {
  return (
    <Row style={[box, { paddingHorizontal: 13, marginVertical: 10 }]}>
      <Search size={19} color={muted} />
      <Field
        style={[box, flex, { paddingHorizontal: 0, fontSize: 16 }]}
        autoCorrect={false}
        label={label}
        value={value}
        placeholder={hint || label}
        set={set}
        clearButtonMode="while-editing"
      />
    </Row>
  );
}
export function Option({ title, note, detail, choose, selected }) {
  return (
    <Tap
      label={title}
      accessibilityHint={[note, detail].filter(Boolean).join(" · ")}
      accessibilityState={{ selected: !!selected }}
      onPress={choose}
      style={[
        styles.line,
        { paddingVertical: 12, minHeight: 58, borderColor: line },
      ]}
    >
      <Row adapt>
        <View style={[flex, { gap: 4 }]}>
          <T b size={16}>
            {title}
          </T>
          {!!note && (
            <Small size={14} color={muted}>
              {note}
            </Small>
          )}
        </View>
        <Row>
          {!!detail && (
            <T b size={16}>
              {detail}
            </T>
          )}
          {selected ? (
            <Check color={ink} size={18} />
          ) : (
            <ChevronRight size={17} color={sub} />
          )}
        </Row>
      </Row>
    </Tap>
  );
}
export function Chip({
  value,
  active,
  choose,
  color,
  round = false,
  disabled = false,
  style,
}) {
  return (
    <Tap
      label={value}
      disabled={disabled}
      accessibilityState={{ selected: active, disabled }}
      onPress={choose}
      style={[
        {
          backgroundColor: round && active ? dark : active ? gray : "#fff",
          borderWidth: active ? 1.5 : 1,
          borderColor: active ? dark : line,
          borderRadius: round ? 26 : 10,
          paddingHorizontal: 12,
          paddingVertical: 7,
          minHeight: 48,
        },
        style,
      ]}
    >
      <Row>
        {color && (
          <View
            style={{
              width: 21,
              height: 21,
              borderRadius: 11,
              backgroundColor: color,
              borderWidth: 0.5,
              borderColor: "#0002",
            }}
          />
        )}
        <T b size={15} color={round && active ? "#fff" : ink}>
          {value}
        </T>
        {active && !round && <Check size={15} color={dark} />}
      </Row>
    </Tap>
  );
}
export function Directory({ service, choose, items }) {
  const [q, search] = useState("");
  const known = areas.flatMap(([, ...names]) => names);
  const extra = [
    ...new Set(
      items
        .filter((i) => i.service && !i.archivedAt)
        .map((i) => i.market?.category)
        .filter((x) => x && !known.includes(x)),
    ),
  ];
  const sections = service
    ? [...areas, ...(extra.length ? [["Мои направления", ...extra]] : [])].map(
        ([title, ...list]) => [title, list.map((x) => [x, []])],
      )
    : groups;
  const hits = sections
    .map(([title, rows]) => [
      title,
      rows.filter(([name, fields]) =>
        matches(
          q,
          title,
          name,
          fields.map((f) => f[0]),
        ),
      ),
    ])
    .filter(([, rows]) => rows.length);
  const own =
    q.trim() &&
    ![...known, ...extra].some((x) => normalize(x) === normalize(q));
  return (
    <>
      <SearchField
        value={q}
        set={search}
        label={
          service ? "Найти или вписать свою сферу" : "Например, котлы или обувь"
        }
      />
      {service && !!own && (
        <Link onPress={() => choose(q.trim())}>Добавить «{q.trim()}»</Link>
      )}
      {hits.map(([title, rows]) => (
        <View key={title}>
          <Title>{title}</Title>
          {rows.map(([name]) => (
            <Option key={name} title={name} choose={() => choose(name)} />
          ))}
        </View>
      ))}
      {!hits.length && !service && (
        <Option
          title="Другой товар"
          note="Укажите свои характеристики"
          choose={() => choose("Другой товар")}
        />
      )}
    </>
  );
}
const brands = ["", ...new Set(phones.map((p) => p[0]))];
const indexed = phones.map(([brand, name, codes], id) => ({
  brand,
  name,
  id,
  search: normalize(
    [brand, name, ...codes, ...reference(name, "codes")].join(" "),
  ),
}));
export function PhoneDirectory({ choose, close }) {
  const [brand, setBrand] = useState(""),
    [q, setQuery] = useState(""),
    [limit, more] = useState(40);
  const search = (v) => {
      more(40);
      setQuery(v);
    },
    set = (v) => {
      more(40);
      setBrand(v);
    };
  const tokens = normalize(q).split(" ");
  const results = indexed.filter(
    (p) =>
      (!brand || p.brand === brand) &&
      tokens.every((t) => p.search.includes(t)),
  );
  const header = (
    <>
      <SearchField value={q} set={search} label="Модель, бренд или код" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
      >
        {brands.map((b) => (
          <Chip
            key={b}
            round
            value={b || "Все"}
            active={b === brand}
            choose={() => set(b)}
          />
        ))}
      </ScrollView>
      {!!q.trim() && (
        <Link onPress={() => choose(q.trim())}>
          Ввести «{q.trim()}» вручную
        </Link>
      )}
      <Title>Модели · {results.length}</Title>
    </>
  );
  return (
    <Sheet
      show
      title="Модель телефона"
      close={close}
      list={{
        data: results.slice(0, limit),
        ListFooterComponent:
          results.length > limit ? (
            <Link onPress={() => more(limit + 40)}>Показать ещё</Link>
          ) : null,
        keyExtractor: (p) => String(p.id),
        initialNumToRender: 12,
        windowSize: 5,
        ListHeaderComponent: header,
        renderItem: ({ item: p }) => (
          <Option
            title={p.name}
            note={p.brand}
            choose={() =>
              choose(
                p.brand === "Apple" ||
                  normalize(p.name).startsWith(normalize(p.brand))
                  ? p.name
                  : p.brand + " " + p.name,
              )
            }
          />
        ),
      }}
    />
  );
}
export function Values({ field, options = [], model, custom, close, apply }) {
  const [name, rename] = useState(field[0]),
    [values, set] = useState(field.slice(1)),
    [q, search] = useState(""),
    [error, msg] = useState("");
  const { width, fontScale } = useWindowDimensions();
  const main = reference(model, name);
  const all = [
    ...new Map(
      [...main, ...options, ...field.slice(1), ...values].map((v) => [
        normalize(v),
        v,
      ]),
    ).values(),
  ];
  function toggle(v) {
    set(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
    msg("");
  }
  const other = all.filter((x) => !main.includes(x));
  const add = [
    ...new Map(
      q
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter((x) => x && !all.some((v) => normalize(x) === normalize(v)))
        .map((v) => [normalize(v), v]),
    ).values(),
  ];
  return (
    <Sheet
      show
      close={close}
      title={custom ? "Своя характеристика" : name}
      footer={
        <>
          {!!error && <Small color={rust}>{error}</Small>}
          <Row>
            <Link onPress={() => set([])}>Сбросить</Link>
            <T size={15} b>
              Выбрано · {values.length}
            </T>
          </Row>
          <Button
            style={primary}
            onPress={() => {
              try {
                apply([name.trim(), ...values]);
              } catch (e) {
                msg(e.message);
              }
            }}
          >
            Готово
          </Button>
        </>
      }
    >
      {custom && (
        <Field
          label="Название характеристики"
          style={box}
          placeholder="Название характеристики"
          value={name}
          set={rename}
        />
      )}
      <SearchField value={q} set={search} label="Найти или добавить значение" />
      {!!add.length && (
        <Link
          onPress={() => {
            set([...values, ...add]);
            search("");
          }}
        >
          Добавить «{add.join(", ")}»
        </Link>
      )}
      {[
        [main.length ? "Основные" : "Значения", main.length ? main : other],
        ["Дополнительные · другие модели", main.length ? other : []],
      ].map(([title, list]) => {
        const shown = list.filter((v) => matches(q, v));
        return shown.length ? (
          <View key={title}>
            <Title>{title}</Title>
            <Row
              style={{ flexWrap: "wrap", gap: 8, justifyContent: "flex-start" }}
            >
              {shown.map((v) => (
                <Chip
                  key={v}
                  value={v}
                  active={values.includes(v)}
                  color={normalize(name) === "цвет" ? palette[v] : null}
                  style={{ width: width / fontScale < 355 ? "100%" : "48%" }}
                  choose={() => toggle(v)}
                />
              ))}
            </Row>
          </View>
        ) : null;
      })}
      {custom && !values.length && (
        <Small>Введите значение или несколько через запятую.</Small>
      )}
    </Sheet>
  );
}
