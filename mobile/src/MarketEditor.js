import React, { useState } from "react";
import { View, Alert } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import {
  ChevronLeft,
  Box,
  BriefcaseBusiness,
  ChevronRight,
} from "lucide-react-native";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import {
  T,
  Small,
  Row,
  Tap,
  Page,
  Field,
  Button,
  Link,
  Thumb,
  Sheet,
  styles,
  flex,
  ink,
  rust,
  useStore,
} from "./ui";
import { Problem } from "./SaleUI";
import { Toggle } from "./Controls";
import { useFormKeyboard } from "./FormKeyboard";
import { key, saveItem, money } from "./store.mjs";
import { submitCommand } from "./commands.mjs";
import { rubles } from "./rubles.mjs";
import {
  combinations,
  combinationLabel,
  normalize,
  matches,
} from "./market.mjs";
import {
  gray,
  primary,
  box,
  Title,
  Option,
  Chip,
  SearchField,
  Directory,
  PhoneDirectory,
  Values,
  categories,
  phones,
} from "./MarketFields";
const units = ["услуга", "м²", "м", "час", "точку"];
const unitNames = [
  "Фиксированная цена",
  "За м²",
  "За метр",
  "За час",
  "За точку",
];
const flow = {
  flexWrap: "wrap",
  justifyContent: "flex-start",
  gap: 8,
  marginVertical: 8,
};
function Header({ title, back }) {
  return (
    <Row style={{ marginBottom: 14 }}>
      <Tap
        label="Назад"
        onPress={back}
        style={[styles.circle, { backgroundColor: gray }]}
      >
        <ChevronLeft color={ink} size={19} />
      </Tap>
      <T b center size={19} style={flex}>
        {title}
      </T>
      <View style={{ width: 48 }} />
    </Row>
  );
}
function seed(original, service) {
  const m = original?.market;
  const variants = original?.variants ?? [["", ""]];
  const fields =
    m?.fields ??
    (!service && variants[0][0]
      ? [["Вариант", ...variants.map((v) => v[0])]]
      : []);
  return {
    name: original?.name ?? "",
    desc: original?.desc ?? "",
    category:
      m?.category ?? (original ? (service ? "Другое" : "Другой товар") : ""),
    service,
    unit: original?.unit ?? (service ? "услуга" : "шт."),
    photo: original?.photo,
    model: m?.model ?? "",
    fields,
    price: String(variants[0][1] || ""),
    rows: variants.map(([label, price], i) => ({
      label,
      price: String(price || ""),
      sku: "",
      enabled: true,
      ...m?.rows[i],
      stock: String(m?.rows[i]?.stock ?? ""),
    })),
    tracked: m ? m.rows.some((r) => r.stock !== null) : false,
  };
}
function assemble(state) {
  const { fields, rows, price, tracked, service } = state;
  if (service) return rows.map((r, i) => (i === 0 ? { ...r, price } : r));
  const existing = new Map(rows.map((r) => [normalize(r.label), r]));
  const labels = combinations(fields).map(combinationLabel);
  return labels.map((label) => {
    const old = existing.get(normalize(label));
    if (old)
      return {
        ...old,
        label,
        price: fields.length ? old.price || price : price,
      };
    return { label, price, sku: "", stock: tracked ? "0" : "", enabled: true };
  });
}
export function Editor({ route, navigation }) {
  const { db, commit } = useStore(),
    params = route.params ?? {};
  const original = db.items.find((i) => i.id === params.id);
  const [base] = useState(original);
  const [state, set] = useState(() =>
    seed(original, original?.service ?? !!params.service),
  );
  const [step, go] = useState(
    original && state.fields.length && params.stockVariant != null
      ? "prices"
      : original
        ? "form"
        : params.service === undefined
          ? "kind"
          : "directory",
  );
  const [busy, wait] = useState(false),
    [dirty, mark] = useState(false),
    [error, msg] = useState(""),
    [popup, open] = useState(null),
    [exit, leave] = useState(null);
  const { service, fields, category, rows, price, tracked } = state;
  const [filter, search] = useState(
      rows.length > 4 && params.stockVariant != null
        ? rows[params.stockVariant]?.label || ""
        : "",
    ),
    [page, paginate] = useState(0),
    [batch, setBatch] = useState("");
  const hits =
    step === "prices"
      ? rows
          .map((r, i) => ({ ...r, i }))
          .filter((r) => matches(filter, r.label, r.sku))
      : [];
  const chunk = hits.slice(page * 12, page * 12 + 12);
  const slots = tracked ? 3 : 2;
  const form = useFormKeyboard(
    step === "prices"
      ? 1 + chunk.length * slots
      : service
        ? 2 + rows.length
        : 3 + (fields.length ? 0 : tracked ? 2 : 1),
  );
  function change(patch) {
    set((old) => ({ ...old, ...patch }));
    msg("");
    mark(true);
  }
  function stage(next) {
    form.finish();
    msg("");
    go(next);
  }
  function updateRow(i, patch) {
    change({ rows: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  }
  function back() {
    if (step === "prices") return stage("form");
    if (step === "directory" && category) return stage("form");
    if (step === "directory" && params.service === undefined)
      return stage("kind");
    if (step === "form" && !base && !dirty) return stage("directory");
    navigation.goBack();
  }
  usePreventRemove(
    !exit &&
      (dirty || step === "prices" || (step === "directory" && !!category)),
    ({ data }) => {
      if (step === "prices" || (step === "directory" && category))
        return stage("form");
      Alert.alert(
        "Выйти без сохранения?",
        "Изменения карточки будут потеряны.",
        [
          { text: "Продолжить", style: "cancel" },
          {
            text: "Выйти",
            style: "destructive",
            onPress: () => leave(() => () => navigation.dispatch(data.action)),
          },
        ],
      );
    },
  );
  React.useEffect(() => {
    exit?.();
  }, [exit]);
  if (
    params.id &&
    (!original ||
      original.archivedAt ||
      base?.revision !== original.revision ||
      base?.catalogVersion !== original.catalogVersion)
  )
    return (
      <Page>
        <Header title="Позиция изменилась" back={() => navigation.goBack()} />
        <Small>Вернитесь в каталог и откройте карточку заново.</Small>
      </Page>
    );
  function categoryChoice(value) {
    const apply = () => {
      if (value !== category) {
        if (service)
          change({
            category: value,
            name: !state.name || state.name === category ? value : state.name,
          });
        else
          change({
            category: value,
            fields: [],
            model: "",
            tracked: base ? tracked : false,
          });
      }
      stage("form");
    };
    if (!service && category && category !== value && fields.length)
      Alert.alert(
        "Сменить категорию?",
        "Выбранные характеристики будут очищены.",
        [
          { text: "Отмена", style: "cancel" },
          { text: "Сменить", onPress: apply },
        ],
      );
    else apply();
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
        change({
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
  function applyField(field) {
    const [name, ...values] = field;
    const old = popup.field[0],
      next = fields.filter((f) => f[0] !== old);
    if (!name || next.some((f) => normalize(f[0]) === normalize(name)))
      throw Error("Укажите уникальное название.");
    if (values.length)
      next.splice(
        fields.findIndex((f) => f[0] === old) < 0
          ? next.length
          : fields.findIndex((f) => f[0] === old),
        0,
        field,
      );
    combinations(next);
    const patch = { fields: next };
    if (!fields.length && next.length && !base) patch.tracked = true;
    change(patch);
    open(null);
  }
  const options = categories.find(([c]) => c === category)?.[1] ?? [];
  const displayed = [
    ...options,
    ...fields.filter((f) => !options.some((o) => o[0] === f[0])),
  ];
  function submit() {
    form.finish();
    try {
      if (!state.name.trim() || !category.trim())
        throw Error("Укажите название и категорию.");
      if (
        (!service || price.trim() || state.unit !== "услуга") &&
        !(rubles(price) > 0 && rubles(price) < 1e8)
      )
        throw Error("Укажите целую цену от 1 до 99 999 999 ₽.");
      const list = assemble(state);
      if (fields.length && step !== "prices") {
        search("");
        paginate(0);
        setBatch("");
        const single =
          rows.length === 1 && rows[0].label === "" ? rows[0] : null;
        if (
          single &&
          (Number(single.stock) > 0 || (single.id && single.stock !== ""))
        ) {
          open({ transfer: list, source: single });
          return;
        }
        change({ rows: list });
        stage("prices");
        return;
      }
      const input = {
        name: state.name.trim(),
        desc: state.desc.trim(),
        service,
        unit: state.unit,
        icon: base?.icon ?? (service ? "tool" : "box"),
        photo: state.photo,
        ...(base ? { id: base.id, revision: base.revision } : {}),
        variants: list.map((r) => [
          r.label,
          service && list.length === 1 && !r.price.trim() ? 0 : rubles(r.price),
        ]),
        market: {
          category,
          model: state.model,
          fields,
          rows: list.map((r) => ({
            id: r.id,
            sku: r.sku.trim(),
            enabled: r.enabled,
            stock: !service && tracked ? rubles(r.stock || "0") : null,
          })),
        },
      };
      saveItem(db, input);
      if (
        !commit.remote &&
        typeof state.photo === "string" &&
        state.photo !== base?.photo
      ) {
        const src = new File(state.photo),
          file = new File(
            Paths.document,
            "image-" + key() + (src.extension || ".jpg"),
          );
        src.copy(file);
        input.photo = file.uri;
      }
      wait(true);
      submitCommand(
        commit,
        "item",
        input,
        (confirmed) => {
          mark(false);
          leave(() => () => {
            if (base || (confirmed.member && !params.clientId))
              navigation.goBack();
            else if (confirmed.member)
              navigation.replace("StaffVariant", {
                item: confirmed.items[0].id,
                clientId: params.clientId,
                estimate: params.estimate,
              });
            else
              navigation.replace("Item", {
                id: confirmed.items[0].id,
                clientId: params.clientId,
                estimate: params.estimate,
                fromCalc: params.fromCalc,
              });
          });
        },
        (e) => {
          wait(false);
          msg(e);
        },
      );
    } catch (e) {
      wait(false);
      msg(e.message);
    }
  }
  if (step === "kind")
    return (
      <Page bg="#fff">
        <Header title="Добавить в каталог" back={back} />
        <T size={31} b style={{ marginVertical: 20, letterSpacing: -1.3 }}>
          Что добавляем?
        </T>
        {[
          [Box, "Товар", "Выберите категорию и варианты"],
          [BriefcaseBusiness, "Услуга", "Выберите сферу и укажите услугу"],
        ].map(([Icon, title, detail], i) => (
          <Tap
            key={title}
            label={title}
            style={[styles.line, { paddingVertical: 22 }]}
            onPress={() => {
              set(seed(null, !!i));
              stage("directory");
            }}
          >
            <Row>
              <View
                style={[
                  styles.circle,
                  { backgroundColor: "#f5eee8", borderRadius: 13 },
                ]}
              >
                <Icon size={24} color={rust} />
              </View>
              <View style={[flex, { gap: 5 }]}>
                <T b size={20}>
                  {title}
                </T>
                <Small>{detail}</Small>
              </View>
              <ChevronRight size={18} color={ink} />
            </Row>
          </Tap>
        ))}
      </Page>
    );
  if (step === "directory")
    return (
      <Page bg="#fff" key="directory">
        <Header
          title={service ? "Сфера услуг" : "Категория товара"}
          back={back}
        />
        <Directory service={service} items={db.items} choose={categoryChoice} />
      </Page>
    );
  const button = (
    <>
      <Problem message={error} />
      <Button disabled={busy} onPress={submit} style={primary}>
        {step === "form" && fields.length
          ? "Цены и остатки · " + combinations(fields).length
          : service
            ? "Сохранить услугу"
            : "Сохранить товар"}
      </Button>
    </>
  );
  if (step === "prices")
    return (
      <Page bg="#fff" key="prices" form={form}>
        <Header title="Цены и остатки" back={back} />
        <Row style={[box, { padding: 16 }]}>
          <T b>{state.name}</T>
          <Small>Вариантов · {rows.length}</Small>
        </Row>
        <Toggle
          label="Складской учёт"
          value={tracked}
          set={(tracked) => change({ tracked })}
        />
        {rows.length > 4 && (
          <SearchField
            value={filter}
            label="Вариант или артикул"
            set={(s) => {
              search(s);
              paginate(0);
            }}
          />
        )}
        <Row adapt>
          <Field
            {...form.input(0)}
            numeric
            style={[box, flex]}
            value={batch}
            set={setBatch}
            label="Общая цена"
            placeholder="Общая цена, ₽"
          />
          <Link
            disabled={!hits.length || !rubles(batch)}
            onPress={() => {
              const selected = new Set(hits.map((h) => h.i));
              change({
                rows: rows.map((r, i) =>
                  selected.has(i) ? { ...r, price: batch } : r,
                ),
              });
              setBatch("");
            }}
          >
            Применить · {hits.length}
          </Link>
        </Row>
        {chunk.map(({ label, price, stock, sku, enabled, i }, j) => (
          <View key={i} style={[styles.line, { paddingVertical: 12, gap: 7 }]}>
            <T b>{label}</T>
            <Row adapt>
              {[
                ["Цена", "₽", price, "price"],
                ...(tracked ? [["Остаток", "шт.", stock, "stock"]] : []),
              ].map(([l, u, v, k], idx) => (
                <View key={k} style={flex}>
                  <Small>
                    {l}, {u}
                  </Small>
                  <Field
                    {...form.input(1 + j * slots + idx)}
                    numeric
                    label={l + " " + (i + 1)}
                    style={box}
                    value={v}
                    selectTextOnFocus
                    set={(s) => updateRow(i, { [k]: s })}
                  />
                </View>
              ))}
            </Row>
            <Row adapt>
              <Field
                {...form.input((j + 1) * slots, true)}
                label={"Артикул " + (i + 1)}
                style={[box, flex]}
                value={sku}
                set={(v) => updateRow(i, { sku: v })}
                placeholder="Артикул · авто"
              />
              <Toggle
                label="В продаже"
                value={enabled}
                set={(v) => updateRow(i, { enabled: v })}
              />
            </Row>
          </View>
        ))}
        {hits.length === 0 && <Small>Нет совпадений</Small>}
        {hits.length > 12 && (
          <Row>
            <Link disabled={!page} onPress={() => paginate(page - 1)}>
              Назад
            </Link>
            <Small>
              {page + 1} / {Math.ceil(hits.length / 12)}
            </Small>
            <Link
              disabled={(page + 1) * 12 >= hits.length}
              onPress={() => paginate(page + 1)}
            >
              Дальше
            </Link>
          </Row>
        )}
        {button}
      </Page>
    );
  const phone = category === "Смартфоны";
  return (
    <Page bg="#fff" key="form" form={form}>
      <Header
        title={
          base ? "Изменить позицию" : service ? "Новая услуга" : "Новый товар"
        }
        back={back}
      />
      <Option
        title={category}
        note={service ? "Сфера услуг" : "Категория"}
        choose={() => stage("directory")}
      />
      {phone && (
        <Option
          title="Справочник телефонов"
          note={phones.length + " моделей · Поиск по бренду и коду"}
          choose={() => {
            form.finish();
            open({ phones: true });
          }}
        />
      )}
      <Row adapt style={{ marginVertical: 17, alignItems: "stretch" }}>
        <View style={{ flex: 1.6, gap: 7 }}>
          <Small>{service ? "Название услуги" : "Название"}</Small>
          <Field
            {...form.input(0, true)}
            style={box}
            value={state.name}
            label="Название"
            set={(name) => change({ name, model: "" })}
            maxLength={140}
          />
        </View>
        <View style={[flex, { gap: 7 }]}>
          <Small>Цена, ₽</Small>
          <Field
            {...form.input(1)}
            style={box}
            label="Цена, ₽"
            numeric
            value={price}
            set={(price) => change({ price })}
            placeholder={service ? "Позже" : "Цена"}
          />
        </View>
      </Row>
      {service ? (
        <>
          {state.unit === "услуга" && rows.length === 1 && (
            <Small>Можно указать цену при оформлении.</Small>
          )}
          {rows.slice(1).map((r, j) => (
            <View key={j}>
              <Small>{r.label}</Small>
              <Field
                {...form.input(j + 2)}
                label={"Цена " + (j + 2)}
                numeric
                value={r.price}
                set={(price) => updateRow(j + 1, { price })}
              />
            </View>
          ))}
          <Small style={{ marginVertical: 10 }}>Описание</Small>
          <Field
            {...form.input(rows.length + 1, true)}
            multiline
            style={[box, { minHeight: 88 }]}
            value={state.desc}
            label="Описание"
            placeholder="Что входит в услугу"
            set={(desc) => change({ desc })}
            maxLength={1200}
          />
          <Option
            title="Расчёт стоимости"
            detail={unitNames[units.indexOf(state.unit)]}
            choose={() => open({ units: true })}
          />
        </>
      ) : (
        <>
          <Row>
            <Title>Характеристики</Title>
            <Link onPress={() => open({ field: [""], custom: true })}>
              Своя
            </Link>
          </Row>
          {displayed.map(([title, ...opts]) => {
            const chosen = fields.find((f) => f[0] === title);
            return (
              <Option
                key={title}
                title={title}
                note={
                  chosen
                    ? chosen.slice(1).join(" · ")
                    : opts.slice(0, 3).join(" · ") +
                      (opts.length > 3 ? "…" : "")
                }
                detail={chosen ? String(chosen.length - 1) : ""}
                choose={() => {
                  form.finish();
                  open({
                    field: chosen ?? [title],
                    options: opts,
                    custom: !options.some((o) => o[0] === title),
                  });
                }}
              />
            );
          })}
          {!fields.length && (
            <>
              <Toggle
                label="Складской учёт"
                value={tracked}
                set={(v) => change({ tracked: v })}
              />
              {tracked && (
                <>
                  <Small>Остаток, шт.</Small>
                  <Field
                    {...form.input(2)}
                    style={box}
                    label="Остаток"
                    numeric
                    value={rows[0].stock}
                    set={(stock) => updateRow(0, { stock })}
                    placeholder="0"
                  />
                </>
              )}
              <Small style={{ marginVertical: 7 }}>Артикул</Small>
              <Field
                {...form.input(tracked ? 3 : 2, true)}
                style={box}
                label="Артикул"
                value={rows[0].sku}
                set={(sku) => updateRow(0, { sku })}
                placeholder="Автоматически"
              />
            </>
          )}
          <Small style={{ marginVertical: 8 }}>Описание</Small>
          <Field
            {...form.input(fields.length ? 2 : tracked ? 4 : 3, true)}
            style={box}
            label="Описание"
            multiline
            value={state.desc}
            set={(desc) => change({ desc })}
            maxLength={1200}
          />
        </>
      )}
      <Row style={{ marginTop: 8 }}>
        {state.photo != null && <Thumb item={state} size={48} />}
        <Link disabled={busy} onPress={photo}>
          {state.photo != null ? "Изменить фото" : "Выбрать фото"}
        </Link>
      </Row>
      {button}
      {base && !db.member && db.stockLog?.some((l) => l.itemId === base.id) && (
        <Link onPress={() => open({ history: true })}>Движения склада</Link>
      )}
      {popup?.phones && (
        <PhoneDirectory
          close={() => open(null)}
          choose={(name) => {
            change({ name, model: name });
            open(null);
          }}
        />
      )}
      {popup?.field && (
        <Values
          {...popup}
          model={phone ? state.name : ""}
          close={() => open(null)}
          apply={applyField}
        />
      )}
      <Sheet
        show={popup?.units}
        title="Как считать стоимость"
        close={() => open(null)}
      >
        {unitNames.map((n, i) => (
          <Option
            key={n}
            title={n}
            selected={units[i] === state.unit}
            choose={() => {
              change({ unit: units[i] });
              open(null);
            }}
          />
        ))}
      </Sheet>
      <Sheet
        show={popup?.transfer}
        title="Перенести остаток"
        close={() => open(null)}
      >
        <Small>
          Выберите один вариант для остатка · {popup?.source?.stock} шт.
        </Small>
        {popup?.transfer?.map((r) => (
          <Option
            key={r.label}
            title={r.label}
            choose={() => {
              change({
                rows: popup.transfer.map((x) =>
                  x === r
                    ? { ...popup.source, label: x.label, price: x.price }
                    : x,
                ),
              });
              open(null);
              stage("prices");
            }}
          />
        ))}
      </Sheet>
      <Sheet
        show={popup?.history}
        title="Движения склада"
        close={() => open(null)}
      >
        {popup?.history &&
          db.stockLog
            .filter((l) => l.itemId === base.id)
            .reverse()
            .map((l, i) => (
              <View
                style={[styles.line, { paddingVertical: 12, gap: 4 }]}
                key={i}
              >
                <Row adapt>
                  <T b>
                    {l.reason}
                    {l.dealId ? " · № " + l.dealId : ""}
                  </T>
                  <T b>
                    {l.delta > 0 ? "+" : ""}
                    {l.delta} шт.
                  </T>
                </Row>
                <Small>
                  {l.sku} · {l.date} · {l.actor}
                </Small>
              </View>
            ))}
      </Sheet>
    </Page>
  );
}
