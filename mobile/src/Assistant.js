import React, { useRef, useState } from "react";
import { View } from "react-native";
import { Sparkles } from "lucide-react-native";
import {
  Surface,
  Button,
  Field,
  Heading,
  Hr,
  Link,
  Pair,
  Row,
  Sheet,
  Small,
  T,
  Tap,
  flex,
  gold,
  rust,
  useStore,
} from "./ui";
import { day, date, money, summary } from "./store.mjs";
import { submitCommand } from "./commands.mjs";
import {
  propose,
  checkPrompt,
  callPrompt,
  paymentPrompt,
} from "./assistant.mjs";
import { Voice } from "./Voice";

export function Assistant({ clientId, id, navigation, preview }) {
  const { db } = useStore();
  const [open, set] = useState(
    process.env.EXPO_PUBLIC_SCREENSHOTS === "1" && !!preview,
  );
  const list = db.deals.filter(
    (d) => d.clientId === clientId && (!id || id === d.id) && !d.returned,
  );
  if (db.member || db.actingAs || !list.length) return null;
  return (
    <>
      <Surface dark={!id}>
        <Link
          label="ИИ"
          color={id ? rust : gold}
          icon={Sparkles}
          style={{
            minWidth: 68,
            paddingHorizontal: 10,
            justifyContent: "center",
          }}
          onPress={() => set(true)}
        >
          ИИ
        </Link>
      </Surface>
      <Sheet show={open} close={() => set(false)} title="ИИ-помощник">
        <Panel
          key={clientId + "-" + id}
          list={list}
          id={id}
          close={() => set(false)}
          navigation={navigation}
        />
      </Sheet>
    </>
  );
}

function Panel({ list, id, close, navigation }) {
  const { db, commit, pending, pendingDeals } = useStore();
  const [selected, pick] = useState(
    id ?? (list.length === 1 ? list[0].id : null),
  );
  const d = list.find((x) => x.id === selected);
  const [text, set] = useState(""),
    [error, warn] = useState(""),
    [plan, show] = useState(null),
    [done, finish] = useState(null),
    [busy, wait] = useState(false);
  const lock = useRef(false);
  if (!d)
    return (
      <>
        <T b>{list[0].client}</T>
        <Heading size={25}>Выберите рассрочку</Heading>
        {list.map((x) => (
          <Tap key={x.id} onPress={() => pick(x.id)}>
            <Pair
              line
              label={x.name + " · № " + x.id}
              value={money(summary(x).rest)}
            />
          </Tap>
        ))}
      </>
    );
  const blocked =
    pending?.dealId === d.id || pendingDeals?.includes(d.id) || d.refundRequest;
  const stale = plan && (db !== plan.db || day !== plan.day);
  function prepare(q) {
    set(q);
    warn("");
    try {
      show(propose(db, d.clientId, d.id, q));
    } catch (e) {
      warn(e.message);
    }
  }
  function edit() {
    show(null);
    warn("");
  }
  async function confirm() {
    if (lock.current || blocked || stale || !plan?.type || done) return;
    lock.current = true;
    wait(true);
    const changed = "Данные изменились. Проверьте запрос заново.";
    const guarded = commit.remote
      ? commit
      : (fn) =>
          commit((current) => {
            if (current !== plan.db || plan.day !== day) throw Error(changed);
            return fn(current);
          });
    try {
      await submitCommand(
        guarded,
        plan.type,
        plan.data,
        (next) => {
          const result = next.deals.find(
            (x) => x.id === d.id && x.clientId === d.clientId,
          );
          const op = plan.data.event || plan.data.input;
          if (!result?.events.some((e) => e.key === op.key)) return;
          finish(summary(result));
        },
        (message) => {
          show(null);
          warn(message);
        },
      );
    } catch (e) {
      show(null);
      warn(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const input = plan?.data?.input;
  function back() {
    close();
    if (!id) navigation.push("Deal", { id: d.id, fromClient: true });
  }
  return (
    <>
      <Row adapt style={{ marginVertical: 8 }}>
        <View style={flex}>
          <T b>{d.client}</T>
          <Small>
            {d.name} · № {d.id}
          </Small>
        </View>
        {!id && list.length > 1 && !done && !busy && (
          <Link
            onPress={() => {
              edit();
              set("");
              pick(null);
            }}
          >
            Выбрать другую
          </Link>
        )}
      </Row>
      <Hr space={6} />
      {blocked ? (
        <T accessibilityRole="alert">
          Сначала завершите проверку операции по рассрочке.
        </T>
      ) : done ? (
        <>
          <Heading size={27}>
            {input ? "Задача создана" : "Запись отменена"}
          </Heading>
          {input ? (
            <Pair label={date(input.date, true)} value={input.time} />
          ) : (
            <>
              <Pair label="Остаток по рассрочке" value={money(done.rest)} />
              <Pair label="Из него просрочено" value={money(done.late)} />
            </>
          )}
          <Button onPress={back}>К рассрочке</Button>
          {!input && (
            <Link
              onPress={() => {
                close();
                navigation.push("ReceiptHistory", { id: d.id });
              }}
            >
              История платежей
            </Link>
          )}
        </>
      ) : stale ? (
        <>
          <T>Данные изменились. Проверьте запрос заново.</T>
          <Link onPress={edit}>Изменить запрос</Link>
        </>
      ) : plan ? (
        <>
          {input ? (
            <>
              <Heading size={26}>Напомнить о звонке?</Heading>
              <Pair label="Дата" value={date(input.date, true)} />
              <Pair label="Время" value={input.time} />
            </>
          ) : plan.last ? (
            <>
              <Heading size={26}>Отменить запись?</Heading>
              <Pair label="Последний платёж" value={money(plan.last.value)} />
              <Small>
                {date(plan.last.date, true)} · {plan.data.event.method}
              </Small>
              <Hr space={12} />
              <Small>Было → Станет</Small>
              {Object.entries({
                rest: "Остаток",
                late: "Просрочено",
                paid: "Внесено",
              }).map(([k, label]) => (
                <Pair
                  key={k}
                  small
                  label={label}
                  value={money(plan.before[k]) + " → " + money(plan.after[k])}
                />
              ))}
              <Small style={{ marginVertical: 12 }}>
                Подтвердите, что клиент не платил. Возврата денег не будет.
              </Small>
            </>
          ) : (
            <>
              <Pair label="Остаток" value={money(plan.before.rest)} />
              <Pair label="Просрочено" value={money(plan.before.late)} />
            </>
          )}
          {plan.type && (
            <Button disabled={busy} onPress={confirm}>
              {busy
                ? "Сохраняем…"
                : input
                  ? "Создать задачу"
                  : "Отменить запись на " + money(plan.last.value)}
            </Button>
          )}
          <Link disabled={busy} onPress={edit}>
            Изменить запрос
          </Link>
        </>
      ) : (
        <>
          <Heading size={26}>Чем помочь?</Heading>
          <Link
            onPress={() => {
              warn("");
              try {
                set(paymentPrompt(d));
              } catch (e) {
                set("");
                warn(e.message);
              }
            }}
          >
            {checkPrompt}
          </Link>
          <Hr />
          <Link
            onPress={() => {
              warn("");
              set(callPrompt);
            }}
          >
            Напомнить о звонке
          </Link>
          <Field
            multiline
            maxLength={300}
            label="Напишите задачу"
            placeholder="Напишите задачу…"
            style={{ minHeight: 84, textAlignVertical: "top" }}
            value={text}
            set={(q) => {
              set(q);
              warn("");
            }}
          />
          {!!error && (
            <T color={rust} accessibilityRole="alert">
              {error}
            </T>
          )}
          <Voice />
          <Button disabled={!text.trim()} onPress={() => prepare(text)}>
            Отправить
          </Button>
          <Small style={{ marginTop: 10 }}>
            Локальные команды · Без расшифровки голоса. Для справки напишите
            «Покажи остаток».
          </Small>
        </>
      )}
    </>
  );
}
