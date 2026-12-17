// Deterministic simulator fixtures, mounted only by the screenshot workflow.
import React from "react";
import { useStore } from "./ui";
import { ChangeReview } from "./ChangeReview";
import { Settlement, Settled } from "./Lifecycle";
import { settle } from "./lifecycle.mjs";
import { Payment } from "./Payments";
import { day } from "./store.mjs";
export const conflictScreens = Object.fromEntries(
  Array.from({ length: 8 }, (_, i) => [
    "conflict" + (i + 1),
    ["ConflictPreview", { id: 124, step: i + 1, initialAmount: 15000 }],
  ]),
);
export function conflictData(db, name) {
  const step = conflictScreens[name][1].step;
  const price = step >= 4 && step <= 7;
  const deal = db.deals.find((d) => d.id === 124);
  Object.assign(deal, {
    name: "iPhone 16",
    start: "2026-06-10",
    total: price ? 100000 : 50000,
    deposit: price ? 90000 : 0,
    dates: undefined,
    parts: price ? [10000] : Array(5).fill(10000),
    events: [
      {
        actor: "Диана",
        method: "Карта",
        key: "recent",
        value: price ? 2000 : step === 8 ? 30000 : 20000,
        date: day,
      },
      ...(price
        ? []
        : ["2026-11-10", "2026-10-10"].map((date) => ({
            actor: "Алина",
            method: "Наличные",
            value: 10000,
            key: date,
            date,
          }))),
    ],
  });
  return step === 7
    ? settle(db, {
        id: 124,
        value: 92000,
        confirmed: true,
        reason: "Согласовано с клиентом",
      })
    : db;
}
export function ConflictPreview(props) {
  const deal = useStore().db.deals.find((d) => d.id === 124),
    step = props.route.params.step;
  if (step === 7) return <Settled {...props} />;
  if (step === 5 || step === 6)
    return (
      <Settlement
        {...props}
        previewReason="Согласовано с клиентом"
        previewCheck={step === 6}
      />
    );
  const leave = () => props.navigation.goBack();
  return (
    <>
      {step === 4 ? <Settlement {...props} /> : <Payment {...props} />}
      {step !== 3 && (
        <ChangeReview
          deal={deal}
          prior={step === 4 ? 90000 : 30000}
          price={step === 4}
          amount={15000}
          initialHistory={step === 2}
          exit={leave}
          close={leave}
          resume={leave}
        />
      )}
    </>
  );
}
