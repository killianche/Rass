import { AddProducts, Basket, selectionParams } from "./Basket";
import { basketProblem, basketTotal, saleLine } from "./store.mjs";
import { rubles } from "./rubles.mjs";
import { useFormKeyboard } from "./FormKeyboard";
import { usePricing } from "./Pricing";
import React, { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Minus,
  Plus,
} from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Surface,
  Tap,
  Field,
  border,
  Bar,
  soft,
  Page,
  Button,
  Link,
  Hr,
  SearchBox,
  Sheet,
  Options,
  Pair,
  useStore,
  counted,
  rust,
  ink,
  Tabs,
} from "./ui";
import {
  availablePricing,
  pricingLabels,
  weekday,
  day,
  date,
  money,
  quote,
  dayAfterMonths,
} from "./store.mjs";
import {
  availabilityIssue,
  available,
  findVariant,
  negotiable,
  stamp,
  variantRow,
} from "./market.mjs";
import { ProductRow, Configuration } from "./Catalog";
import { defaultPlan, salePlans } from "./shops.mjs";
import { CalculatorProduct, DealPriceSheet } from "./CalculatorPrice";
import { AnchoredMenu, useMenuAnchor } from "./AnchoredMenu";

function result(...args) {
  try {
    return quote(...args);
  } catch (e) {
    return { error: e.message, field: e.field };
  }
}

function EstimateChoice({
  label,
  options,
  value,
  choose,
  finish,
  note,
  renderReset,
}) {
  const { button, anchor, open, dismiss: hide } = useMenuAnchor(finish);
  const current = options.find((option) => option.id === value);
  const [confirm, setConfirm] = useState(false);
  function dismiss() {
    hide();
    setConfirm(false);
  }
  return (
    <>
      <Tap
        ref={button}
        label={label}
        accessibilityValue={{ text: current?.name ?? "Выберите" }}
        accessibilityState={{ expanded: !!anchor }}
        onPress={open}
        style={{
          minHeight: 50,
          alignSelf: "stretch",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          columnGap: 10,
          rowGap: 4,
          paddingVertical: 6,
        }}
      >
        <T size={16} style={{ flexShrink: 0, maxWidth: "100%" }}>
          {label}
        </T>
        <Row style={{ gap: 6, marginLeft: "auto", maxWidth: "100%" }}>
          <T b size={16} color={rust} style={{ textAlign: "right" }}>
            {current?.shortName ?? current?.name ?? "Выберите"}
          </T>
          <ChevronDown accessible={false} size={17} color={rust} />
        </Row>
      </Tap>
      {anchor && (
        <AnchoredMenu
          anchor={anchor}
          maxWidth={confirm ? 344 : 278}
          dismiss={dismiss}
          dismissLabel="Закрыть список"
        >
          {confirm && renderReset ? (
            renderReset(dismiss)
          ) : (
            <>
              {options.map((option) => {
                const active = option.id === value;
                return (
                  <Tap
                    key={option.id ?? "individual"}
                    label={option.name}
                    accessibilityState={{ selected: active }}
                    style={{ paddingHorizontal: 12, paddingVertical: 10 }}
                    onPress={() => {
                      dismiss();
                      if (!active) choose(option.id);
                    }}
                  >
                    <Row>
                      <T b={active} color={active ? rust : ink}>
                        {option.name}
                      </T>
                      {active && (
                        <Check accessible={false} size={19} color={rust} />
                      )}
                    </Row>
                  </Tap>
                );
              })}
              {!!note && <Small style={{ padding: 12 }}>{note}</Small>}
              {renderReset && (
                <>
                  <Hr />
                  <Link onPress={() => setConfirm(true)}>Начать заново</Link>
                </>
              )}
            </>
          )}
        </AnchoredMenu>
      )}
    </>
  );
}

function Step({ label, disabled, onPress, increase }) {
  const Icon = increase ? Plus : Minus;
  return (
    <Tap
      label={label}
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={{ width: 48, alignItems: "center" }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: soft,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Icon color={ink} size={16} accessible={false} />
      </View>
    </Tap>
  );
}

function EstimateInput({
  label,
  caption = label,
  unit,
  editing,
  value,
  set,
  accessibilityHint,
  step,
  ...props
}) {
  const { width, fontScale } = useWindowDimensions();
  const display =
    !editing && unit === "₽" && /^\d{4,10}$/.test(value)
      ? String(value).replace(/\B(?=(\d{3})+$)/g, " ")
      : value;
  const stacked =
    width / fontScale < (step ? 350 : 315) ||
    caption.length > 24 ||
    String(display).length > 8;
  const stepName = unit === "%" ? "наценку" : "число платежей";
  // Keep both pairs of step buttons aligned as the percentage gains digits.
  const suffixWidth = Math.max(18, 44 - String(display).length * 5);
  function adjust(delta) {
    const next = Math.min(
      step.max,
      Math.max(step.min, Math.round((step.value + delta) * 100) / 100),
    );
    set(String(next).replace(".", ","));
  }
  return (
    <View>
      <Row
        style={{
          flexDirection: stacked ? "column" : "row",
          alignItems: stacked ? "stretch" : "center",
          gap: stacked ? 0 : 6,
          minHeight: 50,
          paddingTop: stacked ? 8 : 0,
        }}
      >
        <T size={16}>{caption}</T>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            marginRight: step ? -7 : 0,
            flexShrink: 1,
          }}
        >
          {step && (
            <Step
              label={"Уменьшить " + stepName}
              disabled={!(step.value > step.min)}
              onPress={() => adjust(-1)}
            />
          )}
          <Field
            selectTextOnFocus
            maxLength={unit === "₽" ? undefined : 150}
            {...props}
            label={label}
            value={display}
            set={set}
            accessibilityHint={accessibilityHint}
            style={{
              minHeight: 48,
              paddingHorizontal: 3,
              paddingVertical: 5,
              borderRadius: 8,
              backgroundColor: "transparent",
              fontFamily: "Bold",
              fontSize: step ? 16 : 18,
              fontVariant: ["tabular-nums"],
              textAlign: step && !unit ? "center" : "right",
              width:
                (step
                  ? unit
                    ? 82 - suffixWidth
                    : 82
                  : Math.max(
                      128,
                      Math.min(190, String(display).length * 12 + 14),
                    )) * fontScale,
              flexShrink: 1,
            }}
          />
          {unit && (
            <Small
              accessible={false}
              importantForAccessibility="no"
              pointerEvents="none"
              style={step && { width: suffixWidth * fontScale }}
            >
              {unit}
            </Small>
          )}
          {step && (
            <Step
              increase
              label={"Увеличить " + stepName}
              disabled={!(step.value < step.max)}
              onPress={() => adjust(1)}
            />
          )}
        </View>
      </Row>
      {!!accessibilityHint && (
        <Small
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          color={rust}
          style={{ marginBottom: 8 }}
        >
          {accessibilityHint}
        </Small>
      )}
    </View>
  );
}

function PriceBreakdown({ quote }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 353 || quote.total > 999999;
  const segments = [
    ["Первый платёж", quote.deposit, ink],
    ["Остаток", quote.price - quote.deposit, rust],
    ["Наценка", quote.extra, "#dca874"],
  ];
  return (
    <View style={{ gap: 10, marginBottom: 4 }}>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {segments
          .filter(([, value]) => value > 0)
          .map(([name, value, color]) => (
            <View
              key={name}
              style={{
                backgroundColor: color,
                flex: value / quote.total,
                height: 8,
                borderRadius: 4,
              }}
            />
          ))}
      </View>
      <View
        style={{
          flexDirection: stacked ? "column" : "row",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        {segments.map(([name, value, color]) => (
          <View
            key={name}
            style={{
              flexDirection: stacked ? "row" : "column",
              justifyContent: "space-between",
              gap: 4,
              flexWrap: "wrap",
            }}
          >
            <Row style={{ gap: 5, justifyContent: "flex-start" }}>
              <View
                style={{
                  backgroundColor: color,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                }}
              />
              <Small size={13}>{name}</Small>
            </Row>
            <T b size={15}>
              {money(value)}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Calculator(props) {
  const { db } = useStore();
  const primary = defaultPlan(db);
  return (
    <Estimate {...props} key={JSON.stringify(primary)} primary={primary} />
  );
}
function Estimate({ navigation, route, primary }) {
  const { db } = useStore(),
    plans = salePlans(db),
    [selection, selectItem] = useState(null),
    [price, setPrice] = useState(null),
    [deposit, setA] = useState(null),
    [plan, setPlan] = useState(primary.id),
    [custom, setCustom] = useState(null);

  const selected = plans.find((t) => t.id === plan) ?? primary;
  const pricing = usePricing(db, primary.pricing);
  const methods = availablePricing(db);
  const individual =
    custom != null ||
    deposit != null ||
    !plans.length ||
    pricing.mode !== (selected.pricing ?? "balance");
  function choosePlan(id) {
    if (id === null) {
      setCustom({ months, pct: percent });
      return;
    }
    const nextPlan = plans.find((t) => t.id === id) ?? primary;
    pricing.select(nextPlan.pricing);
    setPlan(nextPlan.id);
    setCustom(null);
    setA(null);
  }
  const [modal, show] = useState(""),
    [input, set] = useState("");
  const lines = selection?.lines;
  const [choosing, choose] = useState(null);
  const [agreed, agree] = useState("");
  const chooserForm = useFormKeyboard(1);
  const target =
    choosing &&
    db.items.find(
      (i) =>
        i.id === choosing.id &&
        !i.archivedAt &&
        i.visibility !== "disabled" &&
        i.revision === choosing.revision,
    );
  const asking = negotiable(target);
  const validChoice =
    target &&
    available(target, choosing.variant) &&
    (!asking || (rubles(agreed) > 0 && rubles(agreed) <= 1e9));
  function configure(x, variant) {
    agree("");
    choose({ id: x.id, revision: x.revision, variant });
    show("catalog");
  }
  const actualV = selection?.variant ?? 0;
  const item = db.items.find(
    (x) => x.id === selection?.id && !x.archivedAt && x.variants[actualV],
  );
  const issue = lines
    ? basketProblem(db, lines)
    : selection &&
      (selection.variantId ||
        item?.market ||
        item?.visibility === "disabled") &&
      availabilityIssue(item, {
        ...selection,
        qty: 1,
        expectedPrice: selection.catalogPrice,
      });
  const [label, catalogPrice] = item?.variants[actualV] ?? [];
  const canPrice = !db.member || db.member.rights.includes("catalog");
  const stale =
    !!item &&
    (catalogPrice !== selection.catalogPrice ||
      label !== selection.label ||
      (!canPrice && selection.price != null));
  const changed = !!item && !stale && selection.price != null;
  const cost = lines
    ? basketTotal(lines)
    : item
      ? changed
        ? selection.price
        : catalogPrice
      : (price ?? 60000);
  const prior = stale
    ? (selection.price ?? selection.catalogPrice)
    : selection?.prior;
  const confirm = !!item && (stale || !!prior);
  const first = item || lines ? 0 : 1;
  const form = useFormKeyboard(first + 3);
  const typing = form.active !== null;
  const amount = (x) => (/^\d+$/.test(String(x)) ? Number(x) : NaN);
  const p = rubles(cost);
  const advanceFor = (value) =>
    deposit ??
    (value <= 1e9 ? Math.round((value * selected.deposit) / 100) : "");
  const advance = advanceFor(p);
  const months = custom?.months ?? selected.months,
    percent = custom?.pct ?? selected.pct;
  const a = rubles(advance),
    term = amount(months),
    pct = /^\d+([.,]\d{1,2})?$/.test(percent)
      ? Number(String(percent).replace(",", "."))
      : NaN;
  function preview(value) {
    return result(
      value,
      rubles(advanceFor(value)),
      term,
      pricing.manual ? 0 : pct,
      pricing.mode,
      pricing.fixed,
    );
  }
  const q = preview(p);
  const prices = {
    cost: p,
    catalogPrice,
    blocked: stale || !!issue || !canPrice,
    fixed: pricing.manual,
    minimum: pricing.manual || deposit == null ? 0 : rubles(deposit),
    apply: applyPrice,
  };
  const paymentCount = counted(term, "платёж", "платежа", "платежей");
  function pick(x, variant) {
    if (x.id === item?.id && variant === actualV && !stale && !issue) return;
    const [label, base] = x.variants[variant];
    if (base !== p) pricing.clear();
    selectItem({
      id: x.id,
      ...stamp(x, variant),
      variant,
      label,
      catalogPrice: base,
      prior: (item || price != null) && p !== base ? p : null,
    });
  }
  function applyPrice(value) {
    if (value !== p || stale) pricing.clear();
    selectItem({
      id: item.id,
      ...stamp(item, actualV),
      variant: actualV,
      label,
      catalogPrice,
      price: value === catalogPrice ? undefined : value,
    });
    close();
  }
  function clearSelection() {
    form.finish();
    pricing.clear();
    choose(null);
    agree("");
    selectItem(null);
    close();
  }
  function changeLines(next) {
    if (basketTotal(next) !== p) pricing.clear();
    const [l] = next;
    if (next.length === 1 && l.qty === 1 && l.expectedPrice > 0) {
      selectItem({
        id: l.item,
        ...(l.variantId
          ? { variantId: l.variantId, sku: l.sku, revision: l.revision }
          : {}),
        variant: l.variant,
        label: l.option,
        catalogPrice: l.expectedPrice,
        price: l.price === l.expectedPrice ? undefined : l.price,
      });
    } else selectItem({ lines: next });
  }
  function renderReset(close) {
    const resetDeposit = Math.round((p * primary.deposit) / 100);
    const standard = result(
      p,
      resetDeposit,
      primary.months,
      primary.pct,
      primary.pricing,
    );
    return (
      <View style={{ padding: 12, gap: 6 }}>
        <T b accessibilityRole="header">
          Сбросить условия?
        </T>
        <Small>
          Стоимость останется прежней. Шаблон «{primary.name}» заменит текущие
          условия.
        </Small>
        <Pair
          label="Сейчас"
          value={q.error ? "Проверьте поля" : money(q.total)}
        />
        {!standard.error ? (
          <>
            <Pair label="Первый платёж" value={money(resetDeposit)} />
            <Pair label="Платежей" value={String(primary.months)} />
            <Pair label="Итого по шаблону" value={money(standard.total)} b />
          </>
        ) : (
          <Small>
            {primary.pricing === "fixed"
              ? "Итоговую цену нужно будет ввести заново."
              : "Для нового расчёта проверьте стоимость и условия."}
          </Small>
        )}
        <Button
          style={{ marginVertical: 12 }}
          onPress={() => {
            choosePlan(primary.id);
            close();
          }}
        >
          Применить шаблон
        </Button>
        <Link onPress={close}>Оставить расчёт</Link>
      </View>
    );
  }
  function hint(field) {
    if (q.field !== field) return undefined;
    return typing && field === "months" && !(term >= 1 && term <= 120)
      ? "От 1 до 120"
      : q.error;
  }
  function open(m) {
    if (typing) form.finish();
    if (m === "variant" && item?.market?.fields.length)
      return configure(item, actualV);
    show(m);
    if (m === "catalog") {
      choose(null);
      filter(0);
      set("");
    }
  }
  // Simulator capture only. Drive the same modal state as the two user actions.
  React.useEffect(() => {
    if (
      process.env.EXPO_PUBLIC_SCREENSHOTS !== "1" ||
      !route?.params?.captureSheet
    )
      return;
    // The simulator can take minutes to boot. Wait for the recorder and
    // let it capture the fully opened sheet before requesting dismissal.
    const { File, Paths } = require("expo-file-system");
    const signal = (name) => new File(Paths.document, "preview-" + name);
    signal("ready").write("1");
    let opened = false;
    const poll = setInterval(() => {
      if (!opened && signal("open").exists) {
        opened = true;
        open("schedule");
        signal("shown").write("1");
      } else if (opened && signal("close").exists) {
        clearInterval(poll);
        show("");
        signal("closing").write("1");
      }
    }, 200);
    return () => clearInterval(poll);
  }, []);
  const close = () => show("");
  const [kind, filter] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 310;
  const search = input.trim().toLowerCase();
  const options = React.useMemo(
    () =>
      db.items
        .filter(
          (x) =>
            !x.archivedAt &&
            x.visibility !== "disabled" &&
            (!kind || kind === (x.service ? 2 : 1)),
        )
        .map((x) => ({
          x,
          v: !search && !x.market ? 0 : findVariant(x, search),
        }))
        .filter(({ v }) => v >= 0),
    [db.items, kind, search],
  );
  return (
    <Page form={form}>
      {!typing && (
        <Bar>
          <Small>
            {date(day)} · {weekday()}
          </Small>
        </Bar>
      )}
      <T
        b
        accessibilityRole="header"
        size={compact ? 28 : 32}
        style={{ marginTop: 9, marginBottom: 18, letterSpacing: -1.2 }}
      >
        Калькулятор
      </T>
      {item && !confirm && !issue && (
        <Row style={{ marginBottom: 10, flexWrap: "wrap" }}>
          <T b size={17} accessibilityRole="header">
            Товары и услуги
          </T>
          <AddProducts
            compactAdd
            finish={form.finish}
            lines={[saleLine(item, actualV, 1, p)]}
            onClear={clearSelection}
            onChange={changeLines}
          />
        </Row>
      )}
      {item && (
        <CalculatorProduct
          remove={clearSelection}
          {...prices}
          item={item}
          label={label}
          open={open}
          finish={form.finish}
        />
      )}
      {lines && (
        <Basket
          compactAdd
          lines={lines}
          finish={form.finish}
          onClear={clearSelection}
          onChange={changeLines}
        />
      )}
      {!!issue && (
        <T color={rust} accessibilityRole="alert">
          {issue}
        </T>
      )}
      {selection && !item && !lines && (
        <Link onPress={clearSelection}>Убрать из расчёта</Link>
      )}
      {!!issue && <Link onPress={() => open("catalog")}>Выбрать заново</Link>}
      <View>
        <EstimateChoice
          label="Условия"
          value={individual ? null : selected.id}
          options={[
            ...plans,
            { id: null, name: "Индивидуальные", shortName: "Вручную" },
          ]}
          choose={choosePlan}
          renderReset={
            individual || plan !== primary.id || pricing.manual
              ? renderReset
              : null
          }
          finish={form.finish}
        />
        <Hr />
        <EstimateChoice
          label="Способ расчёта"
          value={pricing.mode}
          options={methods.map((id) => ({ id, name: pricingLabels[id] }))}
          choose={pricing.switchMethod}
          finish={form.finish}
          note={
            methods.length === 1
              ? "Другие способы можно включить в «Ещё» → «Цена рассрочки»."
              : null
          }
        />
      </View>
      <Hr />
      {!item && !lines && (
        <>
          <EstimateInput
            editing={form.active === 0}
            caption="Стоимость"
            unit="₽"
            numeric
            label="Стоимость, ₽"
            {...form.input(0)}
            accessibilityHint={hint("price")}
            testID="estimate-price"
            value={cost}
            set={(v) => {
              pricing.clear();
              setPrice(v);
            }}
          />
          <Hr />
        </>
      )}
      <EstimateInput
        editing={form.active === first}
        caption="Первый платёж"
        unit="₽"
        numeric
        label="Первый платёж, ₽"
        {...form.input(first)}
        accessibilityHint={hint("deposit")}
        testID="estimate-deposit"
        value={advance}
        set={setA}
      />
      <Hr />
      <EstimateInput
        step={{ min: 1, max: 120, value: term }}
        numeric
        label="Платежей"
        {...form.input(first + 1)}
        accessibilityHint={hint("months")}
        testID="estimate-months"
        autoFocus={
          process.env.EXPO_PUBLIC_SCREENSHOTS === "1" &&
          !!route?.params?.captureEntry
        }
        value={months}
        set={(v) => setCustom({ months: v, pct: percent })}
      />
      <Hr />
      {pricing.manual ? (
        <EstimateInput
          {...pricing.fixedInput}
          {...form.input(first + 2)}
          editing={form.active === first + 2}
          label="Итоговая цена с первым платежом"
          numeric
          unit="₽"
          accessibilityHint={hint("fixed")}
        />
      ) : (
        <EstimateInput
          step={{ min: 0, max: 100, value: pct }}
          unit="%"
          caption="Наценка за срок"
          keyboardType="decimal-pad"
          label="Наценка за срок, %"
          {...form.input(first + 2)}
          accessibilityHint={hint("percent")}
          testID="estimate-percent"
          value={percent}
          set={(v) => setCustom({ months, pct: v })}
        />
      )}
      {q.error && !q.field && <T color={rust}>{q.error}</T>}
      <Surface
        interactive={false}
        style={{
          paddingVertical: 16,
          paddingHorizontal: width <= 375 ? 15 : 18,
          gap: 8,
          borderRadius: 20,
          flexShrink: 0,
          marginTop: 12,
        }}
      >
        <Tap
          label={q.error ? "Проверьте поля" : "Показать даты платежей"}
          accessibilityValue={
            q.error
              ? undefined
              : { text: paymentCount + ", платёж в месяц " + money(q.parts[0]) }
          }
          onPress={() => open("schedule")}
          disabled={!!q.error}
          style={{ gap: 5, marginBottom: typing ? 0 : 8 }}
        >
          <Row adapt={compact}>
            <Small color={ink}>Платёж в месяц</Small>
            <Row style={{ gap: 3 }}>
              <Small b color={rust}>
                {q.error ? "Проверьте поля" : paymentCount}
              </Small>
              {!q.error && (
                <ChevronRight accessible={false} size={17} color={rust} />
              )}
            </Row>
          </Row>
          <T
            color={ink}
            b
            size={34}
            style={{ letterSpacing: -1.5 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {q.error ? "—" : money(q.parts[0])}
          </T>
        </Tap>
        {!typing && !q.error && !pricing.manual && <PriceBreakdown quote={q} />}
        {!typing &&
          !q.error &&
          [
            ...(q.parts.at(-1) !== q.parts[0]
              ? [["Последний платёж", q.parts.at(-1)]]
              : []),
            ...(pricing.manual
              ? [
                  [
                    q.extra < 0
                      ? "Ниже цены товара на"
                      : "Разница с ценой товара",
                    Math.abs(q.extra),
                  ],
                ]
              : []),
            ["После первого платежа", q.total - a],
            ["Итого к оплате", q.total, true],
          ].map(([label, value, total]) => (
            <Row
              adapt={compact || value > 999999}
              key={label}
              style={
                total && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: border,
                  paddingTop: 12,
                  marginTop: 4,
                }
              }
            >
              <Small color={ink}>{label}</Small>
              <T b color={ink} size={total ? 18 : 16}>
                {money(value)}
              </T>
            </Row>
          ))}
      </Surface>
      {confirm && !issue && (
        <>
          <Pair
            label="Цена изменилась"
            value={money(prior) + " → " + money(cost)}
          />
          <Link onPress={() => applyPrice(catalogPrice)}>
            Подтвердить цену каталога
          </Link>
        </>
      )}
      <Button
        disabled={!!q.error || confirm || !!issue}
        style={{
          marginTop: 16,
          minHeight: 57,
          borderRadius: 12,
          backgroundColor: rust,
        }}
        onPress={() =>
          item || lines
            ? navigation.push("Clients", {
                pick: true,
                product: {
                  ...selectionParams(lines ?? [saleLine(item, actualV, 1, p)]),
                  ...(deposit == null ? { depositRate: selected.deposit } : {}),
                  deposit: a,
                  months: term,
                  pct: pricing.manual ? 0 : pct,
                  ...pricing.params,
                  plan,
                  custom: individual,
                },
              })
            : open("catalog")
        }
      >
        {item || lines ? "Оформить по расчёту" : "Выбрать товар или услугу"}
      </Button>
      {item && (
        <DealPriceSheet
          show={modal === "price"}
          close={close}
          {...prices}
          item={item}
          label={label}
          preview={preview}
        />
      )}
      <Options
        title="Вариант"
        show={modal === "variant"}
        close={close}
        labels={
          item && [
            ...item.variants.map(([l, v]) => l + " · " + money(v)),
            item.service ? "Сменить услугу" : "Сменить товар",
          ]
        }
        index={actualV}
        choose={(n) =>
          n === item.variants.length ? open("catalog") : pick(item, n)
        }
      />
      <Sheet
        show={modal === "catalog"}
        showsVerticalScrollIndicator={false}
        close={close}
        form={asking ? chooserForm : undefined}
        title={
          choosing ? (target?.name ?? "Проверить позицию") : "Выбрать товар"
        }
      >
        {choosing ? (
          <>
            {target ? (
              <>
                {asking ? (
                  <>
                    <Small>Стоимость услуги, ₽</Small>
                    <Field
                      {...chooserForm.input(0)}
                      numeric
                      label="Стоимость услуги, ₽"
                      value={agreed}
                      set={agree}
                      placeholder="Введите сумму"
                    />
                  </>
                ) : (
                  <>
                    {target.market.fields.length > 0 && (
                      <Configuration
                        item={target}
                        index={choosing.variant}
                        select={(variant) => choose({ ...choosing, variant })}
                      />
                    )}
                    {variantRow(target, choosing.variant)?.enabled ? (
                      <>
                        <ProductRow
                          item={target}
                          variant={choosing.variant}
                          picker
                        />
                        <Small>
                          Артикул · {variantRow(target, choosing.variant).sku}
                        </Small>
                      </>
                    ) : (
                      <Small color={rust}>Нет такого варианта</Small>
                    )}
                  </>
                )}
                <Button
                  disabled={!validChoice}
                  style={{ marginVertical: 14, backgroundColor: rust }}
                  onPress={() => {
                    chooserForm.finish();
                    if (asking)
                      changeLines([
                        saleLine(target, choosing.variant, 1, rubles(agreed)),
                      ]);
                    else pick(target, choosing.variant);
                    close();
                  }}
                >
                  {asking ? "Выбрать услугу" : "Выбрать вариант"}
                </Button>
              </>
            ) : (
              <Small>Каталог изменился. Выберите позицию заново.</Small>
            )}
            <Link
              onPress={() => {
                chooserForm.finish();
                choose(null);
              }}
            >
              К списку
            </Link>
          </>
        ) : (
          <>
            <SearchBox
              text={input}
              set={set}
              placeholder="Название или вариант"
            />
            <Tabs
              labels={["Все", "Товары", "Услуги"]}
              index={kind}
              set={filter}
            />
            {options.map(({ x, v }) => (
              <ProductRow
                key={x.id}
                picker
                variant={v}
                item={x}
                choose={() => {
                  if (
                    negotiable(x) ||
                    x.market?.fields.length ||
                    !available(x, v)
                  )
                    return configure(x, v);
                  pick(x, v);
                  close();
                }}
              />
            ))}
            {!options.length && <Small>Ничего не найдено</Small>}
            {canPrice && (
              <Link
                icon={Plus}
                style={{ alignSelf: "flex-start", marginVertical: 10 }}
                onPress={() => {
                  close();
                  navigation.push("Editor", { fromCalc: true });
                }}
              >
                Добавить товар
              </Link>
            )}
            <Small>
              Платёж по шаблону пересчитается от цены товара. Введённая вручную
              сумма сохранится.
            </Small>
          </>
        )}
      </Sheet>
      <Sheet show={modal === "schedule"} close={close} title="График платежей">
        {q.parts?.map((value, i) => (
          <Pair
            key={i}
            line
            label={date(dayAfterMonths(day, i + 1), true)}
            value={money(value)}
          />
        ))}
      </Sheet>
    </Page>
  );
}
