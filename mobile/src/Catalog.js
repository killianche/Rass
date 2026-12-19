import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePreventRemove } from "@react-navigation/native";
import { CatalogActions, showcaseList, Status } from "./CatalogActions";
import { statusOf, statuses } from "./bulk.mjs";
import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  Plus,
  Minus,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import { PickSeveral, selectionParams } from "./Basket";
import { rubles } from "./rubles.mjs";
import {
  quantityPrice,
  quantityInput,
  validQuantity,
  measured,
  money,
  quantityLabel,
  saleLine,
} from "./store.mjs";
import { ArchiveLink, ArchiveNotice, ArchiveCard } from "./Archive";
import { CancelSale, Step } from "./SaleUI";
import { useFormKeyboard } from "./FormKeyboard";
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
  Thumb,
  Surface,
  ChoiceRow,
  Tap,
  useStore,
  styles,
  flex,
  rust,
  ink,
  paper,
  sub,
  soft,
  Sheet,
} from "./ui";
import {
  combinations,
  categoryOf,
  normalize,
  searchCatalog,
  findVariant,
  displayPrice,
  available,
  variantRow,
  negotiable,
} from "./market.mjs";
import {
  SearchField,
  Option,
  Chip,
  Title,
  muted,
  line,
  dark,
} from "./MarketFields";
export { Editor } from "./MarketEditor";
export function ProductRow({
  item,
  qty,
  variant = 0,
  choose,
  picker,
  price,
  manage,
  checked,
}) {
  const [label, value] = item.variants[variant],
    meta = variantRow(item, variant);
  const listed = displayPrice(item);
  const detail = qty
    ? [label, quantityLabel(qty, item.unit), meta?.sku]
        .filter(Boolean)
        .join(" · ")
    : picker
      ? label || item.unit
      : item.market?.category || categoryOf(item);
  const amount = qty
    ? (price ?? quantityPrice(value, qty))
    : picker
      ? value
      : listed.price;
  const empty = !qty && (picker ? !available(item, variant) : listed.empty);
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 339;
  const row = (
    <Row adapt>
      <Row style={{ flexShrink: 1, gap: 12, justifyContent: "flex-start" }}>
        {checked !== undefined && (
          <View
            style={[
              styles.center,
              {
                width: 23,
                height: 23,
                borderWidth: 1,
                borderColor: checked ? ink : sub,
                borderRadius: 12,
                backgroundColor: checked ? ink : "#fff",
              },
            ]}
          >
            {checked && <Check size={16} color="#fff" />}
          </View>
        )}
        <Thumb item={item} size={picker ? 48 : 57} />
        <View style={{ gap: 5, flexShrink: 1 }}>
          <T b>{item.name}</T>
          {manage ? (
            <Status item={item} />
          ) : (
            <Small color={muted} size={14}>
              {detail}
            </Small>
          )}
        </View>
      </Row>
      <Row
        style={[
          { flexShrink: 1 },
          !stacked && !!amount && { flexShrink: 0, maxWidth: "45%" },
          stacked && {
            paddingLeft:
              (picker ? 48 : 57) + 12 + (checked !== undefined ? 35 : 0),
          },
        ]}
      >
        <View
          style={{
            alignItems: stacked ? "flex-start" : "flex-end",
            flexShrink: 1,
          }}
        >
          <T b size={16}>
            {amount
              ? (!qty && !picker && listed.from ? "от " : "") + money(amount)
              : "По договорённости"}
          </T>
          {empty &&
          (!manage || !["disabled", "trash"].includes(statusOf(item))) ? (
            <Small size={14} color={rust}>
              Нет в наличии
            </Small>
          ) : !qty &&
            !picker &&
            item.unit !== "шт." &&
            item.unit !== "услуга" ? (
            <Small>за {item.unit}</Small>
          ) : null}
        </View>
        {choose && !picker && checked === undefined && (
          <ChevronRight color={ink} size={16} />
        )}
      </Row>
    </Row>
  );
  const style = [styles.line, { paddingVertical: 13, borderColor: line }];
  return choose ? (
    <Tap
      style={style}
      onPress={choose}
      {...(checked !== undefined
        ? { accessibilityRole: "checkbox", accessibilityState: { checked } }
        : {})}
    >
      {row}
    </Tap>
  ) : (
    <View style={style}>{row}</View>
  );
}
function CatalogFilter({ label, value, active, expanded, onPress, children }) {
  const { width } = useWindowDimensions();
  return (
    <Tap
      label={label}
      accessibilityValue={{ text: value }}
      accessibilityState={{ selected: active, expanded }}
      onPress={onPress}
      style={{ maxWidth: "100%", minWidth: 48, minHeight: 48 }}
    >
      <View
        style={{
          justifyContent: "center",
          minHeight: 34,
          borderRadius: 18,
          paddingHorizontal: width < 360 ? 8 : 12,
          paddingVertical: 6,
          backgroundColor: active ? dark : paper,
          borderColor: active ? dark : line,
          borderWidth: 1,
        }}
      >
        <T center b size={14} color={active ? paper : ink}>
          {children}
        </T>
      </View>
    </Tap>
  );
}

const orders = [
  { label: "По умолчанию", short: "Порядок" },
  { label: "Сначала дешевле", short: "Дешевле" },
  { label: "Сначала дороже", short: "Дороже" },
  { label: "По алфавиту", short: "А–Я" },
];
export function Catalog({ navigation, route, staffHeader }) {
  const { db } = useStore(),
    [q, search] = useState(""),
    [category, setCategory] = useState(""),
    [order, sort] = useState(0),
    [popup, open] = useState(""),
    [keyword, query] = useState("");
  const clientId = route.params?.clientId,
    staff = !!db.member;
  const manage = !clientId && (!staff || db.member.rights.includes("catalog"));
  const [status, showStatus] = useState(""),
    [selection, select] = useState(null),
    [batch, setBatch] = useState(null);
  const safe = useSafeAreaInsets(),
    trash = status === "trash";
  const active = React.useMemo(
    () =>
      db.items.filter((x) =>
        manage
          ? status
            ? statusOf(x) === status
            : !x.archivedAt
          : !x.archivedAt && x.visibility !== "disabled",
      ),
    [db.items, manage, status],
  );
  const categoryNames = React.useMemo(
    () => new Set(active.map(categoryOf)),
    [active],
  );
  const cat = categoryNames.has(category) ? category : "";
  const preview = popup === "preview";
  const { width, fontScale } = useWindowDimensions();
  const items = React.useMemo(
    () => searchCatalog(active, q, cat, order, trash),
    [active, q, cat, order, trash],
  );
  const needle = normalize(keyword);
  const categories =
    popup === "category"
      ? [...categoryNames].filter((name) => normalize(name).includes(needle))
      : [];
  const selected = selection ? items.filter((i) => selection.has(i.id)) : [];
  const selectionLabel = selection ? "Отмена" : "Выбрать";
  React.useEffect(() => {
    if (selection && selected.length !== selection.size)
      select(new Set(selected.map((i) => i.id)));
  }, [items, selection]);
  function toggle(id) {
    const next = new Set(selection);
    if (!next.delete(id)) next.add(id);
    select(next);
  }
  function reset(value = "") {
    showStatus(value);
    setCategory("");
    search("");
    select(null);
  }
  usePreventRemove(!!selection || trash, () => {
    if (batch) setBatch(null);
    else if (selection) select(null);
    else reset();
  });
  const add = () =>
    navigation.push(
      "Editor",
      clientId ? { clientId, estimate: route.params?.estimate } : undefined,
    );
  const close = () => {
    open("");
    query("");
  };
  if (clientId && !active.length) {
    const canCreate = !staff || db.member.rights.includes("catalog");
    return (
      <Page bg="#fff">
        <Step n={2} />
        <Heading>Товар или услуга</Heading>
        {canCreate ? (
          <>
            <Small>Добавьте первую позицию для этой рассрочки.</Small>
            <Option
              title="Товар"
              note="Категория, характеристики и цена"
              choose={() =>
                navigation.push("Editor", {
                  clientId,
                  service: false,
                  estimate: route.params?.estimate,
                })
              }
            />
            <Option
              title="Услуга"
              note="Сфера услуг и стоимость"
              choose={() =>
                navigation.push("Editor", {
                  clientId,
                  service: true,
                  estimate: route.params?.estimate,
                })
              }
            />
          </>
        ) : (
          <Small>Нет доступных позиций. Обратитесь к владельцу магазина.</Small>
        )}
      </Page>
    );
  }
  const header = (
    <>
      {clientId ? (
        <>
          <Step n={2} />
          <Heading>Товар или услуга</Heading>
        </>
      ) : (
        <>
          {staffHeader}
          <Row style={{ flexWrap: "wrap" }}>
            <Row style={{ gap: 0, maxWidth: "100%" }}>
              {!staffHeader && (
                <Tap
                  label="Назад"
                  onPress={() => navigation.goBack()}
                  style={{ width: 48, marginLeft: -14, alignItems: "center" }}
                >
                  <ChevronLeft size={24} color={ink} />
                </Tap>
              )}
              <T
                accessibilityRole="header"
                size={width < 360 ? 25 : 31}
                b
                style={{ letterSpacing: -1.25 }}
              >
                {trash ? "Корзина" : "Каталог"}
              </T>
            </Row>
            <Row style={{ marginLeft: "auto", flexShrink: 1, gap: 8 }}>
              {manage && (
                <Surface style={{ borderRadius: 24 }}>
                  <Tap
                    label={selectionLabel}
                    accessibilityHint={
                      selection
                        ? "Снять отметки и выйти из режима выбора"
                        : "Выбрать несколько товаров и услуг"
                    }
                    onPress={() => select(selection ? null : new Set())}
                    style={{
                      minWidth: width < 360 ? 84 : 104,
                      paddingHorizontal: width < 360 ? 9 : 16,
                      paddingVertical: 10,
                    }}
                  >
                    <T b center size={16} color={selection ? rust : ink}>
                      {selectionLabel}
                    </T>
                  </Tap>
                </Surface>
              )}
              {manage && !selection && !trash && (
                <Add
                  label={staff ? "Добавить позицию" : "Новая позиция"}
                  onPress={add}
                />
              )}
            </Row>
          </Row>
          {!staff && (
            <ArchiveNotice
              navigation={navigation}
              route={route}
              restoreFilters={() => {
                search(q);
                setCategory(category);
                sort(order);
              }}
            />
          )}
        </>
      )}
      <SearchField
        value={q}
        set={search}
        label={clientId ? "Названия и варианты" : "Название или вариант"}
        hint={
          width / fontScale < 350
            ? "Товар или услуга"
            : "Товар, услуга или характеристика"
        }
      />
      {clientId && (
        <Row adapt>
          <PickSeveral
            navigation={navigation}
            clientId={clientId}
            estimate={route.params?.estimate}
          />
          {(!staff || db.member.rights.includes("catalog")) && (
            <Link onPress={add}>Добавить в каталог</Link>
          )}
        </Row>
      )}
      {(active.length > 0 || status || (manage && !staff)) && (
        <Row style={{ flexWrap: "wrap", justifyContent: "flex-start", gap: 7 }}>
          {manage && (
            <CatalogFilter
              label="Статус"
              value={statuses[status] ?? "Все статусы"}
              active={!!status}
              expanded={popup === "status"}
              onPress={() => open("status")}
            >
              {statuses[status] ?? "Все статусы"}
            </CatalogFilter>
          )}
          {categoryNames.size > 1 && (
            <CatalogFilter
              label="Категория"
              value={cat || "Все категории"}
              active={!!cat}
              expanded={popup === "category"}
              onPress={() => open("category")}
            >
              {cat || "Категория"}
            </CatalogFilter>
          )}
          <CatalogFilter
            label="Порядок"
            value={orders[order].label}
            active={!!order}
            expanded={popup === "order"}
            onPress={() => open("order")}
          >
            {orders[order].short}
          </CatalogFilter>
        </Row>
      )}
      {selection && (
        <Row adapt style={{ marginVertical: 9 }}>
          <T b>
            Выбрано {selected.length} из {items.length}
          </T>
          <Link
            disabled={!items.length}
            onPress={() =>
              select(
                new Set(
                  selected.length === items.length
                    ? []
                    : items.map((i) => i.id),
                ),
              )
            }
          >
            {!!items.length && selected.length === items.length
              ? "Снять выбор"
              : "Выбрать все"}
          </Link>
        </Row>
      )}
    </>
  );
  return (
    <>
      <Page
        bg="#fff"
        refresh={!clientId}
        list={{
          data: items,
          keyExtractor: (x) => String(x.id),
          initialNumToRender: 10,
          windowSize: 5,
          ListHeaderComponent: header,
          ListEmptyComponent: (
            <View>
              <Small>
                {trash
                  ? "Корзина пуста"
                  : status
                    ? "Позиции не найдены"
                    : active.length
                      ? "Позиции не найдены"
                      : "Добавьте первую позицию в каталог."}
              </Small>
              {active.length || status ? (
                <Link
                  onPress={() => {
                    reset();
                  }}
                >
                  Сбросить фильтры
                </Link>
              ) : (
                (!staff || db.member.rights.includes("catalog")) && (
                  <Link onPress={add}>Добавить в каталог</Link>
                )
              )}
            </View>
          ),
          renderItem: ({ item: x }) => (
            <ProductRow
              item={x}
              manage={manage}
              checked={selection ? selection.has(x.id) : undefined}
              choose={() => {
                if (selection) return toggle(x.id);
                if (trash)
                  return navigation.push("ArchiveCard", {
                    kind: "item",
                    id: x.id,
                  });
                const variant = findVariant(x, q);
                const opts = q.trim() || x.market ? { variant } : {};
                if (staff)
                  return clientId
                    ? navigation.push("StaffVariant", {
                        ...route.params,
                        item: x.id,
                        ...opts,
                      })
                    : navigation.push("Editor", { id: x.id });
                navigation.push("Item", { id: x.id, clientId, ...opts });
              }}
            />
          ),
        }}
      />
      {selection && (
        <View
          style={{
            paddingHorizontal: 20,
            paddingBottom: Math.max(12, safe.bottom),
            paddingTop: 10,
            backgroundColor: "#fff",
          }}
        >
          <Button
            disabled={!selected.length}
            onPress={() => setBatch(selected)}
          >
            Действия · {selected.length}
          </Button>
        </View>
      )}
      {batch && (
        <CatalogActions
          items={batch}
          close={() => setBatch(null)}
          finish={() => {
            setBatch(null);
            select(null);
          }}
        />
      )}
      <Sheet
        title={preview ? "Витрина магазина" : "Статус"}
        show={popup === "status" || preview}
        close={close}
        list={preview ? showcaseList(db) : undefined}
      >
        {["", "shown", "hidden", "disabled", ...(!staff ? ["trash"] : [])].map(
          (k) => (
            <ChoiceRow
              glass
              key={k}
              title={statuses[k] ?? "Все статусы"}
              selected={status === k}
              onPress={() => {
                if (k !== status && (k === "trash" || trash)) reset(k);
                else if (k !== status) {
                  showStatus(k);
                  setCategory("");
                }
                close();
              }}
            />
          ),
        )}
        <Link color={ink} onPress={() => open("preview")}>
          Витрина
        </Link>
      </Sheet>
      <Sheet title="Категория" show={popup === "category"} close={close}>
        <SearchField label="Найти категорию" value={keyword} set={query} />
        {["", ...categories].map((x) => (
          <ChoiceRow
            glass
            key={x}
            title={x || "Все категории"}
            selected={cat === x}
            onPress={() => {
              setCategory(x);
              close();
            }}
          />
        ))}
        {!categories.length && (
          <Small center style={{ paddingVertical: 16 }}>
            Категория не найдена
          </Small>
        )}
      </Sheet>
      <Sheet title="Сортировка" show={popup === "order"} close={close}>
        {orders.map(({ label }, i) => (
          <ChoiceRow
            glass
            key={label}
            title={label}
            selected={i === order}
            onPress={() => {
              sort(i);
              close();
            }}
          />
        ))}
      </Sheet>
    </>
  );
}
export function Configuration({ item, index, select }) {
  const { fields } = item.market;
  const combos = React.useMemo(() => combinations(fields), [fields]);
  const values = combos[index] ?? combos[0];
  const change = (i, value) =>
    select(
      combos.findIndex((row) =>
        row.every((v, j) => v === (i === j ? value : values[j])),
      ),
    );
  return (
    <>
      {fields.map(([name, ...options], i) => (
        <View key={name}>
          <Title>{name}</Title>
          <Row
            style={{ flexWrap: "wrap", justifyContent: "flex-start", gap: 7 }}
          >
            {options.map((option) => (
              <Chip
                key={option}
                value={option}
                active={values[i] === option}
                choose={() => change(i, option)}
              />
            ))}
          </Row>
        </View>
      ))}
    </>
  );
}
export function Item({ navigation, route }) {
  const { db } = useStore(),
    item = db.items.find((x) => x.id === route.params.id);
  const [choice, set] = useState(
      () => route.params.variant ?? (item?.market ? findVariant(item) : 0),
    ),
    [qty, amount] = useState(String(route.params.qty ?? 1));
  const [agreed, agree] = useState("");
  const form = useFormKeyboard(1);
  const staff = !!db.member;
  if (!item)
    return (
      <Page>
        <Small>Позиция недоступна.</Small>
      </Page>
    );
  if (item?.archivedAt)
    return (
      <ArchiveCard
        navigation={navigation}
        route={{ params: { kind: "item", id: item.id } }}
      />
    );
  const v = choice < item.variants.length ? choice : 0;
  const missing = v < 0 || variantRow(item, v)?.enabled === false;
  const ask = negotiable(item);
  const rate = ask ? rubles(agreed) : item.variants[v]?.[1],
    n = quantityInput(qty),
    total = quantityPrice(rate, n);
  const ok =
    available(item, v, n) &&
    validQuantity(n, item.unit) &&
    total >= 1 &&
    total <= 1e9;
  return (
    <Page form={form}>
      {staff ? (
        <Step n={2} />
      ) : (
        <Bar
          back={
            route.params.search
              ? "Поиск"
              : route.params.fromCalc
                ? "Калькулятор"
                : "Каталог"
          }
        >
          {!route.params.clientId && (
            <Link onPress={() => navigation.push("Editor", { id: item.id })}>
              Изменить
            </Link>
          )}
          {route.params.clientId != null && <CancelSale />}
        </Bar>
      )}
      <Row style={{ justifyContent: "flex-start", gap: 15, marginTop: 12 }}>
        <Thumb item={item} size={80} />
        <View style={flex}>
          <Small>{item.service ? "УСЛУГА" : "ТОВАР"}</Small>
          <T title size={27}>
            {item.name}
          </T>
        </View>
      </Row>
      {item.visibility === "disabled" && (
        <Small color={rust}>Отключено для новых продаж</Small>
      )}
      {!!item.desc && (
        <T color={sub} style={{ marginTop: 19, lineHeight: 21 }}>
          {item.desc}
        </T>
      )}
      <Hr space={21} />
      <T b size={18}>
        {item.variants.length > 1 ? "Выберите вариант" : "Цена"}
      </T>
      {ask ? (
        <Field
          {...form.input(0)}
          label="Стоимость услуги, ₽"
          numeric
          value={agreed}
          set={agree}
          style={{ marginVertical: 12 }}
          placeholder="Стоимость услуги, ₽"
        />
      ) : item.market?.fields.length ? (
        <Configuration
          key={item.revision}
          item={item}
          index={v}
          select={(i) => {
            set(i);
            amount("1");
          }}
        />
      ) : (
        item.variants.map(([name, price], i) => (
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
                <Small>
                  за {item.unit === "услуга" ? "услугу" : item.unit}
                </Small>
              </View>
            </Row>
          </Tap>
        ))
      )}
      {item.market && !ask && (
        <View style={{ marginTop: 16, gap: 6 }}>
          {missing ? (
            <Small color={rust}>Нет такого варианта</Small>
          ) : (
            <>
              <Row adapt>
                <Small>Артикул · {variantRow(item, v).sku}</Small>
                <T b>{money(rate)}</T>
              </Row>
              {variantRow(item, v).stock != null && (
                <Small color={available(item, v, n) ? sub : rust}>
                  {variantRow(item, v).stock
                    ? "В наличии · " + variantRow(item, v).stock + " шт."
                    : "Нет в наличии"}
                </Small>
              )}
            </>
          )}
          {!available(item, v) &&
            item.variants.map(
              ([label, price], j) =>
                available(item, j) && (
                  <Link
                    key={j}
                    onPress={() => {
                      set(j);
                      amount("1");
                    }}
                  >
                    {label} · {money(price)}
                  </Link>
                ),
            )}
        </View>
      )}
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
              {...form.input(0)}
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
        onPress={() => {
          const product =
            item.market || ask
              ? selectionParams([saleLine(item, v, n, total)])
              : { item: item.id, qty: n, variant: v };
          const estimate = route.params.estimate;
          if (estimate) {
            const { base, ...rest } = estimate;
            Object.assign(product, rest);
            if (estimate.depositRate != null)
              product.deposit = Math.round(
                (estimate.depositRate * total) / 100,
              );
            if (base !== total) delete product.fixed;
          }
          if (route.params.clientId)
            navigation.push("Checkout", {
              ...product,
              clientId: route.params.clientId,
            });
          else navigation.push("Clients", { pick: true, product });
        }}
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
