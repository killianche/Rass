import { PickSeveral } from "./Basket";
import { rubles } from "./rubles.mjs";
import {
  quantityPrice,
  quantityInput,
  validQuantity,
  measured,
} from "./store.mjs";
import { ArchiveLink, ArchiveNotice, ArchiveCard } from "./Archive";
import { MenuRow } from "./Controls";
import { submitCommand } from "./commands.mjs";
import React, { useState } from "react";
import { View } from "react-native";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import {
  Box,
  Wrench,
  Plus,
  Minus,
  Check,
  Camera,
  X,
} from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Hr,
  Bar,
  Add,
  Heading,
  Page,
  Button,
  Link,
  Field,
  SearchBox,
  Thumb,
  Tap,
  Tabs,
  useStore,
  styles,
  flex,
  rust,
  ink,
  paper,
  sub,
  soft,
} from "./ui";
import { CancelSale, Step } from "./SaleUI";
import { saveItem, money, key, quantityLabel } from "./store.mjs";
export function ProductRow({ item, qty, variant = 0, choose, picker, price }) {
  const [label, value] = item.variants[variant],
    multiple = item.variants.length > 1;
  const detail = qty
    ? [label, quantityLabel(qty, item.unit)].filter(Boolean).join(" · ")
    : picker
      ? label || item.unit
      : (item.service ? "Услуга" : "Товар") +
        (multiple ? " · " + item.variants.length + " варианта" : "");
  const row = (
    <Row adapt>
      <Row style={{ flexShrink: 1, gap: 12 }}>
        <Thumb item={item} size={picker ? 48 : 58} />
        <View style={{ gap: 5, flexShrink: 1 }}>
          <T b>{item.name}</T>
          <Small>{detail}</Small>
        </View>
      </Row>
      <View style={{ alignItems: "flex-end" }}>
        <T b>
          {multiple && !qty && !picker ? "от " : ""}
          {money(
            qty
              ? (price ?? quantityPrice(value, qty))
              : picker
                ? value
                : Math.min(...item.variants.map((x) => x[1])),
          )}
        </T>
        {!qty && !picker && (
          <Small>за {item.unit === "услуга" ? "услугу" : item.unit}</Small>
        )}
      </View>
    </Row>
  );
  const style = [styles.line, { paddingVertical: 13 }];
  return choose ? (
    <Tap style={style} onPress={choose}>
      {row}
    </Tap>
  ) : (
    <View style={style}>{row}</View>
  );
}
export function Catalog({ navigation, route }) {
  const { db } = useStore(),
    [filter, choose] = useState(0),
    [q, search] = useState("");
  const clientId = route.params?.clientId;
  if (clientId && !db.items.some((i) => !i.archivedAt))
    return (
      <Page>
        <Step n={2} />
        <Heading>Товар или услуга</Heading>
        <Small style={{ marginVertical: 16 }}>
          Добавьте первую позицию. Она сохранится в каталоге для следующих
          продаж.
        </Small>
        <MenuRow
          icon={Box}
          title="Товар"
          detail="Например, телефон или холодильник"
          onPress={() =>
            navigation.push("Editor", { clientId, service: false })
          }
        />
        <MenuRow
          icon={Wrench}
          title="Услуга"
          detail="Например, монтаж отопления"
          onPress={() => navigation.push("Editor", { clientId, service: true })}
        />
      </Page>
    );
  const items = db.items
    .filter((i) => !i.archivedAt)
    .filter(
      (x) =>
        (!filter || x.service === (filter === 2)) &&
        [x.name, ...x.variants.map((v) => v[0])]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
  return (
    <Page>
      {clientId ? (
        <>
          <Step n={2} />
          <Heading>Товар или услуга</Heading>
          <SearchBox text={q} set={search} placeholder="Названия и варианты" />
          <Row adapt>
            <PickSeveral navigation={navigation} clientId={clientId} />
            <Link
              style={{ alignSelf: "flex-start" }}
              icon={Plus}
              onPress={() => navigation.push("Editor", { clientId })}
            >
              Добавить в каталог
            </Link>
          </Row>
        </>
      ) : (
        <>
          <Bar back={route.params?.newDeal ? "Рассрочки" : "Ещё"}>
            <Add
              onPress={() => navigation.push("Editor")}
              label="Новая позиция"
            />
          </Bar>
          <Heading>Каталог</Heading>
          <ArchiveNotice
            navigation={navigation}
            route={route}
            restoreFilters={() => {
              search(q);
              choose(filter);
            }}
          />
          <SearchBox text={q} set={search} placeholder="Название или вариант" />
          <Tabs
            labels={["Все", "Товары", "Услуги"]}
            index={filter}
            set={choose}
            counts={[]}
          />
          <Row style={{ marginTop: 8, minHeight: 48 }}>
            <Small size={12} b>
              ТОВАРЫ И УСЛУГИ · {items.length}
            </Small>
            <ArchiveLink kind="item" navigation={navigation} />
          </Row>
        </>
      )}
      {items.map((x) => (
        <ProductRow
          key={x.id}
          item={x}
          choose={() => navigation.push("Item", { id: x.id, clientId })}
        />
      ))}
      <Small style={{ marginTop: 16 }}>
        {items.length
          ? "Выберите позицию для расчёта рассрочки."
          : "Позиции не найдены"}
      </Small>
    </Page>
  );
}
export function Editor({ route, navigation }) {
  const { db, commit } = useStore(),
    original = db.items.find((x) => x.id === route.params?.id);
  const [item, set] = useState(
    () =>
      original || {
        name: "",
        desc: "",
        service: !!route.params?.service,
        unit: route.params?.service ? "услуга" : "шт.",
        icon: route.params?.service ? "tool" : "box",
        variants: [["", ""]],
      },
  );
  const [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const update = (patch) => {
    set((old) => ({ ...old, ...patch }));
    msg("");
  };
  const unitsList = ["услуга", "м²", "м", "час", "точку"];
  const unitNames = [
    "Фиксированная цена",
    "За м²",
    "За метр",
    "За час",
    "За точку",
  ];
  function change(i, k, str) {
    update({
      variants: item.variants.map((a, j) =>
        i === j ? a.map((v, t) => (t === k ? str : v)) : a,
      ),
    });
  }
  async function photo() {
    try {
      wait(true);
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        base64: !!commit.remote,
      });
      if (!result.canceled)
        update({
          photo: commit.remote
            ? "data:image/jpeg;base64," + result.assets[0].base64
            : result.assets[0].uri,
        });
    } catch {
      msg("Не удалось открыть фото. Проверьте доступ к галерее.");
    } finally {
      wait(false);
    }
  }
  function save() {
    try {
      const normalized = {
        ...item,
        variants: item.variants.map(([label, v]) => [label, rubles(v)]),
      };
      const next = saveItem(db, normalized);
      const stored = original
        ? next.items.find((x) => x.id === original.id)
        : next.items[0];
      if (
        !commit.remote &&
        typeof item.photo === "string" &&
        item.photo !== original?.photo
      ) {
        const src = new File(item.photo),
          file = new File(
            Paths.document,
            "image-" + key() + (src.extension || ".jpg"),
          );
        src.copy(file);
        stored.photo = file.uri;
      }
      submitCommand(
        commit,
        "item",
        { ...normalized, photo: stored.photo },
        (confirmed) => {
          if (original || confirmed.member) navigation.goBack();
          else
            navigation.replace("Item", {
              id: confirmed.items[0].id,
              clientId: route.params?.clientId,
              fromCalc: route.params?.fromCalc,
            });
        },
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Отмена">
        <Link disabled={busy} onPress={save}>
          Сохранить
        </Link>
      </Bar>
      <Heading>{original ? "Изменить позицию" : "Новая позиция"}</Heading>
      <Row
        style={{ padding: 4, borderRadius: 14, backgroundColor: soft, gap: 0 }}
      >
        {["Товар", "Услуга"].map((l, i) => (
          <Tap
            key={l}
            accessibilityState={{ selected: item.service === !!i }}
            style={[
              flex,
              {
                borderRadius: 11,
                backgroundColor: item.service === !!i ? paper : soft,
              },
            ]}
            onPress={() => {
              if (item.service !== !!i)
                update({
                  service: !!i,
                  unit: i ? "услуга" : "шт.",
                  icon: i ? "tool" : "box",
                });
            }}
          >
            <T b center>
              {l}
            </T>
          </Tap>
        ))}
      </Row>
      {!!error && (
        <T color={rust} accessibilityRole="alert" style={{ marginTop: 12 }}>
          {error}
        </T>
      )}
      <Tap disabled={busy} style={{ marginVertical: 18 }} onPress={photo}>
        <Row style={{ justifyContent: "flex-start", gap: 15 }}>
          {item.photo != null ? (
            <Thumb item={item} size={74} />
          ) : (
            <View
              style={[
                styles.center,
                {
                  width: 74,
                  height: 74,
                  borderRadius: 14,
                  backgroundColor: "#efe4d4",
                },
              ]}
            >
              <Camera color={rust} size={27} />
            </View>
          )}
          <View style={{ gap: 6 }}>
            <T color={rust}>Выбрать фото</T>
            <Small>Необязательно</Small>
          </View>
        </Row>
      </Tap>
      <Small>Название</Small>
      <Field
        label="Название"
        value={item.name}
        set={(name) => update({ name })}
        maxLength={140}
        style={{ marginTop: 7, marginBottom: 18 }}
      />
      <Small>{item.service ? "Что входит в работу" : "Описание"}</Small>
      <Field
        label="Описание"
        value={item.desc}
        set={(desc) => update({ desc })}
        multiline
        maxLength={1200}
        style={{
          minHeight: 85,
          marginTop: 7,
          marginBottom: 18,
          textAlignVertical: "top",
        }}
      />
      {item.service && (
        <>
          <Small>Как считать стоимость</Small>
          <Row
            style={{
              flexWrap: "wrap",
              justifyContent: "flex-start",
              marginTop: 8,
            }}
          >
            {unitsList.map((unit, i) => (
              <Tap
                key={unit}
                accessibilityState={{ selected: item.unit === unit }}
                style={{
                  paddingHorizontal: 12,
                  borderRadius: 24,
                  backgroundColor: item.unit === unit ? ink : soft,
                }}
                onPress={() => update({ unit })}
              >
                <T b size={15} color={item.unit === unit ? paper : ink}>
                  {unitNames[i]}
                </T>
              </Tap>
            ))}
          </Row>
        </>
      )}
      <Hr space={20} />
      <Row>
        <T size={18} b>
          {item.variants.length === 1 ? "Цена" : "Варианты"}
        </T>
        <Small>₽ за {item.unit === "услуга" ? "услугу" : item.unit}</Small>
      </Row>
      <Small style={{ marginTop: 6, marginBottom: 14 }}>
        {item.variants.length === 1
          ? "Если цена одна, достаточно указать сумму."
          : "У каждого варианта своя цена."}
      </Small>
      {item.variants.map(([label, v], i) => (
        <Row key={i} style={{ marginBottom: 10, gap: 6 }}>
          {(item.variants.length > 1 || !!label) && (
            <Field
              label={"Вариант " + (i + 1)}
              placeholder="Вариант"
              style={flex}
              value={label}
              set={(s) => change(i, 0, s)}
            />
          )}
          <Field
            label={"Цена " + (i + 1)}
            numeric
            style={{
              width: item.variants.length === 1 && !label ? "100%" : "36%",
              textAlign: "right",
            }}
            placeholder="Цена"
            value={
              typeof v === "string"
                ? v
                : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, " ")
            }
            set={(s) => change(i, 1, s)}
          />
          {item.variants.length > 1 && (
            <Tap
              label="Убрать вариант"
              hitSlop={4}
              style={{ width: 32, alignItems: "center" }}
              onPress={() =>
                update({ variants: item.variants.filter((_, j) => j !== i) })
              }
            >
              <X size={16} color={sub} />
            </Tap>
          )}
        </Row>
      ))}
      <Link
        icon={Plus}
        style={{ alignSelf: "flex-start" }}
        onPress={() => update({ variants: [...item.variants, ["", ""]] })}
      >
        Добавить вариант
      </Link>
    </Page>
  );
}
export function Item({ navigation, route }) {
  const { db } = useStore(),
    item = db.items.find((x) => x.id === route.params.id);
  const [choice, set] = useState(route.params.variant ?? 0),
    [qty, amount] = useState(String(route.params.qty ?? 1));
  if (item?.archivedAt)
    return (
      <ArchiveCard
        navigation={navigation}
        route={{ params: { kind: "item", id: item.id } }}
      />
    );
  const v = choice < item.variants.length ? choice : 0;
  const rate = item.variants[v][1],
    n = quantityInput(qty),
    total = quantityPrice(rate, n);
  const ok = validQuantity(n, item.unit) && total >= 1 && total <= 1e9;
  return (
    <Page>
      <Bar
        back={
          route.params.search
            ? "Поиск"
            : route.params.fromCalc
              ? "Калькулятор"
              : "Каталог"
        }
      >
        <Link onPress={() => navigation.push("Editor", { id: item.id })}>
          Изменить
        </Link>
        {route.params.clientId != null && <CancelSale />}
      </Bar>
      <Row style={{ justifyContent: "flex-start", gap: 15, marginTop: 12 }}>
        <Thumb item={item} size={80} />
        <View style={flex}>
          <Small>{item.service ? "УСЛУГА" : "ТОВАР"}</Small>
          <T title size={27}>
            {item.name}
          </T>
        </View>
      </Row>
      {!!item.desc && (
        <T color={sub} style={{ marginTop: 19, lineHeight: 21 }}>
          {item.desc}
        </T>
      )}
      <Hr space={21} />
      <T b size={18}>
        {item.variants.length > 1 ? "Выберите вариант" : "Цена"}
      </T>
      {item.variants.map(([name, price], i) => (
        <Tap
          key={i}
          onPress={() => set(i)}
          accessibilityState={{ selected: v === i }}
          style={[styles.line, { paddingVertical: 13 }]}
        >
          <Row>
            <View
              style={[
                styles.center,
                {
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: v === i ? rust : sub,
                  backgroundColor: v === i ? rust : paper,
                  width: 21,
                  height: 21,
                },
              ]}
            >
              {v === i && <Check color={paper} size={14} />}
            </View>
            <T b color={v === i ? rust : ink} style={flex}>
              {name || item.name}
            </T>
            <View style={{ alignItems: "flex-end" }}>
              <T b>{money(price)}</T>
              <Small>за {item.unit === "услуга" ? "услугу" : item.unit}</Small>
            </View>
          </Row>
        </Tap>
      ))}
      {item.unit === "услуга" ? (
        <T style={{ marginVertical: 16 }}>1 услуга</T>
      ) : (
        <Row adapt style={{ marginVertical: 21 }}>
          <T b size={17}>
            {item.unit === "м²" ? "Площадь, м²" : "Количество, " + item.unit}
          </T>
          <Row style={{ backgroundColor: soft, borderRadius: 13, gap: 0 }}>
            <Tap
              label="Уменьшить"
              style={styles.circle}
              onPress={() =>
                amount(
                  String(Math.max(1, Math.round((n || 1) * 100 - 100) / 100)),
                )
              }
            >
              <Minus size={18} color={ink} />
            </Tap>
            <Field
              keyboardType={measured(item.unit) ? "decimal-pad" : "number-pad"}
              selectTextOnFocus
              label="Количество"
              value={qty}
              set={amount}
              style={{ width: 80, textAlign: "center", paddingHorizontal: 0 }}
            />
            <Tap
              label="Увеличить"
              style={styles.circle}
              onPress={() =>
                amount(String(Math.round((n || 0) * 100 + 100) / 100))
              }
            >
              <Plus size={18} color={ink} />
            </Tap>
          </Row>
        </Row>
      )}
      <Hr />
      <Row style={{ marginTop: 16 }}>
        <T size={17}>Стоимость</T>
        <T size={27} b>
          {ok ? money(total) : "—"}
        </T>
      </Row>
      <Small>
        {ok
          ? quantityLabel(qty, item.unit) + " × " + money(rate)
          : "Проверьте количество и стоимость."}
      </Small>
      <Button
        disabled={!ok}
        style={{ marginVertical: 20 }}
        onPress={() =>
          route.params.clientId
            ? navigation.push("Checkout", {
                item: item.id,
                qty: n,
                variant: v,
                clientId: route.params.clientId,
              })
            : navigation.push("Clients", {
                pick: true,
                product: { item: item.id, qty: n, variant: v },
              })
        }
      >
        {route.params.clientId ? "Выбрать условия" : "Выбрать покупателя"}
      </Button>
      <Small>
        Количество и вариант выбираются отдельно для каждого клиента.
      </Small>
      {!route.params.clientId &&
        !route.params.search &&
        !route.params.fromCalc && (
          <ArchiveLink kind="item" id={item.id} navigation={navigation} />
        )}
    </Page>
  );
}
