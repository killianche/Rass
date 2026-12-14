import { displayPhone } from "./store.mjs";
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  BackHandler,
  ImageBackground,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Customer } from "./customer";
import { StoreHome, Tap } from "./store-home";
import { date, money, preview, digits } from "./store.mjs";
import { layoutFor } from "./metrics.mjs";
import { palette as c, space, type } from "./design";

const labels = {
  lookup: "Поиск по паспорту",
  add: "Новый клиент",
  found: "Клиент найден",
  plan: "Новая рассрочка",
  profile: "Карточка клиента",
  team: "Сотрудники",
  code: "Приглашение",
  member: "Права сотрудника",
  invite: "Код для клиента",
  remove: "Отключить доступ?",
  demo: "О демо",
};
const roles = { edit: "Сотрудник", read: "Только просмотр", owner: "Владелец" };
function Note({ children }) {
  return <Text style={s.note}>{children}</Text>;
}
function Info({ title, children }) {
  return (
    <View style={s.info}>
      <Text selectable style={s.bold}>
        {title}
      </Text>
      {children}
    </View>
  );
}
function Other({ items }) {
  return items.map((p) => (
    <Info key={p.id} title={p.store + " · № " + p.id}>
      <Note>
        Остаток {money(p.remaining)}
        {p.late
          ? " · Просрочено " + money(p.late)
          : p.next
            ? " · " + date(p.next)
            : " · Закрыта"}
      </Note>
    </Info>
  ));
}

export function Store({
  shop,
  data,
  perform,
  onMenu,
  onBack,
  busy,
  error,
  demo = false,
}) {
  const [focus, setFocus] = useState(data.initialFocus ?? null);
  const [page, setPage] = useState("home"),
    [form, setForm] = useState({}),
    [problem, report] = useState(""),
    [pending, setPending] = useState(false),
    [uncertain, hold] = useState(false);
  const lock = useRef(false),
    safe = useSafeAreaInsets(),
    { width, fontScale } = useWindowDimensions();
  const { stack } = layoutFor(width, fontScale);
  const d = data.detail,
    write = shop.role !== "read",
    blocked = busy || pending;
  const edge = width < 375 ? space.compact : space.edge;
  const editor = page === "home" && d && !d.plans.length ? "profile" : page;
  const view = useRef(null);
  function go(next, args = {}) {
    Keyboard.dismiss();
    setPage(next);
    setForm(args);
    report("");
    hold(false);
    view.current?.scrollTo({ y: 0, animated: false });
  }
  function closeClient() {
    setFocus(null);
    onBack();
  }
  function back() {
    if (blocked || uncertain) return true;
    if (["add", "found"].includes(page))
      go("lookup", { passport: form.passport });
    else if (["member", "code"].includes(page)) go("team");
    else if (page === "remove") go("member", form);
    else if (page !== "home") go("home");
    else if (d) closeClient();
    else return false;
    return true;
  }
  useEffect(() => {
    if (Platform.OS !== "android" || (page === "home" && d?.plans.length))
      return;
    const h = BackHandler.addEventListener("hardwareBackPress", back);
    return () => h.remove();
  });
  async function run(fn) {
    if (lock.current || busy) return;
    lock.current = true;
    setPending(true);
    report("");
    try {
      await fn();
    } catch (e) {
      report(e.message);
      if (page === "plan") hold(!!e.uncertain);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const input = (key, title, placeholder, keyboardType = "default") => (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{title}</Text>
      <TextInput
        style={s.input}
        accessibilityLabel={title}
        placeholderTextColor={c.dim}
        value={form[key] || ""}
        keyboardType={keyboardType}
        placeholder={placeholder}
        editable={!blocked && !uncertain}
        autoCorrect={false}
        onChangeText={(text) => {
          let value = text;
          if (key === "first" && /^\d{8}$/.test(text))
            value = text.replace(/^(..)(..)(....)$/, "$1.$2.$3");
          if (key === "passport" && /^\d{10}$/.test(text))
            value = text.slice(0, 4) + " " + text.slice(4);
          setForm((x) => ({ ...x, [key]: value }));
          report("");
        }}
      />
    </View>
  );
  const button = (title, fn, kind = "dark") => (
    <Tap kind={kind} disabled={blocked} onPress={() => run(fn)}>
      {pending && kind === "dark" ? "Сохранение…" : title}
    </Tap>
  );
  const newPlan = () =>
    go("plan", { request: Date.now() + "-" + Math.random() });
  const invite = () => run(async () => go("invite", await perform("invite")));
  const note = problem || error;
  const main = page === "home" && !d;
  const plan = page === "plan" ? preview(form) : null;
  const issue = note ? (
    <Text
      selectable
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={s.error}
    >
      {note}
    </Text>
  ) : null;
  const owner = shop.role === "owner";
  const code = (role) => async () =>
    go("code", { ...(await perform("staff", { role })), role });
  const staff = form.member;
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        pointerEvents={main ? "auto" : "none"}
        accessibilityElementsHidden={!main}
        importantForAccessibility={main ? "auto" : "no-hide-descendants"}
      >
        <StoreHome
          rows={data.clients}
          businessDay={data.businessDay}
          active={main}
          shop={shop}
          busy={main && blocked}
          error={main ? note : ""}
          demo={demo}
          onMenu={() => (demo ? go("demo") : onMenu())}
          onTeam={() => go("team")}
          onRefresh={() => run(() => perform("refresh"))}
          onOpen={(client, part) =>
            run(async () => {
              setFocus(part || null);
              await perform("open", { client });
            })
          }
          onAdd={() => {
            setFocus(null);
            go("lookup");
          }}
        />
      </View>
      {page === "home" && !!d?.plans.length && (
        <View style={StyleSheet.absoluteFill}>
          <Customer
            key={data.clientId}
            detail={d}
            focus={focus}
            onBack={closeClient}
            onMenu={demo ? () => go("demo") : onMenu}
            onAdd={write ? newPlan : undefined}
            onInvite={write && d.canInvite ? invite : undefined}
            message={note}
            onRefresh={() => run(() => perform("refresh"))}
            onPay={
              write
                ? (p, value, request, check) =>
                    perform(check ? "checkPayment" : "pay", {
                      plan: p.id,
                      value,
                      request,
                      expected: p.remaining,
                    })
                : undefined
            }
          />
        </View>
      )}
      {editor !== "home" && (
        <KeyboardAvoidingView
          style={[StyleSheet.absoluteFill, { backgroundColor: "#090a0c" }]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <StatusBar barStyle="light-content" />
          <ScrollView
            ref={view}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <ImageBackground
              source={require("./assets/metal.jpg")}
              resizeMode="stretch"
              style={{
                paddingTop: safe.top + 5,
                paddingHorizontal: edge,
                paddingBottom: 62,
                gap: 24,
              }}
            >
              <View style={s.line}>
                <Tap
                  kind="glass"
                  disabled={blocked || uncertain}
                  onPress={back}
                >
                  Назад
                </Tap>
                <Text style={s.store}>{shop.name}</Text>
              </View>
              <Text accessibilityRole="header" style={s.title}>
                {labels[editor]}
              </Text>
            </ImageBackground>
            <View
              style={[
                s.sheet,
                { paddingHorizontal: edge, paddingBottom: safe.bottom + 24 },
              ]}
            >
              {editor === "lookup" && (
                <>
                  <Note>Проверим, есть ли у клиента профиль в Rass.</Note>
                  {input(
                    "passport",
                    "Серия и номер паспорта",
                    "0000 000000",
                    "number-pad",
                  )}
                  <Note>
                    Тестовая версия. Вводите только вымышленные данные.
                  </Note>
                  {issue}
                  {button("Найти клиента", async () => {
                    const passport = (form.passport || "").replace(/\s/g, "");
                    if (!/^\d{10}$/.test(passport))
                      throw Error("Введите 4 цифры серии и 6 цифр номера.");
                    const result = await perform("lookup", { passport });
                    if (result.existing) {
                      await perform("open", { client: result.existing });
                      go("home");
                    } else
                      go(result.found ? "found" : "add", {
                        ...result,
                        passport,
                      });
                  })}
                </>
              )}
              {editor === "add" && (
                <>
                  <Note>
                    Совпадений нет. Проверьте серию и номер перед созданием
                    профиля.
                  </Note>
                  <Text style={s.bold}>
                    Паспорт •••• {form.passport.slice(-4)}
                  </Text>
                  {input("name", "Имя и фамилия", "Как зовут клиента?")}
                  {input(
                    "phone",
                    "Телефон с кодом страны",
                    "+7 900 000-00-00",
                    "phone-pad",
                  )}
                  {issue}
                  {button("Добавить клиента", async () => {
                    const name = (form.name || "").trim(),
                      phone = digits(form.phone || "");
                    if (!name || name.length > 80)
                      throw Error("Введите имя до 80 символов.");
                    if (
                      !/^[+\d\s()-]+$/.test(form.phone) ||
                      !/^\d{10,15}$/.test(phone)
                    )
                      throw Error("Проверьте телефон с кодом страны.");
                    await perform("add", {
                      name,
                      phone,
                      passport: form.passport,
                    });
                    go("home");
                  })}
                </>
              )}
              {editor === "found" && (
                <>
                  <Info title={form.name}>
                    <Note>{displayPhone(form.phone)}</Note>
                  </Info>
                  {issue}
                  {button("Добавить в мой магазин", async () => {
                    await perform("add", {
                      passport: form.passport,
                      found: true,
                    });
                    go("home");
                  })}
                  <Text style={s.bold}>Рассрочки в других магазинах</Text>
                  {form.plans.length ? (
                    <Other items={form.plans} />
                  ) : (
                    <Note>Рассрочек пока нет</Note>
                  )}
                </>
              )}
              {editor === "profile" && (
                <>
                  <Info title={d.name}>
                    <Note>{displayPhone(d.phone)}</Note>
                  </Info>
                  <Note>В этом магазине рассрочек пока нет.</Note>
                  {issue}
                  {write && (
                    <Tap disabled={blocked} onPress={newPlan}>
                      Новая рассрочка
                    </Tap>
                  )}
                  {write && d.canInvite && (
                    <Tap disabled={blocked} kind="soft" onPress={invite}>
                      Привязать аккаунт клиента
                    </Tap>
                  )}
                  {!!d.other.length && (
                    <>
                      <Text style={s.bold}>В других магазинах</Text>
                      <Other items={d.other} />
                    </>
                  )}
                </>
              )}
              {editor === "plan" && (
                <>
                  <View>
                    <Text style={s.bold}>{d.name}</Text>
                    <Note>{displayPhone(d.phone)}</Note>
                  </View>
                  {input(
                    "total",
                    "Остаток после первого взноса, ₽",
                    "Сумма рассрочки",
                    "number-pad",
                  )}
                  <View style={stack ? { gap: 16 } : s.line}>
                    <View style={!stack && { flex: 1 }}>
                      {input("months", "Месяцев", "От 1 до 120", "number-pad")}
                    </View>
                    <View style={!stack && { flex: 1.35 }}>
                      {input(
                        "first",
                        "Первый платёж",
                        "ДД.ММ.ГГГГ",
                        "number-pad",
                      )}
                    </View>
                  </View>
                  {!plan.error && (
                    <View style={s.info}>
                      <View style={s.line}>
                        <Text style={s.bold}>График</Text>
                        <Text style={s.bold}>{money(plan.args.total)}</Text>
                      </View>
                      {plan.rows.map((x) => (
                        <View key={x.index} style={s.line}>
                          <Note>
                            {date(x.date)} {x.date.slice(0, 4)}
                          </Note>
                          <Text style={s.label}>{money(x.value)}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  {issue}
                  {button(
                    uncertain ? "Проверить запись" : "Создать рассрочку",
                    async () => {
                      if (plan.error) throw Error(plan.error);
                      const saved = await perform(
                        uncertain ? "checkPlan" : "plan",
                        {
                          ...plan.args,
                          request: form.request,
                        },
                      );
                      setFocus(saved?.id ? { plan: saved.id } : null);
                      go("home");
                    },
                  )}
                </>
              )}
              {editor === "team" && owner && (
                <>
                  {issue}
                  {button("Пригласить сотрудника", code("edit"))}
                  {button("Пригласить для просмотра", code("read"), "soft")}
                  <Text style={s.bold}>Команда · {data.team.length}</Text>
                  {data.team.map((m) => (
                    <Info key={m.id} title={m.name}>
                      <View style={s.line}>
                        <Note>{roles[m.role]}</Note>
                        {m.role !== "owner" && (
                          <Tap
                            kind="clear"
                            disabled={blocked}
                            label={"Изменить доступ " + m.name}
                            onPress={() => go("member", { member: m })}
                          >
                            Изменить
                          </Tap>
                        )}
                      </View>
                    </Info>
                  ))}
                </>
              )}
              {editor === "member" && owner && (
                <>
                  <Info title={staff.name}>
                    <Note>{roles[staff.role]}</Note>
                  </Info>
                  <Note>
                    Сотрудник может создавать рассрочки и отмечать оплаты. При
                    доступе только для просмотра изменять записи нельзя.
                  </Note>
                  {issue}
                  {button(
                    staff.role === "read"
                      ? "Разрешить запись"
                      : "Оставить только просмотр",
                    async () => {
                      await perform("role", {
                        id: staff.id,
                        role: staff.role === "read" ? "edit" : "read",
                      });
                      go("team");
                    },
                  )}
                  <Tap
                    kind="soft"
                    disabled={blocked}
                    onPress={() => go("remove", form)}
                  >
                    Отключить доступ
                  </Tap>
                </>
              )}
              {editor === "remove" && owner && (
                <>
                  <Info title={staff.name}>
                    <Note>Магазин «{shop.name}»</Note>
                  </Info>
                  <Note>
                    Сотрудник потеряет доступ к клиентам этого магазина. Его
                    записи останутся в истории.
                  </Note>
                  {issue}
                  {button("Отключить доступ", async () => {
                    await perform("remove", { id: staff.id });
                    go("team");
                  })}
                  <Tap disabled={blocked} onPress={back} kind="soft">
                    Отмена
                  </Tap>
                </>
              )}
              {["invite", "code"].includes(editor) && (
                <>
                  <Note>
                    {editor === "invite"
                      ? "Личный профиль клиента"
                      : roles[form.role]}
                  </Note>
                  <Text style={s.code} selectable>
                    {form.code}
                  </Text>
                  <Note>
                    Код действует 15 минут. Покажите его только получателю. Для
                    ввода откройте «Профиль» и выберите «Ввести код
                    приглашения».
                  </Note>
                  <Tap onPress={back}>Готово</Tap>
                </>
              )}
              {editor === "demo" && (
                <>
                  <Note>
                    Вымышленные записи на 13 декабря 2026 года. Изменения
                    сохраняются до перезапуска приложения. Не вводите настоящие
                    персональные данные.
                  </Note>
                  <Tap onPress={back}>Вернуться</Tap>
                  <Tap
                    kind="soft"
                    onPress={() => {
                      onMenu();
                      go("home");
                    }}
                  >
                    Сбросить демо
                  </Tap>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  line: {
    flexWrap: "wrap",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: c.paper,
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
    marginTop: -space.sheet,
    paddingTop: 28,
    gap: 20,
  },
  title: {
    color: c.paper,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -1.1,
  },
  store: {
    fontSize: type.input,
    fontWeight: "600",
    color: c.paper,
    flexShrink: 1,
  },
  info: {
    backgroundColor: c.secondary,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  label: {
    fontWeight: "600",
    fontSize: type.label,
    letterSpacing: -0.25,
    color: c.ink,
  },
  bold: {
    fontSize: 20,
    fontWeight: "600",
    letterSpacing: -0.6,
    color: c.ink,
    flexShrink: 1,
  },
  note: { fontSize: type.label, color: c.dim, lineHeight: 22, flexShrink: 1 },
  error: { fontSize: type.label, color: c.negative },
  input: {
    minHeight: 56,
    borderRadius: 17,
    backgroundColor: c.secondary,
    color: c.ink,
    fontSize: type.input,
    padding: 15,
  },
  code: { fontSize: 29, fontWeight: "600", letterSpacing: 1.3, color: c.ink },
});
