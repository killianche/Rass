import { available, matchRow, variantRow, negotiable } from "./market.mjs";
import React, { useState } from "react";
import { View } from "react-native";
import { Check, ChevronRight } from "lucide-react-native";
import { useFormKeyboard } from "./FormKeyboard";
import { rubles } from "./rubles.mjs";
import { sale, Problem } from "./SaleUI";
import {
  saleLine,
  basketProblem,
  lineKey,
  basketTotal,
  canSetPrice,
  catalogTotal,
  quantityLabel,
  measured,
  quantityInput,
  quantityPrice,
  validQuantity,
  money,
} from "./store.mjs";
import {
  useStore,
  Surface,
  Sheet,
  Button,
  SearchBox,
  Tap,
  Field,
  T,
  Small,
  Row,
  Link,
  Thumb,
  Pair,
  counted,
  styles,
  rust,
  white,
  border,
  sub,
  ink,
} from "./ui";

const label = (l) => [l.product, l.option].filter(Boolean).join(" · ");
const count = (lines) => counted(lines.length, "позиция", "позиции", "позиций");
const primary = {
  backgroundColor: rust,
  borderRadius: 12,
  marginTop: 12,
  minHeight: 57,
};
export function selectionParams(lines) {
  if (lines.length > 1) return { lines, price: basketTotal(lines) };
  const [l] = lines;
  return {
    item: l.item,
    ...(l.variantId
      ? { variantId: l.variantId, sku: l.sku, revision: l.revision }
      : {}),
    variant: l.variant,
    qty: l.qty,
    expectedPrice: l.expectedPrice,
    ...(l.price !== catalogTotal(l) ? { price: l.price } : {}),
  };
}

function Line({ line, choose, selected, disabled = false }) {
  const { db } = useStore();
  const item = choose && db.items.find((x) => x.id === line.item);
  const content = (
    <Row adapt>
      <Row style={{ flexShrink: 1, gap: 10 }}>
        {item && <Thumb item={item} size={44} />}
        <View style={{ flexShrink: 1, gap: 3 }}>
          <T b size={16}>
            {line.product}
          </T>
          <Small size={14}>
            {[
              line.option,
              line.sku,
              quantityLabel(line.qty, line.unit),
              line.qty !== 1 &&
              (line.unitRate != null || catalogTotal(line) === line.price)
                ? "× " + money(line.unitRate ?? line.expectedPrice)
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Small>
        </View>
      </Row>
      <Row style={{ gap: 7 }}>
        <T b size={16}>
          {disabled
            ? "Нет в наличии"
            : line.price
              ? money(line.price)
              : "По договорённости"}
        </T>
        {selected !== undefined ? (
          <View
            style={[
              styles.center,
              {
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 1,
                borderColor: selected ? rust : border,
                backgroundColor: selected ? rust : white,
              },
            ]}
          >
            {selected && <Check color={white} size={16} />}
          </View>
        ) : choose ? (
          <ChevronRight size={16} color={sub} />
        ) : null}
      </Row>
    </Row>
  );
  if (!choose) return <View style={sale.line}>{content}</View>;
  return (
    <Tap
      style={[styles.line, { paddingVertical: 9 }]}
      disabled={disabled}
      label={label(line)}
      accessibilityHint={
        quantityLabel(line.qty, line.unit) + " · " + money(line.price)
      }
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={choose}
    >
      {content}
    </Tap>
  );
}

function Choices({ initial, picked, select, form }) {
  const { db } = useStore();
  const [q, search] = useState(""),
    [limit, more] = useState(20);
  const query = q.trim().toLowerCase();
  const selected = new Map(picked.map((l) => [lineKey(l), l]));
  const rows = [];
  outer: for (const item of db.items) {
    if (item.archivedAt || item.visibility === "disabled") continue;
    for (let v = 0; v < item.variants.length; v++) {
      if (
        variantRow(item, v)?.enabled === false ||
        (query && !matchRow(item, v, query))
      )
        continue;
      rows.push(saleLine(item, v));
      if (rows.length > limit) break outer;
    }
  }
  function toggle(l) {
    const id = lineKey(l);
    select((prev) =>
      prev.some((x) => lineKey(x) === id)
        ? prev.filter((x) => lineKey(x) !== id)
        : [
            ...prev,
            initial.find(
              (x) =>
                lineKey(x) === id &&
                x.revision === l.revision &&
                x.expectedPrice === l.expectedPrice,
            ) ?? l,
          ],
    );
  }
  return (
    <>
      <SearchBox
        text={q}
        set={(s) => {
          search(s);
          more(20);
        }}
        placeholder="Название или вариант"
      />

      <Small style={sale.label}>
        {picked.length
          ? "Выбрано · " + count(picked)
          : "Отметьте товары или услуги"}
      </Small>
      {picked
        .filter((l) => l.expectedPrice === 0)
        .map((l, i) => (
          <View key={lineKey(l)}>
            <Small style={sale.label}>{l.product} · Стоимость услуги, ₽</Small>
            <Field
              {...form.input(i)}
              numeric
              label={"Стоимость услуги · " + l.product}
              value={l.price || ""}
              set={(v) =>
                select((prev) =>
                  prev.map((x) =>
                    lineKey(x) === lineKey(l)
                      ? { ...x, unitRate: undefined, price: rubles(v) || 0 }
                      : x,
                  ),
                )
              }
            />
          </View>
        ))}
      {rows.slice(0, limit).map((l) => {
        const id = lineKey(l);
        return (
          <Line
            key={id}
            line={selected.get(id) ?? l}
            disabled={
              !selected.has(id) &&
              !available(
                db.items.find((x) => x.id === l.item),
                l.variant,
              )
            }
            selected={selected.has(id)}
            choose={() => toggle(l)}
          />
        );
      })}
      {!rows.length && <Small>Ничего не найдено</Small>}
      {rows.length > limit && (
        <Link onPress={() => more(limit + 20)}>Показать ещё</Link>
      )}
    </>
  );
}

export function AddProducts({
  lines = [],
  onChange,
  onClear,
  finish,
  children = "Добавить товар",
  compactAdd = false,
  disabled,
}) {
  const { db } = useStore();
  const [picked, select] = useState(null);
  const issue = picked?.length ? basketProblem(db, picked) : null;
  const form = useFormKeyboard(
    picked?.filter((l) => l.expectedPrice === 0).length ?? 0,
  );
  const close = () => {
    form.finish();
    select(null);
  };
  const add = (
    <Link
      disabled={disabled}
      label={compactAdd ? "Добавить товар или услугу" : undefined}
      style={compactAdd && { paddingHorizontal: 16 }}
      onPress={() => {
        finish?.();
        select(lines);
      }}
    >
      {compactAdd ? "Добавить" : children}
    </Link>
  );
  return (
    <>
      {compactAdd ? (
        <Surface interactive={!disabled} style={{ borderRadius: 24 }}>
          {add}
        </Surface>
      ) : (
        add
      )}
      <Sheet
        form={form}
        title="Товары и услуги"
        showsVerticalScrollIndicator={false}
        show={!!picked}
        close={close}
        footer={
          picked && (
            <>
              <Problem message={issue} />
              <Button
                style={primary}
                disabled={(!picked.length && !onClear) || !!issue}
                onPress={() => {
                  close();
                  if (picked.length) onChange(picked);
                  else onClear?.();
                }}
              >
                {picked.length
                  ? "Готово · " + money(basketTotal(picked))
                  : onClear
                    ? "Очистить выбор"
                    : "Выберите товары"}
              </Button>
            </>
          )
        }
      >
        {picked && (
          <Choices
            form={form}
            initial={lines}
            picked={picked}
            select={select}
          />
        )}
      </Sheet>
    </>
  );
}

export function PickSeveral({ navigation, clientId, estimate }) {
  return (
    <AddProducts
      onChange={(lines) => {
        const params = { clientId, ...selectionParams(lines) };
        if (estimate) {
          const { base, depositRate, ...values } = estimate;
          Object.assign(params, values);
          if (depositRate != null) {
            params.depositRate = depositRate;
            params.deposit = Math.round(
              (basketTotal(lines) * depositRate) / 100,
            );
          }
          if (base !== basketTotal(lines)) delete params.fixed;
        }
        navigation.push("Checkout", params);
      }}
    >
      Выбрать несколько
    </AddProducts>
  );
}

function EditLine({ line, save, remove, removeLabel, close }) {
  const { db } = useStore();
  const product = db.items.find((x) => x.id === line.item);
  const editable = canSetPrice(db) || negotiable(product),
    quantity = line.unit !== "услуга";
  const form = useFormKeyboard(Number(quantity) + Number(editable));
  const [qty, setQty] = useState(String(line.qty).replace(".", ","));
  // A rounded amount for a fraction of a metre cannot recover the original rate.
  const unitPrice =
    line.unitRate ??
    (line.price === catalogTotal(line)
      ? line.expectedPrice
      : Math.round(line.price / line.qty));
  // A flexible single-item sale may have a negotiated total not divisible by quantity.
  const totalOnly = quantityPrice(unitPrice, line.qty) !== line.price;
  const [value, setPrice] = useState(
    String(totalOnly ? line.price : unitPrice),
  );
  const n = quantityInput(qty),
    rate = rubles(value);
  const price = totalOnly ? rate : quantityPrice(rate, n);
  const valid =
    available(product, line.variant, n) &&
    validQuantity(n, line.unit) &&
    Number.isSafeInteger(rate) &&
    rate > 0 &&
    rate <= 1e9 &&
    price > 0 &&
    price <= 1e9;
  return (
    <Sheet title="Позиция" show close={close} form={form}>
      <T b size={18}>
        {label(line)}
      </T>
      <Small style={{ marginTop: 5 }}>
        {line.expectedPrice
          ? "В каталоге · " +
            money(line.expectedPrice) +
            " за " +
            (line.unit === "услуга" ? "услугу" : line.unit)
          : "По договорённости"}
        {variantRow(product, line.variant)?.stock != null
          ? " · Остаток " + variantRow(product, line.variant).stock + " шт."
          : ""}
      </Small>
      {quantity && (
        <>
          <Small style={sale.label}>Количество, {line.unit}</Small>
          <Field
            {...form.input(0)}
            label="Количество"
            keyboardType={measured(line.unit) ? "decimal-pad" : "number-pad"}
            selectTextOnFocus
            value={qty}
            set={setQty}
          />
        </>
      )}
      {editable && (
        <>
          <Small style={sale.label}>
            {totalOnly ? "Цена за всё, ₽" : "Цена за единицу, ₽"}
          </Small>
          <Field
            {...form.input(quantity ? 1 : 0)}
            label={totalOnly ? "Цена за всё" : "Цена за единицу"}
            numeric
            selectTextOnFocus
            value={value}
            set={setPrice}
          />
          <Small style={{ marginTop: 6 }}>
            Цена изменится только для этой рассрочки.
          </Small>
          {valid &&
            !!line.expectedPrice &&
            price !== quantityPrice(line.expectedPrice, n) && (
              <Link
                onPress={() =>
                  setPrice(
                    String(
                      totalOnly
                        ? quantityPrice(line.expectedPrice, n)
                        : line.expectedPrice,
                    ),
                  )
                }
              >
                Вернуть цену каталога
              </Link>
            )}
        </>
      )}
      <View style={sale.block}>
        {valid ? (
          <Pair b label="Стоимость" value={money(price)} />
        ) : (
          <Small color={rust}>Проверьте количество и цену.</Small>
        )}
      </View>
      <Button
        disabled={!valid}
        style={primary}
        onPress={() => {
          const next = { ...line, qty: n, price };
          if (!totalOnly && rate !== line.expectedPrice) next.unitRate = rate;
          else delete next.unitRate;
          save(next);
        }}
      >
        Применить
      </Button>
      {remove && (
        <Link
          onPress={() => {
            form.finish();
            remove();
          }}
        >
          {removeLabel}
        </Link>
      )}
    </Sheet>
  );
}

export function Basket({
  lines,
  onChange,
  onClear,
  finish,
  children,
  disabled = false,
  compactAdd = false,
}) {
  const [editing, edit] = useState(null);
  const write = (next) => {
    edit(null);
    onChange(next);
  };
  return (
    <>
      <Row adapt>
        <T b>{count(lines)}</T>
        {onChange && (
          <AddProducts
            compactAdd={compactAdd}
            onClear={onClear}
            disabled={disabled}
            finish={finish}
            lines={lines}
            onChange={onChange}
          />
        )}
      </Row>
      {lines.map((l) => (
        <Line
          key={lineKey(l)}
          line={l}
          choose={
            onChange && !disabled
              ? () => {
                  finish?.();
                  edit(l);
                }
              : null
          }
        />
      ))}
      {lines.length > 1 &&
        (children ?? (
          <View
            style={[sale.block, { backgroundColor: ink, paddingVertical: 16 }]}
          >
            <Row adapt>
              <Small color={white}>Стоимость позиций</Small>
              <T size={23} b color={white}>
                {money(basketTotal(lines))}
              </T>
            </Row>
          </View>
        ))}
      {editing && (
        <EditLine
          line={editing}
          close={() => edit(null)}
          save={(line) =>
            write(lines.map((l) => (lineKey(l) === lineKey(line) ? line : l)))
          }
          removeLabel={onClear ? "Убрать из расчёта" : "Убрать из договора"}
          remove={
            lines.length > 1
              ? () =>
                  write(lines.filter((l) => lineKey(l) !== lineKey(editing)))
              : onClear
          }
        />
      )}
    </>
  );
}
