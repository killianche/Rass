import { InboxLink } from "./Notifications";
import { Basket } from "./Basket";
import { Assistant } from "./Assistant";
import { DealActions } from "./DealActions";
import { DealTimeline } from "./Timeline";
import { pricingLabels } from "./store.mjs";
import { DraftsLink } from "./Drafts";
import { PendingRow, PaymentSummary } from "./Safety";
import { Stamp } from "./Welcome";
import { shift } from "./workday.mjs";
import { shopInfo } from "./shops.mjs";
import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  ChevronDown,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Check,
  CircleDashed,
} from "lucide-react-native";
import {
  T,
  white,
  Small,
  Row,
  Pair,
  Hr,
  Bar,
  Add,
  Heading,
  Page,
  Button,
  Link,
  SearchBox,
  PassportButton,
  Thumb,
  Tap,
  Sheet,
  OptionRows,
  counted,
  CardTabs,
  CardPage,
  CardHeader,
  Options,
  useStore,
  styles,
  flex,
  rust,
  ink,
  border,
  sub,
  soft,
  good,
} from "./ui";
import { History } from "./Payments";
import { sale, Avatar } from "./SaleUI";
import { day, date, money, summary, dealIndex, dealResults } from "./store.mjs";
const when = (d) =>
  d === day
    ? "Сегодня"
    : d === shift(day, 1)
      ? "Завтра, " + date(d)
      : date(d, d.slice(0, 4) !== day.slice(0, 4));
export const initials = (n) =>
  n
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
// Contract numbers increase in creation order, including within one business day.
const byCreation = ({ deal: a }, { deal: b }) =>
  a.start.localeCompare(b.start) || a.id - b.id;
const orders = [
  { label: "По умолчанию" },
  {
    label: "По дате взноса",
    compare: (a, b) =>
      (a.next || a.deal.start).localeCompare(b.next || b.deal.start),
  },
  {
    label: "Сначала новые",
    compare: (a, b) => byCreation(b, a),
    showCreated: true,
  },
  { label: "Сначала старые", compare: byCreation, showCreated: true },
  {
    label: "Сначала крупные суммы",
    compare: (a, b) => b.shownAmount - a.shownAmount,
  },
  {
    label: "По имени",
    compare: (a, b) => a.deal.client.localeCompare(b.deal.client, "ru"),
  },
];
const archiveOrders = orders.map((order, i) =>
  i === 1
    ? {
        label: "По дате закрытия",
        compare: (a, b) =>
          b.closedOn.localeCompare(a.closedOn) || byCreation(b, a),
      }
    : order,
);
const dealKey = (row) => String(row.deal.id);
export function DealArchive({ navigation }) {
  return <Deals archive navigation={navigation} />;
}
export function Deals({ navigation, archive = false }) {
  const { db, remote, quickDemo } = useStore();
  const storeTitle = quickDemo ? "Демоверсия" : shopInfo(db).name;
  const [filter, setFilter] = useState(0),
    [query, set] = useState(""),
    [sort, order] = useState(0),
    [modal, pick] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const rows = React.useMemo(() => dealIndex(db.deals), [db.deals, day]);
  if (!archive && !db.deals.length)
    return (
      <Page refresh>
        <Bar storeName={storeTitle}>
          <InboxLink navigation={navigation} header />
        </Bar>
        <Heading>Рассрочки</Heading>
        <PassportButton
          navigation={navigation}
          params={{ back: "Рассрочки" }}
        />
        <DraftsLink navigation={navigation} />
        <View
          style={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 15,
            paddingBottom: 55,
          }}
        >
          <View style={styles.center}>
            <Stamp />
          </View>
          <Heading size={28} center>
            Первая продажа
          </Heading>
          <T color={sub} center style={sale.gap}>
            Добавьте клиента и товар или услугу прямо при оформлении.
          </T>
          <Small>
            Проверьте часовой пояс и способ расчёта до первой продажи.
          </Small>
          <Link onPress={() => navigation.push("Shop")}>
            {shopInfo(db).timeZone || "Europe/Moscow"}
          </Link>
          <Link onPress={() => navigation.push("Pricing")}>Цена рассрочки</Link>
          <Button
            style={sale.gap}
            onPress={() =>
              db.clients.some((c) => !c.archivedAt)
                ? navigation.push("Clients", { pick: true })
                : navigation.push("ClientForm", { firstSale: true })
            }
          >
            Новая рассрочка
          </Button>
        </View>
      </Page>
    );
  const { list, counts } = dealResults(
    rows,
    db.clients,
    archive ? "closed" : filter ? "late" : "open",
    query,
  );
  const choices = archive ? archiveOrders : orders;
  const orderLabels = choices.map((x) => x.label);
  const { compare, showCreated } = choices[sort];
  const filters = [
    "Все открытые · " + counts[0],
    "Только с просрочкой · " + counts[1],
  ];
  const selection = [filter && filters[filter], sort && orderLabels[sort]]
    .filter(Boolean)
    .join(" · ");
  if (compare) list.sort(compare);
  const close = () => pick(false);
  const header = (
    <>
      {archive ? (
        <>
          <Bar back="Ещё" />
          <Heading>Архив рассрочек</Heading>
        </>
      ) : (
        <>
          <Bar storeName={storeTitle}>
            <InboxLink navigation={navigation} header />
          </Bar>
          <Row style={{ marginTop: 4, marginBottom: 16, flexWrap: "wrap" }}>
            <T
              b
              size={width / fontScale < 340 ? 28 : 36}
              accessibilityRole="header"
              style={{ letterSpacing: -1.4 }}
            >
              Рассрочки
            </T>
            <Add
              label="Новая рассрочка"
              onPress={() => navigation.push("Clients", { pick: true })}
            />
          </Row>
          <PendingRow navigation={navigation} />
          <DraftsLink navigation={navigation} />
        </>
      )}
      <SearchBox
        text={query}
        set={set}
        placeholder="Клиент, телефон или товар"
        onPassport={
          archive
            ? undefined
            : () => navigation.navigate("PassportSearch", { back: "Рассрочки" })
        }
      />
      <Row adapt style={{ marginTop: 10 }}>
        <T size={13} color={sub} style={{ letterSpacing: 1.1 }}>
          КЛИЕНТ И ТОВАР
        </T>
        <Tap
          label="Сортировка"
          accessibilityHint={
            archive ? undefined : "К оплате. Отбор по просрочке и сортировка"
          }
          accessibilityValue={{ text: selection || orderLabels[sort] }}
          onPress={() => pick(true)}
          style={{
            flexDirection: "row",
            gap: 4,
            alignItems: "center",
            justifyContent: "flex-end",
            minWidth: 48,
          }}
        >
          <T
            size={13}
            color={selection ? rust : sub}
            style={{ letterSpacing: 1.1 }}
          >
            {archive ? "СУММА" : "К ОПЛАТЕ"}
          </T>
          <ChevronDown size={14} color={selection ? rust : sub} />
        </Tap>
      </Row>
      {!!selection && <Small color={rust}>{selection}</Small>}
    </>
  );
  const renderItem = ({
    item: { deal, closed, closedOn, late, overdueCount: n, next, shownAmount },
  }) => {
    const { id, name, client, start, returned } = deal;
    return (
      <Tap
        key={id}
        style={[styles.line, { minHeight: 72, paddingVertical: 11 }]}
        onPress={() =>
          navigation.push("Deal", archive ? { id, fromArchive: true } : { id })
        }
      >
        <Row adapt>
          <View style={{ flexShrink: 1, gap: 5 }}>
            <T b size={17}>
              {client}
            </T>
            <Small>{name}</Small>
            {closed && (
              <Small>
                {closedOn
                  ? "Закрытие · " + date(closedOn, true)
                  : "Дата закрытия неизвестна"}
              </Small>
            )}
            {showCreated && <Small>Создана {date(start, true)}</Small>}
          </View>
          <View style={{ alignItems: "flex-end", gap: 5, flexShrink: 1 }}>
            <T b size={17} color={late ? rust : ink}>
              {money(shownAmount)}
            </T>
            <Small color={late ? rust : !closed ? sub : good}>
              {late
                ? "Просрочено · " + counted(n, "взнос", "взноса", "взносов")
                : next
                  ? when(next)
                  : returned
                    ? returned.title || "Возврат"
                    : "Закрыта"}
            </Small>
          </View>
        </Row>
      </Tap>
    );
  };
  return (
    <>
      <Page
        refresh
        bg={archive ? undefined : "#fff"}
        list={{
          data: list,
          renderItem,
          keyExtractor: dealKey,
          ListHeaderComponent: header,
          ListEmptyComponent: (
            <T center color={sub} style={{ marginTop: 35 }}>
              {query.trim()
                ? "Ничего не найдено"
                : archive
                  ? "Архив пуст"
                  : filter
                    ? "Нет просроченных взносов"
                    : "Нет открытых рассрочек"}
            </T>
          ),
          ListFooterComponent: (
            <Small style={{ marginTop: 16 }}>
              {remote
                ? "Сервер · " + date(day, true)
                : "Демо · " +
                  date(day, true) +
                  ". Записи хранятся на этом устройстве."}
            </Small>
          ),
        }}
      />
      <Options
        title={archive ? "Сортировка" : "К оплате"}
        labels={orderLabels}
        index={sort}
        show={modal}
        close={close}
        choose={order}
      >
        {!archive && (
          <>
            <OptionRows
              labels={filters}
              choose={setFilter}
              index={filter}
              close={close}
            />
            <Small
              b
              accessibilityRole="header"
              style={{ marginTop: 20, marginBottom: 4 }}
            >
              Сортировка
            </Small>
          </>
        )}
      </Options>
    </>
  );
}
const monthNames = "Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек".split(" ");

function PaymentSteps({ deal, rows, open }) {
  const { width, fontScale } = useWindowDimensions();
  const line = deal.deposit
    ? [{ deposit: true, date: deal.start, rest: 0 }, ...rows]
    : rows;
  const focus = line.findIndex((r) => r.rest);
  const start = Math.max(
    0,
    Math.min(line.length - 7, (focus < 0 ? line.length : focus) - 3),
  );
  const shown = line.slice(start, start + 7);
  const precise = rows.some(
    (r, i) => i > 0 && rows[i - 1].date.slice(0, 7) === r.date.slice(0, 7),
  );
  const stack =
    Math.min(width, 640) / fontScale < (precise ? 44 : 38) * shown.length + 44;
  const describe = (r) =>
    r.deposit
      ? "Первый взнос внесён"
      : date(r.date, true) +
        ", " +
        (!r.rest
          ? "оплачено"
          : (r.date < day
              ? "просрочено "
              : r.rest < r.value
                ? "частично оплачено, остаток "
                : "к оплате ") + money(r.rest));
  return (
    <Tap
      onPress={open}
      label={"Все даты. " + shown.map(describe).join(". ")}
      style={{ paddingVertical: 8, gap: 8 }}
    >
      <Row adapt>
        <T b size={13} color={sub}>
          График платежей
        </T>
        <T b size={15} color={rust}>
          Все даты
        </T>
      </Row>
      <View
        style={{ flexDirection: stack ? "column" : "row", gap: stack ? 8 : 0 }}
      >
        {shown.map((r, i) => {
          const late = r.rest > 0 && r.date < day;
          const label = r.deposit
            ? "Взнос"
            : precise
              ? r.date.slice(8) + "." + r.date.slice(5, 7)
              : monthNames[Number(r.date.slice(5, 7)) - 1];
          return (
            <View
              key={r.deposit ? "deposit" : r.date}
              style={[
                !stack && flex,
                {
                  alignItems: "center",
                  gap: 6,
                  flexDirection: stack ? "row" : "column",
                },
              ]}
            >
              {!stack && i < shown.length - 1 && (
                <View
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: 11,
                    width: "100%",
                    height: 2,
                    backgroundColor: border,
                  }}
                />
              )}
              <View
                style={[
                  styles.center,
                  {
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: !r.rest ? ink : late ? rust : soft,
                  },
                ]}
              >
                {!r.rest ? (
                  <Check color={white} size={15} strokeWidth={3} />
                ) : late ? (
                  <CircleAlert color={white} size={16} />
                ) : r.rest < r.value ? (
                  <CircleDashed size={16} color={ink} />
                ) : null}
              </View>
              <T center size={12} color={late ? rust : sub}>
                {stack ? describe(r) : label}
              </T>
            </View>
          );
        })}
      </View>
    </Tap>
  );
}
function PaymentTimeline({ deal, rows }) {
  const { fontScale } = useWindowDimensions();
  const next = rows.find((r) => r.rest && r.date >= day);
  const size = Math.ceil(34 * Math.max(1, fontScale));
  return (
    <>
      {deal.returned && (
        <Small style={sale.gap}>Исходный график до завершения договора</Small>
      )}
      <Pair label="Первый взнос" value={money(deal.deposit)} line />
      {rows.map((r, i) => {
        const closed = r.rest === 0;
        const late = !deal.returned && !closed && r.date < day;
        const upcoming = !deal.returned && r === next;
        const when = date(r.date, true);
        const amount = money(r.value);
        const received = "Получено " + money(r.value - r.rest);
        const status = closed
          ? "Закрыто"
          : deal.returned
            ? "Отменено"
            : (late ? "Просрочено " : "Осталось ") + money(r.rest);
        const hint = upcoming
          ? r.date === day
            ? "Платёж сегодня"
            : "Следующий взнос"
          : "";
        const fill = late ? rust : upcoming ? ink : soft;
        return (
          <View
            key={r.date}
            accessible
            accessibilityLabel={[
              "Взнос " + (i + 1) + " из " + rows.length,
              when,
              amount,
              received,
              status,
              hint,
            ]
              .filter(Boolean)
              .join(", ")}
            style={{ flexDirection: "row", gap: 12 }}
          >
            <View style={{ width: size, ...styles.center }}>
              {rows.length > 1 && (
                <View
                  style={{
                    position: "absolute",
                    top: i === 0 ? "50%" : 0,
                    bottom: i === rows.length - 1 ? "50%" : 0,
                    width: 1,
                    backgroundColor: border,
                  }}
                />
              )}
              <View
                style={{
                  ...styles.center,
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: fill,
                }}
              >
                <T b size={14} color={late || upcoming ? white : ink}>
                  {i + 1}
                </T>
              </View>
            </View>
            <View style={[sale.line, flex]}>
              <Row adapt style={{ flexWrap: "wrap" }}>
                <T b color={late ? rust : ink}>
                  {when}
                </T>
                <T b>{amount}</T>
              </Row>
              <Row adapt style={{ flexWrap: "wrap" }}>
                <Small>{received}</Small>
                <Small color={late ? rust : closed ? good : sub}>
                  {status}
                </Small>
              </Row>
              {!!hint && (
                <T b size={14}>
                  {hint}
                </T>
              )}
            </View>
          </View>
        );
      })}
    </>
  );
}

function DealOverview({ deal, s, open, review }) {
  if (deal.returned) {
    const r = deal.returned;
    return (
      <View style={sale.block}>
        <T title size={29}>
          {r.title || "Товар возвращён"}
        </T>
        <Pair
          small
          label={r.kind === "void" ? "Исключено из итогов" : "Возвращено"}
          value={money(r.kind === "void" ? r.received : (r.paid ?? s.paid))}
        />
        <Pair small label="Остаток" value={money(s.rest)} />
      </View>
    );
  }
  const progress = s.rest ? (100 * s.paid) / deal.total : 100;
  const percent = s.rest ? Math.min(99, Math.round(progress)) : 100;
  const upcoming = s.rows.find((r) => r.rest && r.date >= day);
  return (
    <>
      <View
        style={{
          backgroundColor: "#fff",
          borderWidth: 1,
          borderColor: border,
          borderRadius: 12,
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 6,
          marginVertical: 8,
        }}
      >
        <Row adapt>
          <T size={15}>{s.rest ? "Остаток" : "Долг погашен"}</T>
          <T b size={14} color={s.rest ? rust : good}>
            Оплачено {percent}%
          </T>
        </Row>
        <T size={38} b style={{ letterSpacing: -1.5 }}>
          {money(s.rest)}
        </T>
        <View
          accessibilityRole="progressbar"
          accessible
          accessibilityLabel="Доля оплаты"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={{
            height: 7,
            borderRadius: 4,
            backgroundColor: soft,
            marginVertical: 2,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 7,
              borderRadius: 4,
              backgroundColor: s.rest ? rust : good,
              width: progress + "%",
            }}
          />
        </View>
        <Row adapt>
          <Small>Внесено {money(s.paid)}</Small>
          <Small>из {money(deal.total)}</Small>
        </Row>
      </View>
      <DealTimeline deal={deal} open={open} review={review} />
      <PaymentSteps deal={deal} rows={s.rows} open={open} />
      {upcoming && (
        <Tap onPress={open} style={{ ...styles.line, paddingVertical: 8 }}>
          <Row adapt>
            <Row style={{ flexShrink: 1 }}>
              <CalendarDays size={20} color={sub} />
              <View style={{ flexShrink: 1, gap: 3 }}>
                <T b size={16}>
                  {date(upcoming.date, true)}
                </T>
                <T color={sub} size={14}>
                  {upcoming.date === day ? "Платёж сегодня" : "Следующий взнос"}
                </T>
              </View>
            </Row>
            <Row>
              <T b>{money(upcoming.rest)}</T>
              <ChevronRight size={16} color={sub} />
            </Row>
          </Row>
        </Tap>
      )}
    </>
  );
}
export function Deal({ route, navigation }) {
  const { db, pending, verified } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  const [tab, select] = useState(route.params.tab ?? 0),
    [modal, show] = useState(""),
    [photo, pick] = useState(0);
  const { width, height, fontScale } = useWindowDimensions();
  const [anchor, setAnchor] = useState(
    route.params.showActions ? { id: route.params.id } : null,
  );
  const actionButton = React.useRef(null);
  function openActions() {
    const button = actionButton.current;
    if (!button?.measureInWindow) return setAnchor({ id: d.id });
    button.measureInWindow((x, y, w, h) => {
      if (button === actionButton.current && w && h)
        setAnchor({ id: d.id, width, height, frame: { x, y, w, h } });
    });
  }
  const close = () => show("");
  if (!d)
    return (
      <Page>
        <Bar back="Рассрочки" />
      </Page>
    );
  if (
    !route.params.full &&
    (pending?.dealId === d.id || verified?.dealId === d.id)
  )
    return <PaymentSummary navigation={navigation} d={d} />;
  const s = summary(d);
  const titleSize =
    d.title.length > 23 ? 22 : width / fontScale < 365 ? 26 : 30;
  return (
    <CardPage>
      <CardHeader
        bar={
          <Bar
            back={
              route.params.fromArchive
                ? "Архив"
                : route.params.search
                  ? "Поиск"
                  : route.params.fromClient
                    ? "Клиент"
                    : "Рассрочки"
            }
          >
            <Assistant
              clientId={d.clientId}
              id={d.id}
              navigation={navigation}
              preview={route.params.assistant}
            />
          </Bar>
        }
      />
      <CardTabs
        key={d.id}
        labels={["Обзор", "График", "История", d.lines ? "Товары" : "Товар"]}
        index={tab}
        set={select}
        pinTabs
        header={
          <>
            {!!route.params.notice && !d.returned && (
              <T
                style={[
                  sale.block,
                  { backgroundColor: "#e5ede1", color: good },
                ]}
                accessibilityRole="alert"
              >
                {route.params.notice}
              </T>
            )}
            {route.params.notice === "Рассрочка записана" &&
              !d.returned &&
              db.clients.some((c) => c.id === d.clientId && !c.archivedAt) && (
                <Link
                  onPress={() =>
                    navigation.push("Catalog", { clientId: d.clientId })
                  }
                >
                  Ещё одна рассрочка этому клиенту
                </Link>
              )}
            <Tap label="Данные договора" onPress={() => show("details")}>
              <Row style={{ justifyContent: "flex-start", marginBottom: 8 }}>
                <Thumb item={d} size={70} />
                <View style={flex}>
                  <Heading
                    size={titleSize}
                    style={{ marginVertical: 2, marginBottom: 5 }}
                  >
                    {d.name}
                  </Heading>
                  <Small>
                    {[
                      d.lines ? "Договор № " + d.id : d.spec,
                      date(d.start, true),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Small>
                </View>
              </Row>
            </Tap>
            <Tap
              label={"Профиль · " + d.client}
              onPress={() =>
                navigation.push("ClientCard", {
                  id: d.clientId,
                  fromDeal: true,
                })
              }
            >
              <Row adapt style={{ marginBottom: 4 }}>
                <Avatar client={{ id: d.clientId || 1, name: d.client }} />
                <T b style={flex}>
                  {d.client}
                </T>
                <T b color={rust} size={15}>
                  Профиль
                </T>
              </Row>
            </Tap>
          </>
        }
      >
        {(tab, go) => (
          <>
            {tab === 0 && (
              <>
                <DealOverview
                  deal={d}
                  s={s}
                  open={() => go(1)}
                  review={() => navigation.push("StopPayments", { id: d.id })}
                />
                {d.priceChange && !d.returned && (
                  <>
                    <Pair
                      label="При оформлении"
                      value={money(d.originalTotal)}
                    />
                    <Pair label="После изменения" value={money(d.total)} />
                    <Link
                      onPress={() =>
                        navigation.push(s.rest ? "Journal" : "Settled", {
                          id: d.id,
                        })
                      }
                    >
                      История изменения цены
                    </Link>
                  </>
                )}
                {d.refundRequest ? (
                  <Button
                    onPress={() => navigation.push("Closure", { id: d.id })}
                  >
                    Ожидается выдача · {money(d.refundRequest.value)}
                  </Button>
                ) : pending?.dealId === d.id ? (
                  <PendingRow navigation={navigation} />
                ) : s.rest > 0 ? (
                  <Button
                    style={{
                      marginVertical: 12,
                      minHeight: 57,
                      borderRadius: 8,
                    }}
                    onPress={() => navigation.push("Payment", { id: d.id })}
                  >
                    Записать платёж
                  </Button>
                ) : (
                  <Small style={sale.gap}>
                    Рассрочка закрыта и доступна в архиве.
                  </Small>
                )}
                {!d.returned && (
                  <Row adapt style={{ gap: 10, marginBottom: 12 }}>
                    {[
                      ["Записать разговор", "Conversation"],
                      ["Действия", null],
                    ].map(([label, screen]) => (
                      <Tap
                        key={label}
                        ref={screen ? undefined : actionButton}
                        testID={
                          screen === "Conversation"
                            ? "record-conversation"
                            : "deal-actions"
                        }
                        label={label}
                        onPress={
                          screen
                            ? () => navigation.push(screen, { id: d.id })
                            : openActions
                        }
                        style={{
                          flexGrow: 1,
                          flexBasis: "auto",
                          paddingHorizontal: 10,
                          paddingVertical: 9,
                          backgroundColor: "#fff",
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: border,
                        }}
                      >
                        <T center b size={15}>
                          {label}
                        </T>
                      </Tap>
                    ))}
                  </Row>
                )}
              </>
            )}
            {tab === 1 && <PaymentTimeline deal={d} rows={s.rows} />}
            {tab === 2 && <History d={d} navigation={navigation} />}
            {tab === 3 && (
              <View style={{ gap: 9, marginTop: 16 }}>
                {d.lines ? (
                  <Basket lines={d.lines} />
                ) : (
                  <>
                    <Row>
                      <T b size={18}>
                        {d.name}
                      </T>
                      <Small>{d.spec || "1 шт."}</Small>
                      {!!d.sku && <Small>Артикул · {d.sku}</Small>}
                    </Row>
                    <Row>
                      {(d.photo === 0 ? [0, 1, 2] : [d.photo]).map((p, i) => (
                        <Tap
                          key={i}
                          style={[flex, { maxWidth: 112 }]}
                          onPress={() => {
                            pick(p);
                            show("photo");
                          }}
                        >
                          <Thumb
                            item={{ ...d, photo: p }}
                            size={80}
                            style={{
                              width: "100%",
                              borderWidth: 1,
                              borderColor: soft,
                            }}
                          />
                        </Tap>
                      ))}
                    </Row>
                    <Small>
                      Договор № {d.id} · {date(d.start, true)}
                    </Small>
                    <T>
                      {d.title}
                      {d.spec ? ", " + d.spec : ""}
                    </T>
                    <Small>{d.desc}</Small>
                  </>
                )}
                <Hr />
                {!d.lines && (
                  <Pair small label="Цена товара" value={money(d.price)} />
                )}
                {d.pricing && (
                  <Pair
                    small
                    label="Способ расчёта"
                    value={pricingLabels[d.pricing]}
                  />
                )}
                <Pair
                  small
                  label={
                    d.pricing === "fixed"
                      ? d.lines
                        ? "Разница со стоимостью позиций"
                        : "Разница с ценой товара"
                      : "Наценка"
                  }
                  value={money(d.extra)}
                />
                {d.priceChange && (
                  <Pair label="При оформлении" value={money(d.originalTotal)} />
                )}
                <Hr />
                <Pair label="Цена по договору" value={money(d.total)} b />
                <Hr />
                <Pair small label="Первый взнос" value={money(d.deposit)} />
                <Pair
                  small
                  label="После взноса"
                  value={money(d.total - d.deposit)}
                />
                <Pair
                  small
                  label="Платежи"
                  value={
                    !d.parts.length
                      ? "Все требования закрыты"
                      : d.parts.every((v) => v === d.parts[0])
                        ? d.parts.length + " × " + money(d.parts[0])
                        : d.parts.length + " по графику"
                  }
                />
                {d.parts.some((v) => v !== d.parts[0]) && (
                  <Small>Суммы по датам доступны во вкладке «График».</Small>
                )}
                {d.code && (
                  <>
                    <Hr />
                    <Pair small label="Артикул" value={d.code} />
                    <Pair small label="Серийный номер" value={d.serial} />
                  </>
                )}
              </View>
            )}
          </>
        )}
      </CardTabs>
      {anchor?.id === d.id && !d.returned && (
        <DealActions
          deal={d}
          totals={s}
          anchor={anchor}
          navigation={navigation}
          close={() => setAnchor(null)}
        />
      )}
      <Sheet
        show={modal}
        close={close}
        title={modal === "photo" ? d.name : "Договор № " + d.id}
      >
        {modal === "details" ? (
          <>
            <T size={19} b>
              {d.title}
            </T>
            <Pair label="Клиент" value={d.client} />
            <Pair label="Дата" value={date(d.start, true)} />
            <Pair label="Цена" value={money(d.total)} />
            <Pair label="Остаток" value={money(s.rest)} />
          </>
        ) : (
          <Thumb item={{ ...d, photo }} size={Math.min(width - 44, 380)} />
        )}
      </Sheet>
    </CardPage>
  );
}
