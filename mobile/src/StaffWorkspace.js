import React, { useState } from "react";
import { View, Alert } from "react-native";
import {
  Page,
  Bar,
  Heading,
  T,
  Link,
  Pair,
  Small,
  Button,
  useStore,
  SearchBox,
  Add,
} from "./ui";
import { MenuRow, Input } from "./Controls";
import { Choices, Problem, sale } from "./SaleUI";
import { money, key, day, methods } from "./store.mjs";
import { submitCommand } from "./commands.mjs";

export function StaffHome({ navigation }) {
  const { db, logout } = useStore(),
    { member, reports } = db;
  return (
    <Page refresh>
      <Bar>
        <Link onPress={logout}>Выйти</Link>
      </Bar>
      <Heading>{db.shop.name}</Heading>
      <Small style={sale.gap}>{member.name} · Сотрудник</Small>
      {[
        ["sales", "Оформить рассрочку", "StaffSale"],
        ["payments", "Записать платёж", "StaffPayment"],
        ["clients", "Новый клиент", "ClientForm"],
        ["catalog", "Каталог", "StaffCatalog"],
      ].map(([right, title, to]) =>
        member.rights.includes(right) ? (
          <MenuRow
            key={right}
            title={title}
            onPress={() => navigation.push(to)}
          />
        ) : null,
      )}
      {reports && (
        <View style={sale.block}>
          <T b>Отчёт за текущий месяц</T>
          <Pair label="Продажи" value={money(reports.sold)} />
          <Pair label="Поступления" value={money(reports.received)} />
          <Pair label="Остаток на сегодня" value={money(reports.debt)} />
          <Pair label="Просрочено" value={money(reports.late)} />
        </View>
      )}
    </Page>
  );
}
export function StaffCatalog({ navigation }) {
  const { db } = useStore();
  return (
    <Page>
      <Bar back="Назад">
        <Add
          label="Добавить позицию"
          onPress={() => navigation.push("Editor")}
        />
      </Bar>
      <Heading>Каталог</Heading>
      {db.items.map((i) => (
        <MenuRow
          key={i.id}
          title={i.name}
          detail={money(i.variants[0][1])}
          onPress={() => navigation.push("Editor", { id: i.id })}
        />
      ))}
      {!db.items.length && <Small>Добавьте первый товар или услугу.</Small>}
    </Page>
  );
}
export function StaffSale({ navigation }) {
  const { db } = useStore(),
    [client, set] = useState(null),
    [search, find] = useState(""),
    [qty, count] = useState("1");
  const matches = (s) => s.toLowerCase().includes(search.trim().toLowerCase());
  const valid = /^[1-9]\d*$/.test(qty) && Number(qty) <= 100000;
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>{client ? "Товар или услуга" : "Покупатель"}</Heading>
      {client && (
        <Link
          onPress={() => {
            set(null);
            find("");
          }}
        >
          {client.name} · Изменить
        </Link>
      )}
      <SearchBox
        text={search}
        set={find}
        placeholder={client ? "Название" : "Имя или телефон"}
      />
      {client ? (
        <>
          <Input label="Количество" value={qty} numeric set={count} />
          {!valid && <Problem message="Укажите количество от 1 до 100 000." />}
          {!db.items.length && <Small>В каталоге пока нет позиций.</Small>}
          {db.items
            .filter((i) => matches(i.name))
            .map((i) => (
              <View key={i.id}>
                {i.variants.map(([label, price], variant) => (
                  <MenuRow
                    key={variant}
                    title={[i.name, label].filter(Boolean).join(" · ")}
                    detail={money(price) + " за " + i.unit}
                    onPress={() =>
                      valid &&
                      navigation.push("Checkout", {
                        clientId: client.id,
                        item: i.id,
                        variant,
                        qty: Number(qty),
                      })
                    }
                  />
                ))}
              </View>
            ))}
        </>
      ) : (
        <>
          {db.member.rights.includes("clients") && (
            <Link onPress={() => navigation.push("ClientForm")}>
              Новый клиент
            </Link>
          )}
          {!db.clients.length && <Small>В магазине пока нет клиентов.</Small>}
          {db.clients
            .filter((c) => matches(c.name + " " + c.phone))
            .map((c) => (
              <MenuRow
                key={c.id}
                title={c.name}
                detail={c.phone}
                onPress={() => {
                  set(c);
                  find("");
                }}
              />
            ))}
        </>
      )}
    </Page>
  );
}
export function StaffPayment({ navigation }) {
  const { commit } = useStore(),
    [number, change] = useState(""),
    [deal, select] = useState(null),
    [amount, set] = useState(""),
    [method, choose] = useState(methods[0]),
    [error, msg] = useState("");
  function confirm() {
    const value = Number(amount);
    if (
      !/^\d+$/.test(amount) ||
      !Number.isSafeInteger(value) ||
      value < 1 ||
      value > deal.rest
    )
      return msg("Проверьте сумму и остаток.");
    const event = { key: key(), value, method, date: day };
    Alert.alert(
      "Записать полученный платёж?",
      [deal.client, deal.name, "№ " + deal.id, money(value), method].join(
        " · ",
      ),
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Записать",
          onPress: () =>
            submitCommand(commit, "payment", { id: deal.id, event }, () => {
              navigation.goBack();
              Alert.alert("Платёж записан");
            }),
        },
      ],
    );
  }
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>Записать платёж</Heading>
      <Input
        label="Номер рассрочки"
        value={number}
        numeric
        set={(v) => {
          change(v);
          select(null);
          msg("");
          set("");
        }}
      />
      {!deal ? (
        <Button
          style={sale.gap}
          disabled={!/^\d{1,12}$/.test(number)}
          onPress={() => commit.lookup(number, select)}
        >
          Найти
        </Button>
      ) : (
        <>
          <View style={sale.block}>
            <T b>{deal.client}</T>
            <T>
              {deal.name} · № {deal.id}
            </T>
            <Pair label="Остаток" value={money(deal.rest)} />
          </View>
          {deal.rest > 0 ? (
            <>
              <Input label="Получено, ₽" value={amount} set={set} numeric />
              <Choices labels={methods} value={method} set={choose} />
              <Problem message={error} />
              <Button style={sale.gap} onPress={confirm}>
                Записать платёж
              </Button>
            </>
          ) : (
            <Small>Всё оплачено.</Small>
          )}
        </>
      )}
    </Page>
  );
}
