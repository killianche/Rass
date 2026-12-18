import React, { useState } from "react";
import { View } from "react-native";
import {
  Eye,
  EyeOff,
  Power,
  Tag,
  Trash2,
  RotateCcw,
} from "lucide-react-native";
import {
  T,
  Small,
  Tap,
  Row,
  Field,
  Thumb,
  Sheet,
  Button,
  Link,
  useStore,
  styles,
  flex,
  rust,
  ink,
  sub,
} from "./ui";
import { money } from "./store.mjs";
import { rubles } from "./rubles.mjs";
import {
  statuses,
  actions,
  statusOf,
  applicable,
  storefront,
  snapshotItems,
  optionalPrice,
} from "./bulk.mjs";
import { useFormKeyboard } from "./FormKeyboard";
import { submitCommand } from "./commands.mjs";
import { box, primary } from "./MarketFields";
const info = {
  show: [Eye, "Сделать видимыми для клиентов."],
  hide: [EyeOff, "Продажи в магазине останутся доступны."],
  prices: [Tag, "Задать цену каждой позиции."],
  disable: [Power, "Снять с витрины и запретить новые продажи."],
  enable: [Power, "Вернуть в работу без публикации."],
  trash: [Trash2, "Переместить в корзину. Действующие договоры сохранятся."],
  restore: [RotateCcw, "Вернуть в каталог без публикации."],
};
export function Status({ item }) {
  const state = statusOf(item),
    Icon = { shown: Eye, hidden: EyeOff, disabled: Power, trash: Trash2 }[
      state
    ];
  const color =
    state === "shown" ? "#286453" : state === "disabled" ? rust : sub;
  return (
    <Row style={{ justifyContent: "flex-start", gap: 5 }}>
      <Icon size={15} color={color} />
      <Small color={color} size={14}>
        {statuses[state]}
        {item.service ? " · Услуга" : ""}
      </Small>
    </Row>
  );
}
export function Showcase({ close }) {
  const { db } = useStore(),
    items = storefront(db);
  return (
    <Sheet
      show
      close={close}
      title="Витрина магазина"
      list={{
        data: items,
        keyExtractor: (i) => String(i.id),
        ListHeaderComponent: (
          <Small>Предпросмотр для клиента · {items.length}</Small>
        ),
        ListEmptyComponent: (
          <Small style={{ marginTop: 20 }}>
            Выберите позиции в каталоге и нажмите «Показать на витрине».
          </Small>
        ),
        renderItem: ({ item: i }) => (
          <Row adapt style={[styles.line, { paddingVertical: 14 }]}>
            <Thumb item={i} size={44} />
            <View style={flex}>
              <T b>{i.name}</T>
              {i.empty && <Small>Нет в наличии</Small>}
            </View>
            <T b>
              {i.price
                ? (i.from ? "от " : "") + money(i.price)
                : "По договорённости"}
            </T>
          </Row>
        ),
      }}
    />
  );
}
export function CatalogActions({ items, close, finish }) {
  const { db, commit } = useStore(),
    [op, choose] = useState(""),
    [busy, wait] = useState(false),
    [error, msg] = useState(""),
    [edits, edit] = useState({}),
    [page, move] = useState(0);
  const trash = !!items[0].archivedAt;
  const modes = trash
    ? ["restore"]
    : Object.keys(actions).filter(
        (k) =>
          k !== "restore" && (!db.member || !["show", "trash"].includes(k)),
      );
  const pricing = op === "prices";
  const applied = items.filter((i) => applicable(i, op));
  const skipped = items.filter((i) => !applicable(i, op));
  const rows = snapshotItems(applied, pricing);
  const fields = [];
  if (pricing)
    for (const [i, item] of applied.entries())
      for (const [v, [label, price]] of item.variants.entries()) {
        const id = item.id + "-" + v,
          value = edits[id] ?? String(price || "");
        const amount = !value.trim() && optionalPrice(item) ? 0 : rubles(value);
        rows[i].prices[v] = amount;
        fields.push({
          id,
          name: [item.name, label].filter(Boolean).join(" · "),
          value,
          price,
          invalid: !(
            amount >= 0 &&
            amount < 1e8 &&
            (amount || optionalPrice(item))
          ),
          changed: amount !== price,
        });
      }
  const affected = fields.filter((f) => f.changed).length;
  const slice = fields.slice(page * 12, page * 12 + 12);
  const form = useFormKeyboard(slice.length);
  function back() {
    if (busy) return;
    form.finish();
    msg("");
    move(0);
    if (op) choose("");
    else close();
  }
  function submit() {
    if (busy) return;
    form.finish();
    const invalid = fields.findIndex((f) => f.invalid);
    if (invalid !== -1) {
      move(Math.floor(invalid / 12));
      msg("Проверьте цену · " + fields[invalid].name);
      return;
    }
    const current = new Map(db.items.map((i) => [i.id, i]));
    const stale = items.filter((i) => {
      const now = current.get(i.id);
      return (
        !now ||
        i.revision !== now.revision ||
        i.catalogVersion !== now.catalogVersion ||
        i.archivedAt !== now.archivedAt
      );
    });
    if (stale.length)
      return msg("Обновите выбор · " + stale.map((i) => i.name).join(", "));
    const fail = (e) => {
      wait(false);
      msg(e.message ?? e);
    };
    wait(true);
    try {
      submitCommand(commit, "bulk", { operation: op, rows }, finish, fail);
    } catch (e) {
      fail(e);
    }
  }
  return (
    <Sheet
      show
      title={
        !op ? "Выбрано · " + items.length : actions[op] + (pricing ? "" : "?")
      }
      close={back}
      form={pricing ? form : undefined}
      footer={
        op ? (
          <>
            {!!error && (
              <Small color={rust} accessibilityRole="alert">
                {error}
              </Small>
            )}
            <Button
              style={[primary, op === "trash" && { backgroundColor: rust }]}
              disabled={busy || (pricing && !affected)}
              onPress={submit}
            >
              {pricing
                ? "Сохранить цены · " + affected
                : actions[op] + " · " + applied.length}
            </Button>
            <Link
              disabled={busy}
              style={{ alignSelf: "center" }}
              onPress={back}
            >
              Назад
            </Link>
          </>
        ) : null
      }
    >
      {!op ? (
        modes.map((k) => {
          const count = items.filter((i) => applicable(i, k)).length;
          const [Icon, description] = info[k],
            color = k === "trash" ? rust : ink;
          return (
            <Tap
              key={k}
              label={actions[k]}
              disabled={!count}
              style={[
                styles.line,
                { paddingVertical: 13, opacity: count ? 1 : 0.45 },
              ]}
              onPress={() => choose(k)}
            >
              <Row>
                <View style={[styles.circle, box]}>
                  <Icon size={22} color={color} />
                </View>
                <View style={[flex, { gap: 4 }]}>
                  <T b color={color}>
                    {actions[k]}
                  </T>
                  <Small>{description}</Small>
                </View>
                <Small>{count}</Small>
              </Row>
            </Tap>
          );
        })
      ) : pricing ? (
        <>
          <Small>
            Цены в рублях для будущих продаж. Услугу с разовой оплатой можно
            оставить без цены.
          </Small>
          {slice.map(({ id, name, value, price, invalid }, j) => (
            <Row adapt style={[styles.line, { paddingVertical: 12 }]} key={id}>
              <View style={flex}>
                <T b>{name}</T>
                <Small>{price ? money(price) : "По договорённости"}</Small>
              </View>
              <Field
                {...form.input(j)}
                numeric
                label={"Цена · " + name}
                value={value}
                placeholder="По договорённости"
                selectTextOnFocus
                style={[
                  box,
                  { width: 142, textAlign: "right" },
                  invalid && { borderWidth: 1, borderColor: rust },
                ]}
                set={(v) => {
                  edit({ ...edits, [id]: v });
                  msg("");
                }}
              />
            </Row>
          ))}
          {fields.length > 12 && (
            <Row>
              <Link
                disabled={!page}
                onPress={() => {
                  form.finish();
                  move(page - 1);
                }}
              >
                Назад
              </Link>
              <Small>
                {page + 1} / {Math.ceil(fields.length / 12)}
              </Small>
              <Link
                disabled={(page + 1) * 12 >= fields.length}
                onPress={() => {
                  form.finish();
                  move(page + 1);
                }}
              >
                Дальше
              </Link>
            </Row>
          )}
        </>
      ) : (
        <>
          <Small>
            {op === "show"
              ? "Позиции появятся в предпросмотре витрины магазина."
              : info[op][1]}
          </Small>
          {applied.map((i) => (
            <T key={i.id} style={[styles.line, { paddingVertical: 13 }]}>
              {i.name}
            </T>
          ))}
          {!!skipped.length && (
            <View style={{ marginVertical: 15, gap: 6 }}>
              <T b>Без изменений · {skipped.length}</T>
              {skipped.map((i) => (
                <Small key={i.id}>
                  {i.name} — {statuses[statusOf(i)].toLowerCase()}
                </Small>
              ))}
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}
