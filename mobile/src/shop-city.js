import React, { useState } from "react";
import { View } from "react-native";
import {
  Link,
  SearchBox,
  Sheet,
  Small,
  T,
  Tap,
  ink,
  styles,
  soft,
  sub,
} from "./ui";
import { sale, Problem } from "./SaleUI";
import { normalizeCity } from "./shops.mjs";

// Offline suggestions only. Any other locality can be entered in the same sheet.
const cities = [
  "Москва",
  "Санкт-Петербург",
  "Аргун",
  "Астрахань",
  "Баксан",
  "Барнаул",
  "Белгород",
  "Беслан",
  "Буйнакск",
  "Владикавказ",
  "Владивосток",
  "Волгоград",
  "Воронеж",
  "Грозный",
  "Гудермес",
  "Дербент",
  "Екатеринбург",
  "Ессентуки",
  "Ижевск",
  "Иркутск",
  "Казань",
  "Калининград",
  "Карабулак",
  "Каспийск",
  "Кизилюрт",
  "Кизляр",
  "Кисловодск",
  "Краснодар",
  "Красноярск",
  "Магас",
  "Малгобек",
  "Махачкала",
  "Минеральные Воды",
  "Назрань",
  "Нальчик",
  "Нижний Новгород",
  "Новосибирск",
  "Омск",
  "Оренбург",
  "Пермь",
  "Псков",
  "Пятигорск",
  "Ростов-на-Дону",
  "Самара",
  "Саратов",
  "Сочи",
  "Ставрополь",
  "Сунжа",
  "Томск",
  "Тюмень",
  "Урус-Мартан",
  "Уфа",
  "Хабаровск",
  "Хасавюрт",
  "Челябинск",
  "Черкесск",
  "Шали",
  "Ярославль",
];
const fold = (text) => text.toLowerCase().replace(/ё/g, "е");

export function ShopCity({ value, set }) {
  const [query, search] = useState(null);
  const [error, showError] = useState("");
  const close = () => {
    search(null);
    showError("");
  };
  function select(name) {
    try {
      set(normalizeCity(name));
      close();
    } catch (e) {
      showError(e.message);
    }
  }
  const text = query?.trim() || "";
  const options =
    value && !cities.includes(value) ? [value, ...cities] : cities;
  const needle = fold(text);
  const matches = options.filter((city) => fold(city).includes(needle));
  return (
    <View>
      <Small style={sale.label}>Город</Small>
      <Tap
        label={value ? "Город, " + value : "Выбрать город"}
        onPress={() => search("")}
        style={{
          backgroundColor: soft,
          borderRadius: 13,
          paddingHorizontal: 13,
          paddingVertical: 11,
        }}
      >
        <T color={value ? ink : sub}>{value || "Выбрать город"}</T>
      </Tap>
      <Sheet
        title="Город"
        show={query !== null}
        close={close}
        showsVerticalScrollIndicator={false}
        list={{
          data: matches,
          keyExtractor: (item) => item,
          ListHeaderComponent: (
            <View>
              <SearchBox
                placeholder="Поиск города"
                text={query || ""}
                set={(v) => {
                  search(v.slice(0, 100));
                  showError("");
                }}
              />
              {text && !matches.some((city) => fold(city) === needle) ? (
                <Link onPress={() => select(text)}>Выбрать «{text}»</Link>
              ) : null}
              {value && !text ? (
                <Link onPress={() => select("")}>Убрать город</Link>
              ) : null}
              <Problem message={error} />
            </View>
          ),
          renderItem: ({ item }) => (
            <Tap
              style={styles.line}
              accessibilityState={{ selected: item === value }}
              onPress={() => select(item)}
            >
              <T b={item === value}>{item}</T>
            </Tap>
          ),
        }}
      />
    </View>
  );
}
