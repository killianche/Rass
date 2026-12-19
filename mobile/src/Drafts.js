import { reminderDate } from "./notifications.mjs";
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
import {
  day,
  pricingLabels,
  date,
  money,
  quantityLabel,
  draftAvailable,
} from "./store.mjs";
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
  const { db, commit, inbox, remote } = useStore();
  const [removing, choose] = useState(null);
  if (db.member) return null;
  const drafts = route.params?.reminder
    ? (db.drafts || []).filter((d) => d.key === route.params.reminder)
    : db.drafts || [];
  function reminder(d) {
    if (!remote || !inbox?.settings || inbox.loading) return null;
    const active = inbox.rows.some(
      (r) => r.kind === "draft" && r.ref === d.key && r.open,
    );
    const p = inbox.settings;
    return (
      <Link disabled={inbox.busy} onPress={() => inbox.remind(d.key, !active)}>
        {active
          ? "Снять напоминание"
          : "Напомнить · " + date(reminderDate(day, p.days)) + " в " + p.at}
      </Link>
    );
  }
  function resume({
    lines,
    revision,
    variantId,
    sku,
    expectedPrice,
    item,
    variant,
    clientId,
    qty,
    price,
    deposit,
    months,
    pct,
    pricing,
    fixed,
    rows,
    manual,
    key,
  }) {
    navigation.push("Review", {
      ...(lines
        ? { lines }
        : {
            item,
            variant,
            qty,
            ...(variantId ? { revision, variantId, sku, expectedPrice } : {}),
          }),
      clientId,
      price,
      deposit,
      months,
      pct,
      pricing,
      fixed,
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
      {!!inbox?.error && <Small>{inbox.error}</Small>}
      {drafts.map((d) => (
        <View key={d.key} style={sale.line}>
          <T b size={18}>
            {d.buyer}
          </T>
          <Small>
            {[
              d.lines ? d.lines.map((l) => l.product).join(", ") : d.product,
              d.option,
              !d.lines && quantityLabel(d.qty, d.unit ?? "шт."),
              date(d.savedOn, true),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Small>
          <Pair label="Цена" value={money(d.price)} />
          <Pair label="Способ" value={pricingLabels[d.pricing ?? "balance"]} />
          <Small>
            {[d.actor, d.shopName, d.rulesVersion].filter(Boolean).join(" · ")}
          </Small>
          <Pair label="Первый платёж" value={money(d.deposit)} />
          <Pair label="Платежей" value={String(d.months)} />
          {draftAvailable(db, d) ? (
            <Button onPress={() => resume(d)}>Продолжить</Button>
          ) : (
            <>
              {d.lines && (
                <Link
                  onPress={() =>
                    navigation.push("Catalog", { clientId: d.clientId })
                  }
                >
                  Выбрать позиции заново
                </Link>
              )}
              {db.items
                .filter(
                  (i) =>
                    i.id === d.item &&
                    !i.archivedAt &&
                    i.variants[d.variant] &&
                    db.clients.some(
                      (c) => c.id === d.clientId && !c.archivedAt,
                    ),
                )
                .map((i) => (
                  <View key={i.id}>
                    {i.variants[d.variant][1] !== d.catalogPrice && (
                      <Pair
                        label="За единицу"
                        value={
                          money(d.catalogPrice) +
                          " → " +
                          money(i.variants[d.variant][1])
                        }
                      />
                    )}
                    <Link
                      onPress={() =>
                        navigation.push("Item", {
                          id: d.item,
                          clientId: d.clientId,
                        })
                      }
                    >
                      Выбрать условия заново
                    </Link>
                  </View>
                ))}
              <Small>
                Клиент или товар недоступен либо изменились цена или способ
                расчёта. Проверьте данные и начните оформление заново.
              </Small>
            </>
          )}
          {reminder(d)}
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
