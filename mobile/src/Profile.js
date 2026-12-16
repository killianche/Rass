import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import {
  T,
  Small,
  Row,
  Hr,
  Bar,
  Page,
  Tap,
  Sheet,
  Tabs,
  useStore,
  styles,
  flex,
  ink,
  gold,
  white,
  dim,
  pink,
  night,
} from "./ui";
import { date, money, profile } from "./store.mjs";
import { initials } from "./Deals";
export function Profile({ navigation, route }) {
  const { db } = useStore(),
    { clientId } = route.params,
    contact = db.clients.find((c) => c.id === clientId),
    client = contact?.name || route.params.client,
    p = profile(db, client, clientId);
  const [local, limit] = useState(false),
    [tab, select] = useState(0),
    [open, show] = useState(false);
  const list = local ? p.own : p.all;
  const contracts = db.deals.filter(
    (d) =>
      (clientId ? d.clientId === clientId : d.client === client) && !d.returned,
  );
  const restored = db.operations?.find(
    (e) =>
      e.title === "Клиент восстановлен из архива" &&
      contracts.some((d) => d.id === e.id),
  );
  const notes = db.deals
    .filter((d) => (clientId ? d.clientId === clientId : d.client === client))
    .flatMap((d) =>
      d.events.filter((x) => x.note).map((x) => ({ ...x, name: d.name })),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page dark bg={night}>
      <LinearGradient
        colors={["#49392e", "#232220", night]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 380 }}
      />
      <Bar back={route.params.directory ? "Клиенты" : "К рассрочке"} dark>
        <Small color={dim}>Профиль клиента</Small>
      </Bar>
      <Row style={{ marginBottom: 18, gap: 15 }}>
        <LinearGradient
          colors={["#fae1bd", "#b68764"]}
          style={[styles.center, { width: 61, height: 61, borderRadius: 32 }]}
        >
          <T title size={23}>
            {initials(client)}
          </T>
        </LinearGradient>
        <View style={flex}>
          <T title size={27} color={white}>
            {client}
          </T>
          <Small color={dim}>{contact?.phone || "Телефон не указан"}</Small>
        </View>
      </Row>
      <View
        style={{
          backgroundColor: "#ffffff10",
          borderWidth: 1,
          borderColor: "#ffffff17",
          borderRadius: 20,
          padding: 16,
        }}
      >
        <Row adapt>
          {[
            ["Общий остаток", p.rest],
            ["Из них просрочено", p.debt],
          ].map(([k, v], i) => (
            <View
              key={k}
              style={{
                gap: 5,
                flexShrink: 1,
                alignItems: i ? "flex-end" : "flex-start",
              }}
            >
              <Small color={dim}>{k}</Small>
              <T b size={23} color={i && v ? pink : white}>
                {money(v)}
              </T>
            </View>
          ))}
        </Row>
        <Hr dark space={13} />
        <Row adapt>
          <Small color={dim}>Все магазины · {p.shops}</Small>
          <Small b color={white}>
            Внесено {money(p.paid)}
          </Small>
        </Row>
      </View>
      <Tap style={{ marginVertical: 15 }} onPress={() => show(true)}>
        <Row style={{ gap: 15 }}>
          <View style={[styles.center, { height: 82, width: 82 }]}>
            <Svg width={82} height={82} style={{ position: "absolute" }}>
              <Circle
                cx={41}
                cy={41}
                r={37}
                stroke="#ffffff22"
                strokeWidth={5}
                fill="none"
              />
              <Circle
                cx={41}
                cy={41}
                r={37}
                stroke={gold}
                strokeWidth={5}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={[232.48, 232.48]}
                strokeDashoffset={232.48 * (1 - (p.score ?? 0) / 100)}
                rotation="-90"
                origin="41,41"
              />
            </Svg>
            <T size={27} b color={white} maxFontSizeMultiplier={1.25}>
              {p.score ?? "—"}
            </T>
            <T size={12} color={dim} maxFontSizeMultiplier={1.25}>
              из 100
            </T>
          </View>
          <View style={[flex, { gap: 7 }]}>
            <T b size={17} color={white}>
              Платёжная дисциплина
            </T>
            <Small color={dim}>
              В срок — {p.good} из {p.total} взносов
            </Small>
            <Small b color={gold}>
              Как считается балл ›
            </Small>
          </View>
        </Row>
      </Tap>
      <Tabs
        labels={["Рассрочки", "Разговоры"]}
        dark
        counts={[]}
        index={tab}
        set={select}
      />
      {restored && (
        <Small color={gold}>
          {restored.title} · {restored.reason}
        </Small>
      )}
      {tab === 1 ? (
        <View style={{ gap: 20, marginTop: 20 }}>
          <Small color={dim}>Только записи нашего магазина</Small>
          {contracts.map((d) => (
            <Tap
              key={d.id}
              onPress={() => navigation.push("Conversation", { id: d.id })}
            >
              <T color={gold}>
                Новая договорённость · № {d.id} · {d.name}
              </T>
            </Tap>
          ))}
          {!notes.length && <T color={white}>Разговоров пока нет</T>}
          {notes.map((n) => (
            <View key={n.key} style={{ gap: 8 }}>
              <Small color={gold}>
                {date(n.date)} · {n.name}
              </Small>
              <T color={white}>{n.note}</T>
              <Hr dark />
            </View>
          ))}
        </View>
      ) : (
        <>
          <Row style={{ marginVertical: 10, justifyContent: "flex-start" }}>
            {["Все", "Наши"].map((n, i) => (
              <Tap
                key={n}
                onPress={() => limit(!!i)}
                accessibilityState={{ selected: local === !!i }}
              >
                <View
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 22,
                    backgroundColor: local === !!i ? gold : night,
                    borderColor: "#ffffff45",
                    borderWidth: 1,
                  }}
                >
                  <Small b color={local === !!i ? ink : white}>
                    {n} {i ? p.own.length : p.all.length}
                  </Small>
                </View>
              </Tap>
            ))}
          </Row>
          {[true, false].map((active) => {
            const group = list.filter((x) => !!x.rest === active);
            return group.length ? (
              <View key={String(active)} style={{ marginBottom: 18 }}>
                <Row>
                  <Small b color={gold}>
                    {active ? "Действующие" : "Закрытые"} · {group.length}
                  </Small>
                  <Small color={dim}>
                    {active ? "Остаток" : "Цена по договору"}
                  </Small>
                </Row>
                {group.map((r) => {
                  const month = new Date(r.month + "T12:00Z")
                    .toLocaleDateString("ru-RU", {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    })
                    .replace(/\s*г\.$/, "");
                  const data = (
                    <>
                      <Row adapt>
                        <T b color={white}>
                          {r.name}
                        </T>
                        <T b color={white}>
                          {money(active ? r.rest : r.total)}
                        </T>
                      </Row>
                      <Row adapt>
                        <Small size={14} color={dim}>
                          {r.shop} · {month}
                        </Small>
                        <Small size={14} color={r.debt ? pink : "#9ddbbd"}>
                          {r.debt
                            ? "Просрочено " + money(r.debt)
                            : active
                              ? "Без просрочек"
                              : "Погашено"}
                        </Small>
                      </Row>
                    </>
                  );
                  return (
                    <View key={r.id || r.shop}>
                      {r.id ? (
                        <Tap
                          style={{ gap: 5, paddingVertical: 12 }}
                          onPress={() =>
                            navigation.getState().routes.at(-2)?.params?.id ===
                            r.id
                              ? navigation.goBack()
                              : navigation.push("Deal", { id: r.id })
                          }
                        >
                          {data}
                        </Tap>
                      ) : (
                        <View style={{ gap: 5, paddingVertical: 12 }}>
                          {data}
                        </View>
                      )}
                      <Hr dark />
                    </View>
                  );
                })}
              </View>
            ) : null;
          })}
        </>
      )}
      <Sheet
        dark
        title="Платёжная дисциплина"
        show={open}
        close={() => show(false)}
      >
        <T size={32} color={gold}>
          {p.score == null ? "Нет данных" : p.score + " из 100"}
        </T>
        <T color={white} style={{ marginVertical: 15 }}>
          Доля взносов, которые клиент полностью внёс в срок, по всем доступным
          магазинам.
        </T>
        {[
          ["Внесено вовремя", p.good],
          ["Внесено с задержкой", p.bad],
          ["Ещё просрочено", p.late],
          ["Всего учтено", p.total],
        ].map(([k, v]) => (
          <View key={k}>
            <Hr dark />
            <Row style={{ minHeight: 44 }}>
              <T color={white}>{k}</T>
              <T b color={white}>
                {v}
              </T>
            </Row>
          </View>
        ))}
        {!!p.total && (
          <T b color={white} style={{ marginVertical: 16 }}>
            {p.good} ÷ {p.total} × 100 ≈ {p.score}
          </T>
        )}
        <Small color={dim}>
          Первый взнос и будущие сроки не учитываем. Это показатель истории
          платежей. Он не прогнозирует возврат долга.
        </Small>
      </Sheet>
    </Page>
  );
}
