import { StaffNotice } from "./StaffWorkspace";
import { OwnerStart, Welcome } from "./Welcome";
import { EmployeeAccess } from "./Team";
import React, { useState, useEffect, useRef } from "react";
import {
  Alert,
  AppState,
  ActivityIndicator,
  Platform,
  View,
  Modal,
} from "react-native";
import * as vault from "expo-secure-store";
import { randomUUID } from "expo-crypto";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  Page,
  Bar,
  Button,
  Heading,
  Link,
  Small,
  T,
  paper,
  rust,
  styles,
} from "./ui";
import { Input } from "./Controls";
import { Problem, sale } from "./SaleUI";
import { setBusinessDay, demoDay } from "./store.mjs";
import { makeClient, checkDelay } from "./api.mjs";
const Stack = createNativeStackNavigator();
const preset = process.env.EXPO_PUBLIC_RASS_API_URL;
const development = __DEV__
  ? Platform.OS === "android"
    ? "http://10.0.2.2:47821/v1"
    : "http://127.0.0.1:47821/v1"
  : "";
const serverKey = "rass.server.v2";

function AccessForm({
  navigation,
  route,
  connect,
  auth,
  ownerRequest,
  returning,
  client,
  error,
  busy,
  url,
  local,
  code,
  finish,
  reset,
}) {
  const mode = route.params?.mode ?? "login";
  const [sms, requireCode] = useState(false);
  const [values, set] = useState(() => ({
    phone: route.params?.phone ?? "",
    password: "",
    owner: "",
    name: "",
    timeZone:
      mode === "register"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow"
        : "",
    recovery: "",
    address: "",
  }));
  function input(k, label, props = {}) {
    return (
      <Input
        label={label}
        editable={!busy}
        autoCapitalize="none"
        autoCorrect={false}
        value={values[k]}
        set={(v) => set({ ...values, [k]: v })}
        {...props}
      />
    );
  }
  if (url && !code && !route.params?.mode)
    return (
      <Welcome
        navigation={navigation}
        client={client}
        returning={returning}
        openDemo={() => local("quick")}
        error={error}
      />
    );
  if (mode === "owner")
    return (
      <OwnerStart
        navigation={navigation}
        request={ownerRequest}
        client={client}
      />
    );
  if (mode === "employee")
    return <EmployeeAccess auth={auth} busy={busy} error={error} />;
  if (code)
    return (
      <Page>
        <Bar />
        <Heading>Сохраните код</Heading>
        <Small>
          Он понадобится для восстановления доступа. Сохраните его в менеджере
          паролей. После закрытия экрана код больше не показывается.
        </Small>
        <T selectable style={sale.block}>
          {code}
        </T>
        <Button onPress={finish}>Я сохранил код</Button>
      </Page>
    );
  const title = {
    login: "Войти",
    register: "Создать магазин",
    recover: "Восстановить доступ",
  }[mode];
  return (
    <Page>
      <Bar back={url ? "Назад" : undefined}>
        <Small>Rass · Сервер</Small>
      </Bar>
      <Heading>{!url ? "Подключение" : title}</Heading>
      {!url ? (
        <>
          <Small>Укажите HTTPS-адрес сервера вашего магазина.</Small>
          {input("address", "Адрес сервера", {
            keyboardType: "url",
            placeholder: "https://…/v1",
          })}
          <Problem message={error} />
          <Button
            disabled={busy || !values.address.trim()}
            style={sale.gap}
            onPress={() => connect(values.address.trim())}
          >
            Подключиться
          </Button>
        </>
      ) : (
        <>
          <Small>{url}</Small>
          {mode === "register" && (
            <>
              {input("name", "Название магазина")}
              {input("timeZone", "Часовой пояс")}
              {input("owner", "Имя владельца")}
            </>
          )}
          {input("phone", "Телефон для входа", {
            keyboardType: "phone-pad",
            maxLength: 22,
          })}
          {mode === "recover" &&
            input("recovery", "Код восстановления", { secureTextEntry: true })}
          {input("password", mode === "recover" ? "Новый пароль" : "Пароль", {
            secureTextEntry: true,
            maxLength: 128,
            textContentType: mode === "login" ? "password" : "newPassword",
          })}
          {mode !== "login" && (
            <Small style={sale.gap}>
              Не менее 12 символов. Номер служит логином.
            </Small>
          )}
          {sms && (
            <>
              {input("smsCode", "Код из СМС", {
                textContentType: "oneTimeCode",
                numeric: true,
                maxLength: 6,
              })}
              <Link
                disabled={busy}
                onPress={() => {
                  set({ ...values, smsCode: "" });
                  return auth(mode, { ...values, smsCode: "" });
                }}
              >
                Отправить повторно
              </Link>
            </>
          )}
          <Problem message={error} />
          <Button
            style={sale.gap}
            disabled={busy}
            onPress={async () => {
              if (await auth(mode, values)) requireCode(true);
            }}
          >
            {busy ? "Подождите…" : title}
          </Button>
          {mode === "login" && (
            <>
              <Link
                disabled={busy}
                onPress={() =>
                  navigation.push("AccountAccess", {
                    mode: "register",
                    phone: values.phone,
                  })
                }
              >
                Создать магазин
              </Link>
              <Link
                disabled={busy}
                onPress={() =>
                  navigation.push("AccountAccess", { mode: "employee" })
                }
              >
                Вход сотрудника
              </Link>
              <Link
                disabled={busy}
                onPress={() =>
                  navigation.push("AccountAccess", {
                    mode: "recover",
                    phone: values.phone,
                  })
                }
              >
                Восстановить доступ
              </Link>
              {!preset && (
                <Link disabled={busy} onPress={reset}>
                  Другой сервер
                </Link>
              )}
            </>
          )}
        </>
      )}
      {mode === "login" && (
        <Link disabled={busy} onPress={() => local()}>
          Локальная демоверсия
        </Link>
      )}
    </Page>
  );
}
export function Connected({ local, Workspace }) {
  const [url, address] = useState(""),
    [loading, load] = useState(true),
    [state, update] = useState(null);
  const [error, show] = useState(""),
    [busy, wait] = useState(false),
    [refreshing, spin] = useState(false);
  const [returning, mark] = useState(false);
  const [rightsUpdated, changed] = useState(0);
  const [epoch, resetStack] = useState(0);
  const checks = useRef({});
  const api = useRef(),
    lock = useRef(false),
    alive = useRef(true);
  function accept(next) {
    if (next) {
      setBusinessDay(next.day);
      mark(true);
      vault.setItemAsync("rass.seen.v1", "yes").catch(() => {});
    }
    if (!next) changed(0);
    update(next);
    show("");
  }
  async function connect(raw) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    show("");
    try {
      let base =
        raw || preset || (await vault.getItemAsync(serverKey)) || development;
      if (!base) return;
      base = base.replace(/\/+$/, "");
      if (!base.endsWith("/v1")) base += "/v1";
      if (!base.startsWith("https://") && base !== development)
        throw Error("Укажите HTTPS-адрес.");
      const client = makeClient({ url: base, vault, uuid: randomUUID });
      if (raw) {
        await client.health();
        await vault.setItemAsync(serverKey, base);
      }
      api.current = client;
      address(base);
      mark(!!(await vault.getItemAsync("rass.seen.v1")));
      const next = await client.restore();
      if (alive.current) {
        accept(next);
        if (next?.reconciled) notice(next);
      }
    } catch (e) {
      show(e.message);
    } finally {
      lock.current = false;
      wait(false);
      load(false);
    }
  }
  function notice(next) {
    Alert.alert(
      "Сверка с сервером",
      next.applied
        ? "Запись сохранена. Повторно вносить её не нужно."
        : "Запись пока не найдена. Проверьте журнал перед повтором.",
    );
  }
  useEffect(() => {
    alive.current = true;
    connect();
    return () => {
      alive.current = false;
    };
  }, []);
  async function ownerRequest(route, input) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    show("");
    try {
      const next = await api.current.auth(route, input);
      if (next.challenge || next.registration) return next;
      accept(next);
      if (next.reconciled) notice(next);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function auth(mode, { address: unused, ...values }) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    show("");
    try {
      const next = await api.current.auth(mode, values);
      if (next.smsRequired) return true;
      accept(next);
      if (next.reconciled) notice(next);
    } catch (e) {
      show(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function exit() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      await api.current.logout();
    } catch {
      Alert.alert(
        "Нет подтверждения выхода",
        "Проверьте связь. Сессия на сервере может оставаться активной.",
      );
    } finally {
      lock.current = false;
      wait(false);
      accept(null);
    }
  }
  function permissionsChanged(latest) {
    return (
      !!state.db.member &&
      latest.db.member?.rights.join() !== state.db.member.rights.join()
    );
  }
  function receiveRights(latest) {
    // A role update must never silently rebase an open payment onto changed financial data.
    const same =
      state.day === latest.day &&
      JSON.stringify(state.db.queue) === JSON.stringify(latest.db.queue);
    changed((n) => n + 1);
    accept(latest);
    if (
      latest.reconciled ||
      (!same && latest.db.member.rights.includes("payments"))
    )
      resetStack((n) => n + 1);
    if (latest.reconciled) notice(latest);
  }
  async function run(
    work,
    done,
    refresh = false,
    lookup = false,
    onIssue,
    quiet = false,
    reviewConflict = false,
  ) {
    if (lock.current || !alive.current) return;
    lock.current = true;
    if (refresh) spin(true);
    else wait(true);
    try {
      const next = await work();
      if (!alive.current) return;
      if (!lookup && permissionsChanged(next)) {
        receiveRights(next);
        return;
      }
      if (lookup) {
        done(next);
        return;
      }
      // Keep the navigation stack and any unrelated draft while a receipt settles.
      if (next.independent && !refresh) {
        accept(next);
        done?.(next.db);
        return;
      }
      if (next.pending || (state.pending && next.reconciled)) {
        accept(next);
        return;
      }
      if (
        refresh &&
        (next.version !== state.version ||
          next.day !== state.day ||
          next.reconciled)
      ) {
        accept(next);
        resetStack((n) => n + 1);
        if (next.reconciled) notice(next);
      } else if (!refresh) {
        accept(next);
        done?.(next.db);
      }
    } catch (e) {
      if (
        e.status === 401 &&
        (e.message.includes("Сессия") || e.message === "Доступ закрыт.")
      ) {
        accept(null);
        show(e.message);
        await api.current.forget();
      } else if (state.pending && !e.status) {
        if (!quiet)
          Alert.alert(
            "Связь не восстановлена",
            "Проверим запись, когда появится связь.",
          );
      } else if (e.status === 409 && reviewConflict && onIssue) {
        try {
          const latest = await api.current.read();
          if (permissionsChanged(latest)) {
            receiveRights(latest);
            return;
          }
          accept(latest);
          if (!latest.pending && !latest.reconciled)
            onIssue(e.message, latest.db);
        } catch (error) {
          if (error.status === 401) {
            accept(null);
            show(error.message);
            await api.current.forget();
          } else Alert.alert("Не удалось сверить остаток", error.message);
        }
      } else if (state.db.member && [403, 409].includes(e.status)) {
        try {
          const latest = await api.current.read();
          if (permissionsChanged(latest)) {
            receiveRights(latest);
            return;
          }
        } catch (failure) {
          if (failure.status === 401) {
            accept(null);
            show(failure.message);
            await api.current.forget();
            return;
          }
        }
        Alert.alert("Запись не подтверждена", e.message, [
          { text: "Закрыть" },
          { text: "Обновить с сервера", onPress: refreshNow },
        ]);
      } else if (onIssue && e.status === 422) {
        onIssue(e.message);
      } else {
        const actions = [{ text: "Закрыть", style: "cancel" }];
        if (!e.status || e.status === 409)
          actions.push({ text: "Обновить с сервера", onPress: refreshNow });
        Alert.alert(
          lookup
            ? "Не удалось найти рассрочку"
            : refresh
              ? "Не удалось обновить"
              : "Запись не подтверждена",
          e.message +
            (!e.status || e.status === 409
              ? " При обновлении несохранённые правки могут быть потеряны."
              : ""),
          actions,
        );
      }
    } finally {
      lock.current = false;
      spin(false);
      wait(false);
    }
  }
  function refreshNow() {
    return run(() => api.current.read(), null, true);
  }
  useEffect(() => {
    if (!state || state.recovery) return;
    const sub = AppState.addEventListener("change", (v) => {
      if (v === "active" && !lock.current) {
        // Check the session on resume without overwriting a draft from an older revision.
        run(
          async () => {
            const latest = await api.current.read();
            if (
              latest.pending ||
              latest.reconciled ||
              permissionsChanged(latest)
            )
              return latest;
            if (latest.version !== state.version || latest.day !== state.day) {
              Alert.alert(
                "Данные изменились",
                "Обновите магазин перед сохранением. Несохранённый ввод будет сброшен.",
                [{ text: "Позже" }, { text: "Обновить", onPress: refreshNow }],
              );
            }
            return { ...state, reconciled: false };
          },
          null,
          true,
        );
      }
    });
    let active = true,
      checking = false;
    let check;
    if (state.pending?.status === "waiting") {
      const id = state.pending.id;
      if (checks.current.id !== id) checks.current = { id, n: 0 };
      async function poll() {
        if (!active) return;
        if (AppState.currentState === "active" && !lock.current) {
          checks.current.n++;
          await run(
            () => api.current.read(),
            null,
            true,
            false,
            undefined,
            true,
          );
        }
        if (active) check = setTimeout(poll, checkDelay(checks.current.n));
      }
      check = setTimeout(poll, checkDelay(checks.current.n));
    } else checks.current = {};
    const timer = state.db.member
      ? setInterval(async () => {
          if (checking || lock.current || AppState.currentState !== "active")
            return;
          checking = true;
          const client = api.current;
          try {
            const result = await client.checkSession();
            if (
              active &&
              !lock.current &&
              result.rights &&
              result.rights.join() !== state.db.member.rights.join()
            )
              await refreshNow();
          } catch (e) {
            if (
              active &&
              e.status === 401 &&
              alive.current &&
              api.current === client &&
              !lock.current
            ) {
              accept(null);
              show(e.message);
              await client.forget();
            }
          } finally {
            checking = false;
          }
        }, 10000)
      : null;
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(check);
      sub.remove();
    };
  }, [state]);
  function openLocal(mode) {
    if (lock.current || !alive.current) return;
    setBusinessDay(demoDay);
    local(mode);
  }
  if (loading)
    return (
      <View style={[styles.center, { flex: 1, backgroundColor: paper }]}>
        <ActivityIndicator color={rust} />
      </View>
    );
  if (!state || state.recovery)
    return (
      <NavigationContainer
        key={state?.recovery ? "recovery" : "auth"}
        theme={{
          ...DefaultTheme,
          colors: { ...DefaultTheme.colors, background: paper },
        }}
      >
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: paper },
            gestureEnabled: !busy,
          }}
        >
          <Stack.Screen name="AccountAccess">
            {(props) =>
              error === "Доступ закрыт." ? (
                <StaffNotice closed done={() => show("")} />
              ) : (
                <AccessForm
                  {...props}
                  url={url}
                  connect={connect}
                  busy={busy}
                  auth={auth}
                  ownerRequest={ownerRequest}
                  client={api.current}
                  returning={returning}
                  local={openLocal}
                  code={state?.recovery}
                  finish={() => update({ ...state, recovery: undefined })}
                  error={error}
                  reset={() => {
                    address("");
                    show("");
                    vault
                      .deleteItemAsync(serverKey)
                      .catch(() => show("Не удалось удалить адрес."));
                  }}
                />
              )
            }
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    );
  function commit() {
    throw Error("Операция недоступна для сервера.");
  }
  commit.remote = (command, done, onIssue) =>
    run(
      () => api.current.save(state, command),
      done,
      false,
      false,
      onIssue,
      false,
      command.type === "payment" || command.type === "settle",
    );
  commit.verifyStaff = api.current.verifyStaff;
  commit.premium = (id, done) =>
    run(() => api.current.premium(id), done, false, true);
  commit.passport = (number, done) =>
    run(() => api.current.passport(number), done, false, true);
  commit.lookup = (number, done) =>
    run(() => api.current.lookup(number), done, false, true);
  commit.imageSource = api.current.image;
  commit.changePhone = (values, done) =>
    run(() => api.current.phone(values), done);
  return (
    <>
      <Workspace
        key={epoch}
        value={{
          db: state.db,
          noticeVersion: state.version,
          noticeRequest: api.current.notices,
          rightsUpdated,
          commit,
          remote: true,
          imageSource: api.current.image,
          logout: exit,
          openDemo:
            !state.db.member && !busy && !state.pending
              ? () => openLocal("quick")
              : undefined,
          pending: state.pending,
          pendingDeals: state.pendingDeals,
          verified: state.receipt,
          checkPayment: refreshNow,
          retryPayment: () =>
            run(async () => {
              const next = await api.current.retryPayment(state.pending.id);
              return next.pending || next.reconciled
                ? next
                : {
                    ...next,
                    receipt: {
                      dealId: state.pending.dealId,
                      value: state.pending.event.value,
                    },
                  };
            }),
          discardPayment: (done) =>
            run(() => api.current.discardPayment(state.pending.id), done),
          refresh: refreshNow,
          refreshing,
        }}
      />
      <Modal
        visible={busy}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={[styles.center, { flex: 1, backgroundColor: "#0003" }]}>
          <View style={[sale.block, styles.center]}>
            <ActivityIndicator color={rust} />
            <T accessibilityRole="alert">Сохранение…</T>
          </View>
        </View>
      </Modal>
    </>
  );
}
