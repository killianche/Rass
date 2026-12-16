import { PaymentCheck, PendingRow } from "./Safety";
import { submitCommand } from "./commands.mjs";
import React, { useRef, useState } from "react";
import { View, Image } from "react-native";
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
} from "./store.mjs";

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
  const { pending, db } = useStore(),
    seen = useRef(false);
  const id = props.route.params.id;
  if (pending?.dealId === id) seen.current = true;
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
function PaymentEntry({ route, navigation, staffDeal, completed }) {
  const { db, commit, pending } = useStore(),
    restored = route.params.draft,
    d = staffDeal ?? db.deals.find((x) => x.id === route.params.id);
  const old = d.events.find((x) => x.key === route.params.edit);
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
  const base = old ? { ...d, events: d.events.filter((x) => x !== old) } : d;
  const s = summary(base),
    value = /^\d+$/.test(text) ? Number(text) : NaN;
  const issues =
    route.params.edit && !old
      ? "Запись уже изменилась. Вернитесь к договору."
      : value > s.rest
        ? "Сумма больше остатка на " +
          money(value - s.rest) +
          ". Проверьте договор."
        : text && (!Number.isSafeInteger(value) || (!old && !value))
          ? "Укажите сумму в целых рублях."
          : "";
  const valid =
    !pending &&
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
    if (posted.current || !valid) return;
    try {
      token.current ??= key();
      const event = {
        key: token.current,
        date: when,
        value,
        method,
        memo,
        ...(old ? { reason: reason.trim(), replaces: old.key } : {}),
      };
      if (picture) {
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
      submitCommand(commit, "payment", { id: d.id, event }, () => {
        posted.current = true;
        close();
        if (completed) return completed(value);
        navigation.popTo(
          route.params.fromTask ? "TaskDetail" : "Deal",
          {
            id: d.id,
            notice: old
              ? value
                ? "Платёж исправлен"
                : "Запись отменена"
              : "Платёж записан",
          },
          { merge: true },
        );
      });
    } catch (e) {
      close();
      msg(e.message);
    }
  }
  return (
    <Page>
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
          До сохранения проверьте предыдущий платёж по договору №{" "}
          {pending.dealId}. Ввод сохранится на этом экране.
        </Small>
      )}
      <Heading>{old ? "Исправление" : "Записать платёж"}</Heading>
      <Buyer d={d} detail={description(d)} />
      {old && (
        <>
          <Pair label="Было записано" value={money(old.value)} />
          <Small>Для отмены записи введите 0 и укажите причину.</Small>
        </>
      )}
      <Small style={sale.label}>Фактически получено</Small>
      <Row style={{ borderBottomWidth: 1, borderColor: rust }}>
        <Field
          label="Сумма в рублях"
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
      <Row style={{ marginTop: 10 }}>
        {(staffDeal
          ? [s.late ? "Просроченный взнос" : "Один взнос", "Весь остаток"]
          : ["Один взнос", "Весь долг"]
        ).map((l, i) => (
          <Tap
            key={l}
            style={[
              flex,
              styles.center,
              staffDeal
                ? {
                    borderWidth: 1,
                    borderColor: border,
                    borderRadius: 13,
                    padding: 8,
                  }
                : { backgroundColor: soft, borderRadius: 13 },
            ]}
            onPress={() =>
              set(String(i ? s.rest : staffDeal ? s.due : s.next?.rest || 0))
            }
          >
            <T b size={staffDeal ? 14 : 17} center>
              {l}
            </T>
            {!!staffDeal && (
              <T b center>
                {money(i ? s.rest : s.due)}
              </T>
            )}
          </Tap>
        ))}
      </Row>
      <Problem message={issues || error} />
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
        <PickDate
          label="Дата получения"
          min={d.start}
          max={day}
          value={when}
          set={setDate}
        />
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
      <PendingRow navigation={navigation} />
      <Button disabled={!valid} onPress={() => open("confirm")}>
        Проверить запись
      </Button>
      <Small center style={sale.gap}>
        Укажите сумму, которую магазин уже получил.
      </Small>
      <Sheet
        show={!!dialog}
        title={dialog === "memo" ? "Заметка" : "Всё верно?"}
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
            <Pair label="Новый остаток" value={money(s.rest - value)} />
            {old && <T>{reason}</T>}
            <Small style={sale.gap}>Только запись в журнале магазина</Small>
            <Button disabled={!valid} onPress={post}>
              {old
                ? value
                  ? "Сохранить исправление"
                  : "Отменить запись"
                : "Записать платёж"}
            </Button>
            <Link onPress={close}>Отмена</Link>
          </>
        )}
      </Sheet>
    </Page>
  );
}
export function History({ d, navigation }) {
  const [image, view] = useState(null);
  const { imageSource } = useStore();
  return (
    <>
      <Small style={sale.gap}>ИСТОРИЯ · НАШ МАГАЗИН</Small>
      {d.returned && (
        <View style={sale.block}>
          <T b>
            {d.returned.title || "Полный возврат"}
            {d.returned.kind !== "void" ? " · " + money(d.returned.paid) : ""}
          </T>
          <Small>
            {date(d.returned.date, true)} · {d.returned.reason}
          </Small>
        </View>
      )}
      {[...d.events]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((e) => (
          <View key={e.key} style={sale.line}>
            <Row adapt>
              <T b>{date(e.date, true)}</T>
              <T b>
                {e.note
                  ? "Разговор"
                  : e.value
                    ? money(e.value)
                    : e.related
                      ? "В договор № " + e.related
                      : "Запись отменена"}
              </T>
            </Row>
            {e.note ? (
              <T>{e.note}</T>
            ) : (
              <>
                <Row adapt>
                  <Small>
                    {e.method || "Наличные"} · {e.actor || "Владелец"}
                  </Small>
                  {!d.returned && !!e.value && (
                    <Link
                      onPress={() =>
                        navigation.push("Correction", { id: d.id, edit: e.key })
                      }
                    >
                      Исправить
                    </Link>
                  )}
                </Row>
                {e.previous && (
                  <Small>
                    Было {money(e.previous.value)} · {e.reason}
                  </Small>
                )}
                {!!e.memo && <T>{e.memo}</T>}
                {!!e.photo && <Link onPress={() => view(e.photo)}>Фото</Link>}
              </>
            )}
          </View>
        ))}
      <Pair label="Первый взнос" value={money(d.deposit)} line />
      <Pair label="По договору" value={money(d.total)} />
      {!d.returned && (
        <Link onPress={() => navigation.push("Closure", { id: d.id })}>
          Возврат товара
        </Link>
      )}
      <Sheet show={!!image} close={() => view(null)} title="Фото записи">
        <Image
          source={imageSource ? imageSource(image) : { uri: image }}
          style={{ width: "100%", height: 360 }}
          resizeMode="contain"
        />
      </Sheet>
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
