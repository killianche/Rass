import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layoutFor } from "./metrics.mjs";
import { palette as c, space, type } from "./design";
import { credentials } from "./access.mjs";

function Action({
  children,
  onPress,
  busy,
  kind = "primary",
  selected,
  label,
}) {
  const tab = kind === "tab";
  return (
    <Pressable
      accessibilityRole={tab ? "tab" : "button"}
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, selected }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        styles[kind],
        selected && styles.selected,
        (pressed || busy) && { opacity: 0.65 },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          kind === "primary" && { color: c.paper },
          kind === "toggle" && { fontSize: 15 },
          tab && { fontSize: type.label, color: selected ? c.ink : c.dim },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

function Message({ children }) {
  return children ? (
    <Text
      selectable
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={styles.error}
    >
      {children}
    </Text>
  ) : null;
}

function Field({ label, hint, inputRef, error, toggle, ...props }) {
  const [focus, setFocus] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.field,
          focus && { borderColor: c.ink },
          !!error && { borderColor: c.negative },
          toggle &&
            fontScale * 300 > width && {
              flexDirection: "column",
              alignItems: "stretch",
            },
        ]}
      >
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          style={styles.input}
          autoCorrect={false}
          spellCheck={false}
          autoCapitalize="none"
          placeholderTextColor={c.dim}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          {...props}
        />
        {toggle}
      </View>
      {error ? (
        <Message>{error}</Message>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Access({
  mode,
  busy,
  error,
  clearError,
  submit,
  select,
  shops,
  roles,
  onExit,
  onRetry,
}) {
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { stack } = layoutFor(width, fontScale);
  const [register, setRegister] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [visible, show] = useState(false);
  const [staff, setStaff] = useState(mode === "join");
  const [invite, setInvite] = useState(null);
  const refs = useRef({});
  const scroll = useRef(null);
  const auth = mode === "auth",
    setup = mode === "setup";
  const compact = width < 360;
  const padding = compact ? space.compact : space.edge;

  function changeMode(next) {
    Keyboard.dismiss();
    setErrors({});
    clearError();
    show(false);
    if (auth) {
      setForm({ login: form.login });
      setRegister(next);
    } else {
      setStaff(next);
      setInvite(null);
    }
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function back() {
    if (busy) return true;
    if (invite) changeMode(true);
    else if (register) changeMode(false);
    else if (mode === "join" || mode === "shop") onExit();
    else return false;
    return true;
  }
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") show(false);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  });
  function send() {
    if (busy) return;
    show(false);
    let problem = {},
      args,
      op;
    if (auth) {
      const result = credentials(form, register);
      problem = result.errors;
      args = result.args;
      op = register ? "register" : "login";
    } else if (staff) {
      const code = (form.code || "").replace(/\s/g, "").toLowerCase();
      if (!/^[a-f0-9]{12}$/.test(code))
        problem.code = "В коде 12 символов. Проверьте ввод.";
      op = invite ? "join" : "preview";
      args = { code };
    } else {
      const name = (form.shop || "").trim();
      if (!name || name.length > 80)
        problem.shop = "Введите название длиной до 80 символов";
      args = { name };
      op = "createShop";
    }
    clearError();
    setErrors(problem);
    const first = Object.keys(problem)[0];
    if (first) {
      refs.current[first]?.focus();
      return;
    }
    Keyboard.dismiss();
    submit(op, args, (result) => {
      setInvite(result);
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }
  function field(key, label, placeholder, options = {}, next) {
    return (
      <Field
        key={key}
        inputRef={(node) => {
          refs.current[key] = node;
        }}
        label={label}
        error={errors[key]}
        placeholder={placeholder}
        editable={!busy}
        value={form[key] || ""}
        onChangeText={(value) => {
          setForm((f) => ({ ...f, [key]: value }));
          setErrors((e) => ({ ...e, [key]: null }));
          clearError();
        }}
        returnKeyType={next ? "next" : "done"}
        submitBehavior={next ? "submit" : "blurAndSubmit"}
        onSubmitEditing={() => (next ? refs.current[next]?.focus() : send())}
        {...options}
      />
    );
  }
  const title =
    mode === "loading"
      ? error
        ? "Не удалось войти"
        : "Открываем Rass…"
      : auth
        ? register
          ? "Регистрация"
          : "Вход"
        : mode === "choose"
          ? "Выберите магазин"
          : invite
            ? "Приглашение"
            : setup
              ? "Ваш магазин"
              : staff
                ? "Ввести код"
                : "Новый магазин";
  const primary = auth
    ? register
      ? "Зарегистрироваться"
      : "Войти"
    : invite
      ? invite.role === "client"
        ? "Привязать профиль"
        : "Присоединиться"
      : staff
        ? "Проверить код"
        : "Создать магазин";
  const action = (text, fn, kind) => (
    <Action kind={kind} busy={busy} onPress={fn}>
      {text}
    </Action>
  );
  const isClient = invite?.role === "client";
  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ flexGrow: 1 }}
        contentInsetAdjustmentBehavior="never"
      >
        <ImageBackground
          source={require("./assets/metal.jpg")}
          resizeMode="stretch"
          style={[
            styles.hero,
            {
              paddingTop: insets.top + 20,
              minHeight: Math.max(
                196,
                Math.min(318, height * (register ? 0.26 : 0.335)),
              ),
            },
          ]}
        >
          <Text style={styles.word}>Rass</Text>
          <Text style={styles.tagline}>Учёт рассрочек</Text>
        </ImageBackground>
        <View
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + 16, paddingHorizontal: padding },
          ]}
        >
          <View style={styles.column}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {auth && (
              <>
                {register &&
                  field(
                    "name",
                    "Имя и фамилия",
                    "Как вас зовут?",
                    { autoCapitalize: "words", autoComplete: "name" },
                    "login",
                  )}
                {field(
                  "login",
                  "Логин",
                  register ? "Придумайте логин" : "Введите логин",
                  {
                    autoComplete:
                      register && Platform.OS === "android"
                        ? "username-new"
                        : "username",
                    hint: register
                      ? "3–40 символов. Например, orbita_01"
                      : undefined,
                  },
                  "password",
                )}
                {field(
                  "password",
                  "Пароль",
                  register ? "Придумайте пароль" : "Введите пароль",
                  {
                    secureTextEntry: !visible,
                    autoComplete: register
                      ? "new-password"
                      : "current-password",
                    passwordRules: register
                      ? "minlength: 15; maxlength: 128;"
                      : undefined,
                    hint: register
                      ? "От 15 символов. Можно использовать фразу."
                      : undefined,
                    toggle: (
                      <Action
                        kind="toggle"
                        busy={busy}
                        label={visible ? "Скрыть пароль" : "Показать пароль"}
                        onPress={() => show(!visible)}
                      >
                        {visible ? "Скрыть" : "Показать"}
                      </Action>
                    ),
                  },
                )}
              </>
            )}
            {mode === "choose" &&
              shops.map((s) => (
                <Action
                  key={s.id}
                  busy={busy}
                  kind="secondary"
                  onPress={() => select(s.id)}
                >
                  {s.name} · №{s.id} · {roles[s.role]}
                </Action>
              ))}
            {setup && !invite && (
              <View style={[styles.tabs, stack && { flexDirection: "column" }]}>
                <Action
                  busy={busy}
                  kind="tab"
                  selected={!staff}
                  onPress={() => changeMode(false)}
                >
                  Я владелец
                </Action>
                <Action
                  busy={busy}
                  kind="tab"
                  selected={staff}
                  onPress={() => changeMode(true)}
                >
                  Я сотрудник
                </Action>
              </View>
            )}
            {invite ? (
              <>
                <View style={styles.invitation}>
                  <Text selectable style={styles.store}>
                    {invite.name}
                  </Text>
                  <Text style={styles.body}>
                    {isClient ? "Личный профиль" : roles[invite.role]}
                  </Text>
                </View>
                <Text style={styles.body}>
                  {isClient
                    ? "Рассрочки появятся в личном профиле. Проверенные магазины смогут найти историю по паспорту."
                    : invite.role === "read"
                      ? "Вы сможете просматривать список клиентов и рассрочки. Запись оплат недоступна."
                      : "Вы сможете добавлять клиентов, оформлять рассрочки и отмечать оплаты."}
                </Text>
              </>
            ) : staff ? (
              <>
                <Text style={styles.body}>
                  {setup
                    ? "Введите код, который вам дал владелец магазина."
                    : "Введите приглашение от магазина или код привязки личного профиля."}
                </Text>
                {field("code", "Код приглашения", "12 символов", {
                  autoComplete: "off",
                  hint: "Код действует 15 минут.",
                })}
              </>
            ) : (
              (setup || mode === "shop") && (
                <>
                  {field("shop", "Название магазина", "Например, Орбита", {
                    autoCapitalize: "sentences",
                  })}
                  <Text style={styles.body}>
                    Сотрудников можно пригласить позже. Поиск по паспорту
                    откроется после проверки магазина.
                  </Text>
                </>
              )
            )}
            <Message>{error}</Message>
            {mode === "loading" ? (
              <>
                {!!error && action("Повторить", onRetry)}
                {!!error &&
                  !!onExit &&
                  action("Выйти на этом устройстве", onExit, "plain")}
              </>
            ) : (
              <>
                {mode !== "choose" &&
                  action(busy ? "Подождите…" : primary, send)}
                {auth ? (
                  <View style={styles.alternative}>
                    <Text style={styles.note}>
                      {register ? "Уже есть аккаунт?" : "Впервые в Rass?"}
                    </Text>
                    {action(
                      register ? "Войти" : "Создать аккаунт",
                      () => changeMode(!register),
                      "secondary",
                    )}
                  </View>
                ) : (
                  action(
                    invite
                      ? "Другой код"
                      : setup || mode === "choose"
                        ? "Профиль"
                        : "Назад",
                    invite ? back : onExit,
                    "plain",
                  )
                )}
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#090a0c" },
  hero: {
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: space.sheet + 24,
    gap: 3,
  },
  word: {
    color: c.paper,
    fontWeight: "700",
    fontSize: 58,
    letterSpacing: -3.6,
  },
  tagline: { color: "#d0d1d7", fontSize: type.input, letterSpacing: -0.4 },
  sheet: {
    marginTop: -space.sheet,
    backgroundColor: c.paper,
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
    flexGrow: 1,
    paddingTop: 30,
    alignItems: "center",
  },
  column: { gap: 22, maxWidth: 480, width: "100%" },
  title: { fontSize: 30, letterSpacing: -1, fontWeight: "700", color: c.ink },
  label: {
    fontSize: type.label,
    color: c.ink,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  field: {
    borderRadius: 17,
    backgroundColor: c.secondary,
    borderWidth: 1,
    borderColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
  },
  input: {
    minWidth: 0,
    flex: 1,
    minHeight: 56,
    fontSize: type.input,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: c.ink,
    letterSpacing: -0.25,
  },
  hint: { fontSize: type.caption, color: c.dim, letterSpacing: -0.2 },
  error: { fontSize: type.label, color: c.negative },
  action: {
    minHeight: space.action,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 40,
  },
  primary: { backgroundColor: c.accent, marginTop: 4 },
  secondary: { backgroundColor: c.secondary },
  plain: { minHeight: space.touch },
  toggle: { minHeight: space.touch, paddingHorizontal: 14 },
  buttonText: {
    color: c.ink,
    fontWeight: "600",
    fontSize: type.button,
    letterSpacing: -0.35,
    textAlign: "center",
    flexShrink: 1,
  },
  alternative: { gap: 14, marginTop: 10 },
  note: { color: c.dim, textAlign: "center", fontSize: 15 },
  tabs: {
    flexDirection: "row",
    backgroundColor: c.secondary,
    borderRadius: 32,
    padding: 4,
  },
  tab: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: space.touch,
    paddingHorizontal: 5,
  },
  selected: { backgroundColor: c.paper, boxShadow: "0 1px 5px #11121615" },
  body: {
    fontSize: type.body,
    color: c.dim,
    lineHeight: 23,
    letterSpacing: -0.25,
  },
  invitation: {
    gap: 6,
    backgroundColor: c.secondary,
    padding: 20,
    borderRadius: 20,
  },
  store: { fontSize: type.title, color: c.ink, fontWeight: "600" },
});
