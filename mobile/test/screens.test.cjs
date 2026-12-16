// Render the app components with native host views and navigation replaced by test doubles.
const { test } = require("node:test");
const React = require("react"),
  { act, create } = require("react-test-renderer"),
  assert = require("node:assert/strict");
global.IS_REACT_ACT_ENVIRONMENT = true;
const opts = {
  stdin: {
    contents:
      'export * from "./test/legacy.mjs";export * from "./src/WorkdayScreens";export * from "./src/workday.mjs";export * from "./src/Clients";export * from "./src/Checkout";export * from "./src/Payments";export * from "./src/Deals"; export * from "./src/Catalog";export * from "./src/Calculator"; export * from "./src/Profile"; export * from "./src/More";export * from "./src/store.mjs";export * from "./src/ui";',
    resolveDir: require("path").resolve(__dirname, ".."),
  },
  bundle: true,
  write: false,
  format: "cjs",
  platform: "node",
  packages: "external",
  loader: { ".js": "jsx", ".jpg": "dataurl" },
};
const code = require("esbuild").buildSync(opts).outputFiles[0].text;
const out = {},
  push = (...a) => {
    action = a;
  },
  nav = {
    navigate: push,
    push,
    popToTop: () => {},
    replace: push,
    popTo: push,
    goBack: () => {},
    getState: () => ({ routes: [] }),
  };
let holdExit = false,
  finishExit;
const mocks = {
  react: React,
  "react-native": {
    ...Object.fromEntries(
      "Text TextInput View Pressable ScrollView Image KeyboardAvoidingView StatusBar"
        .split(" ")
        .map((x) => [x, x]),
    ),
    Alert: {
      alert: (...a) => {
        throw Error(a.join(" "));
      },
    },
    Modal: ({ visible = true, children, ...props }) =>
      visible ? React.createElement("Modal", props, children) : null,
    AccessibilityInfo: {
      isReduceMotionEnabled: async () => false,
      isReduceTransparencyEnabled: async () => false,
      addEventListener: () => ({ remove() {} }),
    },
    Platform: { OS: "ios" },
    StyleSheet: { create: (v) => v, hairlineWidth: 1, absoluteFill: {} },
    useWindowDimensions: () => ({ width: 393, height: 852, fontScale: 1 }),
    Keyboard: { dismiss: () => {} },
  },
  "react-native-worklets": { scheduleOnRN: (fn) => fn() },
  "react-native-reanimated": {
    __esModule: true,
    default: { View: "AnimatedView", createAnimatedComponent: (x) => x },
    Easing: { bezier: () => () => {} },
    ReduceMotion: { Never: "never" },
    useSharedValue: (init) =>
      React.useRef({
        current: init,
        get() {
          return this.current;
        },
        set(v) {
          this.current = v;
        },
      }).current,
    useAnimatedStyle: (read) => new Proxy({}, { get: (_, k) => read()[k] }),
    useAnimatedProps: (read) => new Proxy({}, { get: (_, k) => read()[k] }),
    cancelAnimation: () => {},
    withTiming: (v, config, done) => {
      if (!v && holdExit) finishExit = done;
      else done(true);
      return v;
    },
  },
  "@react-navigation/native": {
    useNavigation: () => nav,
    useIsFocused: () => true,
  },
  "react-native-safe-area-context": {
    useSafeAreaInsets: () => ({ top: 59, bottom: 30 }),
  },
  "expo-blur": { BlurView: "BlurView" },
  "expo-linear-gradient": { LinearGradient: "Gradient" },
  "react-native-svg": { __esModule: true, default: "svg", Circle: "circle" },
  "@react-native-community/slider": "Slider",
  "lucide-react-native": new Proxy({}, { get: (o, k) => k }),
  "expo-image-picker": {},
  "expo-print": { printAsync: async () => {} },
  "@react-native-community/datetimepicker": "DatePicker",
  "expo-file-system": {},
};
new Function("module", "require", code)(out, (x) => {
  if (!mocks[x]) throw Error(x);
  return mocks[x];
});
const o = out.exports;
let tree,
  db = o.initial(),
  action;
function Wrapper({ name, params }) {
  const [state, set] = React.useState(db);
  return React.createElement(
    o.Store.Provider,
    {
      value: {
        db: state,
        commit: (fn) => {
          db = fn(db);
          set(db);
          return db;
        },
      },
    },
    React.createElement(o[name], { route: { params }, navigation: nav }),
  );
}
function screen(name, params = {}) {
  act(() => {
    if (tree) tree.unmount();
    tree = create(React.createElement(Wrapper, { name, params }));
  });
  check();
}
function txt(n) {
  return typeof n === "string" ? n : n.children.map(txt).join("");
}
function check() {
  tree.root
    .findAll((e) => typeof e.type === "string" && e.type !== "Text")
    .forEach((e) => {
      assert(
        !e.children.some((x) => typeof x === "string" && x.trim()),
        "Text outside Text: " + txt(e).slice(0, 80),
      );
    });
}
function tap(t) {
  const buttons = tree.root.findAllByType("Pressable");
  const b =
    buttons.findLast((e) => e.props.accessibilityLabel === t || txt(e) === t) ??
    buttons.findLast((e) => txt(e).includes(t));
  assert(
    b && !b.props.disabled,
    t +
      ": " +
      tree.root.findAllByType("Pressable").map(txt).join("|").slice(-340),
  );
  act(() => {
    b.props.onPress();
  });
  check();
}
function type(t, v) {
  let e = tree.root
    .findAllByType("TextInput")
    .find((x) => x.props.accessibilityLabel === t);
  assert(e, t);
  act(() => e.props.onChangeText(v));
}
for (let os of ["ios", "android"])
  test(
    os +
      " • договор, профиль, операция и оформление из каталога и калькулятора",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      screen("Deals");
      tap("Просрочка");
      tap("Амир Алиев");
      assert.deepEqual(action, ["Deal", { id: 124 }]);
      screen(...action);
      for (let t of ["График", "История", "Товар", "Обзор"]) tap(t);
      tap("Записать платёж");
      screen(...action);
      type("Сумма в рублях", "2000");
      tap("Проверить запись");
      tap("Записать платёж");
      assert.equal(o.summary(db.deals[0]).rest, 13000);
      assert.deepEqual(db.deals.slice(1), o.initial().deals.slice(1));
      screen("Deal", { id: 124 });
      tap("Записать разговор");
      screen(...action);
      tap("Только заметка");
      type("Итог разговора", "Проверка");
      tap("Сохранить");
      screen(...action);
      tap("Профиль · Амир Алиев");
      screen(...action);
      tap("Наши");
      tap("Разговоры");
      tap("Как считается балл");
      tap("Закрыть");
      screen("Catalog");
      tap("Услуги");
      tap("Монтаж отопления");
      screen(...action);
      tap("С тёплым полом");
      type("Количество", "80");
      tap("Рассчитать рассрочку");
      screen(...action);
      tap("Амир Алиев");
      screen(...action);
      tap("Выбрать клиента");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(action[1].params.id, 125);
      assert.equal(db.deals[0].parts[0], 22080);
      screen("Calculator");
      tap("Выбрать товар");
      tap("iPhone 16");
      tap("Оформить рассрочку");
      screen(...action);
      tap("Амир Алиев");
      screen(...action);
      tap("Выбрать клиента");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(db.deals[0].parts[0], 9200);
      screen("Editor");
      screen("Editor", { id: 1 });
      screen("More");
      screen("Reports");
      for (let i of [0, 1, 2, 3, 5, 6, 7]) screen("Section", { i });
      act(() => tree.unmount());
      tree = null;
    },
  );

for (const os of ["ios", "android"])
  test(
    os +
      " • сортировка по созданию учитывает дату договора и порядок внутри дня",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      const select = (label) => {
        tap("Сортировка");
        tap(label);
        assert.equal(tree.root.findAllByType("Modal").length, 0);
      };
      const visible = (...names) =>
        tree.root
          .findAllByType("Text")
          .map(txt)
          .filter((s) => names.includes(s));
      const clients = ["Амир Алиев", "Ирина Белова", "Александр"];
      screen("Deals");
      assert.deepEqual(visible(...clients), clients);
      select("Сначала новые");
      assert.deepEqual(visible(...clients), [
        "Александр",
        "Амир Алиев",
        "Ирина Белова",
      ]);
      assert.equal(visible("Создана 29 августа 2026").length, 1);
      tap("Сортировка");
      const current = tree.root
        .findAllByType("Pressable")
        .find((row) => txt(row) === "Сначала новые");
      assert.equal(current.props.accessibilityState.selected, true);
      act(() => tree.root.findByType("Modal").props.onRequestClose());
      tap("Просрочка");
      assert.deepEqual(visible(...clients), ["Амир Алиев", "Ирина Белова"]);
      select("Сначала старые");
      assert.deepEqual(visible(...clients), ["Ирина Белова", "Амир Алиев"]);
      tap("Архив");
      const archived = ["Apple Watch SE", "AirPods Pro"];
      assert.deepEqual(visible(...archived), archived);
      tap("Открытые");
      tap("Поиск");
      type("Клиент, товар или № договора", "Адам Диев");
      const sameDay = ["MacBook Air", "Холодильник LG"];
      assert.deepEqual(visible(...sameDay, ...clients), sameDay);
      select("Сначала новые");
      assert.deepEqual(visible(...sameDay, ...clients), [...sameDay].reverse());
      tap("Холодильник LG");
      assert.deepEqual(action, ["Deal", { id: 122 }]);
      type("Клиент, товар или № договора", "№ 9999");
      assert.equal(visible("Здесь пока нет рассрочек").length, 1);
      tap("Поиск");
      select("По имени");
      assert.deepEqual(visible("Зарина Озова", "Амир Алиев", "Ирина Белова"), [
        "Амир Алиев",
        "Зарина Озова",
        "Ирина Белова",
      ]);
      select("Сначала крупные суммы");
      assert.deepEqual(visible("Амир Алиев", "Зарина Озова", "Ирина Белова"), [
        "Ирина Белова",
        "Амир Алиев",
        "Зарина Озова",
      ]);
      select("По дате взноса");
      assert.deepEqual(visible(...clients), [
        "Ирина Белова",
        "Амир Алиев",
        "Александр",
      ]);
      select("По умолчанию");
      assert.deepEqual(visible(...clients), clients);
      assert.equal(visible("Создана 29 августа 2026").length, 0);
      assert.deepEqual(db, o.initial());
      act(() => tree.unmount());
      tree = null;
    },
  );

function font(node) {
  return Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean))
    .fontSize;
}
function textSize(label) {
  const t = tree.root.findAllByType("Text").find((n) => txt(n) === label);
  assert(t, label);
  return font(t);
}
test("Калькулятор • размер текста, подписи и поля", () => {
  screen("Calculator");
  assert.equal(textSize("Первый взнос"), 17);
  assert.equal(textSize("Платёж в месяц"), 15);
  assert.equal(textSize("Свои условия"), 16);
  assert.equal(textSize("Выбрать товар"), 17);
  tap("Свои условия");
  assert.equal(textSize("Срок в месяцах"), 15);
  assert.equal(font(tree.root.findAllByType("TextInput")[0]), 17);
  act(() => tree.unmount());
  tree = null;
});

test("Условия • фон закреплён, опускается только форма, содержимое сохраняется до закрытия", () => {
  screen("Calculator");
  tap("Свои условия");
  const modal = tree.root.findByType("Modal");
  assert.equal(modal.props.animationType, "none");
  const layer = (id) => tree.root.findByProps({ testID: id });
  const bg = layer("sheet-background");
  const panel = layer("sheet-panel");
  assert(!bg.findAllByType("KeyboardAvoidingView").length);
  assert.equal(bg.props.style.transform, undefined);
  assert.equal(layer("sheet-dim").props.style.at(-1).opacity, 1);
  assert.equal(panel.props.style[0].transform[0].translateY, 0);
  type("Срок в месяцах", "3");
  type("Наценка", "8");
  holdExit = true;
  tap("Применить");
  assert(txt(tree.root).includes("Срок в месяцах"));
  assert.equal(layer("sheet-dim").props.style.at(-1).opacity, 0);
  assert(layer("sheet-panel").props.style[0].transform[0].translateY > 0);
  act(() => finishExit(true));
  holdExit = false;
  assert.equal(tree.root.findAllByType("Modal").length, 0);
  assert(txt(tree.root).includes("17 280"));
  tap("Свои условия");
  act(() => tree.root.findByType("Modal").props.onRequestClose());
  assert.equal(tree.root.findAllByType("Modal").length, 0);
  act(() => tree.unmount());
  tree = null;
});

test("Компактный экран • крупный текст, уменьшение движения и прозрачности", () => {
  const native = mocks["react-native"],
    original = native.useWindowDimensions;
  try {
    native.useWindowDimensions = () => ({
      width: 320,
      height: 568,
      fontScale: 1.55,
    });
    act(() => {
      tree = create(
        React.createElement(
          o.Effects.Provider,
          { value: { reduceMotion: true, reduceTransparency: true } },
          React.createElement(Wrapper, { name: "Calculator", params: {} }),
        ),
      );
    });
    const view = tree.root
      .findAllByType("View")
      .find(
        (e) =>
          txt(e).startsWith("КалькуляторСтандарт") &&
          Array.isArray(e.props.style) &&
          e.props.style.some((s) => s?.flexDirection === "column"),
      );
    assert(view);
    tap("Свои условия");
    const layer = tree.root.findByProps({ testID: "sheet-panel" });
    assert.equal(layer.props.style[0].transform[0].translateY, 0);
    assert.equal(layer.props.style[0].opacity, 1);
    assert.equal(
      tree.root
        .findByProps({ testID: "sheet-background" })
        .findAllByType("BlurView").length,
      0,
    );
    type("Срок в месяцах", "0");
    tap("Применить");
    assert(txt(tree.root).includes("Введите срок"));
    tap("Закрыть окно");
    assert.equal(tree.root.findAllByType("Modal").length, 0);
    tap("Свои условия");
    assert.equal(
      tree.root.findByProps({ accessibilityLabel: "Срок в месяцах" }).props
        .value,
      "6",
    );
    tap("Закрыть");
  } finally {
    act(() => tree.unmount());
    tree = null;
    native.useWindowDimensions = original;
  }
});

test("iOS • размытие не наследует прозрачность затемнения", () => {
  mocks["react-native"].Platform.OS = "ios";
  screen("Calculator");
  tap("Свои условия");
  const bg = tree.root.findByProps({ testID: "sheet-background" });
  assert.equal(bg.props.style.opacity, undefined);
  const blur = bg.findByType("BlurView");
  assert(blur.props.animatedProps);
  assert.equal(blur.props.animatedProps.intensity, 22);
  tap("Закрыть");
  act(() => tree.unmount());
  tree = null;
});

for (const os of ["ios", "android"])
  test(
    os + " • новый клиент, проверка телефона, график и продажа из рассрочек",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      screen("Deals");
      tap("Клиенты");
      screen(...action);
      tap("Новый клиент");
      screen(...action);
      type("Имя и фамилия", "Лейла Тест");
      type("Телефон", "8 000 000 00 01");
      assert(txt(tree.root).includes("Этот номер уже есть"));
      type("Телефон", "8 000 000 00 07");
      tap("Сохранить");
      screen(...action);
      tap("Выбрать клиента");
      screen(...action);
      tap("iPhone 16");
      screen(...action);
      tap("256 ГБ");
      tap("Выбрать условия");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      tap("Изменить график");
      type("Сумма 1", "11000");
      tap("Записать рассрочку");
      assert.equal(db.deals.length, 20);
      type("Сумма 2", "11080");
      tap("Записать рассрочку");
      assert.equal(db.deals[0].client, "Лейла Тест");
      assert.equal(db.deals[0].parts[0], 11000);
      assert.equal(o.summary(db.deals[0]).rest, 66240);
      screen("Deals");
      tap("Новая рассрочка");
      screen(...action);
      tap("Амир Алиев");
      screen(...action);
      tap("Выбрать клиента");
      screen(...action);
      tap("Добавить в каталог");
      screen(...action);
      tap("Услуга");
      tap("За точку");
      act(() => tree.unmount());
      tree = null;
    },
  );
test("Запись поступления • превышение, заметка, подтверждение, исправление и возврат", () => {
  db = o.initial();
  screen("Deal", { id: 124 });
  tap("Записать платёж");
  screen(...action);
  type("Сумма в рублях", "17000");
  assert(txt(tree.root).includes("Сумма больше остатка"));
  type("Сумма в рублях", "7000");
  tap("Перевод");
  tap("Заметка");
  type("Заметка", "Тест");
  tap("Готово");
  tap("Проверить запись");
  tap("Отмена");
  assert.equal(o.summary(db.deals[0]).rest, 15000);
  tap("Проверить запись");
  tap("Записать платёж");
  const e = db.deals[0].events[0];
  assert.equal(e.memo, "Тест");
  assert.equal(e.method, "Перевод");
  screen("Payment", { id: 124, edit: e.key });
  type("Сумма в рублях", "4000");
  type("Причина исправления", "Ошибка");
  tap("Проверить запись");
  tap("Сохранить исправление");
  assert.equal(o.summary(db.deals[0]).rest, 11000);
  screen("Deal", { id: 124 });
  tap("Возврат товара");
  type("Причина полного возврата", "Тест");
  tap("Подтвердить возврат");
  assert.equal(db.deals[0].returned.paid, 34000);
  assert.equal(o.summary(db.deals[0]).rest, 0);
  act(() => tree.unmount());
  tree = null;
});

for (const os of ["ios", "android"])
  test(os + " • выбор даты, недельный график и подготовка печати", () => {
    mocks["react-native"].Platform.OS = os;
    db = o.initial();
    screen("Checkout", { clientId: 1, item: 2, variant: 1, qty: 1 });
    tap("По неделям");
    tap("Дата первого платежа");
    const picker = tree.root.findByType("DatePicker");
    act(() => picker.props.onValueChange({}, new Date(2027, 0, 15, 12)));
    if (os === "ios") tap("Готово");
    tap("Проверить график");
    assert.equal(action[1].rows[0].date, "2027-01-15");
    assert.equal(action[1].rows[1].date, "2027-01-22");
    screen("Deal", { id: 124 });
    tap("График");
    assert.deepEqual(action, ["Schedule", { id: 124 }]);
    let html;
    mocks["expo-print"].printAsync = async (opts) => {
      html = opts.html;
    };
    db.deals[0].name = "Товар <A&B>";
    screen(...action);
    tap("Печать");
    assert(html.includes("Товар &lt;A&amp;B&gt;"));
    assert(html.includes(o.money(15000)));
    assert.equal((html.match(/<tbody>/g) || []).length, 1);
    act(() => tree.unmount());
    tree = null;
  });
for (const os of ["ios", "android"])
  test(
    os + " • рабочий день, отчёты, календарь, обещание, возврат из оплаты",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.workdayDemo();
      screen("Reports");
      assert(txt(tree.root).includes(o.money(77000)));
      tap("Сегодня по графику");
      assert.equal(action[0], "Calendar");
      tap("Все записи");
      screen(...action);
      assert(txt(tree.root).includes("Поступления"));
      tap("Марьям Султанова");
      assert.equal(action[0], "Deal");
      screen("Reports");
      tap("Сегодня");
      assert(txt(tree.root).includes(o.money(11700)));
      tap("Продажи");
      screen(...action);
      assert(txt(tree.root).includes(o.money(18900)));
      screen("Reports");
      tap("Долг клиентов");
      screen(...action);
      assert(txt(tree.root).includes(o.money(353700)));
      screen("Reports");
      tap("Из них просрочено");
      screen(...action);
      tap("1–7 дн.");
      assert(!txt(tree.root).includes("Ирина Белова"));
      screen("Reports");
      tap("Календарь");
      screen(...action);
      assert(txt(tree.root).includes(o.money(12500)));
      tap("Получено");
      assert(txt(tree.root).includes(o.money(11700)));
      tap("По графику");
      tap("17 декабря 2026");
      assert(txt(tree.root).includes("На этот день взносов нет"));
      tap("Следующий месяц");
      tap("Сегодня");
      tap("Задачи");
      screen(...action);
      let deadline = tree.root
        .findAllByType("Text")
        .find((e) => txt(e) === "Вчера");
      while (deadline.type !== "View") deadline = deadline.parent;
      assert.equal(deadline.props.style.flexShrink, 0);
      assert(txt(deadline).includes(o.money(3000)));
      tap("Амир Алиев");
      screen(...action);
      tap("Записать разговор");
      screen(...action);
      tap("Обещал заплатить");
      type("Обещанная сумма", "5000");
      type("Итог разговора", "Завтра");
      tap("Сохранить");
      assert.equal(o.tasks(db).count, 3);
      screen("Tasks");
      tap("Позже");
      tap("Амир Алиев");
      screen(...action);
      tap("Записать платёж");
      screen(...action);
      type("Сумма в рублях", "2000");
      tap("Проверить запись");
      tap("Записать платёж");
      assert.equal(action[0], "TaskDetail");
      screen(...action);
      assert(txt(tree.root).includes(o.money(3000)));
      assert(txt(tree.root).includes(o.money(13000)));
      tap("Завершить задачу");
      screen("Tasks");
      tap("Готово");
      assert(txt(tree.root).includes("Амир Алиев"));
      screen("More");
      tap("Поступления");
      screen(...action);
      assert(txt(tree.root).includes(o.money(79000)));
      act(() => tree.unmount());
      tree = null;
    },
  );
