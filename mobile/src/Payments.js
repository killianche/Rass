import { useFormKeyboard } from "./FormKeyboard";
import { ChangeReview } from "./ChangeReview";
import { PaymentCheck, PendingRow } from "./Safety";
import { submitCommand } from "./commands.mjs";
import React, { useRef, useState } from "react";
import { onDay, report } from "./workday.mjs";
import { View, Image, useWindowDimensions } from "react-native";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { printAsync } from "expo-print";
import {
  T,
  Small,
  Row,
  Pair,
  Heading,
  Page,
  Bar,
  Link,
  Field,
  Tap,
  Button,
  Sheet,
  Thumb,
  useStore,
  flex,
  styles,
  sub,
  rust,
  soft,
  border,
  good,
  ink,
  white,
} from "./ui";
import { sale, Problem, Avatar, Choices, PickDate } from "./SaleUI";
import {
  day,
  date,
  money,
  methods,
  summary,
  key,
  allocation,
  similarPayment,
} from "./store.mjs";

function Comparison({ head, lines }) {
  const { width, fontScale } = useWindowDimensions();
  const compact =
    width / (fontScale || 1) < 360 ||
    lines.some((r) => r.slice(1, 3).some((x) => x.length > 10));
  return (
    <View style={sale.block}>
      {!compact && (
        <Row line style={{ paddingVertical: 9 }}>
          {head.map((text, i) => (
            <Small key={i} style={[flex, { textAlign: i ? "right" : "left" }]}>
              {text}
            </Small>
          ))}
        </Row>
      )}
      {lines.map(([name, left, right, subtext, closed], i) => (
        <View
          key={i}
          accessible
          accessibilityLabel={[name, subtext, head[1], left, head[2], right]
            .filter(Boolean)
            .join(", ")}
          style={[
            i > 0 && { borderTopWidth: 1, borderColor: border },
            { paddingVertical: 10 },
          ]}
        >
          {compact ? (
            <>
              <T b>{name}</T>
              {!!subtext && <Small color={rust}>{subtext}</Small>}
              <Pair label={head[1]} value={left} />
              <Pair label={head[2]} value={right} b />
            </>
          ) : (
            <Row>
              <View style={flex}>
                <T size={15} b={i === lines.length - 1}>
                  {name}
                </T>
                {!!subtext && <Small color={rust}>{subtext}</Small>}
              </View>
              <T size={15} color={sub} style={[flex, { textAlign: "right" }]}>
                {left}
              </T>
              <T
                size={15}
                b
                color={closed ? good : ink}
                style={[flex, { textAlign: "right" }]}
              >
                {right}
              </T>
            </Row>
          )}
        </View>
      ))}
    </View>
  );
}

function PaymentPreview({ db, d, old, value, when }) {
  const before = summary(d);
  if (old) {
    const lines = [
      ["Взнос", money(old.value), money(value)],
      ["Долг", money(before.rest), money(before.rest + old.value - value)],
    ];
    if (db.member) {
      if (
        db.member.rights.includes("reports") &&
        Number.isSafeInteger(old.dayTotal)
      )
        lines.push([
          "Поступления " + date(old.date, true),
          money(old.dayTotal),
          money(old.dayTotal + value - old.value),
        ]);
      else
        lines.push([
          "Изменение поступлений " + date(old.date, true),
          "—",
          money(value - old.value),
        ]);
    } else {
      const r = report(db);
      for (const iso of new Set([old.date, when])) {
        const received = onDay(r, iso).income.reduce(
          (sum, m) => sum + Math.max(0, m.value),
          0,
        );
        const after =
          received -
          (iso === old.date ? old.value : 0) +
          (iso === when ? value : 0);
        lines.push([
          "Поступления " + date(iso, true),
          money(received),
          money(after),
        ]);
      }
    }
    return (
      <>
        <T b style={sale.label}>
          Что изменится
        </T>
        <Comparison head={["", "Было", "Станет"]} lines={lines} />
        <Small>Обе суммы и причина останутся в истории.</Small>
      </>
    );
  }
  const rows = allocation(d, value, true);
  const next = rows.find((r) => r.rest);
  const lines = rows.map((r) => [
    date(r.date, true),
    r.applied ? money(r.applied) : "—",
    money(r.rest),
    r.date < day ? "Просрочено" : "",
    !r.rest,
  ]);
  lines.push(["Всего", money(value), money(before.rest - value)]);
  return (
    <>
      <View style={[sale.block, { backgroundColor: ink }]}>
        <Small color={white}>Новый остаток после взноса</Small>
        <T b color={white} size={21}>
          {money(before.rest)} → {money(before.rest - value)}
        </T>
      </View>
      <T b style={sale.label}>
        Как распределится взнос
      </T>
      <Comparison head={["Срок", "Зачтём", "Останется"]} lines={lines} />
      <T b color={next?.date < day ? rust : good}>
        {!next
          ? "Взнос полностью погасит долг."
          : next.date < day
            ? "Останется просрочка " + money(before.late - value)
            : (before.late ? "Взнос закроет просрочку. " : "") +
              "Следующий платёж — " +
              money(next.rest) +
              " " +
              date(next.date, true)}
      </T>
    </>
  );
}

function Buyer({ d, detail }) {
  const { db } = useStore(),
    c = db.clients.find((x) => x.id === d.clientId) ?? {
      id: d.clientId || 1,
      name: d.client,
    };
  return (
    <Row style={sale.gap}>
      <Avatar client={c} />
      <View style={flex}>
        <T b>{d.client}</T>
        <Small>{detail || c.phone || "№ " + d.id}</Small>
      </View>
    </Row>
  );
}
function description(d) {
  return [d.name, d.spec, date(d.start, true)].filter(Boolean).join(" · ");
}
export function Payment(props) {
  const { pending, pendingDeals, db } = useStore(),
    seen = useRef(false);
  const id = props.route.params.id;
  if (pending?.dealId === id || pendingDeals?.includes(id)) seen.current = true;
  if (seen.current) return <PaymentCheck {...props} />;
  if (!props.staffDeal && !db.deals.some((d) => d.id === id))
    return (
      <Page>
        <Bar back="Назад" />
        <Small>Договор недоступен</Small>
      </Page>
    );
  return <PaymentEntry {...props} />;
}
export function deadlineText(time, db) {
  return new Date(time).toLocaleString("ru-RU", {
    timeZone: db.shop?.timeZone || "Europe/Moscow",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
function PaymentEntry({ route, navigation, staffDeal, completed }) {
  const { db, commit, pending, pendingDeals } = useStore(),
    restored = route.params.draft,
    d = staffDeal ?? db.deals.find((x) => x.id === route.params.id);
  const old = route.params.edit
    ? d.events.find((x) => x.key === route.params.edit)
    : null;
  const [text, set] = useState(
      String(
        route.params.cancel
          ? "0"
          : (route.params.initialAmount ?? old?.value ?? ""),
      ),
    ),
    [when, setDate] = useState(restored?.date || old?.date || day),
    [method, choose] = useState(restored?.method || old?.method || methods[0]),
    [reason, explain] = useState(restored?.reason || ""),
    [memo, note] = useState(restored?.memo ?? old?.memo ?? ""),
    [draft, type] = useState(""),
    [picture, photo] = useState(restored ? restored.photo : old?.photo),
    [dialog, open] = useState(""),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const token = useRef(null),
    posted = useRef(false);
  const form = useFormKeyboard(1, 110);
  const staffEdit = !!(old && staffDeal);
  const deadline = staffEdit ? old.editableUntil : null;
  const [, tick] = useState(0);
  React.useEffect(() => {
    if (!deadline || deadline <= Date.now()) return;
    const timer = setTimeout(
      () => tick((t) => t + 1),
      deadline - Date.now() + 1,
    );
    return () => clearTimeout(timer);
  }, [deadline]);
  const expired = staffEdit && !(deadline > Date.now());
  const base = old ? { ...d, events: d.events.filter((x) => x !== old) } : d;
  const s = summary(base),
    value = /^\d+$/.test(text) ? Number(text) : NaN;
  const issues = expired
    ? "Прошло 24 часа. Исправить платёж может только владелец."
    : staffEdit && value === 0
      ? "Отменить запись может только владелец."
      : staffEdit && value === old.value && method === old.method
        ? "Измените сумму или способ оплаты."
        : route.params.edit && !old
          ? "Запись уже изменилась. Вернитесь к договору."
          : value > s.rest
            ? "Сумма больше остатка на " +
              money(value - s.rest) +
              ". Проверьте договор."
            : text && (!Number.isSafeInteger(value) || (!old && !value))
              ? "Укажите сумму в целых рублях."
              : "";
  const similar = !old && similarPayment(d, { date: when, value, method });
  const [separate, confirmSeparate] = useState(false);
  const [conflict, showConflict] = useState(null);
  const valid =
    !pendingDeals?.includes(d.id) &&
    !d.refundRequest &&
    !issues &&
    Number.isSafeInteger(value) &&
    (!old || !!reason.trim()) &&
    !busy &&
    !d.returned;
  const close = () => open("");
  async function attach() {
    try {
      wait(true);
      msg("");
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        base64: !!commit.remote,
      });
      if (!result.canceled)
        photo(
          commit.remote
            ? "data:image/jpeg;base64," + result.assets[0].base64
            : result.assets[0].uri,
        );
    } catch {
      msg("Не удалось выбрать фото. Проверьте доступ к галерее.");
    } finally {
      wait(false);
    }
  }
  function post() {
    if (staffEdit && !(deadline > Date.now())) {
      close();
      tick((t) => t + 1);
      return;
    }
    if (posted.current || !valid || (similar && !separate)) return;
    try {
      token.current ??= key();
      const event = {
        key: token.current,
        date: when,
        value,
        method,
        ...(!staffEdit ? { memo } : {}),
        ...(old ? { reason: reason.trim(), replaces: old.key } : {}),
      };
      if (picture && !staffEdit) {
        if (commit.remote || picture === old?.photo) event.photo = picture;
        else {
          const src = new File(picture),
            dest = new File(
              Paths.document,
              "receipt-" + key() + (src.extension || ".jpg"),
            );
          src.copy(dest);
          event.photo = dest.uri;
        }
      }
      if (commit.remote) close();
      submitCommand(
        commit,
        "payment",
        {
          id: d.id,
          event,
          ...(similar && separate ? { confirmed: true } : {}),
        },
        () => {
          posted.current = true;
          close();
          if (completed) return completed(value, event.key);
          navigation.popTo(
            route.params.fromTask ? "TaskDetail" : "Deal",
            {
              id: d.id,
              notice:
                old && value < old.value && !summary(d).rest
                  ? "Долг восстановлен · " +
                    money(old.value - value) +
                    (db.clients?.some(
                      (c) => c.id === d.clientId && c.archivedAt,
                    )
                      ? " · Клиент активен"
                      : "")
                  : old
                    ? value
                      ? "Платёж исправлен"
                      : "Запись отменена"
                    : "Платёж записан",
            },
            { merge: true },
          );
        },
        (message, latest) => {
          if (latest) {
            token.current = null;
            showConflict({ prior: summary(d).rest });
            confirmSeparate(false);
            msg("");
            open("conflict");
          } else msg(message);
        },
      );
    } catch (e) {
      close();
      msg(e.message);
    }
  }
  return (
    <Page form={form}>
      <Bar back="Назад" />
      {!!route.params.rightsUpdated && (
        <Small
          b
          color={good}
          style={{ backgroundColor: "#e4ebdf", padding: 12, borderRadius: 12 }}
        >
          Права обновлены. Можно продолжить.
        </Small>
      )}
      {pending && (
        <Small style={sale.gap}>
          Проверяется платёж по договору № {pending.dealId}. Ввод сохранится на
          этом экране.
        </Small>
      )}
      <Heading>{old ? "Исправление" : "Записать платёж"}</Heading>
      <Buyer d={d} detail={description(d)} />
      {old && (
        <>
          <Pair label="Было записано" value={money(old.value)} />
          {staffEdit && !expired && (
            <Small b color={rust}>
              Исправить до {deadlineText(deadline, db)} · время магазина
            </Small>
          )}
          {!staffEdit && (
            <Small>Для отмены записи введите 0 и укажите причину.</Small>
          )}
        </>
      )}
      {!old && <Pair label="Остаток" value={money(s.rest)} />}
      <Small style={sale.label}>Фактически получено</Small>
      <Row style={{ borderBottomWidth: 1, borderColor: rust }}>
        <Field
          label="Сумма в рублях"
          {...form.input(0)}
          numeric
          selectTextOnFocus
          placeholder="0"
          value={text}
          maxLength={14}
          set={(v) => {
            set(v.replace(/\s/g, ""));
            msg("");
          }}
          style={[
            flex,
            {
              backgroundColor: "transparent",
              fontSize: 34,
              fontFamily: "Bold",
              paddingHorizontal: 0,
            },
          ]}
        />
        <T size={24}>₽</T>
      </Row>
      <Problem message={issues || error} />
      {!old && form.active === 0 && !issues && Number.isSafeInteger(value) && (
        <View style={[sale.block, { backgroundColor: ink }]}>
          <Small color={white}>Остаток после взноса</Small>
          <T b color={white} size={32}>
            {money(s.rest - value)}
          </T>
        </View>
      )}
      <Row style={{ marginTop: 10 }}>
        {[s.late ? "Просроченный взнос" : "Один взнос", "Весь остаток"].map(
          (l, i) => {
            const amount = i ? s.rest : s.due;
            const selected = value === amount && (i === 0 || s.rest !== s.due);
            return (
              <Tap
                key={l}
                accessibilityState={{ selected }}
                style={[
                  flex,
                  styles.center,
                  {
                    borderWidth: 1,
                    borderColor: selected ? rust : border,
                    borderRadius: 14,
                    padding: 9,
                    backgroundColor: selected ? "#faeadc" : "#fffdf9",
                  },
                ]}
                onPress={() => set(String(amount))}
              >
                <T b size={14} center color={selected ? rust : undefined}>
                  {l}
                </T>
                <T b center color={selected ? rust : undefined}>
                  {money(amount)}
                </T>
              </Tap>
            );
          },
        )}
      </Row>

      {!issues && Number.isSafeInteger(value) && (
        <View style={sale.block}>
          <Small>Как зачтётся платёж</Small>
          {allocation(base, value).map((r) => (
            <Row key={r.date} adapt style={sale.line}>
              <View>
                <T>{date(r.date, true)}</T>
                <Small>
                  {r.rest ? "Останется " + money(r.rest) : "Взнос закрыт"}
                </Small>
              </View>
              <T b>{money(r.applied)}</T>
            </Row>
          ))}
          <Pair label="Остаток по договору" value={money(s.rest - value)} />
        </View>
      )}
      <Row adapt style={staffDeal ? { marginVertical: 4 } : sale.gap}>
        <T b>Дата получения</T>
        {staffEdit ? (
          <T>{date(when, true)}</T>
        ) : (
          <PickDate
            label="Дата получения"
            min={d.start}
            max={day}
            value={when}
            set={setDate}
          />
        )}
      </Row>
      <T b style={sale.label}>
        Способ получения
      </T>
      <Choices labels={methods} value={method} set={choose} />
      {old && (
        <>
          <Small style={sale.label}>Причина исправления</Small>
          <Field
            label="Причина исправления"
            value={reason}
            set={explain}
            maxLength={500}
          />
        </>
      )}
      {!staffEdit && (
        <>
          {" "}
          <Row style={sale.gap}>
            <Link
              style={[flex, { backgroundColor: soft, borderRadius: 24 }]}
              onPress={() => {
                type(memo);
                open("memo");
              }}
            >
              {memo ? "Изменить" : "Заметка"}
            </Link>
            <Link
              disabled={busy}
              style={[flex, { backgroundColor: soft, borderRadius: 24 }]}
              onPress={attach}
            >
              {picture ? "Заменить фото" : "Фото"}
            </Link>
          </Row>
          {!!memo && (
            <View style={sale.block}>
              <T>{memo}</T>
            </View>
          )}
          {!!picture && (
            <>
              <Image
                source={
                  commit.imageSource
                    ? commit.imageSource(picture)
                    : { uri: picture }
                }
                style={{ width: "100%", height: 160 }}
                resizeMode="contain"
                accessibilityLabel="Фото записи"
              />
              <Link onPress={() => photo(null)}>Убрать фото</Link>
            </>
          )}
        </>
      )}
      {!old &&
        staffDeal &&
        db.member?.rights.includes("correctOwn") &&
        d.events.some((e) => e.correctionExpired) && (
          <Small>Прошло 24 часа. Исправление доступно владельцу.</Small>
        )}
      {!old &&
        staffDeal &&
        db.member?.rights.includes("correctOwn") &&
        d.events.some(
          (e) => e.key && e.value > 0 && e.editableUntil > Date.now(),
        ) && (
          <View style={sale.block}>
            <T b>Мои платежи</T>
            {d.events
              .filter(
                (e) => e.key && e.value > 0 && e.editableUntil > Date.now(),
              )
              .map((e) => (
                <Link
                  key={e.key}
                  onPress={() =>
                    navigation.push("StaffPayment", { id: d.id, edit: e.key })
                  }
                >
                  {"Исправить " +
                    money(e.value) +
                    " · " +
                    date(e.date, true) +
                    " · " +
                    e.method +
                    " · до " +
                    deadlineText(e.editableUntil, db)}
                </Link>
              ))}
          </View>
        )}
      <PendingRow navigation={navigation} />
      <Button
        disabled={!valid}
        onPress={() => {
          confirmSeparate(false);
          open("confirm");
        }}
      >
        Проверить запись
      </Button>
      <Small center style={sale.gap}>
        Укажите сумму, которую магазин уже получил.
      </Small>
      {dialog === "conflict" && conflict && (
        <ChangeReview
          deal={d}
          prior={conflict.prior}
          amount={value}
          edit={!!route.params.edit}
          close={close}
          resume={close}
          exit={() => {
            close();
            navigation.goBack();
          }}
        />
      )}
      <Sheet
        show={dialog && dialog !== "conflict"}
        title={
          dialog === "memo"
            ? "Заметка"
            : similar
              ? "Похожий платёж"
              : "Всё верно?"
        }
        close={close}
      >
        <T b>
          {d.client} · {d.name}
        </T>
        {dialog === "memo" ? (
          <>
            <Field
              multiline
              autoFocus
              label="Заметка"
              style={{
                minHeight: 140,
                textAlignVertical: "top",
                marginTop: 12,
              }}
              maxLength={500}
              value={draft}
              set={type}
            />
            <Row>
              <Link onPress={() => type("")}>Очистить</Link>
              <Small>{draft.length} / 500</Small>
            </Row>
            <Button
              onPress={() => {
                note(draft.trim());
                close();
              }}
            >
              Готово
            </Button>
            <Link onPress={close}>Отмена</Link>
          </>
        ) : (
          <>
            <Small>
              Договор № {d.id} от {date(d.start, true)} · {money(d.total)}
            </Small>
            <Pair label={date(when, true)} value={method} />
            {old && <Pair label="Было записано" value={money(old.value)} />}
            <Pair label="Получено" value={money(value)} />

            {!issues && Number.isSafeInteger(value) && (
              <PaymentPreview
                db={db}
                d={d}
                old={old}
                value={value}
                when={when}
              />
            )}
            {old && <T>{reason}</T>}
            {old &&
              value < old.value &&
              db.clients?.some((c) => c.id === d.clientId && c.archivedAt) && (
                <Small>
                  Долг откроется снова. Клиент вернётся из архива, а причина
                  сохранится в журнале.
                </Small>
              )}
            <Small style={sale.gap}>Только запись в журнале магазина</Small>
            {!!similar && (
              <>
                <Problem
                  message={
                    "Уже записано " +
                    money(value) +
                    " · " +
                    date(when, true) +
                    (similar.actor ? " · " + similar.actor : "") +
                    ". Проверьте, что деньги поступили ещё раз."
                  }
                />
                <Tap
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: separate }}
                  onPress={() => confirmSeparate(!separate)}
                >
                  <Row style={{ justifyContent: "flex-start" }}>
                    <View
                      style={{
                        height: 22,
                        width: 22,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: rust,
                        backgroundColor: separate ? rust : "transparent",
                      }}
                    />
                    <T b>Это отдельный взнос</T>
                  </Row>
                </Tap>
              </>
            )}
            <Button
              disabled={!valid || (!!similar && !separate)}
              onPress={post}
            >
              {similar
                ? "Записать ещё " + money(value)
                : old
                  ? value
                    ? "Сохранить исправление"
                    : "Отменить запись"
                  : "Записать платёж"}
            </Button>
            <Link onPress={close}>
              {similar ? "Это тот же взнос" : "Отмена"}
            </Link>
          </>
        )}
      </Sheet>
    </Page>
  );
}
export function History({ d, navigation }) {
  return (
    <>
      {d.returned && (
        <Small style={sale.gap}>
          {d.returned.title || "Возврат"} · {date(d.returned.date, true)} ·{" "}
          {d.returned.reason}
        </Small>
      )}
      {[...d.events]
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            (b.loggedAt || 0) - (a.loggedAt || 0),
        )
        .map((e) =>
          e.note ? (
            <View style={sale.line} key={e.key}>
              <Small>{date(e.date, true)} · Разговор</Small>
              <T>{e.note}</T>
            </View>
          ) : (
            <Tap
              key={e.key}
              style={[
                sale.block,
                {
                  backgroundColor: e.value ? "#fffdf9" : soft,
                  marginVertical: 6,
                },
              ]}
              onPress={() =>
                navigation.push("ReceiptDetail", { id: d.id, edit: e.key })
              }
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
                  color={e.value ? undefined : sub}
                  style={!e.value && { textDecorationLine: "line-through" }}
                >
                  {money(e.value || e.previous?.value || 0)}
                </T>
              </Row>
              <Small>
                {[date(e.date, true), e.method || "Наличные", e.actor]
                  .filter(Boolean)
                  .join(" · ")}
              </Small>
              {!!e.previous && (
                <Small>
                  {e.value
                    ? "Было " + money(e.previous.value)
                    : "Не входит в расчёт"}{" "}
                  · {e.reason}
                </Small>
              )}
              <T b color={rust} size={15}>
                {e.previous ? "История изменений" : "Детали взноса"}
              </T>
            </Tap>
          ),
        )}
      <Pair label="Первый взнос" value={money(d.deposit)} line />
      <Pair label="По договору" value={money(d.total)} />
      <Link onPress={() => navigation.push("Journal", { id: d.id })}>
        Журнал рассрочки
      </Link>
      <Link onPress={() => navigation.push("ReceiptHistory", { id: d.id })}>
        История взносов
      </Link>
    </>
  );
}
const escapeHtml = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function Schedule({ route }) {
  const { db } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id),
    s = summary(d);
  const [error, msg] = useState("");
  async function print() {
    try {
      const client = db.clients.find((c) => c.id === d.clientId);
      await printAsync({
        html:
          '<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><style>body{font:16px sans-serif;margin:32px}table{width:100%;text-align:left}td,th{padding:9px 2px;border-bottom:1px solid #ddd}</style><h1>График № ' +
          d.id +
          "</h1><p>" +
          escapeHtml(d.client) +
          " · " +
          escapeHtml(client.phone) +
          "</p><p>" +
          escapeHtml(description(d)) +
          "</p><p>Первый взнос " +
          money(d.deposit) +
          " · По договору " +
          money(d.total) +
          "</p><table><thead><tr><th>Дата</th><th>Взнос</th><th>Получено</th><th>Осталось</th></tr></thead><tbody>" +
          s.rows
            .map(
              (r) =>
                "<tr><td>" +
                date(r.date, true) +
                "</td><td>" +
                money(r.value) +
                "</td><td>" +
                money(r.value - r.rest) +
                "</td><td>" +
                money(r.rest) +
                "</td></tr>",
            )
            .join("") +
          "</tbody></table><p>" +
          (d.returned ? "Исходный график до завершения · " : "") +
          "Остаток по договору " +
          money(s.rest) +
          "</p></html>",
      });
    } catch {
      msg("Печать отменена или недоступна.");
    }
  }
  return (
    <Page>
      <Bar back="Назад">
        <Link onPress={print}>Печать</Link>
      </Bar>
      <Heading>График</Heading>
      <Problem message={error} />
      <Buyer d={d} />
      <Row style={sale.line}>
        <Thumb item={d} />
        <View style={flex}>
          <T b>{d.name}</T>
          <Small>{d.spec}</Small>
        </View>
        <T b>{money(d.price)}</T>
      </Row>
      <Pair label="Первый взнос" value={money(d.deposit)} />
      <Pair label="По договору" value={money(d.total)} />
      <Small style={sale.label}>
        {d.returned ? "ИСХОДНЫЙ ГРАФИК ДО ЗАВЕРШЕНИЯ" : "СРОК И ПЛАНОВЫЙ ВЗНОС"}
      </Small>
      {s.rows.map((r) => (
        <View key={r.date} style={sale.line}>
          <Row adapt>
            <T>{date(r.date, true)}</T>
            <T b>{money(r.value)}</T>
          </Row>
          <Row adapt>
            <Small>Получено {money(r.value - r.rest)}</Small>
            <Small color={r.rest ? sub : good}>Осталось {money(r.rest)}</Small>
          </Row>
        </View>
      ))}
      <Pair label="Остаток по договору" value={money(s.rest)} b />
    </Page>
  );
}
