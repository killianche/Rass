import { rubles } from "./rubles.mjs";
import { Input } from "./Controls";
import React, { useState } from "react";
import { Switch, View } from "react-native";
import {
  Tabs,
  useStore,
  T,
  Small,
  Page,
  Bar,
  Link,
  Heading,
  Row,
  flex,
  good,
} from "./ui";
import { sale, Problem } from "./SaleUI";
import { availablePricing, pricingLabels } from "./store.mjs";
import { submitCommand } from "./commands.mjs";

export function PriceChoice({ methods, value, set }) {
  const labels = methods.map((k) => pricingLabels[k]);
  return (
    <View style={sale.gap}>
      <Small style={{ marginBottom: 8 }}>Способ расчёта</Small>
      {labels.length === 1 ? (
        <T b>{labels[0]}</T>
      ) : (
        <Tabs
          segmented
          labels={labels}
          index={methods.indexOf(value)}
          set={(i) => set(methods[i])}
        />
      )}
    </View>
  );
}
export function FixedPrice({ value, set, ...inputProps }) {
  return (
    <Input
      numeric
      {...inputProps}
      label="Итоговая цена с первым взносом"
      selectTextOnFocus
      value={value}
      maxLength={undefined}
      set={set}
    />
  );
}
export function usePricing(db, initial = "balance", firstValue) {
  const methods = availablePricing(db);
  const [choice, setChoice] = useState(initial ?? "balance");
  const [text, set] = useState(firstValue == null ? "" : String(firstValue));
  const mode = methods.includes(choice)
    ? choice
    : methods.length === 1
      ? methods[0]
      : null;
  const manual = mode === "fixed";
  const fixed = manual ? rubles(text) : undefined;
  const fixedInput = { value: text, set };
  function select(k, value) {
    setChoice(k ?? "balance");
    set(value == null ? "" : String(value));
  }
  return {
    mode,
    manual,
    fixed,
    select,
    // Switching methods in the same estimate keeps the fixed-price draft.
    switchMethod: setChoice,
    clear: () => set(""),
    params: { pricing: mode, ...(manual ? { fixed } : {}) },
    chooser: <PriceChoice methods={methods} value={mode} set={select} />,
    fixedInput,
    field: manual ? <FixedPrice {...fixedInput} /> : null,
  };
}
const descriptions = {
  base: ["От полной цены", "Процент от цены до вычета первого взноса"],
  balance: ["От остатка", "Процент от суммы после первого взноса"],
  fixed: ["Своя цена", "Итоговая цена в рублях, включая первый взнос"],
};
export function Pricing({ navigation }) {
  const { db, commit } = useStore();
  const [enabled, change] = useState(availablePricing(db));
  const [preview, choose] = useState(enabled[0]);
  const [error, show] = useState("");
  const active = enabled.includes(preview) ? preview : enabled[0];
  function save() {
    try {
      submitCommand(commit, "pricing", { enabled }, () => navigation.goBack());
    } catch (e) {
      show(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Настройки">
        <Link onPress={save}>Сохранить</Link>
      </Bar>
      <Heading>Цена рассрочки</Heading>
      <Small>{db.shop?.name}</Small>
      <T b style={sale.label}>
        Способы расчёта
      </T>
      <View style={sale.block}>
        {Object.entries(descriptions).map(([key, [title, detail]]) => {
          const on = enabled.includes(key);
          return (
            <Row key={key} style={sale.line}>
              <View style={flex}>
                <T b>{title}</T>
                <Small>{detail}</Small>
              </View>
              <Switch
                accessibilityLabel={title}
                accessibilityHint={detail}
                value={on}
                trackColor={{ true: good }}
                disabled={on && enabled.length === 1}
                onValueChange={(v) => {
                  const next = Object.keys(descriptions).filter((k) =>
                    k === key ? v : enabled.includes(k),
                  );
                  if (next.length) change(next);
                }}
              />
            </Row>
          );
        })}
      </View>
      <Small>
        Оставьте хотя бы один способ. Если он один, продавцу не придётся
        выбирать.
      </Small>
      <T b style={sale.label}>
        Что увидит продавец
      </T>
      <PriceChoice methods={enabled} value={active} set={choose} />
      <Small>
        Настройки действуют только для новых продаж. Условия оформленных
        рассрочек сохранятся.
      </Small>
      <Problem message={error} />
    </Page>
  );
}
