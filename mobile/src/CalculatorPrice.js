import React, { useState } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { ChevronRight, Ellipsis, X } from "lucide-react-native";
import { AnchoredMenu, useMenuAnchor } from "./AnchoredMenu";
import {
  T,
  Small,
  Tap,
  Row,
  Thumb,
  Field,
  Sheet,
  Hr,
  Button,
  ink,
  white,
  rust,
  good,
  gold,
} from "./ui";
import { money } from "./store.mjs";
import { rubles } from "./rubles.mjs";
import { useFormKeyboard } from "./FormKeyboard";

function priceError(value, minimum) {
  if (!(value >= 1 && value <= 1e9))
    return "Введите цену от 1 до 1 000 000 000 ₽";
  if (value <= minimum) return "Цена должна быть больше первого платежа.";
}

function PriceMenu({
  cost,
  catalogPrice,
  minimum,
  fixed,
  apply,
  edit,
  finish,
}) {
  const { button, anchor, open, dismiss } = useMenuAnchor(finish);
  const [closing, setClosing] = useState(false);
  function enter() {
    setClosing(false);
    dismiss();
    edit();
  }
  return (
    <>
      <Tap
        ref={button}
        label="Меню цены"
        accessibilityState={{ expanded: !!anchor }}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: "#ffffff19",
          borderWidth: 1,
          borderColor: "#ffffff35",
          alignItems: "center",
        }}
        onPress={open}
      >
        <Ellipsis color={white} size={24} accessible={false} />
      </Tap>
      {anchor && (
        <AnchoredMenu
          anchor={anchor}
          maxWidth={300}
          dismiss={dismiss}
          visible={!closing}
          onDismiss={closing ? enter : undefined}
          dismissLabel="Закрыть меню цены"
        >
          <View style={{ paddingHorizontal: 10 }}>
            <View style={{ paddingVertical: 12, gap: 3 }}>
              <T b accessibilityRole="header">
                Цена для клиента
              </T>
              <Small size={13}>Только для этой рассрочки</Small>
              {fixed && <Small>При смене цены введите итог заново.</Small>}
            </View>
            {[0, -5, -10, 5, 10].map((percent) => {
              const value = Math.round((catalogPrice * (100 + percent)) / 100);
              const label =
                percent === 0
                  ? "По каталогу"
                  : (percent < 0 ? "Скидка " : "Доплата ") +
                    Math.abs(percent) +
                    "%";
              const selected =
                value === cost && (!percent || value !== catalogPrice);
              const color = selected ? rust : ink;
              const error = percent ? priceError(value, minimum) : undefined;
              return (
                <React.Fragment key={percent}>
                  <Hr />
                  <Tap
                    label={label}
                    accessibilityValue={{ text: money(value) }}
                    accessibilityHint={error}
                    accessibilityState={{ selected, disabled: !!error }}
                    disabled={!!error}
                    style={{ paddingVertical: 8 }}
                    onPress={() => {
                      dismiss();
                      apply(value);
                    }}
                  >
                    <Row style={{ flexWrap: "wrap", gap: 4 }}>
                      <T size={16} color={color}>
                        {label}
                      </T>
                      <T size={16} b color={color}>
                        {money(value)}
                      </T>
                    </Row>
                  </Tap>
                </React.Fragment>
              );
            })}
            <Hr />
            <Tap
              label="Ввести свою цену"
              onPress={() => {
                // UIKit must finish dismissing the menu before presenting the editor.
                if (Platform.OS === "ios") setClosing(true);
                else enter();
              }}
            >
              <Row>
                <T size={16} b color={rust}>
                  Ввести свою цену
                </T>
                <ChevronRight size={17} accessible={false} color={rust} />
              </Row>
            </Tap>
          </View>
        </AnchoredMenu>
      )}
    </>
  );
}

export function CalculatorProduct({
  item,
  label,
  open,
  blocked,
  remove,
  ...prices
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 330;
  const edit = () => open("price");
  const name = [item.name, label].filter(Boolean).join(" · ");
  const variant = item.variants.length > 1;
  const swap = item.service ? "Сменить услугу" : "Сменить товар";
  const amount = money(prices.cost);
  const catalog =
    prices.cost !== prices.catalogPrice
      ? "В каталоге · " + money(prices.catalogPrice)
      : null;
  return (
    <Row
      style={{
        backgroundColor: ink,
        paddingHorizontal: compact ? 12 : 16,
        paddingVertical: 10,
        borderRadius: 18,
        gap: compact ? 6 : 12,
        marginBottom: 7,
      }}
    >
      <Tap label={swap} onPress={() => open("catalog")}>
        <Thumb
          item={item}
          size={compact ? 48 : 64}
          style={{ height: compact ? 54 : 72, borderRadius: 11 }}
        />
      </Tap>
      <View style={{ flex: 1, gap: 4 }}>
        <Tap
          label={variant ? "Выбрать вариант" : swap}
          accessibilityValue={{ text: name }}
          onPress={() => open(variant ? "variant" : "catalog")}
        >
          <T b color={white} size={16}>
            {item.name}
          </T>
          {(variant || !!label) && (
            <View
              style={{
                alignSelf: "flex-start",
                maxWidth: "100%",
                marginTop: 5,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 14,
                backgroundColor: "#ffffff18",
              }}
            >
              <Small b color={gold} size={13}>
                {label || "Выбрать вариант"}
              </Small>
            </View>
          )}
        </Tap>
        <Tap
          label={blocked ? "Цена товара" : "Изменить цену"}
          accessibilityRole={blocked ? "text" : "button"}
          accessibilityValue={{
            text: catalog ? amount + ". " + catalog : amount,
          }}
          onPress={blocked ? undefined : edit}
          style={{ justifyContent: "flex-start", gap: 5 }}
        >
          <T
            size={compact ? 24 : 28}
            b
            color={white}
            style={{ letterSpacing: -1 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {amount}
          </T>
          {!!catalog && (
            <Small size={13} color={gold}>
              {catalog}
            </Small>
          )}
        </Tap>
      </View>
      <View style={{ gap: 6, alignItems: "center" }}>
        <Tap
          label="Убрать из расчёта"
          accessibilityHint={item.name + " останется в каталоге"}
          onPress={remove}
          style={{ width: 48, height: 48, alignItems: "center" }}
        >
          <X accessible={false} size={22} color={white} />
        </Tap>
        {!blocked && <PriceMenu {...prices} edit={edit} />}
      </View>
    </Row>
  );
}

export function DealPriceSheet({ show, close, ...props }) {
  const form = useFormKeyboard(1);
  return (
    <Sheet
      show={show}
      form={form}
      title={props.item.service ? "Цена услуги" : "Цена товара"}
      close={close}
    >
      <PriceEditor {...props} form={form} />
    </Sheet>
  );
}

function PriceEditor({
  item,
  label,
  cost,
  catalogPrice,
  minimum,
  fixed,
  blocked,
  apply,
  form,
  preview,
}) {
  const [text, setText] = useState(String(cost));
  const { width, fontScale } = useWindowDimensions();
  const next = rubles(text);
  const error = blocked
    ? "Условия изменились. Выберите товар или услугу заново."
    : priceError(next, minimum);
  const q = !error && !fixed ? preview(next) : null;
  const difference = next - catalogPrice;
  const display =
    Number.isFinite(next) && next <= 1e9
      ? String(next).replace(/\B(?=(\d{3})+$)/g, "\u202f")
      : text;
  function changePrice(value) {
    // Only regroup a single keystroke in an already formatted value. Validate
    // pasted strings as entered so malformed amounts cannot become valid.
    if (
      Number.isFinite(next) &&
      display.includes("\u202f") &&
      Math.abs(value.length - display.length) === 1
    ) {
      const [longer, shorter] =
        value.length > display.length ? [value, display] : [display, value];
      let i = 0;
      while (i < shorter.length && longer[i] === shorter[i]) i++;
      if (longer.slice(i + 1) === shorter.slice(i) && /\d/.test(longer[i])) {
        setText(value.replaceAll("\u202f", ""));
        return;
      }
    }
    setText(value);
  }
  const size = Math.max(
    20,
    Math.min(
      38,
      Math.floor(
        (width - 88) / (Math.max(display.length, 6) * 0.63 * fontScale),
      ),
    ),
  );
  return (
    <View style={{ gap: 14 }}>
      <Row style={{ justifyContent: "flex-start", gap: 14 }}>
        <Thumb item={item} size={70} />
        <View style={{ flex: 1, gap: 4 }}>
          <T b>{item.name}</T>
          {!!label && <Small>{label}</Small>}
        </View>
      </Row>
      <Hr />
      <View style={{ gap: 5 }}>
        <Small>Цена для этой рассрочки</Small>
        <Row style={{ justifyContent: "flex-start", gap: 8 }}>
          <Field
            autoFocus
            numeric
            selectTextOnFocus
            label="Новая цена, ₽"
            {...form.input(0)}
            value={display}
            set={changePrice}
            accessibilityHint={error}
            style={{
              flexShrink: 1,
              minWidth: 48,
              backgroundColor: "transparent",
              borderWidth: 0,
              paddingHorizontal: 0,
              paddingVertical: 2,
              fontFamily: "Bold",
              fontSize: size,
              letterSpacing: -1,
            }}
          />
          <T b size={size} accessible={false}>
            ₽
          </T>
        </Row>
        {error && (
          <Small accessibilityRole="alert" color={rust}>
            {error}
          </Small>
        )}
      </View>
      <Row style={{ flexWrap: "wrap" }}>
        <Small>В каталоге {money(catalogPrice)}</Small>
        {!error && difference !== 0 && (
          <Small
            b
            accessibilityLiveRegion="polite"
            color={difference < 0 ? good : rust}
          >
            {difference < 0 ? "Скидка " : "Доплата "}
            {money(Math.abs(difference))}
          </Small>
        )}
      </Row>
      <Hr />
      {q && !q.error && (
        <Row style={{ flexWrap: "wrap" }}>
          <View>
            <Small>Платёж в месяц</Small>
            <T b size={22}>
              {money(q.parts[0])}
            </T>
          </View>
          <View>
            <Small>Итого к оплате</Small>
            <T b size={22}>
              {money(q.total)}
            </T>
          </View>
        </Row>
      )}
      {fixed && next !== cost && (
        <Small>Итоговую цену нужно будет ввести заново.</Small>
      )}
      <Button
        style={{ backgroundColor: rust, minHeight: 57, borderRadius: 12 }}
        disabled={!!error || next === cost}
        onPress={() => {
          form.finish();
          apply(next);
        }}
      >
        Применить
      </Button>
    </View>
  );
}
