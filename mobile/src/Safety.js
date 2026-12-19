import { rubles } from "./rubles.mjs";
import React, { useState } from "react";
import { View, Image } from "react-native";
import {
  Page,
  Field,
  Heading,
  Bar,
  T,
  Small,
  Button,
  Link,
  Tap,
  Row,
  Pair,
  Thumb,
  Sheet,
  useStore,
  flex,
  ink,
  rust,
  good,
  sub,
  white,
} from "./ui";
import { sale } from "./SaleUI";
import { money, date, day, summary } from "./store.mjs";

function byline(e, db, full = false) {
  const time = e.loggedAt
    ? new Date(e.loggedAt).toLocaleTimeString("ru-RU", {
        timeZone: db.shop?.timeZone || "Europe/Moscow",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const who = e.actor || "Автор не указан";
  return (
    full
      ? [
          e.recorded || e.date ? date(e.recorded || e.date, true) : "Без даты",
          time,
          who,
        ]
      : [e.method || "Наличные", who, time]
  )
    .filter(Boolean)
    .join(" · ");
}
function Header({ d }) {
  if (!d) return null;
  return (
    <Row style={{ marginVertical: 18, justifyContent: "flex-start" }}>
      <Thumb item={d} size={53} />
      <View style={flex}>
        <T b size={18}>
          {d.client}
        </T>
        <Small style={{ marginTop: 4 }}>
          {[d.name, d.spec].filter(Boolean).join(" · ")}
        </Small>
      </View>
    </Row>
  );
}
function Amount({ title, value, event, late, voided, balance }) {
  return (
    <View style={[sale.block, { gap: 9, marginTop: 0 }]}>
      <Small color={ink}>{title}</Small>
      <T
        b
        size={34}
        color={voided ? sub : ink}
        style={voided && { textDecorationLine: "line-through" }}
      >
        {money(value)}
      </T>
      {balance != null && (
        <Pair small label="Остаток до проверки" value={money(balance)} />
      )}
      {!!late && <Pair small label="Из них просрочено" value={money(late)} />}
      {!!event && (
        <Pair
          small
          label={date(event.date, true)}
          value={event.method || "Наличные"}
        />
      )}
    </View>
  );
}
function Balance({ d, waiting }) {
  const s = summary(d);
  return (
    <Amount
      title={waiting ? "Подтверждённый остаток" : "Осталось выплатить"}
      value={s.rest}
      late={s.late}
    />
  );
}
function Info({ children, success = false }) {
  return (
    <T
      accessibilityRole="alert"
      size={15}
      color={success ? good : rust}
      style={{
        padding: 14,
        backgroundColor: success ? "#e2ecdf" : "#f9e7d9",
        borderRadius: 15,
        marginVertical: 10,
      }}
    >
      {children}
    </T>
  );
}
function historyLink(navigation, d) {
  return (
    <Tap
      style={[sale.line, { marginTop: 6 }]}
      onPress={() => navigation.push("ReceiptHistory", { id: d.id })}
    >
      <T b>История платежей</T>
      <Small style={{ marginTop: 4 }}>Записи и исправления</Small>
    </Tap>
  );
}
export function ReceiptHistory({ navigation, route }) {
  const { db, pending } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  if (!d)
    return (
      <Page>
        <Bar back="Назад" />
        <Small>Договор недоступен</Small>
      </Page>
    );
  const entries = d.events
    .filter((e) => e.value != null)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || (b.loggedAt || 0) - (a.loggedAt || 0),
    );
  return (
    <Page>
      <Bar back="Рассрочка" />
      <Heading>История платежей</Heading>
      <Header d={d} />
      <Balance d={d} waiting={pending?.dealId === d.id} />
      {!entries.length && <Small style={sale.gap}>Платежей пока нет</Small>}
      {entries.map((e, i) => (
        <View key={e.key}>
          {entries[i - 1]?.date !== e.date && (
            <Small b size={12} style={{ marginTop: 15, marginBottom: 10 }}>
              {date(e.date, true).toUpperCase()}
            </Small>
          )}
          <Tap
            onPress={() =>
              navigation.push("ReceiptDetail", { id: d.id, edit: e.key })
            }
            style={{
              backgroundColor: e.value ? white : "#efede6",
              padding: 16,
              borderRadius: 19,
              gap: 8,
              marginBottom: 10,
            }}
          >
            <Row adapt>
              <T b>
                {e.value
                  ? "Зачтено"
                  : e.related
                    ? "Перенесено"
                    : "Запись отменена"}
              </T>
              <T
                b
                size={20}
                color={e.value ? ink : sub}
                style={!e.value && { textDecorationLine: "line-through" }}
              >
                {money(e.value || e.previous?.value || 0)}
              </T>
            </Row>
            <Small size={14}>{byline(e, db)}</Small>
            {!!e.previous && (
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: "#e5ded4",
                  paddingTop: 10,
                  gap: 4,
                }}
              >
                <T b size={14}>
                  {!e.value
                    ? "Не входит в расчёт"
                    : "Было " + money(e.previous.value)}
                </T>
                {!!e.reason && <Small>{e.reason}</Small>}
              </View>
            )}
            <T color={rust} b size={14}>
              {e.previous ? "История изменений" : "Детали платежа"}
            </T>
          </Tap>
        </View>
      ))}
      {pending?.dealId === d.id ? (
        <PendingRow navigation={navigation} />
      ) : (
        summary(d).rest > 0 && (
          <Button
            style={sale.gap}
            onPress={() => navigation.push("Payment", { id: d.id })}
          >
            Записать платёж
          </Button>
        )
      )}
      <Link
        style={{ alignSelf: "center" }}
        onPress={() => navigation.push("CashCheck", { id: d.id })}
      >
        Сверить наличные
      </Link>
    </Page>
  );
}
function describe(e) {
  const method = e.method || "Наличные",
    old = e.previous;
  if (!old) return "Записано " + money(e.value) + " · " + method;
  if (!e.value)
    return e.related ? "Перенос в договор № " + e.related : "Запись отменена";
  const changes = [];
  if (old.value !== e.value)
    changes.push(
      "Сумма изменена с " + money(old.value) + " на " + money(e.value),
    );
  if (old.date !== e.date)
    changes.push("Дата получения · " + date(e.date, true));
  if ((old.method || "Наличные") !== method) changes.push("Способ · " + method);
  return changes.join("\n") || "Запись исправлена";
}
export function ReceiptDetail({ navigation, route }) {
  const { db, imageSource, pending } = useStore(),
    [photo, show] = useState(null);
  const { id, edit } = route.params,
    d = db.deals.find((x) => x.id === id),
    e = d?.events.find((x) => x.key === edit && x.value != null);
  if (!e)
    return (
      <Page>
        <Bar back="История" />
        <Small>Запись изменилась. Откройте историю ещё раз.</Small>
      </Page>
    );
  const chain = [];
  for (let r = e; r; r = r.previous) chain.unshift(r);
  return (
    <Page>
      <Bar back="История" />
      <Heading>Детали платежа</Heading>
      <Header d={d} />
      <Amount
        title={
          e.value ? "Зачтено" : e.related ? "Перенесено" : "Запись отменена"
        }
        value={e.value || e.previous?.value || 0}
        voided={!e.value}
        event={e}
      />
      <Small b style={sale.gap} size={12}>
        ИСТОРИЯ ИЗМЕНЕНИЙ
      </Small>
      {chain.map((r) => (
        <View
          key={r.key}
          style={{
            borderLeftWidth: 1,
            borderColor: "#ddd6ca",
            paddingLeft: 17,
            paddingBottom: 18,
            marginLeft: 7,
            gap: 5,
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 4,
              left: -5,
              width: 10,
              height: 10,
              borderRadius: 6,
              backgroundColor: r === e ? rust : "#b8b1a5",
            }}
          />
          <Small size={14}>{byline(r, db, true)}</Small>
          <T b size={16}>
            {describe(r)}
          </T>
          {!!r.reason && <Small>{r.reason}</Small>}
          {!!r.memo && <Small>{r.memo}</Small>}
          {!!r.photo && <Link onPress={() => show(r.photo)}>Фото записи</Link>}
        </View>
      ))}
      {!!e.value && !d.returned && !pending && (
        <>
          <Button
            style={sale.gap}
            onPress={() => navigation.push("Payment", { id, edit })}
          >
            Исправить платёж
          </Button>
          <Link
            style={{ alignSelf: "center" }}
            onPress={() =>
              navigation.push("Payment", { id, edit, cancel: true })
            }
          >
            Отменить запись
          </Link>
        </>
      )}
      <Sheet title="Фото записи" show={!!photo} close={() => show(null)}>
        <Image
          source={imageSource ? imageSource(photo) : { uri: photo }}
          style={{ width: "100%", height: 360 }}
          resizeMode="contain"
        />
      </Sheet>
    </Page>
  );
}
export function PendingRow({ navigation }) {
  const { pending, checkPayment, refreshing } = useStore();
  if (!pending) return null;
  const { event, dealId, status } = pending,
    missing = status === "missing";
  return (
    <Tap
      disabled={refreshing}
      onPress={() =>
        missing
          ? navigation.push("PaymentCheck", { id: dealId })
          : checkPayment()
      }
      style={{
        backgroundColor: "#faead8",
        borderRadius: 18,
        padding: 16,
        gap: 8,
        marginVertical: 10,
      }}
    >
      <Row adapt>
        <T b color={rust}>
          {missing ? "Не записано" : "Ожидает проверки"}
        </T>
        <T b color={rust}>
          {money(event.value)}
        </T>
      </Row>
      <Small color={rust}>
        {date(event.date, true)} · {event.method || "Наличные"} · № {dealId}
      </Small>
      <T b size={15} color={rust}>
        {refreshing
          ? "Проверяем…"
          : missing
            ? "Проверить перед повтором"
            : "Проверить запись"}
      </T>
    </Tap>
  );
}
export function PaymentCheck({ navigation, route }) {
  const {
    db,
    pending,
    pendingDeals,
    checkPayment,
    retryPayment,
    discardPayment,
    refreshing,
    verified,
  } = useStore();
  const id = route.params.id;
  const d = (db.member ? db.queue || [] : db.deals).find((x) => x.id === id);
  if (pending && id !== pending.dealId && pendingDeals?.includes(id))
    return (
      <Page>
        <Bar back="Назад" />
        <Heading>Платёж ожидает проверки</Heading>
        <Small>Сначала проверьте платёж по договору № {pending.dealId}.</Small>
        <Button
          onPress={() =>
            navigation.push("PaymentCheck", { id: pending.dealId })
          }
        >
          Проверить запись
        </Button>
      </Page>
    );
  if (!pending || pending.dealId !== id)
    return (
      <Page>
        <Bar back="Назад" />
        <Info success>
          {verified?.dealId === id
            ? confirmation(verified)
            : "Проверка завершена"}
        </Info>
        <Button onPress={() => navigation.goBack()}>Готово</Button>
      </Page>
    );
  const { event, canRetry, missingPhoto } = pending,
    missing = pending.status === "missing";
  function edit() {
    discardPayment((next) => {
      const current = (next.member ? next.queue || [] : next.deals).find(
        (x) => x.id === id,
      );
      if (
        !current ||
        current.returned ||
        (!event.replaces && !summary(current).rest)
      )
        return navigation.goBack();
      navigation.replace(db.member ? "StaffPayment" : "Payment", {
        id,
        edit: event.replaces,
        initialAmount: String(event.value),
        draft: event,
      });
    });
  }
  return (
    <Page>
      <Bar back={db.member ? "Платежи" : "Рассрочка"} />
      <Heading>{missing ? "Платёж не записан" : "Проверяем платёж"}</Heading>
      <Header d={d} />
      <Amount
        title={missing ? "Платёж" : "Ожидает проверки"}
        balance={d && !missing ? summary(d).rest : undefined}
        value={event.value}
        event={event}
      />
      {missing ? (
        <>
          <Small style={sale.gap}>
            {canRetry
              ? "Сервер подтвердил, что платёж не записан. Сверьте дату и сумму перед повтором."
              : missingPhoto
                ? "Запись не найдена. Снова прикрепите фото перед сохранением."
                : "Запись не найдена. Данные изменились. Сверьте журнал перед новым вводом."}
          </Small>
          {canRetry && (
            <Button disabled={refreshing} onPress={retryPayment}>
              Повторить запись
            </Button>
          )}
          <Link style={{ alignSelf: "center", marginTop: 12 }} onPress={edit}>
            {d ? "Вернуться к вводу" : "К списку"}
          </Link>
        </>
      ) : (
        <>
          <Info>
            Связь прервалась. Пока неизвестно, сохранилась ли запись. Изменение
            цены и архивирование этой рассрочки заблокированы до проверки.
          </Info>
          <Button style={sale.gap} disabled={refreshing} onPress={checkPayment}>
            {refreshing ? "Проверяем…" : "Проверить запись"}
          </Button>
          <Small>
            При восстановлении связи проверим запись в открытом приложении или
            при следующем входе.
          </Small>
        </>
      )}
    </Page>
  );
}
function confirmation(r) {
  return r.value
    ? "Платёж подтверждён · " + money(r.value)
    : "Отмена подтверждена";
}
export function PaymentSummary({ navigation, d }) {
  const { pending: attempt, verified } = useStore();
  const pending = attempt?.dealId === d.id ? attempt : null;
  return (
    <Page>
      <Bar back="Рассрочки" />
      <Heading>Рассрочка</Heading>
      <Header d={d} />
      <Balance d={d} waiting={!!pending} />
      {pending ? (
        <>
          <PendingRow navigation={navigation} />
          <Small>
            Показан подтверждённый остаток. Перед новым платежом проверьте
            запись.
          </Small>
        </>
      ) : (
        <>
          <Info success>{confirmation(verified)}</Info>
          {summary(d).rest > 0 && (
            <Button
              style={sale.gap}
              onPress={() => navigation.push("Payment", { id: d.id })}
            >
              Записать платёж
            </Button>
          )}
        </>
      )}
      {historyLink(navigation, d)}
      <Link
        style={{ alignSelf: "center", marginTop: 12 }}
        onPress={() => navigation.push("Deal", { id: d.id, full: true })}
      >
        Все данные договора
      </Link>
    </Page>
  );
}

export function CashCheck({ route, navigation }) {
  const { db } = useStore();
  const d = db.deals.find((x) => x.id === route.params.id);
  const [input, set] = useState("");
  if (!d)
    return (
      <Page>
        <Bar back="История" />
        <Small>Договор недоступен</Small>
      </Page>
    );
  const total = d.events
    .filter(
      (e) =>
        e.value > 0 &&
        e.date === day &&
        (e.method || "Наличные") === "Наличные" &&
        d.returned?.kind !== "void",
    )
    .reduce((n, e) => n + e.value, 0);
  const actual = rubles(input);
  const delta = actual - total;
  return (
    <Page>
      <Bar back="История" />
      <Heading>Сверка наличных</Heading>
      <Header d={d} />
      <Small>Только эта рассрочка · {date(day, true)}</Small>
      <Amount title="В журнале за день" value={total} />
      <Small style={sale.label}>Получено наличными по этой рассрочке</Small>
      <Field
        label="Получено наличными"
        numeric
        value={input}
        set={set}
        placeholder="0"
        style={{ fontSize: 30, fontFamily: "Bold" }}
      />
      {!!input && (
        <Info success={delta === 0}>
          {!Number.isSafeInteger(actual)
            ? "Укажите целую сумму в рублях."
            : delta === 0
              ? "Суммы совпадают"
              : "Наличными " +
                (delta < 0 ? "меньше" : "больше") +
                " на " +
                money(Math.abs(delta)) +
                ". Сверьте записи. Итоги не изменены."}
        </Info>
      )}
      <Small style={sale.gap}>
        Учитываются только подтверждённые наличные платежи. Первый платёж и
        возвраты сверяются отдельно.
      </Small>
      <Button onPress={() => navigation.goBack()}>Проверить записи</Button>
    </Page>
  );
}
