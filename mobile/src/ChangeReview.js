import React, { useState } from "react";
import { Sheet, Small, T, Button, Link, Pair, rust } from "./ui";
import { Trail } from "./Timeline";
import { date, money, summary } from "./store.mjs";

// The form stays mounted under the sheet, including its memo, photo and method.
export function ChangeReview({
  deal,
  prior,
  amount,
  price = false,
  edit = false,
  resume,
  exit,
  close,
  initialHistory = false,
}) {
  const [history, show] = useState(initialHistory);
  const s = summary(deal);
  const blocked = deal.returned || deal.refundRequest;
  const paid = !blocked && !s.rest && !edit;
  const title = blocked
    ? "Договор изменился"
    : paid
      ? "Рассрочка погашена"
      : price && s.paid > prior
        ? "Получен платёж"
        : "Остаток изменился";
  const receipts = deal.events
    .filter((e) => e.value > 0)
    .sort((a, b) => (b.loggedAt || 0) - (a.loggedAt || 0));
  const rows = receipts
    .slice(0, history ? 5 : 1)
    .map((e) => [
      date(e.date),
      [e.actor, e.method || "Наличные"].filter(Boolean).join(" · "),
      money(e.value),
    ]);
  const over = amount - s.rest;
  return (
    <Sheet
      show
      title={history ? "Последние платежи" : title}
      close={() => (history ? show(false) : paid || blocked ? exit() : close())}
    >
      <T b>{deal.client}</T>
      <Small>
        {deal.name} · № {deal.id}
      </Small>
      {!history && (
        <>
          <Small>Осталось получить</Small>
          <T size={34} b>
            {money(s.rest)}
          </T>
          {price ? (
            <>
              <Pair label="Получено ранее" value={money(prior)} />
              <Pair label="Получено сейчас" value={money(s.paid)} />
            </>
          ) : (
            <>
              <Pair label="Было" value={money(prior)} />
              <Pair label="Введено" value={money(amount)} />
              {!edit && over > 0 && !paid && !blocked && (
                <Pair label="Сверх остатка" color={rust} value={money(over)} />
              )}
            </>
          )}
          <T>
            {blocked
              ? "Проверьте статус рассрочки. Изменения не сохранены."
              : price
                ? "Цена не изменена."
                : edit
                  ? "Исправление не сохранено."
                  : paid
                    ? "Второй платёж не записан."
                    : "Платёж не записан. Сверьте сумму с клиентом."}
          </T>
        </>
      )}
      {rows.length ? (
        <Trail rows={rows} />
      ) : (
        <Small>Подтверждённых платежей нет.</Small>
      )}
      {history && <Pair label="Остаток" value={money(s.rest)} />}
      {!paid && !blocked && (
        <Button onPress={resume}>
          {price ? "Пересчитать цену" : "Вернуться к вводу"}
        </Button>
      )}
      {!history && <Link onPress={() => show(true)}>Последние платежи</Link>}
      <Link onPress={exit}>
        {paid || blocked ? "К рассрочке" : "Выйти без изменений"}
      </Link>
    </Sheet>
  );
}
