import { Brand } from "./Welcome";
import React, { useState } from "react";
import { View, Switch, useWindowDimensions } from "react-native";
import {
  Check,
  Eye,
  EyeOff,
  ChevronRight,
  LockKeyhole,
} from "lucide-react-native";
import {
  Page,
  Bar,
  Row,
  Heading,
  T,
  Small,
  Field,
  Tap,
  Button,
  Link,
  Add,
  useStore,
  styles,
  ink,
  gold,
  soft,
  rust,
  dim,
  white,
  sub,
  flex,
} from "./ui";
import { sale, Problem } from "./SaleUI";
import { shopInfo } from "./shops.mjs";
import { submitCommand } from "./commands.mjs";
import {
  busyLogin,
  defaultRights,
  getStaff,
  rightsList,
  editStaff,
  normalizeLogin,
} from "./team.mjs";

export const labels = [
  ["Оформлять рассрочки", "Включая первый платёж при продаже"],
  ["Записывать платежи", "Только уже полученные суммы"],
  [
    "Исправлять свои платежи",
    "В течение 24 часов после записи. Только сумма и способ оплаты. Причина обязательна.",
  ],
  ["Добавлять клиентов", "Имя и контактные данные"],
  ["Менять каталог", "Товары, услуги, цены и остатки"],
  ["Смотреть отчёты", "Выручка, остатки и просрочки магазина"],
];
function Avatar({ name, dark, closed }) {
  const size = dark ? 50 : 46;
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: dark ? gold : soft,
        },
      ]}
    >
      <T b color={dark ? ink : closed ? sub : rust} size={dark ? 20 : 16}>
        {name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()}
      </T>
    </View>
  );
}
export function Locked({ name, detail, owner, employee }) {
  return (
    <Row
      style={[
        sale.block,
        { backgroundColor: ink, borderRadius: 20, paddingVertical: 20 },
      ]}
    >
      <Avatar name={name} dark />
      <View style={[flex, { gap: 5 }]}>
        {(owner || employee) && (
          <Small color={gold}>{owner ? "Администратор" : "Сотрудник"}</Small>
        )}
        <T title size={24} color={white}>
          {name}
          {owner ? " · Вы" : ""}
        </T>
        <Small color={gold}>{detail}</Small>
      </View>
      {!employee && <LockKeyhole size={19} color={gold} />}
    </Row>
  );
}
function Identity({ member: m, children }) {
  return (
    <Row style={sale.line}>
      <Avatar {...m} />
      <View style={[flex, { gap: 5 }]}>
        <T b>{m.name}</T>
        <Small>{m.login || "Задайте логин и пароль"}</Small>
      </View>
      {children}
    </Row>
  );
}
export function Team({ navigation, route }) {
  const { db } = useStore(),
    list = getStaff(db),
    add = () => navigation.push("TeamForm", {});
  return (
    <Page refresh>
      <Bar back="Ещё" />
      <Row>
        <Heading>Сотрудники</Heading>
        <Add label="Новый сотрудник" onPress={add} />
      </Row>
      <Locked owner name={shopInfo(db).owner} detail="Полный доступ" />
      {!!route.params?.notice && (
        <T accessibilityRole="alert">{route.params.notice}</T>
      )}
      {!list.length && <Link onPress={add}>Добавить сотрудника</Link>}
      {[false, true].map((closed) => {
        const rows = list.filter((m) => !!m.closed === closed);
        return rows.length ? (
          <View key={String(closed)}>
            <Small b style={sale.label}>
              {closed ? "ДОСТУП ЗАКРЫТ" : "ДОСТУП ОТКРЫТ · " + rows.length}
            </Small>
            {rows.map((m) => (
              <Tap
                key={m.id}
                onPress={() => navigation.push("TeamForm", { id: m.id })}
              >
                <Identity member={m}>
                  <Small b color={closed ? rust : sub}>
                    {closed ? "Закрыт" : m.rights.length + " из 6"}
                  </Small>
                  <ChevronRight size={16} color={sub} />
                </Identity>
              </Tap>
            ))}
          </View>
        ) : null;
      })}
      <Small style={sale.gap}>
        {list.length
          ? "Нажмите на имя, чтобы изменить права сотрудника."
          : "Выберите, что сотрудник сможет делать в магазине."}
      </Small>
      <Link
        style={{ alignSelf: "center" }}
        onPress={() => navigation.push("LoginCheck")}
      >
        Проверить вход сотрудника
      </Link>
    </Page>
  );
}
function Credentials({
  name,
  setName,
  login,
  setLogin,
  password,
  setPassword,
  readOnly = false,
  signIn = false,
}) {
  const [show, reveal] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const fieldStyle = width / fontScale < 339 ? { width: "100%" } : flex;
  return (
    <View style={[sale.block, { paddingVertical: 3 }]}>
      {setName && (
        <Row style={styles.line} adapt>
          <T style={{ minWidth: 76 }}>Имя</T>
          <Field
            style={fieldStyle}
            label="Имя"
            value={name}
            set={setName}
            maxLength={100}
            autoCapitalize="words"
            placeholder="Имя и фамилия"
          />
        </Row>
      )}
      {login !== undefined && (
        <Row style={styles.line} adapt>
          <T style={{ minWidth: 76 }}>Логин</T>
          {readOnly ? (
            <T b selectable style={fieldStyle}>
              {login}
            </T>
          ) : (
            <Field
              style={fieldStyle}
              label="Логин"
              value={login}
              set={setLogin}
              maxLength={32}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={signIn ? "Ваш логин" : "ivan.sever"}
              textContentType={signIn ? "username" : "none"}
            />
          )}
        </Row>
      )}
      <Row adapt>
        <T style={{ minWidth: 76 }}>Пароль</T>
        <Row style={fieldStyle}>
          {readOnly ? (
            <T selectable={show} style={flex}>
              {show ? password : "••••••••••••"}
            </T>
          ) : (
            <Field
              style={[flex, { paddingHorizontal: 4 }]}
              label="Пароль"
              value={password}
              set={setPassword}
              maxLength={128}
              placeholder={signIn ? "Введите пароль" : "От 12 знаков"}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!show}
              textContentType={signIn ? "password" : "none"}
              autoComplete={signIn ? "current-password" : "off"}
            />
          )}
          <Tap
            style={[styles.center, { width: 48 }]}
            label={show ? "Скрыть пароль" : "Показать пароль"}
            onPress={() => reveal(!show)}
          >
            {show ? (
              <EyeOff size={21} color={sub} />
            ) : (
              <Eye size={21} color={sub} />
            )}
          </Tap>
        </Row>
      </Row>
    </View>
  );
}
function Handoff({ member, shop, password, done, check, reset }) {
  return (
    <Page>
      <Bar back="Сотрудники" onBack={done} />
      <Heading size={32}>
        {reset ? "Пароль заменён" : "Сотрудник добавлен"}
      </Heading>
      <Locked name={member.name} detail={shop.name} />
      <Heading size={25} style={sale.label}>
        Данные для входа
      </Heading>
      <Credentials login={member.login} password={password} readOnly />
      <Small>
        Передайте логин и пароль сотруднику лично. После закрытия этого экрана
        пароль можно только заменить.
      </Small>
      <Button style={sale.gap} onPress={done}>
        Готово
      </Button>
      <Link style={{ alignSelf: "center" }} onPress={check}>
        Проверить вход сотрудника
      </Link>
    </Page>
  );
}
export function EmployeeAccess({ auth, busy, error, sample }) {
  const [login, setLogin] = useState(sample?.login ?? ""),
    [password, setPassword] = useState(sample ? "•".repeat(14) : "");
  return (
    <Page>
      <Bar back="Назад" />
      <View style={{ marginTop: 18, marginBottom: 12 }}>
        <Brand />
      </View>
      <Heading
        size={Math.min(35, Math.max(30, useWindowDimensions().width * 0.087))}
      >
        Вход сотрудника
      </Heading>
      <Small style={{ lineHeight: 21, marginBottom: 10 }}>
        Введите данные, которые вам передал администратор. Магазин откроется
        автоматически.
      </Small>
      <Credentials {...{ login, setLogin, password, setPassword }} signIn />
      <Problem message={error} />
      <Button
        style={sale.gap}
        disabled={busy || !login.trim() || !password}
        onPress={() => auth("employee", { login, password })}
      >
        {busy ? "Проверяем…" : "Войти"}
      </Button>
      <Small>
        Забыли пароль? Попросите администратора магазина задать новый.
      </Small>
    </Page>
  );
}
export function LoginCheck({ navigation, route }) {
  const { db, commit } = useStore(),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const [result, accept] = useState(
    route.params?.preview
      ? { member: route.params.sample ?? getStaff(db)[0], shop: shopInfo(db) }
      : null,
  );
  if (result)
    return (
      <StaffSummary
        member={result.member}
        shop={result.shop}
        logout={() => navigation.goBack()}
      />
    );
  async function check(mode, input) {
    if (busy) return;
    wait(true);
    msg("");
    try {
      const login = normalizeLogin(input.login);
      if (commit.verifyStaff) {
        accept(await commit.verifyStaff({ ...input, login }));
        return;
      }
      const member = getStaff(db).find((m) => !m.closed && m.login === login);
      if (!member || !(await commit.checkDemo?.(member, input.password)))
        throw Error(
          "Проверьте логин и пароль. В демоверсии задайте пароль в текущем сеансе.",
        );
      accept({ shop: shopInfo(db), member });
    } catch (e) {
      msg(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <EmployeeAccess
      auth={check}
      busy={busy}
      error={error}
      sample={route.params?.sample}
    />
  );
}
export function StaffSummary({ member, shop, logout, open, children }) {
  return (
    <Page refresh={!!open}>
      <Row style={{ marginBottom: 16 }}>
        <T title size={24}>
          Rass Business
        </T>
        <Link onPress={logout}>Выйти</Link>
      </Row>
      <Heading>{shop.name}</Heading>
      <Locked name={member.name} detail={member.login} employee />
      <Small b style={sale.label}>
        ВАМ ДОСТУПНО
      </Small>
      {rightsList.map((k, i) => {
        if (!member.rights.includes(k)) return null;
        const row = (
          <Row style={sale.line}>
            <View
              style={[
                styles.center,
                {
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: soft,
                },
              ]}
            >
              <Check color={rust} size={19} />
            </View>
            <View style={flex}>
              <T b>{labels[i][0]}</T>
              <Small style={{ marginTop: 5 }}>{labels[i][1]}</Small>
            </View>
          </Row>
        );
        return open && k !== "reports" ? (
          <Tap key={k} onPress={() => open(k)}>
            {row}
          </Tap>
        ) : (
          <View key={k}>{row}</View>
        );
      })}
      {children}
      {!open && (
        <Small style={sale.gap}>
          Проверка входа · действия сотрудника показаны для ознакомления.
        </Small>
      )}
    </Page>
  );
}
export function TeamForm({ navigation, route }) {
  const { db, commit } = useStore(),
    m = getStaff(db).find((x) => x.id === route.params?.id);
  const reset = !!m && route.params?.reset;
  const { sample, conflict, handoff } = route.params ?? {};
  const [name, setName] = useState(sample?.name ?? ""),
    [login, setLogin] = useState(sample?.login ?? ""),
    [password, setPassword] = useState(
      sample && !conflict ? "•".repeat(14) : "",
    );
  const [rights, setRights] = useState(m?.rights ?? defaultRights),
    [error, msg] = useState(conflict ? busyLogin : ""),
    [saved, finish] = useState(handoff ? sample : null);
  const dirty =
    m && rightsList.some((k) => rights.includes(k) !== m.rights.includes(k));
  const done = () => {
    setPassword("");
    navigation.popTo("Team", {});
  };
  if (saved)
    return (
      <Handoff
        member={saved}
        shop={shopInfo(db)}
        password={password}
        reset={reset}
        done={done}
        check={() => {
          setPassword("");
          navigation.replace("LoginCheck");
        }}
      />
    );
  function save() {
    const data = !m
      ? { name, login, password, rights }
      : reset
        ? { id: m.id, password, ...(!m.login ? { login } : {}) }
        : { id: m.id, rights };
    try {
      editStaff(db, data);
      msg("");
      submitCommand(
        commit,
        "staff",
        data,
        (next) => {
          if (!m || reset) {
            const member = m
              ? next.staff.find((person) => person.id === m.id)
              : next.staff.at(-1);
            commit.rememberDemo?.(member, password);
            finish(member);
          } else
            navigation.popTo("Team", {
              notice: m.closed ? "Доступ открыт" : "Права сохранены",
            });
        },
        msg,
      );
    } catch (e) {
      msg(e.message);
    }
  }
  if (reset)
    return (
      <Page>
        <Bar back="Назад" />
        <Heading>Новый пароль</Heading>
        <Identity member={m} />
        <Credentials
          {...{ password, setPassword }}
          login={m.login ? undefined : login}
          setLogin={setLogin}
        />
        <Small>
          Старый пароль перестанет действовать. Сотруднику потребуется войти
          заново на всех устройствах. Логин и магазин сохранятся.
        </Small>
        <Problem message={error} />
        <Button style={sale.gap} onPress={save}>
          Заменить пароль
        </Button>
      </Page>
    );
  return (
    <Page>
      <Bar back="Отмена">
        <Link onPress={save} disabled={!rights.length}>
          {!m ? "Добавить" : m.closed ? "Открыть доступ" : "Сохранить"}
        </Link>
      </Bar>
      <Heading size={31}>
        {!m
          ? "Новый сотрудник"
          : m.closed
            ? "Открыть доступ"
            : "Права сотрудника"}
      </Heading>
      {m ? (
        <Identity member={m} />
      ) : (
        <>
          <Credentials
            {...{ name, setName, login, password, setPassword }}
            setLogin={(v) => {
              setLogin(v);
              msg("");
            }}
          />
          <Small>
            Логин уникален для всех магазинов.{" "}
            {!commit.remote && "Используйте вымышленные данные."}
          </Small>
        </>
      )}
      {!!m?.closed && (
        <Small style={sale.gap}>
          Доступ закрыт. Проверьте разрешения перед восстановлением.
        </Small>
      )}
      <Problem message={error} />
      <Row style={sale.label}>
        <Small b>РАЗРЕШЕНИЯ</Small>
        <Small>{rights.length} из 6</Small>
      </Row>
      {rightsList.map((k, i) => {
        const enabled = rights.includes(k),
          disabled = k === "correctOwn" && !rights.includes("payments"),
          toggle = () => {
            if (disabled) return;
            setRights(
              enabled
                ? rights.filter(
                    (r) => r !== k && !(k === "payments" && r === "correctOwn"),
                  )
                : [...rights, k],
            );
          };
        const [title, detail] = labels[i];
        return (
          <Row key={k} style={sale.line}>
            <Tap
              disabled={disabled}
              style={flex}
              accessible={false}
              onPress={toggle}
            >
              <T b>{title}</T>
              <Small style={{ marginTop: 4 }}>{detail}</Small>
            </Tap>
            <Switch
              accessibilityLabel={title}
              accessibilityHint={detail}
              value={enabled}
              disabled={disabled}
              onValueChange={toggle}
              hitSlop={9}
              trackColor={{ true: rust, false: dim }}
              ios_backgroundColor={dim}
            />
          </Row>
        );
      })}
      {!rights.length && (
        <Problem message="Выберите хотя бы одно разрешение." />
      )}
      <Small style={sale.gap}>
        Если отключить запись платежей, исправления тоже отключатся. Только
        владелец может отменить, перенести платёж или исправить чужую запись.
      </Small>
      {m && !m.closed && (
        <>
          {dirty && <Small>Сохраните права перед заменой пароля.</Small>}
          <Link
            disabled={dirty}
            style={{ alignSelf: "center" }}
            onPress={() =>
              navigation.push("TeamForm", { id: m.id, reset: true })
            }
          >
            Задать новый пароль
          </Link>
        </>
      )}
      {m && !m.closed && (
        <Link
          style={{ alignSelf: "center" }}
          onPress={() => navigation.push("TeamClose", { id: m.id })}
        >
          Закрыть доступ
        </Link>
      )}
    </Page>
  );
}
export function TeamClose({ navigation, route }) {
  const { db, commit } = useStore(),
    m = getStaff(db).find((x) => x.id === route.params.id);
  return (
    <Page>
      <Bar back="Назад" />
      <Locked name={m.name} detail={m.login || "Задайте логин и пароль"} />
      <Heading>Закрыть доступ?</Heading>
      <T>
        Сотрудник больше не сможет войти в магазин. Все его записи останутся в
        истории.
      </T>
      <Small style={sale.gap}>
        Вы сможете снова открыть доступ и проверить разрешения.
      </Small>
      <Button
        style={{ backgroundColor: rust }}
        onPress={() =>
          submitCommand(commit, "staff", { id: m.id, closed: true }, () =>
            navigation.popTo("Team", { notice: "Доступ закрыт" }),
          )
        }
      >
        Закрыть доступ
      </Button>
      <Link style={{ alignSelf: "center" }} onPress={() => navigation.goBack()}>
        Отмена
      </Link>
    </Page>
  );
}
