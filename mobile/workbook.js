import { Text } from "./store-type";
import React from "react";
import { Linking, View, StyleSheet } from "react-native";
import { Tap } from "./store-home";
import { money, displayPhone, parseDay } from "./store.mjs";
import { palette as c, radius, type } from "./design";

export const requestId = () => Date.now() + "-" + Math.random();
export const localDay = (iso) =>
  iso.slice(0, 10).split("-").reverse().join(".");
const when = (iso) =>
  localDay(iso) + (iso.includes("T") ? " · " + iso.slice(11, 16) : "");
export const pages = {
  actions: "Действия",
  promise: "Обещанная оплата",
  notes: "Заметки",
  correct: "Исправить оплату",
  confirm: "Проверьте изменение",
  terms: "Изменить рассрочку",
  activity: "Журнал действий",
};
function Caption({ children }) {
  return <Text style={s.caption}>{children}</Text>;
}
function Strong({ children }) {
  return <Text style={s.strong}>{children}</Text>;
}
function Card({ children }) {
  return <View style={s.card}>{children}</View>;
}
function termsText(p) {
  return (
    money(p.total) +
    " · взнос " +
    money(p.deposit) +
    " · " +
    p.months +
    " мес. с " +
    localDay(p.first)
  );
}
export function activityText({ kind, data: x }) {
  switch (kind) {
    case "plan":
      return (
        "Новая рассрочка · " +
        money(x.value) +
        (x.deposit ? "\nПервый взнос " + money(x.deposit) : "")
      );
    case "role":
      return x.role === "read"
        ? "Оставлен только просмотр"
        : "Разрешена запись";
    case "remove":
      return "Доступ отозван";
    case "pay":
      return (
        "Отмечена оплата · " +
        money(x.value) +
        (x.paidOn ? " за " + localDay(x.paidOn) : "")
      );
    case "correct":
      return (
        "Исправлена оплата · " +
        money(x.previous) +
        " → " +
        money(x.value) +
        "\n" +
        x.reason
      );
    case "terms":
      return (
        "Условия изменены\nБыло " +
        termsText(x.previous) +
        "\nСтало " +
        termsText(x) +
        "\n" +
        x.reason
      );
    case "promise":
      return x.date
        ? "Обещанная оплата · " + localDay(x.date)
        : "Обещание снято";
    case "note":
      return "Заметка · " + x.text;
  }
}
export function Workbook({
  demo,
  page,
  form,
  person,
  owner,
  write,
  today,
  go,
  button,
  input,
  perform,
  issue,
  finish,
  log,
}) {
  const { p, entry } = form;
  const base = { plan: p?.id, version: p?.version, request: form.request };
  const header = person && (
    <View style={{ gap: 5 }}>
      <Strong>{person.name}</Strong>
      <Caption>
        {displayPhone(person.phone)}
        {p ? " · № " + p.id : ""}
      </Caption>
    </View>
  );
  if (page === "actions")
    return (
      <>
        {header}
        {write &&
          !!p.late &&
          button(
            p.promise ? "Изменить обещанную дату" : "Обещанная оплата",
            () =>
              go("promise", {
                p,
                request: requestId(),
                date: p.promise ? localDay(p.promise) : "",
              }),
          )}
        {button(
          "Заметки",
          () => go("notes", { p, request: requestId() }),
          "soft",
        )}
        {owner &&
          button(
            "Изменить рассрочку",
            () =>
              go("terms", {
                p,
                request: requestId(),
                total: String(p.total),
                deposit: String(p.deposit || 0),
                months: String(p.months),
                first: localDay(p.first),
              }),
            "soft",
          )}
        {issue}
        {!demo &&
          button(
            "Позвонить",
            () =>
              Linking.openURL("tel:+" + person.phone).catch(() => {
                throw Error("Не удалось открыть телефон.");
              }),
            "clear",
          )}
        {!demo &&
          button(
            "Открыть WhatsApp",
            () =>
              Linking.openURL("https://wa.me/" + person.phone).catch(() => {
                throw Error("Не удалось открыть WhatsApp.");
              }),
            "clear",
          )}
      </>
    );
  if (page === "notes")
    return (
      <>
        {header}
        {write && (
          <>
            {input("text", "Новая заметка", "Например, позвонить после обеда")}
            <Caption>Заметки видны только сотрудникам этого магазина.</Caption>
            {issue}
            {button("Сохранить заметку", async () => {
              const text = form.text?.trim();
              if (!text || text.length > 500)
                throw Error("Введите от 1 до 500 символов.");
              await perform("note", { text, request: form.request });
              go("notes", { p, request: requestId() });
            })}
          </>
        )}
        {!person.notes?.length ? (
          <Caption>Заметок пока нет</Caption>
        ) : (
          person.notes.map((n) => (
            <Card key={n.id}>
              <Strong>{n.text}</Strong>
              <Caption>
                {n.employee} · {when(n.created)}
              </Caption>
            </Card>
          ))
        )}
      </>
    );
  if (page === "promise")
    return (
      <>
        {header}
        <Card>
          <Caption>Просрочено с {localDay(p.next)}</Caption>
          <Strong>{money(p.late)}</Strong>
        </Card>
        {input(
          "date",
          "Когда клиент обещал внести деньги",
          "ДД.ММ.ГГГГ",
          "number-pad",
        )}
        <Caption>
          Дата появится в разделе «Просрочки» → «Обещания». Исходный график и
          срок просрочки сохранятся.
        </Caption>
        {issue}
        {button("Сохранить дату", async () => {
          const date = parseDay(form.date);
          if (!date || date < today)
            throw Error("Укажите сегодняшнюю или будущую дату.");
          await perform("promise", { ...base, date });
          finish(p.id, 0);
        })}
        {!!p.promise &&
          button(
            "Снять обещание",
            async () => {
              await perform("promise", { ...base, date: null });
              finish(p.id, 0);
            },
            "soft",
          )}
      </>
    );
  if (page === "correct" && owner)
    return (
      <>
        {header}
        <Card>
          <Caption>Запись от {when(entry.created)}</Caption>
          <Strong>{money(entry.value)}</Strong>
          <Caption>
            {entry.employee} · Остаток сейчас {money(p.remaining)}
          </Caption>
        </Card>
        {input("value", "Правильная сумма, ₽", "0", "number-pad")}
        <Caption>
          Укажите 0, если оплата отмечена ошибочно. Исходная запись останется в
          журнале.
        </Caption>
        {input("reason", "Причина исправления", "Что было указано неверно")}
        {issue}
        {button("Проверить исправление", () => {
          const raw = (form.value || "").replace(/\s/g, "");
          const value = Number(raw);
          if (
            !/^\d+$/.test(raw) ||
            value === entry.value ||
            value > p.remaining + entry.value
          )
            throw Error(
              "Укажите другую сумму от 0 до " +
                money(p.remaining + entry.value),
            );
          const reason = form.reason?.trim();
          if (!reason || reason.length > 250)
            throw Error("Укажите причину до 250 символов.");
          go("confirm", {
            ...form,
            previous: "correct",
            body: { ...base, payment: entry.id, value, reason },
            remaining: p.remaining + entry.value - value,
          });
        })}
      </>
    );
  if (page === "confirm" && owner)
    return (
      <>
        {header}
        <Card>
          <Caption>Было</Caption>
          <Strong>{entry ? money(entry.value) : termsText(p)}</Strong>
          <Caption>Стало</Caption>
          <Strong>
            {entry ? money(form.body.value) : termsText(form.body)}
          </Strong>
          <Caption>Новый остаток</Caption>
          <Strong>{money(form.remaining)}</Strong>
        </Card>
        <Caption>{form.body.reason}</Caption>
        {issue}
        {button("Подтвердить изменение", async () => {
          await perform(form.previous, form.body);
          finish(p.id, entry ? 2 : 1);
        })}
      </>
    );
  if (page === "activity" && owner)
    return (
      <>
        <Caption>
          {form.member?.name ||
            "Последние действия сотрудников в вашем магазине"}
        </Caption>
        {issue}
        {!form.items.length && <Caption>Записей пока нет</Caption>}
        {form.items.map((x) => (
          <Card key={x.id}>
            <Caption>
              {when(x.created)} · {x.employee}
            </Caption>
            <Strong>
              {x.name}
              {x.plan ? " · № " + x.plan : ""}
            </Strong>
            <Text style={s.description}>{activityText(x)}</Text>
          </Card>
        ))}
        {!!form.next && button("Показать ещё", () => log(form.next), "soft")}
      </>
    );
  return null;
}
const s = StyleSheet.create({
  card: {
    padding: 16,
    gap: 8,
    borderRadius: radius.card,
    backgroundColor: c.secondary,
  },
  strong: { fontWeight: "600", fontSize: type.body, color: c.ink },
  caption: { fontSize: type.label, color: c.dim },
  description: { fontSize: type.body, color: c.ink },
});
