import React, { useState, useEffect, useRef } from "react";
import {
  Text,
  View,
  TextInput,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  KeyboardAvoidingView,
  AppState,
  RefreshControl,
  StatusBar,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import * as Secure from "expo-secure-store";
import { Customer, Demo } from "./customer";
import { Access } from "./access-screen";
import { destination } from "./access.mjs";
import { palette } from "./design";
import Constants from "expo-constants";

const endpoint =
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__
    ? Platform.OS === "android"
      ? "http://10.0.2.2:4187/api"
      : "http://127.0.0.1:4187/api"
    : "");
const { ink, ink: green, secondary: soft, dim: muted, negative: red } = palette;
const money = (n) => n.toLocaleString("ru-RU") + " ₽";
const date = (s) => s.split("-").reverse().join(".");
const roles = {
  client: "Клиент",
  owner: "Владелец",
  edit: "Сотрудник",
  read: "Только просмотр",
};
const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
  justifyContent: "space-between",
};
function T({ children, size = 16, bold, color = ink }) {
  return (
    <Text
      selectable
      style={{
        color,
        fontSize: size,
        fontWeight: bold ? "700" : "400",
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
function Button({ children, onPress, light, small }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: light ? soft : green,
        borderRadius: 15,
        padding: small ? 12 : 16,
        alignItems: "center",
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <T size={small ? 14 : 16} bold color={light ? green : "white"}>
        {children}
      </T>
    </Pressable>
  );
}
function Card({ children }) {
  return (
    <View
      style={{
        padding: 18,
        gap: 12,
        borderRadius: 21,
        backgroundColor: "white",
      }}
    >
      {children}
    </View>
  );
}
function Input({
  label,
  value,
  onChangeText,
  type = "default",
  secret = false,
  hint,
}) {
  return (
    <View style={{ gap: 6 }}>
      <T size={14} color={muted}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={secret}
        value={value || ""}
        onChangeText={onChangeText}
        keyboardType={type}
        placeholder={hint}
        placeholderTextColor="#758883"
        style={{
          fontSize: 17,
          color: ink,
          backgroundColor: "white",
          borderColor: "#c9dcd4",
          borderWidth: 1,
          borderRadius: 14,
          padding: 14,
        }}
      />
    </View>
  );
}
function Plan({ p, pay }) {
  const [open, set] = useState(false);
  return (
    <Card>
      <View style={row}>
        <T bold>
          {p.store} · №{p.id}
        </T>
        <T size={14} color={muted}>
          {date(p.created)}
        </T>
      </View>
      <T size={27} bold>
        {p.remaining ? money(p.remaining) : "Закрыта"}
      </T>
      <View style={{ height: 6, backgroundColor: soft, borderRadius: 4 }}>
        <View
          style={{
            height: 6,
            backgroundColor: green,
            borderRadius: 4,
            width: 100 * (1 - p.remaining / p.total) + "%",
          }}
        />
      </View>
      <T color={muted}>
        Внесено {money(p.total - p.remaining)} из {money(p.total)}
      </T>
      {p.next && (
        <T bold color={p.late ? red : green}>
          {p.late
            ? "Просрочено " + money(p.late) + " с " + date(p.next)
            : money(p.due) + " до " + date(p.next)}
        </T>
      )}
      {pay && p.remaining > 0 && <Button onPress={pay}>Отметить оплату</Button>}
      <Button light small onPress={() => set(!open)}>
        {open ? "Скрыть" : "История оплат · " + p.payments.length}
      </Button>
      {open && (
        <>
          <T size={14}>
            Первый платёж {date(p.first)} · {p.months} мес.
          </T>
          {p.payments.map((x, i) => (
            <View key={i} style={row}>
              <T size={14}>
                {date(x.created)} {x.employee}
              </T>
              <T bold>{money(x.value)}</T>
            </View>
          ))}
        </>
      )}
    </Card>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      {process.env.EXPO_PUBLIC_DEMO === "1" || !endpoint ? <Demo /> : <Main />}
    </SafeAreaProvider>
  );
}
function Main() {
  const [session, S] = useState(undefined),
    [data, D] = useState(null),
    [page, P] = useState("home"),
    [shop, H] = useState(null),
    [client, C] = useState(null),
    [form, F] = useState({}),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const pendingAccess = useRef(null);
  const lock = useRef(false),
    scroll = useRef(null);
  async function api(op, args = {}, key = session) {
    if (!endpoint) throw Error("Не задан адрес сервера Rass");
    if (!__DEV__ && !endpoint.startsWith("https://"))
      throw Error("Нужен HTTPS для подключения к Rass");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      let r, x;
      try {
        r = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + (key || ""),
          },
          body: JSON.stringify({ op, shop, client, ...args }),
          signal: controller.signal,
        });
        x = await r.json();
      } catch {
        const err = Error("Нет ответа от Rass. Проверьте подключение.");
        err.uncertain = true;
        throw err;
      }
      if (!r.ok || !x || x.error) {
        const err = Error(x?.error || "Сервис временно недоступен");
        err.uncertain = r.status >= 500;
        throw err;
      }
      return x;
    } finally {
      clearTimeout(timeout);
    }
  }
  function reset() {
    pendingAccess.current = null;
    E("");
    S(null);
    D(null);
    P("home");
    H(null);
    C(null);
    F({});
    return Secure.deleteItemAsync("session");
  }
  async function run(fn, inline = false) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      if (e.message === "Войдите снова") {
        await reset();
        E("Сессия истекла. Войдите снова.");
        return;
      }
      if (e.message === "Нет доступа") {
        go("home");
        D(null);
        H(null);
        C(null);
      }
      E(e.message);
      if (!inline && data) Alert.alert("Rass", e.message);
    } finally {
      lock.current = false;
      B(false);
    }
  }
  async function load(
    key = session,
    h = shop,
    c = client,
    entering = !data,
    preferred,
  ) {
    const state = await api("state", {}, key);
    if (entering) {
      const target = destination(state, preferred);
      h = target.shop;
      c = null;
      go(target.page);
    }
    const revoked = h && !state.shops.some((x) => x.id === h);
    if (revoked) {
      go(state.shops.length ? "choose" : destination(state).page);
      h = null;
      c = null;
    }
    if (h) Object.assign(state, await api("list", { shop: h }, key));
    if (c) state.detail = await api("detail", { shop: h, client: c }, key);
    D(state);
    H(h);
    C(c);
    if (revoked) E("Доступ к магазину закрыт.");
    return !revoked;
  }
  function go(p, values = {}) {
    P(p);
    F(values);
    E("");
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function select(h, c = null) {
    run(async () => {
      if (await load(session, h, c)) go("home");
    });
  }
  async function restore() {
    let key;
    try {
      key = await Secure.getItemAsync("session");
    } catch {
      throw Error(
        "Не удалось открыть сохранённую сессию. Разблокируйте телефон и повторите попытку.",
      );
    }
    S(key || null);
    if (key) await load(key, null, null, true);
  }
  // If a reply was lost, check the old membership snapshot before any further write.
  async function reconcileAccess() {
    const before = pendingAccess.current;
    const state = await api("state");
    const added = state.shops.find(
      (s) => !before.shops.some((old) => old.id === s.id),
    );
    const linked = !before.linked && state.linked;
    pendingAccess.current = null;
    if (!added && !linked) return false;
    D(null);
    await load(session, null, null, true, linked ? null : added.id);
    E("Ответ был потерян. Доступ уже есть, повторять действие не нужно.");
    return true;
  }
  async function enter(op, args) {
    if (pendingAccess.current && (await reconcileAccess())) return;
    let result;
    try {
      result = await api(op, args);
    } catch (e) {
      if (!e.uncertain) throw e;
      if (op === "register")
        throw Error(
          "Ответ не получен. Попробуйте войти с тем же логином и паролем.",
        );
      if (op !== "join" && op !== "createShop") throw e;
      pendingAccess.current = { shops: data.shops, linked: data.linked };
      if (await reconcileAccess()) return;
      throw e;
    }
    if (op === "preview") return result;
    if (op === "login" || op === "register") {
      try {
        await Secure.setItemAsync("session", result.key);
      } catch {
        await api("logout", {}, result.key).catch(() => {});
        throw Error("Телефон не сохранил сессию. Попробуйте войти снова.");
      }
      S(result.key);
      await load(result.key, null, null, true);
      return;
    }
    D(null);
    await load(
      session,
      null,
      null,
      true,
      op === "createShop" ? result.id : result.shop,
    );
  }
  useEffect(() => {
    run(restore, true);
  }, []);
  useEffect(() => {
    if (!session || !data) return;
    const update = () => {
      if (AppState.currentState === "active") run(() => load());
    };
    const sub = AppState.addEventListener("change", update),
      timer = setInterval(update, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [session, shop, client, !!data]);
  const field = (k, label, type, secret, hint) => (
    <Input
      {...{ label, type, secret, hint }}
      value={form[k]}
      onChangeText={(v) => F((f) => ({ ...f, [k]: v }))}
    />
  );
  const button = (label, fn, light = false) => (
    <Button light={light} onPress={() => run(fn)}>
      {label}
    </Button>
  );
  const save =
    (op, args = {}, h = shop, c = client) =>
    async () => {
      const result = await api(op, args);
      go("home");
      await load(session, h, op === "add" ? result.id : c);
    };
  const codeButton = (label, op, role) =>
    button(
      label,
      async () => {
        const x = await api(op, { role });
        go("code", x);
      },
      true,
    );
  const current = data?.shops.find((x) => x.id === shop),
    write = current && current.role !== "read",
    d = data?.detail;
  const plans = (items, editable = false) =>
    items.map((p) => (
      <Plan
        key={p.id}
        p={p}
        pay={
          editable
            ? () => go("pay", { p, request: Date.now() + "-" + Math.random() })
            : null
        }
      />
    ));
  const join = (
    <Button light onPress={() => go("join", { from: page })}>
      Ввести код приглашения
    </Button>
  );
  const title = (t) => (
    <T size={27} bold>
      {t}
    </T>
  );
  let screen;
  if (session === undefined || (session && !data))
    return (
      <Access
        mode="loading"
        busy={busy}
        error={error}
        onRetry={() =>
          run(session === undefined ? restore : () => load(), true)
        }
        onExit={session ? () => run(reset, true) : undefined}
      />
    );
  if (!session || ["setup", "choose", "shop", "join"].includes(page))
    return (
      <Access
        key={session ? page : "auth"}
        mode={session ? page : "auth"}
        busy={busy}
        error={error}
        clearError={() => E("")}
        shops={data?.shops}
        roles={roles}
        select={select}
        onExit={() =>
          go(
            page === "setup" || page === "choose"
              ? "menu"
              : form.from || "home",
          )
        }
        submit={(op, args, preview) =>
          run(async () => {
            const result = await enter(op, args);
            if (result) preview(result);
          }, true)
        }
      />
    );
  if (page === "menu")
    screen = (
      <>
        {title(data.u.name)}
        <Button onPress={() => select(null)}>Мои рассрочки</Button>
        {data.shops.map((s) => (
          <Button key={s.id} light onPress={() => select(s.id)}>
            {s.name} · {roles[s.role]}
          </Button>
        ))}
        <Button light onPress={() => go("shop", { from: page })}>
          Создать магазин
        </Button>
        {join}
        {button(
          "Включить уведомления",
          async () => {
            const projectId = Constants.easConfig?.projectId;
            if (!projectId)
              throw Error("Нужна тестовая сборка с подключённым Expo");
            const N = await import("expo-notifications");
            if (Platform.OS === "android")
              await N.setNotificationChannelAsync("default", {
                name: "Рассрочки",
                importance: N.AndroidImportance.HIGH,
              });
            if (!(await N.requestPermissionsAsync()).granted)
              throw Error("Разрешите уведомления в настройках телефона");
            await api("device", {
              device: (await N.getExpoPushTokenAsync({ projectId })).data,
            });
            Alert.alert("Уведомления включены");
          },
          true,
        )}
        {button(
          "Выйти",
          async () => {
            await api("logout");
            await reset();
          },
          true,
        )}
      </>
    );
  else if (page === "code")
    screen = (
      <Card>
        <T>Одноразовый код на 15 минут</T>
        {title(form.code)}
        <T>
          Покажите код лично получателю после проверки его личности. В
          приложении нужно открыть «Профиль» и ввести код.
        </T>
      </Card>
    );
  else if (page === "team")
    screen = (
      <>
        {title("Сотрудники")}
        {codeButton("Пригласить сотрудника", "staff", "edit")}
        {codeButton("Пригласить для просмотра", "staff", "read")}
        {data.team?.map((m) => (
          <Card key={m.id}>
            <T bold>
              {m.name} · {roles[m.role]}
            </T>
            {m.role !== "owner" &&
              button("Отключить доступ", save("remove", { id: m.id }), true)}
          </Card>
        ))}
      </>
    );
  else if (page === "lookup")
    screen = (
      <>
        {title("Поиск по паспорту")}
        {field("passport", "Серия и номер", "number-pad", false, "0000 000000")}
        <T color={muted}>
          Тестовая версия. Используйте только вымышленные данные.
        </T>
        {button("Найти клиента", async () => {
          const x = await api("lookup", form);
          if (x.existing) {
            await load(session, shop, x.existing);
            go("home");
          } else
            go(x.found ? "found" : "add", { passport: form.passport, ...x });
        })}
      </>
    );
  else if (page === "found")
    screen = (
      <>
        {title(form.name)}
        <T>{form.phone}</T>
        {button(
          "Добавить в мой магазин",
          save("add", { passport: form.passport, found: true }),
        )}
        {form.plans.length ? plans(form.plans) : <T>Рассрочек пока нет</T>}
      </>
    );
  else if (page === "add")
    screen = (
      <>
        {title("Новый клиент")}
        <T>Профиль не найден. Укажите данные клиента.</T>
        {field("name", "Имя и фамилия")}
        {field("phone", "Телефон с кодом страны", "phone-pad")}
        {button("Добавить клиента", save("add", form))}
      </>
    );
  else if (page === "plan")
    screen = (
      <>
        {title("Новая рассрочка")}
        <T>{d?.name}</T>
        {field("total", "Осталось выплатить, ₽", "number-pad")}
        {field("months", "Количество месяцев", "number-pad")}
        {field("first", "Первый платёж", "default", false, "ДД.ММ.ГГГГ")}
        <T color={muted}>
          Платежи раз в месяц. Если был первый взнос, вычтите его из суммы.
        </T>
        {button(
          "Записать",
          save("plan", {
            request: form.request,
            total: Number(form.total),
            months: Number(form.months),
            first: form.first?.split(".").reverse().join("-"),
          }),
        )}
      </>
    );
  else if (page === "pay")
    screen = (
      <>
        {title("Отметить оплату")}
        <T>
          {d?.name} · №{form.p.id}
        </T>
        <T>Остаток {money(form.p.remaining)}</T>
        {field("value", "Уже получено, ₽", "number-pad")}
        <T color={muted}>
          Запись в истории. Деньги со счёта клиента не списываются.
        </T>
        {button(
          "Подтвердить получение",
          save("pay", {
            plan: form.p.id,
            value: Number(form.value),
            request: form.request,
          }),
        )}
      </>
    );
  else if (d?.plans.length && current) {
    return (
      <Customer
        key={client}
        detail={d}
        onBack={() => select(shop)}
        onMenu={() => go("menu")}
        onAdd={
          write
            ? () => go("plan", { request: Date.now() + "-" + Math.random() })
            : undefined
        }
        onInvite={
          write && d.canInvite
            ? () => run(async () => go("code", await api("invite")))
            : undefined
        }
        onPay={
          write
            ? async (p, value, request) => {
                await api("pay", { plan: p.id, value, request });
                try {
                  await load();
                } catch {
                  D(null);
                  Alert.alert(
                    "Платёж записан",
                    "Обновите данные для просмотра остатка",
                  );
                }
              }
            : undefined
        }
      />
    );
  } else if (d)
    screen = (
      <>
        {title(d.name)}
        <T color={muted}>
          {d.phone} · {d.linked ? "Аккаунт привязан" : "Без аккаунта"}
        </T>
        {write && (
          <Button
            onPress={() =>
              go("plan", { request: Date.now() + "-" + Math.random() })
            }
          >
            Новая рассрочка
          </Button>
        )}
        {write &&
          d.canInvite &&
          codeButton("Привязать аккаунт клиента", "invite")}
        {plans(d.plans, write)}
        {d.other.length > 0 && (
          <>
            <T bold>Другие магазины</T>
            {d.other.length ? plans(d.other) : <T>Нет других рассрочек</T>}
          </>
        )}
      </>
    );
  else if (current)
    screen = (
      <>
        <T color={green} bold>
          {current.name} · №{current.id}
        </T>
        {!current.verified && (
          <T color={muted}>Поиск станет доступен после проверки магазина.</T>
        )}
        {title("Клиенты")}
        {write && !!current.verified && (
          <Button onPress={() => go("lookup")}>
            Найти или добавить по паспорту
          </Button>
        )}
        {field("query", "Поиск по имени или телефону")}
        {data.clients
          .filter((x) =>
            (x.name + " " + x.phone)
              .toLowerCase()
              .includes((form.query || "").toLowerCase()),
          )
          .map((x) => (
            <Pressable key={x.id} onPress={() => select(shop, x.id)}>
              <Card>
                <View style={row}>
                  <T bold size={18}>
                    {x.name}
                  </T>
                  <T color={green}>→</T>
                </View>
                <T color={muted}>{x.phone}</T>
              </Card>
            </Pressable>
          ))}
        {!data.clients.length && (
          <T color={muted}>Здесь появятся клиенты вашего магазина.</T>
        )}
        {current.role === "owner" && (
          <Button light onPress={() => go("team")}>
            Сотрудники
          </Button>
        )}
      </>
    );
  else
    screen = (
      <>
        {title("Мои рассрочки")}
        <View
          style={{
            backgroundColor: ink,
            padding: 22,
            borderRadius: 24,
            gap: 10,
          }}
        >
          <T color="#b8d8cf">Осталось выплатить</T>
          <T bold color="white" size={34}>
            {money(data.plans.reduce((a, p) => a + p.remaining, 0))}
          </T>
        </View>
        {plans(data.plans)}
        {!data.linked && (
          <T color={muted}>
            Получите код у сотрудника магазина, чтобы видеть свои платежи.
          </T>
        )}
        {join}
        {!data.shops.length && (
          <Button light onPress={() => go("shop", { from: page })}>
            Создать свой магазин
          </Button>
        )}
        {data.notices.length > 0 && (
          <T size={20} bold>
            Уведомления
          </T>
        )}
        {data.notices.map((n) => (
          <Card key={n.id}>
            <T color={muted} size={13}>
              {date(n.created)}
            </T>
            <T>{n.body}</T>
          </Card>
        ))}
      </>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f6f6f8" }}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ ...row, padding: 18 }}>
          <T size={24} color={green} bold>
            Rass
          </T>
          {busy && <T color={muted}>Обновление…</T>}
          {session && (
            <Button
              small
              light
              onPress={() => {
                if (page === "menu" && !shop && !data.linked)
                  go(destination(data).page);
                else if (page !== "home") go("home");
                else if (client) select(shop);
                else go("menu");
              }}
            >
              {page !== "home" || client ? "Назад" : "Профиль"}
            </Button>
          )}
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            data ? (
              <RefreshControl
                refreshing={false}
                onRefresh={() => run(() => load())}
              />
            ) : undefined
          }
          contentContainerStyle={{ padding: 18, paddingBottom: 64, gap: 15 }}
        >
          {!!error && <T color={red}>{error}</T>}
          {screen}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
