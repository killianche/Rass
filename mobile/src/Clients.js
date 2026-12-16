import { submitCommand } from "./commands.mjs";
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
import { summary, duplicateClient, phoneKey, date, money } from "./store.mjs";
import { sale, Problem, Step, Avatar, CancelSale, Choices } from "./SaleUI";

function selectBuyer(navigation, p, id) {
  if (p.review)
    return navigation.popTo("Review", { clientId: id }, { merge: true });
  if (p.product)
    return navigation.push("Checkout", { ...p.product, clientId: id });
  navigation.push("Catalog", { clientId: id });
}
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
      {p.pick ? (
        <Step n={1} review={p.review} />
      ) : (
        <Bar back={p.more ? "Ещё" : "Рассрочки"} />
      )}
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
          <Row key={c.id} style={sale.line} adapt>
            <Tap
              style={{ flexGrow: 1, flexShrink: 1 }}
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
                    <Small color={late ? rust : ink}>
                      {money(late || rest)}
                    </Small>
                  )}
                </View>
              </Row>
            </Tap>
            <Tap
              label={(p.pick ? "Выбрать · " : "Новая рассрочка · ") + c.name}
              style={{
                minWidth: 48,
                alignItems: "center",
                backgroundColor: "#f3eadf",
                borderRadius: 24,
                paddingHorizontal: 10,
              }}
              onPress={() => selectBuyer(navigation, p, c.id)}
            >
              {p.pick ? (
                <T b color={rust} size={15}>
                  Выбрать
                </T>
              ) : (
                <Plus color={rust} size={19} />
              )}
            </Tap>
          </Row>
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
  const [section, switchSection] = useState("Контакты");
  const duplicate = duplicateClient(db, c);
  function open(id) {
    navigation.replace("ClientCard", { ...p, id });
  }
  function save() {
    try {
      submitCommand(commit, "client", c, (next) => {
        if (next.member && p.staffPick)
          navigation.replace("StaffItems", {
            clientId: next.clients[0].id,
            estimate: p.estimate,
          });
        else if (c.id || next.member) navigation.goBack();
        else if (p.firstSale)
          navigation.replace("Catalog", { clientId: next.clients[0].id });
        else open(next.clients[0].id);
      });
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
      <Heading>{p.firstSale ? "Новый клиент" : "Анкета клиента"}</Heading>
      <Choices
        labels={["Контакты", "Данные", "Поручитель"]}
        value={section}
        set={switchSection}
      />
      {(section === "Данные"
        ? [
            ["address", "Адрес"],
            ["documentType", "Вид документа"],
            ["documentDigits", "Последние 4 цифры документа"],
          ]
        : section === "Поручитель"
          ? [
              ["guarantor", "Имя поручителя"],
              ["guarantorPhone", "Телефон поручителя"],
              ["relation", "Кем приходится"],
            ]
          : [
              ["name", "Имя и фамилия"],
              ["phone", "Телефон"],
              ["other", "Другой телефон · по желанию"],
              ["note", "Заметка для магазина"],
            ]
      ).map(([k, label]) => {
        const phone = k === "phone" || k === "other" || k === "guarantorPhone",
          note = k === "note";
        return (
          <View key={k}>
            <Small style={sale.label}>{label}</Small>
            <Field
              label={label}
              keyboardType={
                phone
                  ? "phone-pad"
                  : k === "documentDigits"
                    ? "number-pad"
                    : "default"
              }
              multiline={note}
              maxLength={
                k === "documentDigits" ? 4 : phone ? 22 : note ? 500 : 100
              }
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
                {!db.member && (
                  <Link
                    style={{ alignSelf: "flex-start" }}
                    onPress={() => open(duplicate.id)}
                  >
                    Открыть карточку
                  </Link>
                )}
              </View>
            )}
          </View>
        );
      })}
      <Problem message={error} />
      <Small style={sale.gap}>
        {section === "Контакты"
          ? "Для нового клиента достаточно имени и телефона."
          : "Эти сведения необязательны."}{" "}
        {!commit.remote && "Используйте только вымышленные данные."}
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
  if (!c)
    return (
      <Page>
        <Bar back="Клиенты" />
        <T>Клиент не найден</T>
      </Page>
    );
  return (
    <Page dark bg={night}>
      <Bar dark back={p.search ? "Поиск" : "Клиенты"}>
        <Link color={gold} onPress={() => navigation.push("ClientForm", p)}>
          Изменить
        </Link>
        {p.pick && <CancelSale color={gold} />}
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
      {[
        ["Адрес", c.address],
        [
          "Документ",
          [c.documentType, c.documentDigits && "•••• " + c.documentDigits]
            .filter(Boolean)
            .join(" "),
        ],
        [
          "Поручитель",
          [c.guarantor, c.relation, c.guarantorPhone]
            .filter(Boolean)
            .join(" · "),
        ],
      ].map(([l, v]) =>
        v ? (
          <Row adapt key={l} style={{ paddingVertical: 10 }}>
            <Small color={dim}>{l}</Small>
            <T color={white}>{v}</T>
          </Row>
        ) : null,
      )}
      <Tap
        label={p.pick ? "Выбрать клиента" : "Новая рассрочка"}
        onPress={() => selectBuyer(navigation, p, p.id)}
        style={[sale.block, { backgroundColor: paper }]}
      >
        <T b center>
          {p.pick ? "Выбрать клиента" : "Новая рассрочка"}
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
                    ? d.returned.title || "Возврат"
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
