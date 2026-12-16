import React, { useState } from "react";
import { View } from "react-native";
import { Plus } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Bar,
  Heading,
  Page,
  Link,
  Field,
  Tap,
  SearchBox,
  Thumb,
  useStore,
  flex,
  rust,
  ink,
  night,
  gold,
  dim,
  white,
  paper,
} from "./ui";
import {
  summary,
  duplicateClient,
  saveClient,
  phoneKey,
  date,
  money,
} from "./store.mjs";
import { sale, Problem, Step, Avatar } from "./SaleUI";

function balance(deals) {
  return deals.reduce(
    (acc, d) => {
      const s = summary(d);
      return { rest: acc.rest + s.rest, late: acc.late + s.late };
    },
    { rest: 0, late: 0 },
  );
}
export function Clients({ navigation, route }) {
  const { db } = useStore(),
    [query, set] = useState("");
  const p = route.params || {},
    q = query.trim().toLowerCase(),
    digits = phoneKey(q);
  const clients = db.clients.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (digits && [c.phone, c.other].some((x) => phoneKey(x).includes(digits))),
  );
  const groups = new Map(db.clients.map((c) => [c.id, []]));
  for (const d of db.deals) groups.get(d.clientId)?.push(d);
  return (
    <Page>
      {p.pick ? <Step n={1} /> : <Bar back={p.more ? "Ещё" : "Рассрочки"} />}
      <Heading>{p.pick ? "Покупатель" : "Клиенты"}</Heading>
      <SearchBox text={query} set={set} placeholder="Имя или телефон" />
      <Link
        style={{ alignSelf: "flex-start" }}
        icon={Plus}
        onPress={() => navigation.push("ClientForm", p)}
      >
        Новый клиент
      </Link>
      <Small style={sale.gap}>
        {q ? "НАЙДЕНО" : "ВСЕ КЛИЕНТЫ"} · {clients.length}
      </Small>
      {!clients.length && <T>Клиенты не найдены</T>}
      {clients.map((c) => {
        const list = groups.get(c.id),
          { rest, late } = balance(list);
        return (
          <Tap
            style={sale.line}
            key={c.id}
            onPress={() => navigation.push("ClientCard", { ...p, id: c.id })}
          >
            <Row adapt>
              <Row style={{ flexShrink: 1 }}>
                <Avatar client={c} />
                <View style={{ flexShrink: 1, gap: 4 }}>
                  <T b>{c.name}</T>
                  <Small>{c.phone || "Телефон не указан"}</Small>
                </View>
              </Row>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <T b size={15} color={late ? rust : ink}>
                  {late
                    ? "Просрочка"
                    : rest
                      ? "Открыто"
                      : list.length
                        ? "Закрыто"
                        : "Новый"}
                </T>
                {!!rest && (
                  <Small color={late ? rust : ink}>{money(rest)}</Small>
                )}
              </View>
            </Row>
          </Tap>
        );
      })}
    </Page>
  );
}
export function ClientForm({ navigation, route }) {
  const { db, commit } = useStore(),
    p = route.params || {};
  const [c, set] = useState(
      () => db.clients.find((x) => x.id === p.id) || { name: "", phone: "" },
    ),
    [error, msg] = useState("");
  const duplicate = duplicateClient(db, c);
  function open(id) {
    navigation.replace("ClientCard", { ...p, id });
  }
  function save() {
    try {
      const next = commit((old) => saveClient(old, c));
      if (c.id) navigation.goBack();
      else open(next.clients[0].id);
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Отмена">
        <Link disabled={!!duplicate} onPress={save}>
          Сохранить
        </Link>
      </Bar>
      <Heading>{c.id ? "Изменить клиента" : "Новый клиент"}</Heading>
      {[
        ["name", "Имя и фамилия"],
        ["phone", "Телефон"],
        ["other", "Другой телефон · по желанию"],
        ["note", "Заметка для магазина"],
      ].map(([k, label]) => {
        const phone = k === "phone" || k === "other",
          note = k === "note";
        return (
          <View key={k}>
            <Small style={sale.label}>{label}</Small>
            <Field
              label={label}
              keyboardType={phone ? "phone-pad" : "default"}
              multiline={note}
              maxLength={phone ? 22 : note ? 500 : 100}
              placeholder={
                note ? "Например, звонить после 18 часов" : undefined
              }
              style={note && { minHeight: 94, textAlignVertical: "top" }}
              value={c[k]}
              set={(v) => {
                msg("");
                set({ ...c, [k]: v });
              }}
            />
            {duplicate && k === "phone" && (
              <View style={sale.block}>
                <T b color={rust}>
                  Этот номер уже есть
                </T>
                <T>{duplicate.name}</T>
                <Link
                  style={{ alignSelf: "flex-start" }}
                  onPress={() => open(duplicate.id)}
                >
                  Открыть карточку
                </Link>
              </View>
            )}
          </View>
        );
      })}
      <Problem message={error} />
      <Small style={sale.gap}>
        Используйте вымышленные данные. Контакты хранятся на этом устройстве.
      </Small>
    </Page>
  );
}
export function ClientCard({ navigation, route }) {
  const { db } = useStore(),
    p = route.params,
    c = db.clients.find((x) => x.id === p.id);
  const list = db.deals.filter((x) => x.clientId === p.id),
    { rest, late } = balance(list);
  function select() {
    if (p.review)
      return navigation.popTo("Review", { clientId: p.id }, { merge: true });
    if (p.product)
      return navigation.push("Checkout", { ...p.product, clientId: p.id });
    navigation.push("Catalog", { clientId: p.id });
  }
  if (!c)
    return (
      <Page>
        <Bar back="Клиенты" />
        <T>Клиент не найден</T>
      </Page>
    );
  return (
    <Page dark bg={night}>
      <Bar dark back="Клиенты">
        <Link color={gold} onPress={() => navigation.push("ClientForm", p)}>
          Изменить
        </Link>
      </Bar>
      <Row style={sale.gap}>
        <Avatar client={c} dark />
        <View style={flex}>
          <T title color={white} size={27}>
            {c.name}
          </T>
          {[c.phone, c.other, c.note].filter(Boolean).map((x, i) => (
            <Small key={i} color={dim}>
              {x}
            </Small>
          ))}
        </View>
      </Row>
      <View style={[sale.block, { backgroundColor: "#29292a" }]}>
        <Small color={dim}>Остаток в нашем магазине</Small>
        <T b color={white} size={35}>
          {money(rest)}
        </T>
        <Row style={{ marginTop: 16 }}>
          <Small color={dim}>Из него просрочено</Small>
          <T b color={gold}>
            {money(late)}
          </T>
        </Row>
      </View>
      <Tap onPress={select} style={[sale.block, { backgroundColor: paper }]}>
        <T b center>
          Выбрать клиента
        </T>
      </Tap>
      <Small color={dim} style={sale.gap}>
        ИСТОРИЯ В МАГАЗИНЕ · {list.length}
      </Small>
      {!list.length && <T color={dim}>Рассрочек пока нет</T>}
      {list.map((d) => {
        const s = summary(d);
        return (
          <Tap
            key={d.id}
            style={[sale.line, { borderColor: "#ffffff33" }]}
            onPress={() =>
              navigation.push("Deal", { id: d.id, fromClient: true })
            }
          >
            <Row adapt>
              <Row style={{ flexShrink: 1 }}>
                <Thumb item={d} size={48} />
                <View style={{ flexShrink: 1 }}>
                  <T b color={white}>
                    {d.name}
                  </T>
                  <Small color={dim}>{date(d.start, true)}</Small>
                </View>
              </Row>
              <View style={{ alignItems: "flex-end" }}>
                <T b color={white}>
                  {money(s.rest ? s.due : d.total)}
                </T>
                <Small color={s.late ? gold : dim}>
                  {d.returned
                    ? "Возврат"
                    : s.late
                      ? "Просрочено"
                      : s.rest
                        ? "Открыта"
                        : "Закрыта"}
                </Small>
              </View>
            </Row>
          </Tap>
        );
      })}
    </Page>
  );
}
