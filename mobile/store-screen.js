import { StatusEdge } from "./store-controls";
import { Text, TextInput } from "./store-type";
import { displayPhone } from "./store.mjs";
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  BackHandler,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Workbook, pages, localDay, requestId } from "./workbook";
import { Customer } from "./customer";
import { Tap } from "./store-home";
import { StoreHome } from "./store-shell";
import { date, money, preview, digits } from "./store.mjs";
import { layoutFor } from "./metrics.mjs";
import { palette as c, outline, radius, space, type } from "./design";

const labels = {
  ...pages,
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
    else if (page === "confirm") go(form.previous, form);
    else if (demo && page === "team") go("demo");
    else if (page === "activity")
      form.member
        ? go("member", { member: form.member })
        : go(form.from || "team");
    else if (["notes", "terms"].includes(page)) go("actions", { p: form.p });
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
  const [focused, setFieldFocus] = useState(null);
  const input = (key, title, placeholder, keyboardType = "default") => (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{title}</Text>
      <TextInput
        style={[s.input, focused === key && { borderColor: c.ink }]}
        onFocus={() => setFieldFocus(key)}
        onBlur={() => setFieldFocus(null)}
        accessibilityLabel={title}
        placeholderTextColor={c.dim}
        value={form[key] || ""}
        keyboardType={keyboardType}
        placeholder={placeholder}
        editable={!blocked && !uncertain}
        autoCorrect={false}
        onChangeText={(text) => {
          let value = text;
          if ((key === "first" || key === "date") && /^\d{8}$/.test(text))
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
  const editing = page === "terms";
  const paid = editing
    ? form.p.total - (form.p.deposit || 0) - form.p.remaining
    : 0;
  const plan = page === "plan" || editing ? preview(form, paid) : null;
  function finish(id, tab) {
    setFocus({ plan: id, tab });
    go("home");
  }
  async function log(before, member = form.member) {
    const result = await perform("activity", { before, employee: member?.id });
    if (before)
      setForm((old) => ({
        ...result,
        member,
        from: old.from,
        items: [...old.items, ...result.items],
      }));
    else go("activity", { ...result, member, from: page });
  }
  const openLog = () => button("Журнал действий", () => log(), "soft");
  const tools = (next, p, entry) => {
    setFocus({ plan: p.id, tab: entry ? 2 : 0 });
    go(next, {
      p,
      entry,
      request: requestId(),
      date: p.promise ? localDay(p.promise) : "",
    });
  };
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
          onCreateForClient={(id, draft) =>
            run(async () => {
              setFocus(null);
              await perform("open", { client: id });
              go("plan", { ...draft, request: requestId() });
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
            today={data.businessDay}
            onMenu={(p) => tools("actions", p)}
            onPromise={write ? (p) => tools("promise", p) : undefined}
            onCorrect={owner ? (p, x) => tools("correct", p, x) : undefined}
            onAdd={write ? newPlan : undefined}
            onInvite={write && d.canInvite ? invite : undefined}
            message={note}
            onRefresh={() => run(() => perform("refresh"))}
            onPay={
              write
                ? (p, value, request, check, paidOn) =>
                    perform(check ? "checkPayment" : "pay", {
                      plan: p.id,
                      value,
                      request,
                      expected: p.remaining,
                      paidOn,
                    })
                : undefined
            }
          />
        </View>
      )}
      {editor !== "home" && (
        <KeyboardAvoidingView
          style={[StyleSheet.absoluteFill, { backgroundColor: c.canvas }]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={view}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View
              style={{
                paddingTop: safe.top + 5,
                paddingHorizontal: edge,
                paddingBottom: 12,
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
            </View>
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
              {pages[editor] && (
                <Workbook
                  demo={demo}
                  page={editor}
                  form={form}
                  person={d}
                  owner={owner}
                  write={write}
                  today={data.businessDay}
                  go={go}
                  button={button}
                  input={input}
                  perform={perform}
                  issue={issue}
                  finish={finish}
                  log={log}
                />
              )}
              {(editor === "plan" || editing) && (
                <>
                  <View>
                    <Text style={s.bold}>{d.name}</Text>
                    <Note>{displayPhone(d.phone)}</Note>
                  </View>
                  {input(
                    "total",
                    "Полная сумма, ₽",
                    "Например, 60 000",
                    "number-pad",
                  )}
                  {input(
                    "deposit",
                    "Первоначальный взнос, ₽",
                    "0",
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
                  {editing &&
                    input(
                      "reason",
                      "Причина изменения",
                      "Почему меняются условия",
                    )}
                  {paid > 0 && <Note>Уже учтено по графику {money(paid)}</Note>}
                  {!plan.error && (
                    <View style={s.info}>
                      <View style={s.line}>
                        <Text style={s.bold}>Остаток</Text>
                        <Text style={s.bold}>
                          {money(plan.args.total - plan.args.deposit - paid)}
                        </Text>
                      </View>
                      <Note>
                        {plan.rows.length
                          ? "График платежей"
                          : "Погашено полностью"}
                      </Note>
                      {(form.expand ? plan.rows : plan.rows.slice(0, 3)).map(
                        (x) => (
                          <View key={x.index} style={s.line}>
                            <Note>
                              {date(x.date)} {x.date.slice(0, 4)}
                            </Note>
                            <Text style={s.label}>{money(x.value)}</Text>
                          </View>
                        ),
                      )}
                      {plan.rows.length > 3 && (
                        <Tap
                          kind="clear"
                          onPress={() =>
                            setForm({ ...form, expand: !form.expand })
                          }
                        >
                          {form.expand
                            ? "Свернуть"
                            : "Весь график · " + plan.rows.length}
                        </Tap>
                      )}
                    </View>
                  )}
                  {issue}
                  {button(
                    editing
                      ? "Проверить изменение"
                      : uncertain
                        ? "Проверить запись"
                        : "Создать рассрочку",
                    async () => {
                      if (plan.error) throw Error(plan.error);
                      if (editing) {
                        const reason = form.reason?.trim();
                        if (!reason || reason.length > 250)
                          throw Error("Укажите причину до 250 символов.");
                        if (
                          Object.entries(plan.args).every(
                            ([k, v]) => v === (form.p[k] ?? 0),
                          )
                        )
                          throw Error("Условия не изменились.");
                        return go("confirm", {
                          ...form,
                          previous: "terms",
                          body: {
                            ...plan.args,
                            reason,
                            request: form.request,
                            plan: form.p.id,
                            version: form.p.version,
                          },
                          remaining: plan.args.total - plan.args.deposit - paid,
                        });
                      }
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
                  {demo ? (
                    <Note>
                      Это учебная команда. Можно менять права и проверять
                      журнал. Изменения действуют только в демо.
                    </Note>
                  ) : (
                    <>
                      {button("Пригласить сотрудника", code("edit"))}
                      {button("Пригласить для просмотра", code("read"), "soft")}
                    </>
                  )}
                  {openLog()}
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
                    "Действия сотрудника",
                    () => log(undefined, staff),
                    "soft",
                  )}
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
                  {issue}
                  {owner && button("Сотрудники", () => go("team"), "soft")}
                  {owner && openLog()}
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
          <StatusEdge />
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
    paddingTop: 28,
    gap: 20,
  },
  title: {
    color: c.ink,
    fontSize: 30,
    fontWeight: "600",
    letterSpacing: -1.1,
  },
  store: {
    fontSize: type.input,
    fontWeight: "600",
    color: c.ink,
    flexShrink: 1,
  },
  info: {
    backgroundColor: c.secondary,
    borderRadius: radius.card,
    padding: 18,
    gap: 12,
  },
  label: {
    fontWeight: "600",
    fontSize: type.label,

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
    ...outline,
    color: c.ink,
    fontSize: type.input,
    padding: 15,
  },
  code: { fontSize: 29, fontWeight: "600", letterSpacing: 1.3, color: c.ink },
});
