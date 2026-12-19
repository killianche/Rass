import { useFormKeyboard } from "./FormKeyboard";
import { Assistant } from "./Assistant";
import { ArchiveLink, ArchiveNotice, ArchiveCard, dealCount } from "./Archive";
import { Toggle } from "./Controls";
import {
  PassportFields,
  Premium,
  demoTag,
  passportError,
  transferred,
  confirmPassport,
  selectBuyer,
} from "./Timeline";
import { submitCommand } from "./commands.mjs";
import React, { useState } from "react";
import { View } from "react-native";
import { Plus } from "lucide-react-native";
import {
  PassportActions,
  T,
  Small,
  Row,
  Bar,
  Heading,
  Page,
  Link,
  Field,
  Tap,
  CardTabs,
  CardPage,
  CardHeader,
  SearchBox,
  PassportButton,
  Thumb,
  useStore,
  flex,
  rust,
  night,
  gold,
  dim,
  white,
  paper,
} from "./ui";
import { summary, duplicateClient, phoneKey, date, money } from "./store.mjs";
import { sale, Problem, Step, Avatar, CancelSale, Choices } from "./SaleUI";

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
  const { db, commit } = useStore(),
    [query, set] = useState("");
  const p = route.params || {},
    q = query.trim().toLowerCase(),
    digits = phoneKey(q);
  const clients = db.clients
    .filter((c) => !c.archivedAt)
    .filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (digits &&
          [c.phone, c.other].some((x) => phoneKey(x).includes(digits))),
    );
  const groups = new Map(db.clients.map((c) => [c.id, []]));
  for (const d of db.deals) groups.get(d.clientId)?.push(d);
  return (
    <Page>
      {p.pick ? (
        <Step n={1} review={p.review} />
      ) : (
        <Bar back={p.more ? "Ещё" : "Рассрочки"}>
          <PassportActions
            navigation={navigation}
            params={p}
            label="Новый клиент"
            onAdd={() => navigation.push("ClientForm", p)}
          />
        </Bar>
      )}
      <Heading>{p.pick ? "Покупатель" : "Клиенты"}</Heading>
      {!db.member &&
        !p.pick &&
        db.familyReviews?.map((r) => (
          <View key={r.id} style={sale.block}>
            <T b>Сверить общий номер</T>
            <Small>
              {db.clients.find((c) => c.id === r.id)?.name} · передал {r.actor}
            </Small>
            <Link onPress={() => navigation.push("ClientCard", { id: r.id })}>
              Посмотреть анкету
            </Link>
            <Link
              onPress={() =>
                submitCommand(commit, "resolveFamily", { id: r.id }, () => {})
              }
            >
              Завершить сверку
            </Link>
          </View>
        ))}
      <ArchiveNotice
        route={route}
        navigation={navigation}
        restoreFilters={() => set(query)}
      />
      <SearchBox text={query} set={set} placeholder="Имя или телефон" />
      {p.pick && <PassportButton navigation={navigation} params={p} />}
      {p.pick && (
        <Link
          style={{ alignSelf: "flex-start" }}
          icon={Plus}
          onPress={() => navigation.push("ClientForm", p)}
        >
          Новый клиент
        </Link>
      )}
      <Row style={{ marginTop: 8, minHeight: 48 }}>
        <Small size={12} b>
          {q ? "НАЙДЕНО" : "КЛИЕНТЫ"} · {clients.length}
        </Small>
        {!p.pick && <ArchiveLink navigation={navigation} kind="client" />}
      </Row>
      {!clients.length && <T>Клиенты не найдены</T>}
      {clients.map((c) => {
        const list = groups.get(c.id),
          count = list.filter((d) => summary(d).rest > 0).length;
        return (
          <Row key={c.id} style={sale.line} adapt>
            <Tap
              style={{ flexGrow: 1, flexShrink: 1 }}
              onPress={() =>
                navigation.push("ClientCard", {
                  ...p,
                  archiveNotice: undefined,
                  id: c.id,
                })
              }
            >
              <Row adapt>
                <Row style={{ flexShrink: 1 }}>
                  <Avatar client={c} />
                  <View style={{ flexShrink: 1, gap: 4 }}>
                    <T b>{c.name}</T>
                    <Small>{c.phone || "Телефон не указан"}</Small>
                  </View>
                </Row>
                <T b size={14} style={{ maxWidth: "48%", textAlign: "right" }}>
                  {count ? dealCount(count) : "Без долга"}
                </T>
              </Row>
            </Tap>
            {p.pick && (
              <Tap
                label={"Выбрать · " + c.name}
                style={{
                  minWidth: 48,
                  alignItems: "center",
                  backgroundColor: "#f3eadf",
                  borderRadius: 24,
                  paddingHorizontal: 10,
                }}
                onPress={() => selectBuyer(navigation, p, c.id)}
              >
                <T b color={rust} size={15}>
                  Выбрать
                </T>
              </Tap>
            )}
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
      () =>
        db.clients.find((x) => x.id === p.id) ||
        p.example || { name: "", phone: "" },
    ),
    [error, msg] = useState("");
  const [section, switchSection] = useState("Контакты");
  const form = useFormKeyboard(3);
  const [digits, setDigits] = useState(() => transferred(db, p.ticket));
  const duplicate = duplicateClient(db, c);
  function open(id) {
    navigation.replace("ClientCard", { ...p, id });
  }
  async function save() {
    try {
      const data = { ...c };
      if (commit.remote) delete data.hasPassport;
      if (digits || (!c.id && db.shop?.passportRequired)) {
        const problem = passportError(digits, commit.remote);
        if (problem) {
          switchSection("Контакты");
          msg(problem);
          return;
        }
        if (commit.remote) data.passport = digits;
        else {
          const tag = await demoTag(digits);
          if (db.clients.some((x) => x.id !== c.id && x.demoPassport === tag))
            throw Error("Этот паспорт уже есть в магазине.");
          data.demoPassport = tag;
          data.hasPassport = true;
        }
      }
      submitCommand(commit, "client", data, (next) => {
        if (digits) confirmPassport(next, c.id ?? next.clients[0].id);
        if (next.member && p.staffPick)
          navigation.replace("StaffItems", {
            clientId: next.clients[0].id,
            estimate: p.estimate,
          });
        else if (c.id || next.member) navigation.goBack();
        else if (p.pick && p.ticket)
          selectBuyer(navigation, p, next.clients[0].id);
        else if (p.firstSale)
          navigation.replace("Catalog", { clientId: next.clients[0].id });
        else open(next.clients[0].id);
      });
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page form={form}>
      <Bar back="Отмена">
        <Link disabled={!!duplicate} onPress={save}>
          Сохранить
        </Link>
      </Bar>
      <Heading>{!c.id ? "Новый клиент" : "Анкета клиента"}</Heading>
      <Choices
        labels={["Контакты", "Данные", "Поручитель"]}
        value={section}
        set={(v) => {
          form.finish();
          switchSection(v);
        }}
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
      ).map(([k, label], idx) => {
        const phone = k === "phone" || k === "other" || k === "guarantorPhone",
          note = k === "note";
        return (
          <View key={k}>
            <Small style={sale.label}>{label}</Small>
            <Field
              label={label}
              {...(!note
                ? form.input(idx, !phone && k !== "documentDigits")
                : {})}
              autoCapitalize={
                k === "name" || k === "guarantor" ? "words" : "sentences"
              }
              autoCorrect={
                k === "name" || k === "guarantor" || phone ? false : undefined
              }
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
            {k === "phone" && (
              <>
                <Small>Введите номер с кодом страны.</Small>
                <PassportFields
                  digits={digits}
                  set={(v) => {
                    msg("");
                    setDigits(v);
                  }}
                />
                {c.hasPassport && (
                  <Small>
                    Паспорт добавлен. Оставьте поле пустым, чтобы сохранить его.
                  </Small>
                )}
                {commit.remote &&
                  !db.member &&
                  (digits.startsWith("0000") || c.shareDemo) && (
                    <>
                      <Toggle
                        label="Участвовать в учебной сети"
                        value={!!c.shareDemo}
                        set={(shareDemo) => set({ ...c, shareDemo })}
                      />
                      <Small>
                        Только вымышленные данные серии 0000. Владельцы других
                        магазинов увидят суммы, сроки и историю платежей без
                        контактов.
                      </Small>
                    </>
                  )}
              </>
            )}
            {duplicate && k === "phone" && (
              <View style={sale.block}>
                <T b color={rust}>
                  {duplicate.archivedAt
                    ? "Клиент с этим номером в архиве"
                    : "Этот номер уже есть"}
                </T>
                <T>{duplicate.name}</T>
                {db.member && db.member.rights.includes("clients") && (
                  <Link
                    onPress={() =>
                      submitCommand(
                        commit,
                        "familyReview",
                        { id: duplicate.id },
                        () =>
                          msg(
                            "Запрос передан владельцу. Карточки сохранены без изменений.",
                          ),
                        msg,
                      )
                    }
                  >
                    Передать владельцу
                  </Link>
                )}
                <Small>
                  Если номер общий, передайте сверку владельцу. Для разных людей
                  используйте отдельные номера. Карточки не объединяются.
                </Small>
                {!db.member && (
                  <Link
                    style={{ alignSelf: "flex-start" }}
                    onPress={() =>
                      duplicate.archivedAt
                        ? navigation.push("ArchiveCard", {
                            kind: "client",
                            id: duplicate.id,
                            fromForm: true,
                          })
                        : open(duplicate.id)
                    }
                  >
                    {duplicate.archivedAt
                      ? "Проверить карточку"
                      : "Открыть карточку"}
                  </Link>
                )}
              </View>
            )}
          </View>
        );
      })}
      <Problem message={error} />
      <Small style={sale.gap}>
        {!c.id && db.shop?.passportRequired && section !== "Поручитель"
          ? "Для нового клиента паспорт обязателен."
          : section === "Контакты"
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
  const [tab, select] = useState(p.premium ? 2 : (p.tab ?? 0));
  const list = db.deals.filter((x) => x.clientId === p.id),
    { rest, late } = balance(list);
  const recovery = db.operations?.find(
    (r) =>
      r.title === "Клиент восстановлен из архива" &&
      list.some((d) => d.id === r.id),
  );
  const notes = list
    .flatMap((d) =>
      d.events
        .filter((e) => e.note)
        .map((e) => ({ ...e, name: d.name, dealId: d.id })),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  if (c?.archivedAt)
    return (
      <ArchiveCard
        navigation={navigation}
        route={{ params: { kind: "client", id: p.id } }}
      />
    );
  if (!c)
    return (
      <Page>
        <Bar back="Клиенты" />
        <T>Клиент не найден</T>
      </Page>
    );
  return (
    <CardPage dark>
      <CardHeader
        bar={
          <Bar
            dark
            back={p.fromDeal ? "Рассрочка" : p.search ? "Поиск" : "Клиенты"}
          >
            {!p.pick && (
              <Assistant
                clientId={c.id}
                navigation={navigation}
                preview={p.assistant}
              />
            )}
            <Link color={gold} onPress={() => navigation.push("ClientForm", p)}>
              Изменить
            </Link>
            {p.pick && <CancelSale color={gold} />}
          </Bar>
        }
      />
      <CardTabs
        key={c.id}
        header={
          <>
            {recovery && (
              <Small color={gold}>
                {recovery.title} · {recovery.reason}
              </Small>
            )}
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
              {!rest ? (
                <>
                  <T b color={white} size={19}>
                    {list.length
                      ? "Все рассрочки закрыты"
                      : "Рассрочек пока нет"}
                  </T>
                  <Small color={dim} style={{ marginTop: 8 }}>
                    Долга в нашем магазине нет
                  </Small>
                </>
              ) : (
                <>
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
                </>
              )}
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
          </>
        }
        dark
        labels={["Рассрочки", "Разговоры", "Премиум"]}
        index={tab}
        set={select}
      >
        {(tab, go) => (
          <>
            {tab === 2 ? (
              <Premium id={p.id} navigation={navigation} />
            ) : tab === 1 ? (
              <>
                {!db.member &&
                  list
                    .filter((d) => !d.returned && summary(d).rest > 0)
                    .map((d) => (
                      <Link
                        key={d.id}
                        color={gold}
                        onPress={() =>
                          navigation.push("Conversation", { id: d.id })
                        }
                      >
                        Новая договорённость · № {d.id} · {d.name}
                      </Link>
                    ))}
                {!notes.length && (
                  <Small color={dim} style={sale.gap}>
                    Разговоров пока нет
                  </Small>
                )}
                {notes.map((e) => (
                  <View key={e.key} style={sale.line}>
                    <Small color={dim}>
                      {date(e.date, true)} · {e.name} · № {e.dealId}
                    </Small>
                    <T color={white}>{e.note}</T>
                  </View>
                ))}
              </>
            ) : (
              <>
                {!list.length && <T color={dim}>Рассрочек пока нет</T>}
                {list.map((d) => {
                  const s = summary(d);
                  return (
                    <Tap
                      key={d.id}
                      testID={"client-contract-" + d.id}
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
                            <Small color={dim}>
                              № {d.id} · {date(d.start, true)}
                            </Small>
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
                      {!!s.rest && (
                        <>
                          <Row adapt style={{ marginTop: 10 }}>
                            <Small color={dim}>Остаток</Small>
                            <T b color={white}>
                              {money(s.rest)}
                            </T>
                          </Row>
                          {!!s.next && (
                            <Row adapt style={{ marginTop: 5 }}>
                              <Small color={s.late ? gold : dim}>
                                {s.late ? "Просрочено с" : "Ближайший платёж"}
                              </Small>
                              <T color={s.late ? gold : white}>
                                {date(s.next.date, true)}
                              </T>
                            </Row>
                          )}
                        </>
                      )}
                    </Tap>
                  );
                })}
              </>
            )}
            {tab !== 2 && !p.pick && !p.search && (
              <ArchiveLink kind="client" id={c.id} navigation={navigation} />
            )}
          </>
        )}
      </CardTabs>
    </CardPage>
  );
}
