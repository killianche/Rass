import { availabilityIssue, negotiable } from "./market.mjs";
import { Basket, selectionParams } from "./Basket";
import { useFormKeyboard } from "./FormKeyboard";
import { rubles } from "./rubles.mjs";
import {
  priceAllowed,
  methods,
  quantityPrice,
  basketTotal,
  basketProblem,
  saleLine,
  catalogTotal,
  pricingLabels,
  canSetPrice,
} from "./store.mjs";
import { VerifyPassport, needsPassport } from "./Timeline";
import { usePricing } from "./Pricing";
import { keepDraft } from "./Drafts";
import { draftAvailable } from "./store.mjs";
import { submitCommand } from "./commands.mjs";
import React, { useState, useRef } from "react";
import { Alert, View } from "react-native";
import Slider from "@react-native-community/slider";
import {
  T,
  Small,
  Row,
  Pair,
  Heading,
  Page,
  Link,
  Field,
  Tap,
  Button,
  useStore,
  ink,
  white,
  counted,
  border,
  rust,
} from "./ui";
import { sale, Problem, Step, Choices, PickDate } from "./SaleUI";
import { defaultPlan, salePlans } from "./shops.mjs";
import { ProductRow } from "./Catalog";
import {
  day,
  date,
  money,
  quote,
  schedule,
  checkRows,
  key,
  dayAfterMonths,
} from "./store.mjs";

const periods = ["По месяцам", "По неделям", "Вручную"];
const tomorrow = () =>
  new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
const modes = ["Шаблоны", "Гибкая настройка"];
const monthlyStart = () => dayAfterMonths(day, 1);
const weeklyStart = () =>
  new Date(Date.parse(day) + 7 * 86400000).toISOString().slice(0, 10);

export function PlanChoices({ plans, selected, choose }) {
  return (
    <Row style={{ flexWrap: "wrap", gap: 8, marginVertical: 12 }}>
      {plans.map((t) => (
        <Tap
          key={t.id}
          accessibilityState={{ selected: t.id === selected }}
          onPress={() => choose(t.id)}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            borderWidth: 1,
            borderRadius: 24,
            paddingHorizontal: 13,
            paddingVertical: 7,
            borderColor: t.id === selected ? ink : border,
            backgroundColor: t.id === selected ? ink : "transparent",
          }}
        >
          <T center b size={15} color={t.id === selected ? white : ink}>
            {t.name}
          </T>
        </Tap>
      ))}
    </Row>
  );
}
function FlexibleTerms({
  form,
  draft,
  update,
  price,
  deposit,
  catalogPrice,
  multiple,
  manual,
}) {
  const { db } = useStore();
  const canPrice =
    !multiple && (canSetPrice(db) || lines[0].expectedPrice === 0);
  const { mode, first } = draft;
  return (
    <>
      {!multiple && (
        <>
          <Small style={sale.label}>Цена за всё, ₽</Small>
          <Field
            {...(canPrice ? form.input(0) : {})}
            editable={canPrice}
            label="Цена за всё"
            numeric
            selectTextOnFocus
            value={draft.price}
            set={(v) => update({ price: v })}
          />
          <Small style={{ marginTop: 6 }}>
            {catalogPrice
              ? "В каталоге · " + money(catalogPrice) + ". "
              : "Цена по договорённости. "}
            {canPrice
              ? "Цена изменится только для этой рассрочки."
              : "Цена установлена магазином."}
          </Small>
        </>
      )}
      <Small style={sale.label}>Полученный первый платёж, ₽</Small>
      <Field
        {...form.input(canPrice ? 1 : 0)}
        label="Первый платёж"
        numeric
        selectTextOnFocus
        value={draft.deposit}
        set={(v) => update({ deposit: v })}
      />
      {Number.isSafeInteger(price) && price > 1 && price <= 1e9 && (
        <Slider
          style={{ height: 48 }}
          accessibilityLabel="Размер первого платежа"
          minimumValue={0}
          maximumValue={price - 1}
          step={1}
          value={Number.isFinite(deposit) ? Math.min(price - 1, deposit) : 0}
          onValueChange={(value) =>
            update({ deposit: String(Math.round(value)) })
          }
          minimumTrackTintColor={rust}
          maximumTrackTintColor={border}
        />
      )}
      <Row adapt style={{ marginBottom: 16 }}>
        <View style={{ flexGrow: 1, flexShrink: 1 }}>
          <Small style={sale.label}>Срок, платежей</Small>
          <Field
            {...form.input(canPrice ? 2 : 1)}
            label="Срок, платежей"
            numeric
            selectTextOnFocus
            value={draft.term}
            set={(v) => update({ term: v })}
          />
        </View>
        {!manual && (
          <View style={{ flexGrow: 1, flexShrink: 1 }}>
            <Small style={sale.label}>Наценка, %</Small>
            <Field
              {...form.input(canPrice ? 3 : 2)}
              label="Наценка, %"
              keyboardType="decimal-pad"
              selectTextOnFocus
              value={draft.percent}
              set={(v) => update({ percent: v })}
            />
          </View>
        )}
      </Row>
      <Choices
        labels={periods}
        value={mode}
        set={(v) => {
          if (v !== mode)
            update({
              mode: v,
              first: v === periods[1] ? weeklyStart() : monthlyStart(),
            });
        }}
      />
      <Small style={sale.label}>Дата первого платежа по графику</Small>
      <PickDate
        value={first}
        min={tomorrow()}
        set={(v) => update({ first: v })}
        label="Дата первого платежа по графику"
      />
      {mode === periods[2] && (
        <Small style={sale.label}>
          На следующем шаге укажите даты и суммы каждого платежа.
        </Small>
      )}
    </>
  );
}

function priceRestricted(db, params, unitPrice) {
  return (
    db.member &&
    unitPrice !== 0 &&
    !db.member.rights.includes("catalog") &&
    params.price != null &&
    params.price !== quantityPrice(unitPrice, params.qty)
  );
}

export function Checkout(props) {
  const { db } = useStore(),
    a = props.route.params;
  const item = db.items.find((i) => i.id === a.item && !i.archivedAt);
  const price = item?.variants[a.variant]?.[1];
  if (
    (a.lines
      ? basketProblem(db, a.lines) || basketTotal(a.lines) !== a.price
      : availabilityIssue(item, a) ||
        (!price && !(negotiable(item) && a.price > 0)) ||
        (a.expectedPrice != null && price !== a.expectedPrice) ||
        priceRestricted(db, a, price)) ||
    (a.pricing != null && !priceAllowed(db, a.pricing))
  ) {
    return (
      <Page>
        <Heading>Проверьте условия</Heading>
        {!!price && !!a.expectedPrice && price !== a.expectedPrice ? (
          <Pair
            label="Цена за единицу"
            value={money(a.expectedPrice) + " → " + money(price)}
          />
        ) : null}
        <Small>
          {(a.lines
            ? basketProblem(db, a.lines)
            : availabilityIssue(item, a)) ||
            "Данные изменились. Вернитесь к выбору и подтвердите расчёт заново."}
        </Small>
        <Button onPress={() => props.navigation.goBack()}>Назад</Button>
      </Page>
    );
  }
  return <CheckoutTerms {...props} />;
}
function CheckoutTerms({ navigation, route }) {
  const { commit } = useStore(),
    draftId = useRef(null);
  const [problem, showProblem] = useState("");
  const { db } = useStore(),
    a = route.params,
    x = db.items.find((i) => i.id === a.item);
  const [lines, setLines] = useState(
    () => a.lines ?? [saleLine(x, a.variant, a.qty, a.price)],
  );
  const multiple = lines.length > 1;
  const catalogPrice = lines.reduce((sum, l) => sum + catalogTotal(l), 0);
  const issue = basketProblem(db, lines);
  const buyer = db.clients.find((c) => c.id === a.clientId && !c.archivedAt);
  const plans = salePlans(db);
  const fromCalc = a.months != null;
  const salePrice = basketTotal(lines);
  const inherited = plans.find((x) => x.id === a.plan);
  const originalPrice =
    a.price ?? quantityPrice(x.variants[a.variant][1], a.qty);
  const custom =
    fromCalc &&
    ((!a.lines && a.price != null) ||
      a.custom ||
      !inherited ||
      a.pricing === "fixed" ||
      (a.pricing ?? "balance") !== (inherited.pricing ?? "balance") ||
      inherited.months !== a.months ||
      a.pct !== inherited.pct ||
      a.deposit !== Math.round((originalPrice * inherited.deposit) / 100));
  const options = custom
    ? [
        {
          id: "calc",
          name: "Из калькулятора",
          months: a.months,
          pct: a.pct,
          pricing: a.pricing,
        },
        ...plans,
      ]
    : plans;
  const [expanded, expand] = useState(false);
  const [mode, setMode] = useState(modes[0]);
  const flexible = mode === modes[1];
  const [selected, select] = useState(
    custom ? "calc" : (inherited?.id ?? defaultPlan(db).id),
  );
  const active = options.find((x) => x.id === selected) ?? defaultPlan(db);
  const pricing = usePricing(db, a.pricing ?? active.pricing, a.fixed);
  const canPrice =
    !multiple && (canSetPrice(db) || lines[0].expectedPrice === 0);
  const fieldCount = flexible ? (canPrice ? 4 : 3) : pricing.manual ? 1 : 0;
  const form = useFormKeyboard(fieldCount);
  const template = {
    price: String(salePrice),
    deposit: String(
      active.id === "calc"
        ? a.depositRate == null
          ? a.deposit
          : Math.round((salePrice * a.depositRate) / 100)
        : Math.round((salePrice * active.deposit) / 100),
    ),
    term: String(active.months),
    percent: String(active.pct),
    mode: periods[0],
    first: monthlyStart(),
  };
  // Keep manual edits while switching views. In template mode only the preset applies.
  const [edits, setEdits] = useState({});
  const draft = flexible ? { ...template, ...edits } : template;
  const update = (patch) => setEdits((prev) => ({ ...prev, ...patch }));
  function choose(n) {
    if (n === selected) return;
    form.finish();
    pricing.select(
      options.find((x) => x.id === n)?.pricing,
      n === "calc" && salePrice === originalPrice ? a.fixed : undefined,
    );
    select(n);
    setEdits(({ term, percent, ...rest }) => rest);
  }
  const displayPrice = rubles(draft.price);
  const current =
    multiple || displayPrice === lines[0].price
      ? lines
      : [{ ...lines[0], price: displayPrice, unitRate: undefined }];
  function changeLines(next) {
    if (basketTotal(next) !== displayPrice) pricing.clear();
    setLines(next);
    setEdits(({ price, ...rest }) => rest);
    draftId.current = null;
  }
  const data = {
    ...selectionParams(current),
    clientId: a.clientId,
    price: displayPrice,
    deposit: rubles(draft.deposit),
    months: /^\d+$/.test(draft.term) ? Number(draft.term) : NaN,
    ...pricing.params,
    pct: pricing.manual
      ? 0
      : /^\d+([,.]\d{1,2})?$/.test(draft.percent)
        ? Number(draft.percent.replace(",", "."))
        : NaN,
  };
  let q, error;
  try {
    if (issue || !buyer) throw Error(issue || "Выберите доступного клиента.");
    q = quote(
      data.price,
      data.deposit,
      data.months,
      data.pct,
      pricing.mode,
      pricing.fixed,
    );
  } catch (e) {
    error = e.message;
  }
  React.useEffect(() => {
    if (!q && multiple) expand(true);
  }, [multiple, !!q]);
  const controlsVisible = !multiple || expanded || !q;
  function review(save = false) {
    if (!q) return;
    const rows = schedule(
      q,
      draft.first,
      draft.mode === periods[1] ? "week" : "month",
    );
    const payload = {
      ...data,
      rows,
      manual: draft.mode === periods[2],
    };
    if (!save) return navigation.push("Review", payload);
    try {
      checkRows(q, rows);
      draftId.current ??= key();
      keepDraft(commit, navigation, { ...payload, key: draftId.current });
    } catch (e) {
      showProblem(e.message);
    }
  }
  return (
    <Page form={form}>
      <Step n={3} />
      <Heading>{multiple ? "Новая рассрочка" : "Условия"}</Heading>
      {buyer && (
        <T b size={18} style={{ marginBottom: 6 }}>
          {buyer.name}
        </T>
      )}
      <Basket
        lines={
          multiple || (displayPrice > 0 && displayPrice <= 1e9)
            ? current
            : lines
        }
        onChange={changeLines}
        finish={form.finish}
        disabled={!multiple && !(displayPrice > 0 && displayPrice <= 1e9)}
      >
        <View style={[sale.block, { backgroundColor: ink, gap: 12 }]}>
          <Row adapt>
            <View style={{ flexShrink: 1 }}>
              <Small size={14} color={white}>
                Стоимость позиций
              </Small>
              <T size={27} b color={white}>
                {money(salePrice)}
              </T>
            </View>
            {q && (
              <Link
                color={white}
                accessibilityState={{ expanded: controlsVisible }}
                style={{
                  paddingHorizontal: 15,
                  minHeight: 48,
                  borderRadius: 24,
                  backgroundColor: "#ffffff18",
                  borderWidth: 1,
                  borderColor: "#ffffff30",
                  alignSelf: "center",
                }}
                onPress={() => {
                  form.finish();
                  expand(!controlsVisible);
                }}
              >
                {controlsVisible ? "Свернуть" : "Условия"}
              </Link>
            )}
          </Row>
          <Row
            adapt
            style={{
              borderTopWidth: 1,
              borderColor: "#ffffff30",
              paddingTop: 10,
              flexWrap: "wrap",
            }}
          >
            <Small color={white}>{flexible ? "Вручную" : active.name}</Small>
            <Small color={white}>
              {Number.isInteger(data.months)
                ? counted(data.months, "платёж", "платежа", "платежей")
                : "—"}
            </Small>
            <Small color={white}>
              {[
                pricingLabels[pricing.mode],
                !pricing.manual && draft.percent + "%",
              ]
                .filter(Boolean)
                .join(" · ")}
            </Small>
          </Row>
        </View>
      </Basket>
      {controlsVisible && (
        <>
          <View style={{ marginTop: 16 }}>
            <Choices
              labels={modes}
              value={mode}
              set={(v) => {
                form.finish();
                setMode(v);
              }}
            />
          </View>
          {pricing.chooser}
          {flexible ? (
            <FlexibleTerms
              form={form}
              draft={draft}
              manual={pricing.manual}
              update={(patch) => {
                if ("price" in patch) pricing.clear();
                update(patch);
              }}
              price={data.price}
              deposit={data.deposit}
              catalogPrice={catalogPrice}
              multiple={multiple}
            />
          ) : (
            <>
              <PlanChoices
                plans={options}
                selected={selected}
                choose={choose}
              />
              <View>
                <Pair label="Срок" value={active.months + " мес."} />
                {!pricing.manual && (
                  <Pair label="Наценка за весь срок" value={active.pct + "%"} />
                )}
                <Pair label="Первый платёж" value={money(data.deposit)} />
                <Pair label="Дата платежа" value={date(draft.first, true)} />
              </View>
            </>
          )}
          {pricing.manual &&
            React.cloneElement(pricing.field, form.input(fieldCount - 1))}
        </>
      )}
      <Problem message={error} />
      {q && multiple ? (
        <View style={[sale.block, { marginTop: 4, gap: 0 }]}>
          <Row
            adapt
            style={{
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderColor: border,
              marginBottom: 6,
            }}
          >
            <View style={{ flexShrink: 1 }}>
              <Small>
                {draft.mode === periods[2] || q.parts[0] !== q.parts.at(-1)
                  ? "Первый платёж по графику"
                  : draft.mode === periods[1]
                    ? "Платёж в неделю"
                    : "Платёж в месяц"}
              </Small>
              <T b size={29}>
                {money(q.parts[0])}
              </T>
            </View>
            <Small color={ink}>{date(draft.first, true)}</Small>
          </Row>
          <Pair small label="Первый платёж" value={money(q.deposit)} />
          <Pair
            small
            label={
              pricing.manual ? "Разница с ценой позиций" : "Наценка за срок"
            }
            value={money(q.extra)}
          />
          <Pair b label="Итого к оплате" value={money(q.total)} />
        </View>
      ) : (
        q && (
          <View style={sale.block}>
            <Pair
              label={
                draft.mode === periods[2] || q.parts[0] !== q.parts.at(-1)
                  ? "Первый платёж по графику"
                  : draft.mode === periods[1]
                    ? "Платёж в неделю"
                    : "Платёж в месяц"
              }
              value={money(q.parts[0])}
              b
            />
            <Pair
              label={
                pricing.manual
                  ? q.extra < 0
                    ? "Ниже цены товара на"
                    : "Разница с ценой товара"
                  : pricing.mode === "base"
                    ? "Наценка от полной цены"
                    : "Наценка на остаток"
              }
              value={money(Math.abs(q.extra))}
              small
            />
            <Pair label="Цена по договору" value={money(q.total)} b />
            <Pair
              label="После первого платежа"
              value={money(q.total - q.deposit)}
            />
          </View>
        )
      )}
      <Button
        style={{ backgroundColor: rust, borderRadius: 12, minHeight: 57 }}
        disabled={!q}
        onPress={() => review()}
      >
        Проверить график
      </Button>
      <Problem message={problem} />
      {!db.member && (
        <Link onPress={() => review(true)}>Сохранить и выйти</Link>
      )}
    </Page>
  );
}
export function Review(props) {
  const { db } = useStore(),
    a = props.route.params;
  const draft = db.drafts?.find((d) => d.key === a.draftKey);
  if (a.draftKey && (!draft || !draftAvailable(db, draft)))
    return (
      <Page>
        <Heading>Черновик недоступен</Heading>
        <Small>Вернитесь к списку и проверьте данные.</Small>
      </Page>
    );
  const item = db.items.find((i) => i.id === a.item && !i.archivedAt),
    price = item?.variants[a.variant]?.[1];
  if (
    (a.lines
      ? basketProblem(db, a.lines) || basketTotal(a.lines) !== a.price
      : availabilityIssue(item, a) ||
        (!price && !(negotiable(item) && a.price > 0)) ||
        priceRestricted(db, a, price)) ||
    !priceAllowed(db, a.pricing) ||
    !db.clients.some((c) => c.id === a.clientId && !c.archivedAt) ||
    (a.expectedPrice !== undefined && price !== a.expectedPrice)
  )
    return (
      <Page>
        <Heading>Проверьте условия</Heading>
        {!!price && !!a.expectedPrice && price !== a.expectedPrice && (
          <Pair
            label="Цена за единицу"
            value={money(a.expectedPrice) + " → " + money(price)}
          />
        )}
        <Small>
          {(a.lines
            ? basketProblem(db, a.lines)
            : availabilityIssue(item, a)) ||
            "Данные изменились. Вернитесь к выбору и подтвердите расчёт заново."}
        </Small>
        <Button onPress={() => props.navigation.goBack()}>К условиям</Button>
      </Page>
    );
  return <ReviewTerms {...props} />;
}
function ReviewTerms({ navigation, route }) {
  const { db, commit } = useStore(),
    a = route.params,
    x = db.items.find((i) => i.id === a.item),
    buyer = db.clients.find((c) => c.id === a.clientId);
  const terms = quote(
    a.price ?? quantityPrice(x.variants[a.variant][1], a.qty),
    a.deposit,
    a.months,
    a.pct,
    a.pricing,
    a.fixed,
  );
  const [depositMethod, pickMethod] = useState(a.depositMethod || methods[0]),
    [rows, set] = useState(a.rows),
    [editing, edit] = useState(a.manual || a.rows[0]?.date <= day),
    [error, msg] = useState("");
  const form = useFormKeyboard(rows.length);
  const [verify, setVerify] = useState(false);
  const token = useRef(a.draftKey || null),
    done = useRef(false);
  function patch(i, changes) {
    msg("");
    set(rows.map((r, j) => (i === j ? { ...r, ...changes } : r)));
  }
  function post(save = false) {
    if (done.current) return;
    try {
      const clean = rows.map((r) => ({
        ...r,
        value: rubles(r.value),
      }));
      checkRows(terms, clean);
      token.current ??= key();
      if (save) {
        const { draftKey, ...payload } = a;
        keepDraft(commit, navigation, {
          ...payload,
          key: token.current,
          rows: clean,
        });
        return;
      }
      if (needsPassport(db, buyer.id)) return setVerify(true);
      submitCommand(
        commit,
        "deal",
        {
          ...a,
          ...(terms.deposit ? { depositMethod } : {}),
          rows: clean,
          key: token.current,
        },
        (next) => {
          if (next.member) {
            done.current = true;
            Alert.alert("Рассрочка записана", buyer.name, [
              {
                text: "Готово",
                style: "cancel",
                onPress: () => navigation.popToTop(),
              },
              {
                text: "Ещё одна рассрочка этому клиенту",
                onPress: () => {
                  navigation.popToTop();
                  navigation.push("StaffItems", { clientId: buyer.id });
                },
              },
            ]);
            return;
          }
          const found = next.deals.find((d) => d.key === token.current);
          done.current = true;
          navigation.popToTop();
          navigation.navigate("Рассрочки", {
            screen: "Deal",
            params: { id: found.id, notice: "Рассрочка записана" },
            initial: false,
          });
        },
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page form={form}>
      <Step n={4} />
      <Heading>Проверка</Heading>
      <Row>
        <T b>{buyer.name}</T>
        {!db.member && !a.draftKey && (
          <Link
            label="Изменить покупателя"
            onPress={() =>
              navigation.push("Clients", { pick: true, review: true })
            }
          >
            Изменить
          </Link>
        )}
      </Row>
      {a.lines ? (
        <Basket lines={a.lines} />
      ) : (
        <ProductRow
          item={x}
          variant={a.variant}
          qty={a.qty}
          price={terms.price}
        />
      )}
      <Pair
        label={
          a.pricing === "fixed"
            ? terms.extra < 0
              ? "Своя цена · ниже каталога на"
              : "Своя цена · разница"
            : (a.pricing === "base" ? "От цены · " : "От остатка · ") +
              a.pct +
              "%"
        }
        value={money(Math.abs(terms.extra))}
      />
      <Pair label="Цена по договору" value={money(terms.total)} />
      <Pair label="Получено сразу" value={money(terms.deposit)} />
      {!!terms.deposit && (
        <Choices labels={methods} value={depositMethod} set={pickMethod} />
      )}
      <View style={sale.block}>
        <Small>Осталось получить</Small>
        <T title size={29}>
          {money(terms.total - terms.deposit)}
        </T>
      </View>
      <Row>
        <T b>График</T>
        <Link
          label={editing ? "Готово" : "Изменить график"}
          onPress={() => {
            form.finish();
            edit(!editing);
          }}
        >
          {editing ? "Готово" : "Изменить"}
        </Link>
      </Row>
      {rows.map((r, i) =>
        editing ? (
          <Row key={i} adapt style={{ marginVertical: 4 }}>
            <Small>{i + 1}</Small>
            <PickDate
              label={"Дата " + (i + 1)}
              value={r.date}
              min={tomorrow()}
              set={(date) => patch(i, { date })}
            />
            <Field
              {...form.input(i)}
              label={"Сумма " + (i + 1)}
              numeric
              selectTextOnFocus
              style={{ flexGrow: 1, flexShrink: 1, textAlign: "right" }}
              value={r.value}
              set={(value) => patch(i, { value })}
            />
          </Row>
        ) : (
          <Pair
            key={i}
            label={date(r.date, true)}
            value={
              Number.isSafeInteger(rubles(r.value))
                ? money(rubles(r.value))
                : "Проверьте сумму"
            }
          />
        ),
      )}
      <Problem message={error} />
      {rows[0]?.date <= day && (
        <Small>
          Первый платёж по графику должен быть после оформления.
        </Small>
      )}
      {db.shop?.passportRequired && (
        <>
          <Small>
            {needsPassport(db, buyer.id)
              ? "Перед выдачей сверьте паспорт."
              : "Паспорт сверен"}
          </Small>
          {!db.member && !buyer.hasPassport && (
            <Link
              onPress={() => navigation.push("ClientForm", { id: buyer.id })}
            >
              Добавить паспорт
            </Link>
          )}
          <Link onPress={() => setVerify(true)}>Сверка паспорта</Link>
          <VerifyPassport
            key={buyer.id}
            buyer={buyer}
            show={verify}
            close={() => setVerify(false)}
          />
        </>
      )}
      <Button
        style={[
          sale.gap,
          { backgroundColor: rust, borderRadius: 12, minHeight: 57 },
        ]}
        onPress={() => post()}
      >
        Записать рассрочку
      </Button>
      {!db.member && (
        <Link onPress={() => post(true)}>Оставить в черновиках</Link>
      )}
      <Small center>Запись для учёта. Деньги с клиента не списываются.</Small>
    </Page>
  );
}
