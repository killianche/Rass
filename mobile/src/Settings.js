export { Pricing } from "./Pricing";
import { PriceChoice } from "./Pricing";
import { availablePricing, priceAllowed, pricingLabels } from "./store.mjs";
import { OwnerStart } from "./Welcome";
import { submitCommand } from "./commands.mjs";
import React, { useState } from "react";
import { View, Alert } from "react-native";
import {
  Store as StoreIcon,
  UserRound,
  Phone,
  ChevronRight,
} from "lucide-react-native";
import {
  Page,
  Bar,
  Row,
  Heading,
  Small,
  Pair,
  T,
  Button,
  Link,
  Add,
  Tap,
  Field,
  ink,
  sub,
  soft,
  flex,
  white,
  dim,
  gold,
  styles,
  useStore,
} from "./ui";
import { Problem, sale } from "./SaleUI";
import { Input, Toggle, MenuRow } from "./Controls";
import {
  shopInfo,
  validPhone,
  shopIndex,
  addShop,
  editShop,
  templates,
  defaultPlan,
} from "./shops.mjs";
import { quote, money } from "./store.mjs";
const training = "Учебный код · 1624. СМС не отправляются.";
function useForm(initial) {
  const [values, change] = useState(initial),
    [error, set] = useState("");
  function bind(k) {
    return {
      value: values[k],
      set: (v) => {
        change({ ...values, [k]: v });
        set("");
      },
    };
  }
  function submit(action) {
    try {
      action();
    } catch (e) {
      set(e.message);
    }
  }
  return { values, bind, error, submit };
}
function Hint() {
  return (
    <Small style={sale.gap}>
      Демоверсия. Используйте только вымышленные данные. Записи хранятся на этом
      устройстве.
    </Small>
  );
}
export function Access({ navigation, route }) {
  const { all, session, back } = useStore(),
    { step, mode, phone } = route.params || {};
  const {
    values: v,
    bind,
    error,
    submit,
  } = useForm({
    phone: phone || "+7 000 000 00 00",
    name: "",
    owner: "",
    code: "",
  });
  const go = (step, mode, phone) =>
    navigation.push("Access", { step, mode, phone });
  const enter = (active) => session((old) => ({ ...old, active }));
  function next() {
    if (step === "phone") {
      if (!validPhone(v.phone))
        throw Error("Укажите номер в формате +7 и десять цифр.");
      const idx = shopIndex(all, v.phone);
      if (mode === "create" && idx >= 0)
        throw Error(
          "Этот номер уже привязан к магазину. Выберите другой учебный номер.",
        );
      if (mode !== "create" && idx < 0)
        throw Error("На устройстве нет магазина с этим номером.");
      go("code", mode, v.phone);
    } else if (step === "code") {
      if (v.code !== "1624") throw Error("Проверьте учебный код.");
      if (mode === "create") go("shop", mode, phone);
      else enter(shopIndex(all, phone));
    } else
      session((old) =>
        addShop(old, { name: v.name, owner: v.owner, login: phone }),
      );
  }
  if (!step && back)
    return (
      <OwnerStart
        demo
        back={back}
        navigation={navigation}
        request={async (route, data) => {
          if (route === "owner-code")
            return { challenge: "demo", retryAfter: 30 };
          if (route === "owner-verify") {
            if (data.code !== "1624")
              throw Error("Код не подошёл. Попробуйте ещё раз.");
            const active = shopIndex(all, data.phone);
            if (active >= 0) {
              enter(active);
              return;
            }
            return { registration: "demo" };
          }
          session((old) =>
            addShop(old, {
              login: data.phone,
              name: data.name,
              timeZone: data.timeZone,
              owner: "Владелец",
            }),
          );
        }}
      />
    );
  if (!step)
    return (
      <Page>
        <Bar>
          {back ? (
            <Link onPress={back}>Вход на сервер</Link>
          ) : (
            <Small>Демоверсия</Small>
          )}
        </Bar>
        <View
          style={[
            styles.center,
            {
              width: 68,
              height: 68,
              backgroundColor: ink,
              borderRadius: 19,
              marginTop: 70,
            },
          ]}
        >
          <StoreIcon size={30} color={gold} />
        </View>
        <Heading size={38}>Учёт рассрочек</Heading>
        <T color={sub}>
          Покупатели, договоры и платежи вашего магазина в одном месте.
        </T>
        <Button style={{ marginTop: 36 }} onPress={() => enter(0)}>
          Открыть демомагазин
        </Button>
        <Link
          style={[sale.block, { backgroundColor: soft }]}
          color={ink}
          onPress={() => go("phone", "create", "+7 000 000 00 55")}
        >
          Создать магазин
        </Link>
        <Link onPress={() => go("phone", "login")}>Войти по телефону</Link>
        <Hint />
      </Page>
    );
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>
        {step === "shop"
          ? "Ваш магазин"
          : step === "code"
            ? "Код из СМС"
            : mode === "login"
              ? "Вход"
              : mode === "recover"
                ? "Восстановление доступа"
                : "Создание магазина"}
      </Heading>
      {step === "phone" ? (
        <>
          <Small>Пример входа по номеру. СМС не отправляются.</Small>
          <Input label="Телефон" keyboardType="phone-pad" {...bind("phone")} />
        </>
      ) : step === "code" ? (
        <>
          <T>{phone}</T>
          <Small style={sale.gap}>{training}</Small>
          <Field label="Код" numeric maxLength={4} {...bind("code")} />
        </>
      ) : (
        <>
          <Input label="Название магазина" {...bind("name")} />
          <Input label="Имя владельца" {...bind("owner")} />
        </>
      )}
      <Problem message={error} />
      <Button style={sale.gap} onPress={() => submit(next)}>
        {step === "phone"
          ? "Продолжить"
          : step === "shop"
            ? "Создать магазин"
            : "Подтвердить"}
      </Button>
      {mode === "login" && step === "phone" && (
        <Link onPress={() => go("phone", "recover", v.phone)}>
          Восстановить доступ
        </Link>
      )}
      <Hint />
    </Page>
  );
}
export function Account({ navigation }) {
  const { db, commit, logout } = useStore(),
    s = shopInfo(db);
  const { values, bind, submit, error } = useForm(s);
  return (
    <Page>
      <Bar back="Ещё">
        <Link
          onPress={() =>
            submit(() => {
              submitCommand(
                commit,
                "shop",
                { owner: values.owner.trim() },
                () => navigation.goBack(),
              );
            })
          }
        >
          Сохранить
        </Link>
      </Bar>
      <Heading>Мой аккаунт</Heading>
      <Row style={sale.block}>
        <UserRound color={ink} size={27} />
        <View style={flex}>
          <T b>{s.owner}</T>
          <Small>Владелец · {s.name}</Small>
        </View>
      </Row>
      <Input label="Имя владельца" {...bind("owner")} />
      <Problem message={error} />
      {s.smsOnly ? (
        <Pair label="Телефон для входа" value={s.login} />
      ) : (
        <MenuRow
          title="Телефон для входа"
          detail={s.login}
          icon={Phone}
          onPress={() => navigation.push("PhoneChange")}
        />
      )}
      <Small style={sale.gap}>
        {commit.remote
          ? s.smsOnly
            ? "Данные хранятся на сервере. Для входа понадобится код из СМС."
            : "Данные хранятся на сервере. После выхода понадобится номер и пароль."
          : "После выхода записи останутся на этом устройстве. Вход моделируется учебным кодом."}
      </Small>
      <Link
        onPress={() =>
          Alert.alert("Выйти из аккаунта?", "Записи магазина сохранятся.", [
            { text: "Отмена", style: "cancel" },
            { text: "Выйти", onPress: logout },
          ])
        }
      >
        Выйти из аккаунта
      </Link>
      <MenuRow title="Сотрудники" onPress={() => navigation.push("Team")} />
      {!commit.remote && (
        <Link onPress={() => navigation.push("PracticeAccess")}>
          Учебные сценарии доступа
        </Link>
      )}
      <MenuRow
        title="Настройки"
        onPress={() => navigation.push("Section", { i: 7 })}
      />
    </Page>
  );
}
export function PhoneChange({ navigation, route }) {
  const { db, commit } = useStore(),
    phone = route.params?.phone;
  const { values: v, bind, submit, error } = useForm({ code: "", phone: "" });
  function next() {
    if (!phone) {
      if (!validPhone(v.phone)) throw Error("Проверьте номер телефона.");
      return navigation.push("PhoneChange", { phone: v.phone });
    }
    if (commit.remote)
      return commit.changePhone({ phone, password: v.code }, () =>
        navigation.popTo("Account"),
      );
    if (v.code !== "1624") throw Error("Проверьте учебный код.");
    commit((old) => editShop(old, { login: phone }));
    navigation.popTo("Account");
  }
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>{phone ? "Подтверждение" : "Смена номера"}</Heading>
      <Pair
        label={phone ? "Новый номер" : "Сейчас"}
        value={phone || shopInfo(db).login}
      />
      {phone && commit.remote ? (
        <Input
          label="Текущий пароль"
          secureTextEntry
          autoCapitalize="none"
          maxLength={128}
          {...bind("code")}
        />
      ) : phone ? (
        <>
          <Small>{training}</Small>
          <Input label="Код" numeric maxLength={4} {...bind("code")} />
        </>
      ) : (
        <Input
          label="Новый номер для входа"
          keyboardType="phone-pad"
          {...bind("phone")}
        />
      )}
      <Problem message={error} />
      <Button style={sale.gap} onPress={() => submit(next)}>
        {phone ? "Изменить номер" : "Продолжить"}
      </Button>
      <Small>Контактный телефон магазина останется прежним.</Small>
    </Page>
  );
}
export function Shop({ navigation, route }) {
  const { db, commit } = useStore(),
    s = shopInfo(db),
    demo = route.params?.demo;
  const { values, bind, submit, error } = useForm({
    timeZone: "Europe/Moscow",
    ...s,
    ...(demo ? (route.params.saved ?? { address: "ул. Садовая, 14" }) : {}),
  });

  function save() {
    if (!demo) {
      submitCommand(
        commit,
        "shop",
        {
          name: values.name.trim(),
          passportRequired: !!values.passportRequired,
          timeZone: values.timeZone.trim(),
          phone: values.phone,
          address: values.address.trim(),
        },
        () => navigation.goBack(),
      );
    } else {
      const { name, address, phone } = editShop(db, values).shop;
      navigation.popTo(
        "Examples",
        { saved: { name, address, phone } },
        { merge: true },
      );
    }
  }
  return (
    <Page>
      <Bar back="Отмена">
        {!demo && <Link onPress={() => submit(save)}>Сохранить</Link>}
      </Bar>
      <Heading>Мой магазин</Heading>
      <Input label="Название" {...bind("name")} />
      <Input label="Часовой пояс" {...bind("timeZone")} />
      <Small>
        Даты и просрочки рассчитываются по времени магазина. При открытых
        рассрочках смена зоны заблокирована.
      </Small>
      <Input
        label="Телефон магазина"
        keyboardType="phone-pad"
        {...bind("phone")}
      />
      <Input label="Адрес" {...bind("address")} />
      {!demo && (
        <>
          <Toggle
            label="Требовать паспорт"
            value={!!values.passportRequired}
            set={bind("passportRequired").set}
          />
          <Small>
            Для новых клиентов и выдачи рассрочек. Приём платежей без паспорта.
          </Small>
        </>
      )}
      <Problem message={error} />
      {!!demo && (
        <>
          <Problem
            message={
              demo === "offline"
                ? "Нет соединения. Изменения остались в форме."
                : "Не удалось сохранить. Проверьте данные и повторите."
            }
          />
          <Button onPress={() => submit(save)}>Повторить</Button>
          <Small>
            Учебный пример. Повтор сохранит данные только в примере до выхода из
            раздела.
          </Small>
        </>
      )}
      <Small style={sale.gap}>
        Этот телефон служит для связи с магазином. Номер для входа меняется в
        аккаунте.
      </Small>
      <Small>ВЛАДЕЛЕЦ</Small>
      <MenuRow
        title={s.owner}
        detail="Перейти в аккаунт"
        onPress={() => navigation.push("Account")}
      />
    </Page>
  );
}
export function Examples({ navigation, route }) {
  const { state, saved } = route.params ?? {};
  return (
    <Page>
      <Bar back={state ? "Примеры" : "Ещё"} />
      <Heading>{state ? "Клиенты" : "Состояния экрана"}</Heading>
      {saved && (
        <View style={sale.block}>
          <T b>Сохранено в примере</T>
          <Small>
            {saved.name} · {saved.phone}
          </Small>
          <Small>{saved.address}</Small>
        </View>
      )}
      {!state ? (
        [
          ["Пустой список", "empty"],
          ["Загрузка", "loading"],
          ["Нет сети", "offline"],
          ["Ошибка записи", "failed"],
        ].map(([title, s]) => (
          <MenuRow
            key={s}
            title={title}
            onPress={() =>
              ["empty", "loading"].includes(s)
                ? navigation.push("Examples", { state: s })
                : navigation.push("Shop", { demo: s, saved })
            }
          />
        ))
      ) : state === "loading" ? (
        <>
          <Small>Загружаем список…</Small>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[sale.block, { height: 50 }]} />
          ))}
        </>
      ) : (
        <View style={[sale.block, { marginTop: 100 }]}>
          <Heading size={26}>Первый покупатель</Heading>
          <Small>Создайте карточку по имени и телефону.</Small>
          <Link onPress={() => navigation.push("ClientForm")}>
            Добавить клиента
          </Link>
        </View>
      )}
    </Page>
  );
}
export function Plans({ navigation }) {
  const { db, commit } = useStore(),
    current = defaultPlan(db),
    [previous, remember] = useState(null);
  function choose(id, undo) {
    submitCommand(commit, "primary", { id }, () => remember(undo));
  }
  return (
    <Page>
      <Bar back="Ещё" />
      <Row>
        <Heading>Условия</Heading>
        <Add label="Новый шаблон" onPress={() => navigation.push("PlanForm")} />
      </Row>
      <Small>
        Основной шаблон применяется к новым продажам. Условия можно изменить при
        оформлении.
      </Small>
      {previous && (
        <Row>
          <Small>Основной · {current.name}</Small>
          <Link
            onPress={() => {
              choose(previous, null);
            }}
          >
            Отменить
          </Link>
        </Row>
      )}
      {templates(db).map((t) => {
        const active = t.id === current.id,
          color = active ? white : ink;
        return (
          <View
            key={t.id}
            style={[
              sale.block,
              { backgroundColor: active ? ink : soft, padding: 18 },
            ]}
          >
            <Tap onPress={() => navigation.push("PlanForm", { id: t.id })}>
              <Row>
                <T title size={26} color={color}>
                  {t.name}
                </T>
                <ChevronRight size={18} color={color} />
              </Row>
              <Row adapt style={{ marginVertical: 16 }}>
                {[
                  ["Срок", t.months + " мес."],
                  ["Взнос", t.deposit + "%"],
                  [
                    "Расчёт",
                    t.pricing === "fixed"
                      ? "Своя цена"
                      : t.pct +
                        "% " +
                        (t.pricing === "base" ? "от цены" : "от остатка"),
                  ],
                ].map(([l, v]) => (
                  <View key={l}>
                    <Small color={active ? dim : sub}>{l}</Small>
                    <T b color={color} size={21}>
                      {v}
                    </T>
                  </View>
                ))}
              </Row>
            </Tap>
            {!priceAllowed(db, t.pricing) ? (
              <Small>Нужно обновить</Small>
            ) : active ? (
              <T color={gold}>✓ Основной</T>
            ) : (
              <Link
                label={"Сделать основным · " + t.name}
                style={{ alignSelf: "flex-start" }}
                onPress={() => {
                  choose(t.id, current.id);
                }}
              >
                Сделать основным
              </Link>
            )}
          </View>
        );
      })}
      <Link onPress={() => navigation.navigate("Калькулятор")}>
        Посмотреть расчёт
      </Link>
    </Page>
  );
}
export function PlanForm({ navigation, route }) {
  const { db, commit } = useStore(),
    t = templates(db).find((x) => x.id === route.params?.id);
  const {
    values: v,
    bind,
    error,
    submit,
  } = useForm(t ?? { name: "", months: "6", deposit: "20", pct: "15" });
  const [pricing, selectPricing] = useState(
    priceAllowed(db, t?.pricing)
      ? (t?.pricing ?? "balance")
      : availablePricing(db)[0],
  );
  const primary = t?.id === defaultPlan(db).id;
  const [main, set] = useState(primary);
  const parse = (x) =>
    /^\d+([.,]\d{1,2})?$/.test(String(x))
      ? Number(String(x).replace(",", "."))
      : NaN;
  const plan = {
    ...v,
    months: parse(v.months),
    deposit: parse(v.deposit),
    pricing,
    pct: pricing === "fixed" ? 0 : parse(v.pct),
  };
  let q, warning;
  try {
    if (!Number.isFinite(plan.deposit) || plan.deposit >= 100)
      throw Error("Взнос должен быть меньше 100%.");
    q = quote(
      60000,
      Math.round(600 * plan.deposit),
      plan.months,
      plan.pct,
      pricing,
      pricing === "fixed" ? 60000 : undefined,
    );
  } catch (e) {
    warning = e.message;
  }
  function save() {
    submitCommand(commit, "plan", { plan, main }, () => navigation.goBack());
  }
  return (
    <Page>
      <Bar back="Отмена">
        <Link disabled={!q} onPress={() => submit(save)}>
          Сохранить
        </Link>
      </Bar>
      <Heading>{t ? "Условия рассрочки" : "Новый шаблон"}</Heading>
      <PriceChoice
        methods={availablePricing(db)}
        value={pricing}
        set={selectPricing}
      />
      <Input label="Название" maxLength={38} {...bind("name")} />
      <Input
        label="Срок в месяцах"
        numeric
        selectTextOnFocus
        {...bind("months")}
      />
      <Row adapt>
        <View style={{ flexGrow: 1 }}>
          <Input
            label="Взнос, %"
            keyboardType="decimal-pad"
            selectTextOnFocus
            {...bind("deposit")}
          />
        </View>
        {pricing !== "fixed" && (
          <View style={{ flexGrow: 1 }}>
            <Input
              label="Наценка, %"
              keyboardType="decimal-pad"
              selectTextOnFocus
              {...bind("pct")}
            />
          </View>
        )}
      </Row>
      <Problem message={error || warning} />
      {pricing === "fixed" ? (
        <Small>Продавец укажет итоговую цену при продаже.</Small>
      ) : (
        q && (
          <View style={[sale.block, { backgroundColor: ink }]}>
            <Small color={white}>Пример для товара за 60 000 ₽</Small>
            <T b size={28} color={white}>
              {money(q.parts[0])} в месяц
            </T>
            <Row adapt>
              <Small color={white}>Сразу {money(q.deposit)}</Small>
              <Small color={white}>Итого {money(q.total)}</Small>
            </Row>
          </View>
        )
      )}
      <Toggle
        label="Для новых продаж по умолчанию"
        disabled={primary}
        value={main}
        set={set}
      />
      <Small style={sale.gap}>
        {pricing === "fixed"
          ? "Итоговая цена включает первый взнос. Можно указать сумму ниже цены товара."
          : pricing === "base"
            ? "Наценка за весь срок начисляется на полную цену до вычета первого взноса."
            : "Наценка за весь срок начисляется на остаток после первого взноса."}{" "}
        Уже оформленные договоры сохраняют свои условия.
      </Small>
    </Page>
  );
}

// These proposed policies are illustrated only in the local training store.
const examples = {
  start: [
    "Доступ и данные",
    "Выберите ситуацию для проверки.",
    ["lost", "first", "revoked", "phone", "handoff", "delete"],
  ],
  lost: [
    "Восстановить доступ",
    "Старый номер недоступен. Поддержка проверяет личность владельца. После смены номера прежние сеансы закрываются.",
    [["Создать учебную заявку", "request"]],
  ],
  request: ["Заявка создана", "До проверки владельца доступ не меняется."],
  first: [
    "Первый вход",
    "Для примера придумайте вымышленный пароль от 12 символов.",
  ],
  updated: [
    "Пароль обновлён",
    "В этом примере временный пароль больше не действует. Другие сеансы завершены.",
  ],
  revoked: [
    "Доступ отозван",
    "Права изменились до сохранения. Взнос 5 000 ₽ не записан. Передайте сверку владельцу.",
  ],
  phone: [
    "Проверка клиента",
    "Амир Алиев · Действующий · •• 0001\nАлия Алиева · В архиве · •• 0021\n\nОбщий телефон и последние цифры паспорта не подтверждают совпадение.",
    [["Паспорт заменён", "replaced"]],
  ],
  replaced: [
    "Замена документа",
    "Сначала подтвердите личность владельца документа. Прежние договоры остаются в той же карточке.",
  ],
  handoff: [
    "Передача магазина",
    "Владелец подтверждает передачу. Мария Громова принимает магазин. Договоры сохраняются.",
    [["Передать на подтверждение", "waiting"]],
  ],
  waiting: [
    "Ожидаем ответа",
    "До принятия магазина новым владельцем управление сохраняется за вами. Удаление приостановлено.",
  ],
  delete: [
    "Удалить аккаунт",
    "Если есть открытые долги, сначала передайте магазин. Срок хранения истории пока не утверждён.",
    [
      ["Проверить передачу", "handoff"],
      ["Магазин уже передан", "confirm"],
    ],
  ],
  confirm: [
    "Подтвердите удаление",
    "В этом примере после проверки доступ закрывается. Отменить завершённое удаление нельзя.",
    [["Запросить удаление", "received"]],
  ],
  received: ["Запрос на удаление", "Учебная заявка принята."],
};
export function PracticeAccess({ route, navigation }) {
  const { commit, remote } = useStore();
  const [a, first] = useState(""),
    [b, second] = useState(""),
    [error, msg] = useState("");
  const page = route.params?.page || "start";
  const [title, hint, links = []] = examples[page];
  const open = (to) => navigation.push("PracticeAccess", { page: to });
  if (remote || commit.remote)
    return (
      <Page>
        <Bar back="Назад" />
        <T>Пример доступен в локальной демоверсии.</T>
      </Page>
    );
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>{title}</Heading>
      <Small style={sale.gap}>
        Учебный пример · Данные и права не изменятся
      </Small>
      <T>{hint}</T>
      {links.map((link) => {
        const [label, to] =
          typeof link === "string" ? [examples[link][0], link] : link;
        return (
          <Link key={to} onPress={() => open(to)}>
            {label}
          </Link>
        );
      })}
      {page === "first" && (
        <>
          <Input
            label="Новый пароль"
            value={a}
            set={first}
            secureTextEntry
            autoComplete="off"
            textContentType="none"
          />
          <Input
            label="Повторите пароль"
            value={b}
            set={second}
            secureTextEntry
            autoComplete="off"
            textContentType="none"
          />
          <Problem message={error} />
          <Button
            style={sale.gap}
            onPress={() => {
              if (a.trim().length < 12 || a !== b)
                return msg("Проверьте длину и совпадение паролей.");
              first("");
              second("");
              msg("");
              open("updated");
            }}
          >
            Сменить учебный пароль
          </Button>
        </>
      )}
      {page !== "start" && (
        <Link onPress={() => navigation.popTo("Account")}>К аккаунту</Link>
      )}
    </Page>
  );
}
