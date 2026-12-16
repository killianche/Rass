import React, { useState } from "react";
import { View } from "react-native";
import {
  Heading,
  Page,
  Pair,
  Button,
  Link,
  T,
  Small,
  Sheet,
  useStore,
} from "./ui";
import { sale } from "./SaleUI";
import { date, money, draftAvailable } from "./store.mjs";
import { submitCommand } from "./commands.mjs";

export function DraftsLink({ navigation }) {
  const { db } = useStore();
  if (db.member || !db.drafts?.length) return null;
  return (
    <Link onPress={() => navigation.push("Drafts")}>
      Черновики · {db.drafts.length}
    </Link>
  );
}

export function keepDraft(commit, navigation, data) {
  submitCommand(commit, "draft", data, () => {
    navigation.popToTop();
    navigation.navigate("Рассрочки", {
      screen: "Drafts",
      params: { saved: data.key },
      initial: false,
    });
  });
}

export function Drafts({ navigation, route }) {
  const { db, commit } = useStore();
  const [removing, choose] = useState(null);
  if (db.member) return null;
  const drafts = db.drafts || [];
  function resume({
    item,
    variant,
    clientId,
    qty,
    price,
    deposit,
    months,
    pct,
    rows,
    manual,
    key,
  }) {
    navigation.push("Review", {
      item,
      variant,
      clientId,
      qty,
      price,
      deposit,
      months,
      pct,
      rows,
      manual,
      draftKey: key,
    });
  }
  return (
    <Page refresh>
      <Heading>
        {drafts.some((d) => d.key === route.params?.saved)
          ? "Черновик сохранён"
          : "Черновики"}
      </Heading>
      <Small>
        {drafts.length
          ? "Продажи ещё не оформлены. Долг и поступления не изменились."
          : "Сохранённых черновиков пока нет."}
      </Small>
      {drafts.map((d) => (
        <View key={d.key} style={sale.line}>
          <T b size={18}>
            {d.buyer}
          </T>
          <Small>
            {[d.product, d.option, d.qty + " шт.", date(d.savedOn, true)]
              .filter(Boolean)
              .join(" · ")}
          </Small>
          <Pair label="Цена" value={money(d.price)} />
          <Pair label="Первый взнос" value={money(d.deposit)} />
          <Pair label="Платежей" value={String(d.months)} />
          {draftAvailable(db, d) ? (
            <Button onPress={() => resume(d)}>Продолжить</Button>
          ) : (
            <Small>
              Клиент или товар недоступен либо условия каталога изменились.
              Проверьте данные и начните оформление заново.
            </Small>
          )}
          <Link onPress={() => choose(d)}>Удалить черновик</Link>
        </View>
      ))}
      <Sheet
        show={!!removing}
        title="Удалить черновик?"
        close={() => choose(null)}
      >
        <T b>
          {removing?.buyer} · {removing?.product}
        </T>
        <Small>
          Введённые условия будут потеряны. Товар и карточка клиента останутся.
        </Small>
        <Button onPress={() => choose(null)}>Оставить черновик</Button>
        <Link
          onPress={() =>
            submitCommand(commit, "dropDraft", { key: removing.key }, () =>
              choose(null),
            )
          }
        >
          Удалить
        </Link>
      </Sheet>
    </Page>
  );
}
