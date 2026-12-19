import React from "react";
import { View } from "react-native";
import {
  Check,
  ChevronLeft,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import {
  Add,
  Field,
  Row,
  Small,
  Surface,
  T,
  Tap,
  Thumb,
  ink,
  paper,
  rust,
  styles,
  sub,
  flex,
} from "./ui";
import { StatusBadge } from "./CatalogActions";
import { statuses, statusOf } from "./bulk.mjs";
import { displayPrice } from "./market.mjs";
import { money } from "./store.mjs";

export function CatalogTile({ item, choose, checked, beginSelection, single }) {
  const state = statusOf(item);
  const { price, from, empty } = displayPrice(item);
  const unit = ["шт.", "услуга"].includes(item.unit) ? "" : " / " + item.unit;
  const amount = price
    ? (from ? "от " : "") + money(price) + unit
    : "По договорённости";
  const note =
    state === "disabled"
      ? statuses[state]
      : empty && state !== "trash"
        ? "Нет в наличии"
        : null;
  const selecting = checked !== undefined;
  return (
    <Tap
      testID="catalog-tile"
      label={item.name}
      accessibilityRole={selecting ? "checkbox" : "button"}
      accessibilityState={selecting ? { checked } : undefined}
      accessibilityValue={{
        text: [
          item.service ? "Услуга" : "Товар",
          amount,
          statuses[state],
          note === statuses[state] ? null : note,
        ]
          .filter(Boolean)
          .join(", "),
      }}
      accessibilityHint={
        beginSelection && !selecting
          ? "Удерживайте, чтобы выбрать несколько позиций"
          : undefined
      }
      onLongPress={beginSelection}
      onPress={choose}
      style={{
        width: single ? "100%" : "48%",
        justifyContent: "flex-start",
        marginBottom: 22,
      }}
    >
      <View style={{ marginBottom: 9 }}>
        <Thumb
          item={item}
          style={{
            width: "100%",
            height: undefined,
            aspectRatio: single ? 1.7 : 1.17,
            borderRadius: 17,
            backgroundColor: "#f6f6f7",
          }}
        />
        {checked && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 17,
              borderWidth: 2,
              borderColor: ink,
            }}
          />
        )}
        <View
          style={[
            styles.center,
            {
              position: "absolute",
              right: 9,
              top: 9,
              width: 27,
              height: 27,
              borderRadius: 14,
              backgroundColor: checked ? ink : paper,
              borderWidth: selecting ? 1 : 0,
              borderColor: checked ? ink : sub,
            },
          ]}
        >
          {selecting ? (
            checked && <Check color={paper} size={17} />
          ) : (
            <StatusBadge state={state} />
          )}
        </View>
      </View>
      <T b size={15} style={{ letterSpacing: -0.45 }}>
        {item.name}
      </T>
      <Small style={{ marginTop: 4 }}>{amount}</Small>
      {!!note && <Small color={rust}>{note}</Small>}
    </Tap>
  );
}

export function CatalogToolbar({
  back,
  add,
  staff,
  selecting,
  cancel,
  filtered,
  showFilters,
  searching,
  toggleSearch,
  q,
  search,
}) {
  return (
    <>
      <Row style={{ marginVertical: 7, flexWrap: "wrap" }}>
        {back && (
          <Surface>
            <Tap label="Назад" style={styles.circle} onPress={back}>
              <ChevronLeft size={23} color={ink} />
            </Tap>
          </Surface>
        )}
        <Row style={{ marginLeft: "auto", gap: 10, flexWrap: "wrap" }}>
          <Surface>
            <Row style={{ gap: 0 }}>
              <Tap
                label={searching ? "Закрыть поиск" : "Поиск"}
                accessibilityState={{ expanded: searching }}
                onPress={toggleSearch}
                style={styles.circle}
              >
                {searching ? (
                  <X color={ink} size={21} />
                ) : (
                  <Search color={ink} size={21} />
                )}
              </Tap>
              <View
                style={{ height: 18, width: 1, backgroundColor: "#dedee1" }}
              />
              <Tap
                label="Фильтры"
                accessibilityState={{ selected: filtered }}
                onPress={showFilters}
                style={styles.circle}
              >
                <SlidersHorizontal size={21} color={filtered ? rust : ink} />
              </Tap>
            </Row>
          </Surface>
          {selecting ? (
            <Surface>
              <Tap
                label="Отмена"
                style={{ paddingHorizontal: 14 }}
                onPress={cancel}
              >
                <T b size={15}>
                  Отмена
                </T>
              </Tap>
            </Surface>
          ) : (
            add && (
              <Add
                label={staff ? "Добавить позицию" : "Новая позиция"}
                onPress={add}
              />
            )
          )}
        </Row>
      </Row>
      {searching && (
        <Surface interactive={false} style={{ marginVertical: 6 }}>
          <Row style={{ paddingLeft: 15, paddingRight: 6 }}>
            <Search size={19} color={sub} />
            <Field
              autoFocus
              label="Название или вариант"
              style={[
                flex,
                { backgroundColor: "transparent", paddingHorizontal: 3 },
              ]}
              placeholder="Поиск в каталоге"
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              value={q}
              set={search}
            />
            {!!q && (
              <Tap
                label="Очистить поиск"
                style={styles.circle}
                onPress={() => search("")}
              >
                <X size={17} color={sub} />
              </Tap>
            )}
          </Row>
        </Surface>
      )}
    </>
  );
}

export function FilterEntry({ title, detail, choose }) {
  return (
    <Tap
      label={title}
      accessibilityValue={{ text: detail }}
      onPress={choose}
      style={[styles.line, { minHeight: 56, paddingVertical: 10 }]}
    >
      <Row adapt>
        <T b size={16}>
          {title}
        </T>
        <Small color={rust}>{detail}</Small>
      </Row>
    </Tap>
  );
}
