import React, { useState, useEffect, useRef } from "react";
import { View } from "react-native";
import { Archive as Box } from "lucide-react-native";
import {
  Bar,
  Heading,
  Page,
  Button,
  Link,
  SearchBox,
  Tap,
  Tabs,
  useStore,
  Row,
  T,
  Small,
  Thumb,
  sub,
  dim,
} from "./ui";
import { Avatar, Problem, sale } from "./SaleUI";
import { date, money, phoneKey, summary } from "./store.mjs";
import { submitCommand } from "./commands.mjs";

const listName = (kind) => (kind === "client" ? "Клиенты" : "Каталог");
const label = (kind, row) =>
  kind === "client" ? row.phone : row.service ? "Услуга" : "Товар";
const rowsFor = (db, kind) => (kind === "client" ? db.clients : db.items);
const archiveData = ({ kind, id }) => ({ kind, id });
const shortDate = (iso) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export function dealCount(n) {
  const last = n % 10;
  return (
    n +
    " " +
    (n % 100 >= 11 && n % 100 <= 14
      ? "рассрочек"
      : last === 1
        ? "рассрочка"
        : last >= 2 && last <= 4
          ? "рассрочки"
          : "рассрочек")
  );
}
export function ArchiveLink({ navigation, kind, id }) {
  const { db } = useStore();
  if (db.member || (!id && !rowsFor(db, kind).some((r) => r.archivedAt)))
    return null;
  const color = kind === "client" && id ? dim : sub;
  return (
    <Tap
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minHeight: 48,
      }}
      onPress={() =>
        navigation.push(id ? "ArchiveConfirm" : "ArchiveList", { kind, id })
      }
    >
      <Box size={16} color={color} />
      <Small color={color}>{id ? "В архив" : "Архив"}</Small>
    </Tap>
  );
}
export function ArchiveNotice({ navigation, route, restoreFilters }) {
  const original = useRef();
  const { db, commit, pending, pendingDeals } = useStore();
  const [error, msg] = useState("");
  const info = route.params?.archiveNotice;
  const clear = () => navigation.setParams?.({ archiveNotice: null });
  useEffect(() => {
    if (!info) return;
    // Capture the list state once, when the confirmation returns to the list.
    original.current = restoreFilters;
    msg("");
    return navigation.addListener?.("blur", clear);
  }, [info]);
  if (!info) return null;
  const row = rowsFor(db, info.kind).find((r) => r.id === info.id);
  if (!row || !!row.archivedAt !== info.archived) return null;
  function undo() {
    try {
      submitCommand(
        commit,
        "restore",
        archiveData(info),
        () => {
          original.current?.();
          clear();
        },
        msg,
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <View style={{ marginVertical: 10 }}>
      <Row
        adapt
        style={{
          backgroundColor: "#e2ecdf",
          borderRadius: 14,
          paddingHorizontal: 12,
          minHeight: 48,
        }}
      >
        <T
          accessibilityRole="alert"
          color="#304832"
          size={15}
          style={{ flexShrink: 1 }}
        >
          {info.archived ? "В архиве" : "Снова в списке"} · {row.name}
        </T>
        {info.archived && (
          <Link onPress={undo} color="#304832">
            Отменить
          </Link>
        )}
      </Row>
      <Problem message={error} />
    </View>
  );
}
function Identity({ kind, row, compact = false }) {
  return (
    <Row
      style={{
        justifyContent: "flex-start",
        flexShrink: 1,
        marginVertical: compact ? 0 : 16,
      }}
    >
      {kind === "client" ? (
        <Avatar client={row} />
      ) : (
        <Thumb item={row} size={compact ? 48 : 64} />
      )}
      <View style={{ flexShrink: 1, gap: 4 }}>
        <T title={!compact} b={compact} size={compact ? 16 : 26}>
          {row.name}
        </T>
        <Small>{label(kind, row)}</Small>
      </View>
    </Row>
  );
}
export function ArchiveList({ navigation, route }) {
  const { kind } = route.params,
    { db } = useStore(),
    client = kind === "client";
  const [q, set] = useState(""),
    [index, choose] = useState(0);
  const all = rowsFor(db, kind)
    .filter((x) => x.archivedAt)
    .sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  const query = q.trim().toLowerCase(),
    digits = phoneKey(query);
  const list = all.filter((row) => {
    if (!client && index && !!row.service !== (index === 2)) return false;
    if (row.name.toLowerCase().includes(query)) return true;
    if (client)
      return (
        digits &&
        [row.phone, row.other].some((x) => phoneKey(x).includes(digits))
      );
    return row.variants.some(([name]) => name.toLowerCase().includes(query));
  });
  return (
    <Page refresh>
      <Bar back={listName(kind)} />
      <Heading>Архив</Heading>
      {!all.length ? (
        <View style={{ alignItems: "center", paddingVertical: 100, gap: 15 }}>
          <Box size={36} color={sub} />
          <Heading center size={27}>
            Архив пуст
          </Heading>
          <Small center>
            {client
              ? "Здесь появятся клиенты, которых вы перенесли в архив."
              : "Здесь появятся товары и услуги, которые вы убрали из продажи."}
          </Small>
          <Link onPress={() => navigation.goBack()}>К списку</Link>
        </View>
      ) : (
        <>
          <SearchBox
            text={q}
            set={set}
            placeholder={client ? "Имя или телефон" : "Название или вариант"}
          />
          {!client && (
            <Tabs
              labels={["Все", "Товары", "Услуги"]}
              counts={[]}
              index={index}
              set={choose}
            />
          )}
          <Small b size={12} style={sale.gap}>
            {client ? "КЛИЕНТЫ" : "ТОВАРЫ И УСЛУГИ"} · {list.length}
          </Small>
          {!list.length && <Small>Ничего не найдено</Small>}
          {list.map((row) => (
            <Tap
              key={row.id}
              style={sale.line}
              onPress={() =>
                navigation.push("ArchiveCard", { kind, id: row.id })
              }
            >
              <Row adapt>
                <Identity compact kind={kind} row={row} />
                <Small>{shortDate(row.archivedAt)}</Small>
              </Row>
            </Tap>
          ))}
        </>
      )}
    </Page>
  );
}
function History({ list, navigation, blocked }) {
  return (
    <>
      <Small b size={12} style={sale.gap}>
        {blocked ? "ОТКРЫТЫЕ РАССРОЧКИ" : "ИСТОРИЯ В МАГАЗИНЕ"} · {list.length}
      </Small>
      {list.map((d) => (
        <Tap
          key={d.id}
          style={sale.line}
          onPress={() =>
            navigation.push("Deal", { id: d.id, fromClient: true })
          }
        >
          <Row adapt>
            <View style={{ flexShrink: 1 }}>
              <T b>{d.name}</T>
              <Small>
                {blocked
                  ? "Остаток"
                  : date(d.start, true) +
                    " · " +
                    (d.returned?.title ||
                      (d.returned ? "Возврат" : "Погашена"))}
              </Small>
            </View>
            <T b>{money(blocked ? summary(d).rest : d.total)}</T>
          </Row>
        </Tap>
      ))}
    </>
  );
}
function Change({ navigation, route, restore }) {
  const { kind, id, fromForm } = route.params,
    { db, commit, pending, pendingDeals } = useStore();
  const [error, msg] = useState("");
  const client = kind === "client",
    row = rowsFor(db, kind).find((r) => r.id === id);
  const list = client ? db.deals.filter((d) => d.clientId === id) : [];
  const open = list.filter((d) => summary(d).rest > 0);
  const back = restore ? (fromForm ? "К анкете" : "Архив") : "Назад";
  if (!row || !!row.archivedAt !== restore)
    return (
      <Page>
        <Bar back={back} />
        <Small>Список обновлён</Small>
      </Page>
    );
  function save() {
    try {
      submitCommand(
        commit,
        restore ? "restore" : "archive",
        { kind, id },
        () => {
          if (fromForm) return navigation.goBack();
          navigation.popTo(
            client ? "Clients" : "Catalog",
            { archiveNotice: { kind, id, archived: !restore } },
            { merge: true },
          );
        },
        msg,
      );
    } catch (e) {
      msg(e.message);
    }
  }
  if (
    !restore &&
    list.some((d) => pending?.dealId === d.id || pendingDeals?.includes(d.id))
  )
    return (
      <Page>
        <Bar back={back} />
        <Heading>Платёж ожидает проверки</Heading>
        <Small>До подтверждения итогов архивирование недоступно.</Small>
        <Button
          onPress={() =>
            navigation.push("PaymentCheck", { id: pending.dealId })
          }
        >
          Проверить запись
        </Button>
      </Page>
    );
  if (!restore && open.length)
    return (
      <Page>
        <Bar back={back} />
        <Heading>
          {open.length === 1 ? "Рассрочка открыта" : "Рассрочки открыты"}
        </Heading>
        <Identity kind={kind} row={row} />
        <View style={sale.block}>
          <Small>Осталось выплатить</Small>
          <T b size={32}>
            {money(open.reduce((n, d) => n + summary(d).rest, 0))}
          </T>
        </View>
        <Small style={sale.gap}>
          Перенести клиента в архив можно после закрытия всех рассрочек.
        </Small>
        <History list={open} blocked navigation={navigation} />
      </Page>
    );
  const variants = !client ? row.variants.map((v) => v[0]).filter(Boolean) : [];
  const object = client ? "клиента" : row.service ? "услугу" : "товар";
  return (
    <Page>
      <Bar back={back} />
      {!restore && <Heading>Перенести в архив?</Heading>}
      <Identity kind={kind} row={row} />
      {restore ? (
        <>
          <Row adapt style={sale.gap}>
            <Small>В архиве с</Small>
            <T b>{date(row.archivedAt, true)}</T>
          </Row>
          {client ? (
            <History list={list} navigation={navigation} />
          ) : (
            <>
              {!!row.desc && <Small>{row.desc}</Small>}
              <Small b size={12} style={sale.gap}>
                {row.service
                  ? "СТОИМОСТЬ УСЛУГИ"
                  : row.unit === "шт."
                    ? "ЦЕНА ЗА ШТУКУ"
                    : "ЦЕНА ЗА " + (row.unit || "единицу").toUpperCase()}
              </Small>
              {row.variants.map(([name, price], i) => (
                <Row adapt key={i} style={sale.line}>
                  <Small style={{ flexShrink: 1 }}>{name || row.name}</Small>
                  <T b>{price ? money(price) : "По договорённости"}</T>
                </Row>
              ))}
            </>
          )}
          <Small style={sale.gap}>
            {fromForm
              ? "Сверьте имя и телефон перед восстановлением. Для общего номера передайте сверку владельцу. Анкета останется без изменений."
              : client
                ? "После восстановления клиента снова можно выбрать для продажи."
                : "В каталог вернутся все варианты с указанными ценами."}
          </Small>
        </>
      ) : (
        <>
          <Small style={sale.gap}>
            {client
              ? "Клиента нельзя будет выбрать для новой продажи. История покупок и платежей сохранится."
              : (variants.length
                  ? "Все варианты (" +
                    variants.join(", ") +
                    ") станут недоступны"
                  : row.service
                    ? "Услуга станет недоступна"
                    : "Товар станет недоступен") +
                " для новых продаж. Данные прошлых продаж сохранятся."}
          </Small>
          <Small style={sale.gap}>
            Вернуть можно в разделе «{listName(kind)}» → «Архив».
          </Small>
        </>
      )}
      <Problem message={error} />
      <Button onPress={save} style={{ marginTop: 14 }}>
        {restore ? "Восстановить " + object : "Перенести в архив"}
      </Button>
      {!restore && (
        <Link
          style={{ alignSelf: "center", marginTop: 8 }}
          onPress={() => navigation.goBack()}
        >
          Отмена
        </Link>
      )}
    </Page>
  );
}
export function ArchiveConfirm(props) {
  return <Change {...props} restore={false} />;
}
export function ArchiveCard(props) {
  return <Change {...props} restore />;
}
