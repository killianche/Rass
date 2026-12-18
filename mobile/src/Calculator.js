import { rubles } from "./rubles.mjs";
import { useFormKeyboard } from "./FormKeyboard";
import { usePricing } from "./Pricing";
import React, { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Check, ChevronDown, ChevronRight, Plus } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Tap,
  Field,
  border,
  Bar,
  Heading,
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
  white,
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
import { ProductRow } from "./Catalog";
import { defaultPlan, salePlans } from "./shops.mjs";
import { AnchoredMenu } from "./AnchoredMenu";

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
  const button = React.useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [opening, setOpening] = useState(false);
  const { width, height } = useWindowDimensions();
  const current = options.find((option) => option.id === value);
  const [confirm, setConfirm] = useState(false);
  function dismiss() {
    setAnchor(null);
    setConfirm(false);
  }
  function open() {
    finish();
    setOpening(true);
  }
  // Measure after dismissing the keyboard restores the page header.
  React.useLayoutEffect(() => {
    if (!opening) return;
    setOpening(false);
    const target = button.current;
    if (!target?.measureInWindow) return setAnchor({});
    target.measureInWindow((x, y, w, h) => {
      if (target === button.current)
        setAnchor({ width, height, frame: w && h ? { x, y, w, h } : null });
    });
  }, [opening, width, height]);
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

function EstimateInput({
  label,
  caption = label,
  unit,
  editing,
  stacked,
  value,
  accessibilityHint,
  ...props
}) {
  const { fontScale } = useWindowDimensions();
  // Group plain ruble amounts for display only. Preserve pasted and invalid text.
  const display =
    !editing && unit === "₽" && /^\d{4,10}$/.test(value)
      ? String(value).replace(/\B(?=(\d{3})+$)/g, " ")
      : value;
  return (
    <View style={{ flexBasis: stacked ? "auto" : 0, flexGrow: 1, gap: 7 }}>
      <Small size={14}>{caption}</Small>
      <View style={{ justifyContent: "center" }}>
        <Field
          selectTextOnFocus
          maxLength={unit === "₽" ? undefined : 150}
          {...props}
          label={label}
          value={display}
          accessibilityHint={accessibilityHint}
          style={{
            minHeight: 49,
            borderRadius: 9,
            fontSize: 18,
            paddingLeft: 14,
            paddingRight: unit ? 20 + 18 * fontScale : 14,
            fontVariant: ["tabular-nums"],
          }}
        />
        {unit && (
          <Small
            accessible={false}
            importantForAccessibility="no"
            pointerEvents="none"
            size={16}
            style={{ position: "absolute", right: 14 }}
          >
            {unit}
          </Small>
        )}
      </View>
      {!!accessibilityHint && (
        <Small
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          color={rust}
        >
          {accessibilityHint}
        </Small>
      )}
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
    [id, choose] = useState(null),
    [price, setPrice] = useState(60000),
    [prior, compare] = useState(null),
    [deposit, setA] = useState(null),
    [plan, setPlan] = useState(primary.id),
    [custom, setCustom] = useState(null);
  const form = useFormKeyboard(4);
  const typing = form.active !== null;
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
    [input, set] = useState(""),
    [v, variant] = useState(0);
  const item = db.items.find((x) => x.id === id && !x.archivedAt),
    actualV = item?.variants[v] ? v : 0;
  const cost = item ? item.variants[actualV][1] : price;
  const amount = (x) => (/^\d+$/.test(String(x)) ? Number(x) : NaN);
  const p = rubles(cost),
    advance =
      deposit ?? (p <= 1e9 ? Math.round((p * selected.deposit) / 100) : "");
  const months = custom?.months ?? selected.months,
    percent = custom?.pct ?? selected.pct;
  const a = rubles(advance),
    term = amount(months),
    pct = /^\d+([.,]\d{1,2})?$/.test(percent)
      ? Number(String(percent).replace(",", "."))
      : NaN;
  const q = result(
    p,
    a,
    term,
    pricing.manual ? 0 : pct,
    pricing.mode,
    pricing.fixed,
  );
  const paymentCount = counted(term, "платёж", "платежа", "платежей");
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
            <Pair label="Первый взнос" value={money(resetDeposit)} />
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
    show(m);
    if (m === "catalog") {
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
  // Reserve space for the currency suffix even when the value is grouped.
  const amountStacked =
    compact || Math.max(String(cost).length, String(advance).length) > 6;
  const termStacked = compact || pricing.manual;
  const row = (stacked) => ({
    flexDirection: stacked ? "column" : "row",
    gap: stacked ? 18 : 12,
  });
  const search = input.trim().toLowerCase();
  const matchVariant = (x) =>
    Math.max(
      0,
      x.variants.findIndex(([label]) => label.toLowerCase().includes(search)),
    );
  const options = db.items.filter(
    (x) =>
      !x.archivedAt &&
      (!kind || kind === (x.service ? 2 : 1)) &&
      [x.name, ...x.variants.map(([title]) => title)].some((text) =>
        text.toLowerCase().includes(search),
      ),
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
      <Heading size={compact ? 28 : width <= 375 ? 31 : 34}>
        Калькулятор
      </Heading>
      <View
        style={{
          borderColor: border,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderBottomWidth: StyleSheet.hairlineWidth,
          marginBottom: 24,
        }}
      >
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
      {item && (
        <Link onPress={() => open("catalog")}>{item.name} · Сменить товар</Link>
      )}
      {item && item.variants.length > 1 && (
        <Link onPress={() => open("variant")}>
          {item.variants[actualV][0]} ⌄
        </Link>
      )}
      <View style={{ gap: 18 }}>
        <View style={row(amountStacked)}>
          <EstimateInput
            stacked={amountStacked}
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
              choose(null);
            }}
          />
          <EstimateInput
            stacked={amountStacked}
            editing={form.active === 1}
            caption="Первый взнос"
            unit="₽"
            numeric
            label="Первый взнос, ₽"
            {...form.input(1)}
            accessibilityHint={hint("deposit")}
            testID="estimate-deposit"
            value={advance}
            set={setA}
          />
        </View>
        <View style={row(termStacked)}>
          <EstimateInput
            stacked={termStacked}
            numeric
            label="Платежей"
            {...form.input(2)}
            accessibilityHint={hint("months")}
            testID="estimate-months"
            autoFocus={
              process.env.EXPO_PUBLIC_SCREENSHOTS === "1" &&
              !!route?.params?.captureEntry
            }
            value={months}
            set={(v) => setCustom({ months: v, pct: percent })}
          />
          {pricing.manual ? (
            <EstimateInput
              {...pricing.fixedInput}
              {...form.input(3)}
              editing={form.active === 3}
              label="Итоговая цена с первым взносом"
              numeric
              unit="₽"
              stacked={termStacked}
              accessibilityHint={hint("fixed")}
            />
          ) : (
            <EstimateInput
              stacked={termStacked}
              unit="%"
              caption="Наценка за срок"
              keyboardType="decimal-pad"
              label="Наценка за срок, %"
              {...form.input(3)}
              accessibilityHint={hint("percent")}
              testID="estimate-percent"
              value={percent}
              set={(v) => setCustom({ months, pct: v })}
            />
          )}
        </View>
      </View>
      {item && <Small>Изменение цены вернёт ручной расчёт.</Small>}
      {q.error && !q.field && <T color={rust}>{q.error}</T>}
      <View
        style={{
          paddingVertical: 16,
          paddingHorizontal: width <= 375 ? 15 : 18,
          gap: 8,
          borderRadius: 15,
          backgroundColor: ink,
          marginTop: 23,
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
            <Small color={white}>Платёж в месяц</Small>
            <Row style={{ gap: 3 }}>
              <Small b color={white}>
                {q.error ? "Проверьте поля" : paymentCount}
              </Small>
              {!q.error && (
                <ChevronRight accessible={false} size={17} color={white} />
              )}
            </Row>
          </Row>
          <T
            color={white}
            b
            size={width <= 348 ? 33 : 38}
            style={{ letterSpacing: -1.5 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {q.error ? "—" : money(q.parts[0])}
          </T>
        </Tap>
        {!typing &&
          !q.error &&
          [
            ...(q.parts.at(-1) !== q.parts[0]
              ? [["Последний платёж", q.parts.at(-1)]]
              : []),
            [
              pricing.manual
                ? q.extra < 0
                  ? "Ниже цены товара на"
                  : "Разница с ценой товара"
                : "Наценка",
              Math.abs(q.extra),
            ],
            ["После первого взноса", q.total - a],
            ["Итого к оплате", q.total, true],
          ].map(([label, value, total]) => (
            <Row
              adapt={compact || value > 999999}
              key={label}
              style={
                total && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: "#ffffff2e",
                  paddingTop: 12,
                  marginTop: 4,
                }
              }
            >
              <Small color={white}>{label}</Small>
              <T b color={white} size={total ? 18 : 16}>
                {money(value)}
              </T>
            </Row>
          ))}
      </View>
      {!!(item && prior && prior !== cost) && (
        <>
          <Pair
            label="Цена изменилась"
            value={money(prior) + " → " + money(cost)}
          />
          <Link onPress={() => compare(null)}>Подтвердить цену каталога</Link>
        </>
      )}
      <Button
        disabled={!!q.error || !!(item && prior && prior !== cost)}
        style={{
          marginTop: 16,
          minHeight: 57,
          borderRadius: 12,
          backgroundColor: item ? ink : rust,
        }}
        onPress={() =>
          item
            ? navigation.push("Clients", {
                pick: true,
                product: {
                  item: item.id,
                  expectedPrice: p,
                  qty: 1,
                  variant: actualV,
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
        {item ? "Оформить по расчёту" : "Выбрать товар или услугу"}
      </Button>
      <Options
        title="Вариант"
        show={modal === "variant"}
        close={close}
        labels={item?.variants.map(([l, v]) => l + " · " + money(v))}
        index={actualV}
        choose={(n) => {
          if (item.variants[n][1] !== p) {
            compare(p);
            pricing.clear();
          }
          variant(n);
        }}
      />
      <Sheet show={modal === "catalog"} close={close} title="Выбрать товар">
        <SearchBox text={input} set={set} placeholder="Название или вариант" />
        <Tabs labels={["Все", "Товары", "Услуги"]} index={kind} set={filter} />
        {options.map((x) => (
          <ProductRow
            key={x.id}
            picker
            variant={matchVariant(x)}
            item={x}
            choose={() => {
              if (x.variants[matchVariant(x)][1] !== p) {
                compare(p);
                pricing.clear();
              }
              choose(x.id);
              variant(matchVariant(x));
              close();
            }}
          />
        ))}
        {!options.length && <Small>Ничего не найдено</Small>}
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
        <Small>
          Взнос по шаблону пересчитается от цены товара. Введённая вручную сумма
          сохранится.
        </Small>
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
