import React, { useState } from "react";
import { View, Switch } from "react-native";
import { ChevronRight, LockKeyhole } from "lucide-react-native";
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
import { defaultRights, getStaff, rightsList } from "./team.mjs";

const labels = [
  ["Оформлять рассрочки", "Выбор товара и клиента, новая продажа"],
  ["Записывать платежи", "Только уже полученные суммы"],
  ["Добавлять клиентов", "Имя и контактные данные"],
  ["Менять каталог", "Товары, услуги и цены"],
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
function Locked({ name, detail, owner }) {
  return (
    <Row
      style={[
        sale.block,
        { backgroundColor: ink, borderRadius: 20, paddingVertical: 20 },
      ]}
    >
      <Avatar name={name} dark />
      <View style={[flex, { gap: 5 }]}>
        {owner && <Small color={gold}>Администратор</Small>}
        <T title size={24} color={white}>
          {name}
          {owner ? " · Вы" : ""}
        </T>
        <Small color={gold}>{detail}</Small>
      </View>
      <LockKeyhole size={19} color={gold} />
    </Row>
  );
}
function Identity({ member: m, children }) {
  return (
    <Row style={sale.line}>
      <Avatar {...m} />
      <View style={[flex, { gap: 5 }]}>
        <T b>{m.name}</T>
        <Small>{m.phone}</Small>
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
                    {closed ? "Закрыт" : m.rights.length + " из 5"}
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
    </Page>
  );
}
export function TeamForm({ navigation, route }) {
  const { db, commit } = useStore(),
    m = getStaff(db).find((x) => x.id === route.params?.id);
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [rights, setRights] = useState(m?.rights ?? defaultRights),
    [error, msg] = useState("");
  function save() {
    try {
      submitCommand(
        commit,
        "staff",
        m ? { id: m.id, rights } : { name, phone, rights },
        () =>
          navigation.popTo("Team", {
            notice: !m
              ? "Сотрудник добавлен"
              : m.closed
                ? "Доступ открыт"
                : "Права сохранены",
          }),
      );
    } catch (e) {
      msg(e.message);
    }
  }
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
        <View style={[sale.block, { paddingVertical: 3 }]}>
          {["Имя", "Телефон"].map((label, i) => (
            <Row key={label} adapt style={!i && styles.line}>
              <T style={{ minWidth: 78 }}>{label}</T>
              <Field
                label={label}
                style={[flex, { paddingHorizontal: 4 }]}
                value={i ? phone : name}
                set={i ? setPhone : setName}
                keyboardType={i ? "phone-pad" : "default"}
                maxLength={i ? 22 : 100}
                autoCapitalize="words"
                placeholder={i ? "+7 000 000 00 00" : "Имя и фамилия"}
              />
            </Row>
          ))}
        </View>
      )}
      {!!m?.closed && (
        <Small style={sale.gap}>
          Доступ закрыт. Проверьте разрешения перед восстановлением.
        </Small>
      )}
      <Problem message={error} />
      <Row style={sale.label}>
        <Small b>РАЗРЕШЕНИЯ</Small>
        <Small>{rights.length} из 5</Small>
      </Row>
      {rightsList.map((k, i) => {
        const enabled = rights.includes(k),
          toggle = () =>
            setRights(enabled ? rights.filter((r) => r !== k) : [...rights, k]);
        const [title, detail] = labels[i];
        return (
          <Row key={k} style={sale.line}>
            <Tap style={flex} accessible={false} onPress={toggle}>
              <T b>{title}</T>
              <Small style={{ marginTop: 4 }}>{detail}</Small>
            </Tap>
            <Switch
              accessibilityLabel={title}
              accessibilityHint={detail}
              value={enabled}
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
        Сотрудник видит данные для разрешённых действий. Исправлять платежи и
        управлять доступом может только администратор.
      </Small>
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
      <Locked name={m.name} detail={m.phone} />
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
