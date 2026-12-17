import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Image, View, Platform } from "react-native";
import {
  BookText,
  LockKeyhole,
  MessageSquareText,
  Store as Shop,
} from "lucide-react-native";
import {
  Page,
  Row,
  Heading,
  T,
  Small,
  Button,
  Bar,
  Link,
  Field,
  Tap,
  Hr,
  flex,
  styles,
  ink,
  white,
  border,
  gold,
  rust,
  sub,
} from "./ui";
import { sale, Problem } from "./SaleUI";
import { Input } from "./Controls";
import { validPhone } from "./shops.mjs";
export function Brand() {
  return (
    <Image
      source={require("../assets/wordmark.png")}
      accessible
      accessibilityLabel="Rass Business"
      resizeMode="contain"
      style={{ width: 206, height: 64, maxWidth: "95%", marginLeft: -8 }}
    />
  );
}
function Example() {
  const layer = {
    position: "absolute",
    borderRadius: 22,
    height: "95%",
    top: 2,
  };
  return (
    <View style={{ marginTop: 38, marginBottom: 28, marginHorizontal: 6 }}>
      <View
        style={[
          layer,
          {
            left: 32,
            right: 13,
            backgroundColor: "#ebc198",
            transform: [{ rotate: "-4deg" }],
          },
        ]}
      />
      <View
        style={[
          layer,
          {
            left: 5,
            right: 10,
            top: 10,
            backgroundColor: rust,
            transform: [{ rotate: "3deg" }],
          },
        ]}
      />
      <View
        style={{
          marginTop: 21,
          backgroundColor: ink,
          borderRadius: 24,
          padding: 21,
          shadowColor: ink,
          shadowOpacity: 0.16,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 9 },
        }}
      >
        <Row style={{ flexWrap: "wrap" }}>
          <View
            style={[
              styles.center,
              {
                backgroundColor: gold,
                width: 46,
                height: 46,
                borderRadius: 23,
              },
            ]}
          >
            <T b size={15}>
              АА
            </T>
          </View>
          <View style={flex}>
            <T b color={white}>
              Амир Алиев
            </T>
            <Small color={white}>iPhone 16</Small>
          </View>
          <Small color={white}>Пример</Small>
        </Row>
        <T
          color={white}
          b
          size={42}
          style={{ marginTop: 20, letterSpacing: -2 }}
        >
          5 000 ₽
        </T>
        <T color={white} size={15} style={{ marginTop: 5 }}>
          Следующий платёж · 20 декабря
        </T>
        <Row style={{ marginTop: 23, gap: 5, marginBottom: 8 }}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <View
              key={n}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 3,
                backgroundColor: n <= 4 ? gold : "#55544c",
              }}
            />
          ))}
        </Row>
        <Small color={white}>Внесено 4 из 6 платежей</Small>
      </View>
    </View>
  );
}
// Keep only the public SMS capability, scoped to this server connection.
const smsChecks = new WeakMap();
function checkSms(client) {
  const cached = smsChecks.get(client);
  if (cached && cached.until > Date.now()) return cached;
  const check = { until: Date.now() + 60000 };
  check.ready = client.health().then(
    (info) => (check.enabled = info.ownerSms === true),
    () => {
      check.until = 0;
      return false;
    },
  );
  smsChecks.set(client, check);
  return check;
}
export function Welcome({ navigation, returning, error, client, openDemo }) {
  useEffect(() => {
    if (client) checkSms(client);
  }, [client]);
  const go = (mode) => navigation.push("AccountAccess", { mode });
  return (
    <Page>
      <Row adapt>
        <View style={{ flexShrink: 1 }}>
          <Brand />
        </View>
        {openDemo && (
          <Tap
            label="Открыть демоверсию"
            onPress={openDemo}
            style={{
              paddingHorizontal: 12,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: border,
              backgroundColor: "#fff",
            }}
          >
            <T color={rust} center b size={15}>
              Демоверсия
            </T>
          </Tap>
        )}
      </Row>
      {!returning && <Example />}
      <Heading
        style={returning ? { marginTop: 60 } : undefined}
        size={returning ? 34 : 40}
      >
        {returning ? "Вход в магазин" : "Рассрочки\nпод контролем"}
      </Heading>
      <T color={sub} style={{ lineHeight: 25, marginTop: 9, marginBottom: 34 }}>
        {returning
          ? "Выберите, как войти в Rass Business."
          : "Следите за платежами и вовремя замечайте, кому пора напомнить о взносе."}
      </T>
      <Problem message={error} />
      <Button onPress={() => go("owner")}>Я владелец</Button>
      <Link style={{ marginTop: 9 }} onPress={() => go("employee")}>
        Вход сотрудника
      </Link>
    </Page>
  );
}
export function Stamp({ icon: Icon = BookText }) {
  return (
    <View
      style={[
        styles.center,
        {
          width: 64,
          height: 64,
          borderRadius: 19,
          backgroundColor: "#f2e4d1",
          marginTop: 24,
          marginBottom: 20,
        },
      ]}
    >
      <Icon color={rust} size={27} />
    </View>
  );
}
function localZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
}
export function OwnerStart({
  navigation,
  request,
  back,
  demo,
  preview,
  client,
}) {
  const [step, go] = useState(preview?.step || "phone"),
    [phone, setPhone] = useState(preview?.phone ?? ""),
    [code, enter] = useState(""),
    [zone, changeZone] = useState(() =>
      preview?.step === "shop" ? localZone() : "",
    ),
    [name, setName] = useState(preview?.name ?? ""),
    [error, msg] = useState(preview?.error ?? ""),
    [busy, wait] = useState(false);
  const [until, setUntil] = useState(preview ? Date.now() + 30000 : 0),
    [left, tick] = useState(preview ? 30 : 0);
  // Freeze the layout for this visit even when the first request is still in flight.
  const provider = React.useMemo(() => {
    if (!client) return preview?.ownerSms ?? true;
    const check = smsChecks.get(client);
    return check && check.until > Date.now() ? check.enabled : undefined;
  }, [client, preview?.ownerSms]);
  useEffect(() => {
    if (client) checkSms(client);
  }, [client]);
  const password = () =>
    navigation.push("AccountAccess", { mode: "login", phone });
  const challenge = useRef(null),
    registration = useRef(null),
    lock = useRef(false),
    mounted = useRef(true);
  function edit() {
    if (lock.current) return;
    if (step === "phone") return back ? back() : navigation.goBack();
    msg("");
    go("phone");
    enter("");
    registration.current = null;
    challenge.current = null;
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (step !== "code" && until <= Date.now()) return;
    const update = () =>
      tick(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [step, until]);
  useEffect(() => {
    if (step === "phone" || Platform.OS !== "android") return;
    const sub = BackHandler?.addEventListener("hardwareBackPress", () => {
      edit();
      return true;
    });
    return () => sub?.remove();
  }, [step]);
  async function send(action, input) {
    if (lock.current) return;
    if (!validPhone(phone)) {
      msg("Введите номер с кодом страны.");
      return;
    }
    if (action === "owner-create" && !name.trim()) {
      msg("Введите название магазина.");
      return;
    }
    lock.current = true;
    wait(true);
    msg("");
    try {
      if (action === "owner-code" && client && provider === undefined) {
        const enabled = await checkSms(client).ready;
        if (!mounted.current || navigation.isFocused?.() === false) return;
        if (!enabled) return password();
      }
      const result = await request(action, { phone, ...input });
      if (!mounted.current || !result) return;
      if (result.challenge) {
        challenge.current = result.challenge;
        enter("");
        setUntil(Date.now() + result.retryAfter * 1000);
        tick(result.retryAfter);
        go("code");
      } else if (result.registration) {
        registration.current = result.registration;
        enter("");
        changeZone(localZone());
        go("shop");
      }
    } catch (e) {
      if (mounted.current) {
        msg(e.message);
        const seconds = Number(/Повтор через (\d+)/.exec(e.message)?.[1]);
        if (seconds) {
          setUntil(Date.now() + seconds * 1000);
          tick(seconds);
        }
        if (action === "owner-verify") {
          enter("");
          if (/исчерпаны|истёк/.test(e.message)) challenge.current = null;
        }
      }
    } finally {
      lock.current = false;
      if (mounted.current) wait(false);
    }
  }
  function setCode(value) {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    enter(digits);
    msg("");
    if (digits.length === 4 && challenge.current)
      return send("owner-verify", {
        code: digits,
        challenge: challenge.current,
      });
  }
  const employee = () => navigation.push("AccountAccess", { mode: "employee" });
  return (
    <Page key={step}>
      <Bar back={step === "shop" ? "Изменить номер" : "Назад"} onBack={edit}>
        {step === "phone" && !demo && (
          <Link disabled={busy} onPress={employee}>
            Вход сотрудника
          </Link>
        )}
      </Bar>
      <Stamp
        icon={
          step === "phone"
            ? LockKeyhole
            : step === "code"
              ? MessageSquareText
              : Shop
        }
      />
      <Heading>
        {step === "phone"
          ? "Ваш телефон"
          : step === "code"
            ? "Код из СМС"
            : "Создайте магазин"}
      </Heading>
      {step === "phone" ? (
        <>
          <T style={sale.gap} color={sub}>
            По одному номеру можно войти в свой магазин или создать новый.
          </T>
          <Input
            label="Номер телефона"
            value={phone}
            set={(v) => {
              msg("");
              setPhone(v);
            }}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            placeholder="+7 000 000 00 00"
            editable={!busy}
            maxLength={22}
          />
          <Problem message={error} />
          {provider === false ? (
            <>
              <Small style={sale.gap}>
                На этом сервере вход и создание магазина доступны по паролю. СМС
                пока не подключены.
              </Small>
              <Button style={sale.gap} onPress={password}>
                Продолжить с паролем
              </Button>
            </>
          ) : (
            <Button
              style={sale.gap}
              onPress={() => send("owner-code")}
              disabled={busy || left > 0}
            >
              {left > 0
                ? "Повторить через " + left + " с"
                : provider === undefined
                  ? busy
                    ? "Подождите…"
                    : "Продолжить"
                  : busy
                    ? "Отправляем…"
                    : "Получить код"}
            </Button>
          )}
          {demo ? (
            <>
              <Hr />
              <Small style={sale.gap}>Демо · без отправки СМС</Small>
              {["Новый владелец", "Мой магазин"].map((title, i) => (
                <Tap
                  key={title}
                  onPress={() =>
                    setPhone(i ? "+7 000 000 00 00" : "+7 000 000 00 42")
                  }
                >
                  <Row>
                    <T b color={rust}>
                      {title}
                    </T>
                    <Small color={rust}>
                      {i ? "+7 000 000 00 00" : "+7 000 000 00 42"}
                    </Small>
                  </Row>
                </Tap>
              ))}
            </>
          ) : (
            provider !== false && (
              <Link disabled={busy} onPress={password}>
                Войти по паролю
              </Link>
            )
          )}
        </>
      ) : step === "code" ? (
        <>
          <T color={sub} style={sale.label}>
            Номер для входа
          </T>
          <Row adapt>
            <T b>{phone}</T>
            <Link onPress={edit}>Изменить</Link>
          </Row>
          <Small b style={sale.label}>
            Код из четырёх цифр
          </Small>
          <Field
            label="Код из четырёх цифр"
            style={{ textAlign: "center", fontSize: 21, letterSpacing: 12 }}
            value={code}
            set={setCode}
            numeric
            placeholder="••••"
            maxLength={4}
            autoComplete={
              Platform.OS === "android" ? "sms-otp" : "one-time-code"
            }
            textContentType="oneTimeCode"
            editable={!busy}
          />
          <Problem message={error} />
          <Link disabled={busy || left > 0} onPress={() => send("owner-code")}>
            {busy
              ? "Проверяем…"
              : left
                ? "Повторить через " + left + " с"
                : "Отправить повторно"}
          </Link>
          {demo && (
            <>
              <Hr />
              <Small style={sale.gap}>Демо · СМС не отправляется.</Small>
              <Link onPress={() => setCode("1624")}>
                Подставить учебный код
              </Link>
            </>
          )}
        </>
      ) : (
        <>
          <T style={sale.gap} color={sub}>
            Для начала достаточно названия. Адрес и контакты можно добавить
            позже.
          </T>
          <Input
            label="Название магазина"
            value={name}
            set={setName}
            placeholder="Север"
            editable={!busy}
          />
          <Input
            label="Часовой пояс"
            value={zone}
            set={changeZone}
            editable={!busy}
          />
          <Problem message={error} />
          <Button
            style={sale.gap}
            disabled={busy}
            onPress={() =>
              send("owner-create", {
                registration: registration.current,
                name: name.trim(),
                timeZone: zone.trim(),
              })
            }
          >
            Создать магазин
          </Button>
          <Small>Номер подтверждён · {phone}</Small>
        </>
      )}
    </Page>
  );
}
