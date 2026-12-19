// Render the app components with native host views and navigation replaced by test doubles.
const { test } = require("node:test");
const React = require("react"),
  { act, create } = require("react-test-renderer"),
  assert = require("node:assert/strict");
global.IS_REACT_ACT_ENVIRONMENT = true;
const opts = {
  stdin: {
    contents:
      'export * from "./src/Notifications";export * from "./src/Timeline";export * from "./src/Drafts";export * from "./src/safetySamples";export * from "./src/Safety";export * from "./src/Archive";export * from "./src/archiveSamples";export * from "./test/legacy.mjs";export * from "./src/StaffWorkspace"; export * from "./src/employeeSamples"; export * from "./src/Welcome"; export * from "./src/Team";export * from "./src/Lifecycle";export * from "./src/Settings";export * from "./src/shops.mjs";export * from "./src/WorkdayScreens";export * from "./src/workday.mjs";export * from "./src/Clients";export * from "./src/Checkout";export * from "./src/Payments";export * from "./src/Deals"; export * from "./src/Catalog";export * from "./src/CatalogGrid";export * from "./src/Calculator"; export * from "./src/Profile"; export * from "./src/More";export * from "./src/store.mjs";export * from "./src/ui";',
    resolveDir: require("path").resolve(__dirname, ".."),
  },
  bundle: true,
  write: false,
  format: "cjs",
  platform: "node",
  packages: "external",
  loader: { ".js": "jsx", ".jpg": "dataurl", ".png": "dataurl" },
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
let holdPage = false,
  pageCommands = [];
const pagerEvent = (x, width = 393) => ({
  nativeEvent: { contentOffset: { x, y: 0 }, layoutMeasurement: { width } },
});
const MockPager = React.forwardRef(function MockPager(props, ref) {
  React.useImperativeHandle(ref, () => ({
    scrollTo: (cmd) => {
      pageCommands.push(cmd);
      if (!holdPage)
        props.onMomentumScrollEnd(
          pagerEvent(cmd.x, props.children[0].props.style.width),
        );
    },
  }));
  return React.createElement("Pager", props);
});
const mocks = {
  react: React,
  "react-native": {
    ...Object.fromEntries(
      "Text TextInput Switch View Pressable ScrollView Image KeyboardAvoidingView StatusBar"
        .split(" ")
        .map((x) => [x, x]),
    ),
    FlatList: ({
      data,
      renderItem,
      keyExtractor,
      ListHeaderComponent,
      ListEmptyComponent,
      ListFooterComponent,
    }) =>
      React.createElement(
        "FlatList",
        null,
        ListHeaderComponent,
        data.length
          ? data.map((item, index) =>
              React.createElement(
                React.Fragment,
                { key: keyExtractor(item) },
                renderItem({ item, index }),
              ),
            )
          : ListEmptyComponent,
        ListFooterComponent,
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
    useColorScheme: () => "light",
    StyleSheet: { create: (v) => v, hairlineWidth: 1, absoluteFill: {} },
    useWindowDimensions: () => ({ width: 393, height: 852, fontScale: 1 }),
    Keyboard: { dismiss: () => {} },
  },
  "react-native-worklets": { scheduleOnRN: (fn) => fn() },
  "react-native-reanimated": {
    __esModule: true,
    useAnimatedScrollHandler: (handler) => handler,
    default: {
      ScrollView: MockPager,
      View: "AnimatedView",
      createAnimatedComponent: (x) => x,
    },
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
      else done?.(true);
      return v;
    },
  },
  "@react-navigation/native": {
    usePreventRemove: () => {},
    useNavigation: () => nav,
    useIsFocused: () => true,
  },
  "react-native-safe-area-context": {
    useSafeAreaInsets: () => ({ top: 59, bottom: 30, left: 0, right: 0 }),
  },
  "expo-glass-effect": {
    GlassView: "GlassView",
    isLiquidGlassAvailable: () => true,
    isGlassEffectAPIAvailable: () => true,
  },
  "expo-blur": { BlurView: "BlurView" },
  "expo-linear-gradient": { LinearGradient: "Gradient" },
  "react-native-svg": { __esModule: true, default: "svg", Circle: "circle" },
  "@react-native-community/slider": "Slider",
  "lucide-react-native": new Proxy({}, { get: (o, k) => k }),
  "expo-image-picker": {},
  "expo-audio": {},
  "@react-native-community/datetimepicker": "DatePicker",
  "expo-file-system": {},
  "expo-crypto": {
    CryptoDigestAlgorithm: { SHA256: "sha256" },
    digestStringAsync: async (alg, v) =>
      require("node:crypto").createHash(alg).update(v).digest("hex"),
  },
};
new Function("module", "require", code)(out, (x) => {
  if (!mocks[x]) throw Error(x);
  return mocks[x];
});
const o = out.exports;
let accountTest,
  tree,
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
        ...accountTest,
      },
    },
    React.createElement(o[name], { route: { params }, navigation: nav }),
  );
}
function screen(name, params = {}, options) {
  act(() => {
    if (tree) tree.unmount();
    tree = create(React.createElement(Wrapper, { name, params }), options);
  });
  check();
}
function isHiddenPage(node) {
  for (let a = node; a; a = a.parent)
    if (
      a.props.accessibilityElementsHidden &&
      a.props.testID?.startsWith("card-page-")
    )
      return true;
  return false;
}
function txt(n) {
  if (
    typeof n !== "string" &&
    n.props.accessibilityElementsHidden &&
    n.props.testID?.startsWith("card-page-")
  )
    return "";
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
  const buttons = tree.root
    .findAllByType("Pressable")
    .filter((e) => !isHiddenPage(e));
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
function catalogFilter(name) {
  tap("Фильтры");
  tap(name);
}
function showOverdue() {
  tap("Сортировка");
  tap("Только с просрочкой");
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
      showOverdue();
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
      assert.equal(action[0], "ClientCard");
      tap("Разговоры");
      assert(txt(tree.root).includes("Проверка"));
      assert(!txt(tree.root).includes("Как считается балл"));
      screen("Catalog");
      catalogFilter("Категория");
      tap("Услуги");
      tap("Монтаж отопления");
      screen(...action);
      tap("С тёплым полом");
      type("Количество", "80");
      tap("Выбрать покупателя");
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
      tap("Оформить по расчёту");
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
      showOverdue();
      assert.deepEqual(visible(...clients), ["Амир Алиев", "Ирина Белова"]);
      select("Сначала старые");
      assert.deepEqual(visible(...clients), ["Ирина Белова", "Амир Алиев"]);
      screen("More");
      tap("Архив рассрочек");
      screen(...action);
      select("Сначала старые");
      const archived = ["Apple Watch SE", "AirPods Pro"];
      assert.deepEqual(visible(...archived), archived);
      screen("Deals");
      select("Сначала старые");
      type("Клиент, телефон или товар", "Адам Диев");
      const sameDay = ["MacBook Air", "Холодильник LG"];
      assert.deepEqual(visible(...sameDay, ...clients), sameDay);
      select("Сначала новые");
      assert.deepEqual(visible(...sameDay, ...clients), [...sameDay].reverse());
      tap("Холодильник LG");
      assert.deepEqual(action, ["Deal", { id: 122 }]);
      type("Клиент, телефон или товар", "№ 9999");
      assert.equal(visible("Ничего не найдено").length, 1);
      type("Клиент, телефон или товар", "");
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
      select("По дате платежа");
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
for (const os of ["ios", "android"]) {
  test(
    os +
      " • касса в шапке отчёта, каталог первым в «Ещё», график в калькуляторе",
    (t) => {
      auditScreen(t, os);
      const shortcuts = () =>
        tree.root
          .findAllByType("Pressable")
          .map((button) => button.props.accessibilityLabel)
          .filter((label) => label === "Календарь" || label === "Задачи");
      screen("Calculator");
      assert.deepEqual(shortcuts(), []);
      assert.doesNotMatch(
        txt(tree.root),
        /График платежей|Свои условия|Начать заново|Новая рассрочка/,
      );
      assert(txt(tree.root).endsWith("Выбрать товар или услугу"));
      tap("6 платежей");
      const schedule = txt(tree.root.findByType("Modal"));
      assert.match(schedule, /График платежей/);
      for (let i = 1; i <= 6; i++)
        assert(
          schedule.includes(
            o.date(o.dayAfterMonths(o.day, i), true) + o.money(9200),
          ),
        );
      tap("Закрыть");
      screen("Reports");
      assert.deepEqual(shortcuts(), []);
      assert.match(txt(tree.root), /ОтчётыКассаСегодня7 днейЗа месяц/);
      assert.doesNotMatch(txt(tree.root), /Сверить кассу/);
      tap("Касса");
      assert.deepEqual(action, ["StoreCash"]);
      screen(...action);
      assert(
        txt(tree.root).startsWith(
          "ОтчётыЖурнал дняКасса" + o.date(o.day, true),
        ),
      );
      const back = t.mock.method(nav, "goBack");
      tap("Отчёты");
      assert.equal(back.mock.callCount(), 1);
      screen("More");
      assert.deepEqual(shortcuts(), []);
      assert.equal(tree.root.findAllByType("TextInput").length, 0);
      assert.match(
        txt(tree.root),
        /ЕщёКаталог.*КлиентыЖурнал операцийПоступленияМой магазин.*Цена рассрочки/,
      );
      assert(!txt(tree.root).includes(o.shopInfo(db).phone));
      for (const [label, route, params] of [
        ["Каталог", "Catalog"],
        ["Клиенты", "Clients", { more: true }],
        ["Журнал операций", "Journal"],
        ["Поступления", "Ledger", { more: true }],
        ["Мой магазин", "Shop"],
        ["Цена рассрочки", "Pricing"],
      ]) {
        tap(label);
        assert.equal(action[0], route);
        assert.deepEqual(action[1], params);
      }
    },
  );
}

for (const os of ["ios", "android"]) {
  test(os + " • калькулятор • акцент на выборе товара и оформлении", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    const background = (label) => {
      const button = tree.root
        .findAllByType("Pressable")
        .find((node) => txt(node) === label);
      return Object.assign(
        {},
        ...button.props.style({ pressed: false }).flat(Infinity),
      ).backgroundColor;
    };
    assert.equal(background("Выбрать товар или услугу"), o.rust);
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    assert.equal(background("Оформить по расчёту"), o.rust);
  });

  test(
    os +
      " • калькулятор • полоса прокрутки не перекрывает цены при выборе товара",
    (t) => {
      auditScreen(t, os);
      screen("Calculator");
      const checkPicker = () => {
        const sheet = tree.root.findByType("Modal");
        const scroll = sheet.findByType("ScrollView");
        assert.equal(scroll.props.showsVerticalScrollIndicator, false);
        assert.notEqual(scroll.props.scrollEnabled, false);
        assert.equal(scroll.props.keyboardShouldPersistTaps, "handled");
      };
      tap("Выбрать товар или услугу");
      checkPicker();
      type("Название или вариант", "iPhone");
      tap("iPhone 16");
      tap("Сменить товар");
      checkPicker();
      tap("Закрыть");
      tap("Добавить");
      checkPicker();
      act(() => tree.root.findByType("Modal").props.onRequestClose());
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      assert.match(txt(tree.root), /iPhone 16/);
    },
  );

  test(os + " • калькулятор • строки выбора отделены от полей ввода", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    for (const [label, value] of [
      ["Условия", "Стандарт"],
      ["Способ расчёта", "От остатка"],
    ]) {
      const button = () =>
        tree.root
          .findAllByType("Pressable")
          .find((node) => node.props.accessibilityLabel === label);
      const style = Object.assign(
        {},
        ...button().props.style({ pressed: false }).flat(Infinity),
      );
      assert.equal(style.flexDirection, "row");
      assert.equal(style.alignSelf, "stretch");
      assert(style.minHeight >= 48);
      assert.notEqual(style.backgroundColor, o.soft);
      assert.equal(button().props.accessibilityValue.text, value);
      const selection = button()
        .findAllByType("Text")
        .find((node) => txt(node) === value);
      assert.equal(
        Object.assign({}, ...selection.props.style.flat(Infinity)).color,
        o.rust,
      );
      assert.equal(button().findByType("ChevronDown").props.color, o.rust);
      tap(label);
      assert(button().props.accessibilityState.expanded);
      act(() => tree.root.findByType("Modal").props.onRequestClose());
      assert.equal(button().props.accessibilityState.expanded, false);
      assert.equal(button().props.accessibilityValue.text, value);
    }
  });

  test(os + " • калькулятор • разряды и единицы не меняют ввод и расчёт", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    const fields = () => tree.root.findAllByType("TextInput").map((n) => n.props);
    assert.deepEqual(
      fields().map((f) => f.value),
      ["60 000", "12 000", "6", "15"],
    );
    assert.match(
      txt(tree.root),
      /Стоимость₽Первый платёж₽ПлатежейНаценка за срок%/,
    );
    act(() => fields()[0].onFocus());
    assert.equal(fields()[0].value, "60000");
    type("Стоимость, ₽", "80000");
    assert.equal(fields()[0].value, "80000");
    tap("Готово");
    assert.deepEqual(
      fields()
        .slice(0, 2)
        .map((f) => f.value),
      ["80 000", "16 000"],
    );
    assert(txt(tree.root).includes(o.money(89600)));
    type("Стоимость, ₽", "8 00");
    assert.equal(fields()[0].value, "8 00");
    assert.match(txt(tree.root), /Проверьте цену товара/);
  });

  test(
    os +
      " • калькулятор • списки условий, расчёт под полями и переход к индивидуальным",
    (t) => {
      auditScreen(t, os);
      const before = JSON.stringify(db);
      screen("Calculator");
      assert.match(
        txt(tree.root),
        /Стоимость₽.*Наценка за срок%.*Платёж в месяц.*Итого к оплате.*Выбрать товар или услугу/,
      );
      assert.doesNotMatch(txt(tree.root), /Короткая|На год/);
      const menu = () => tree.root.findByType("Modal");
      tap("Способ расчёта");
      assert.match(txt(menu()), /От остатка/);
      assert.doesNotMatch(txt(menu()), /Своя цена|От цены/);
      act(() => menu().props.onRequestClose());
      tap("Условия");
      assert.match(txt(menu()), /Стандарт.*Короткая.*На год.*Индивидуальные/);
      tap("Индивидуальные");
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      const current = () =>
        tree.root
          .findAllByType("Pressable")
          .find((button) => button.props.accessibilityLabel === "Условия");
      assert.equal(current().props.accessibilityValue.text, "Индивидуальные");
      assert.match(txt(current()), /Вручную/);
      assert(txt(tree.root).includes(o.money(67200)));
      type("Первый платёж, ₽", "10000");
      type("Платежей", "5");
      type("Наценка за срок, %", "2,5");
      tap("Условия");
      tap("Закрыть список");
      assert(txt(tree.root).includes(o.money(61250)));
      tap("Условия");
      tap("Короткая");
      assert(txt(tree.root).includes(o.money(21600)));
      assert.equal(JSON.stringify(db), before);
    },
  );

  test(
    os +
      " • калькулятор • сброс без доступных шаблонов сохраняет разрешённый способ",
    (t) => {
      auditScreen(t, os);
      db.pricing = ["base", "fixed"];
      screen("Calculator");
      assert.match(txt(tree.root), /Вручную.*От цены/);
      type("Наценка за срок, %", "5");
      tap("Условия");
      assert.doesNotMatch(
        txt(tree.root.findByType("Modal")),
        /Стандарт|Короткая|На год/,
      );
      tap("Начать заново");
      tap("Применить шаблон");
      assert.match(txt(tree.root), /Вручную.*От цены/);
      assert(txt(tree.root).includes(o.money(60000)));
    },
  );

  test(os + " • калькулятор • способ расчёта сохраняет ручной ввод", (t) => {
    auditScreen(t, os);
    db.pricing = ["base", "balance", "fixed"];
    screen("Calculator");
    const method = (value) => {
      tap("Способ расчёта");
      tap(value);
    };
    method("Своя цена");
    type("Итоговая цена с первым платежом", "64123");
    method("От цены");
    assert(txt(tree.root).includes(o.money(69000)));
    method("Своя цена");
    assert(txt(tree.root).includes(o.money(64123)));
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    assert(txt(tree.root).endsWith("Оформить по расчёту"));
    tap("Оформить по расчёту");
    assert.equal(action[1].product.fixed, 64123);
  });
}

test("Калькулятор • размер текста, подписи и поля", () => {
  screen("Calculator");
  assert.equal(textSize("Первый платёж"), 16);
  assert.equal(textSize("Платёж в месяц"), 15);
  assert.equal(textSize("Стандарт"), 16);
  assert.equal(textSize("Выбрать товар или услугу"), 17);
  assert.equal(textSize("Платежей"), 16);
  assert.equal(font(tree.root.findAllByType("TextInput")[0]), 18);
  act(() => tree.unmount());
  tree = null;
});

test("График • фон закреплён, опускается только форма, содержимое сохраняется до закрытия", () => {
  screen("Calculator");
  type("Платежей", "3");
  type("Наценка за срок, %", "8");
  tap("3 платежа");
  const modal = tree.root.findByType("Modal");
  assert.equal(modal.props.animationType, "none");
  const layer = (id) => tree.root.findByProps({ testID: id });
  const bg = layer("sheet-background");
  const panel = layer("sheet-panel");
  assert(!bg.findAllByType("KeyboardAvoidingView").length);
  assert.equal(bg.props.style.transform, undefined);
  assert.equal(layer("sheet-dim").props.style.at(-1).opacity, 1);
  assert.equal(panel.props.style[0].transform[0].translateY, 0);
  assert(txt(modal).includes(o.money(17280)));
  holdExit = true;
  tap("Закрыть");
  assert(txt(tree.root).includes("График платежей"));
  assert.equal(layer("sheet-dim").props.style.at(-1).opacity, 0);
  assert(layer("sheet-panel").props.style[0].transform[0].translateY > 0);
  act(() => finishExit(true));
  holdExit = false;
  assert.equal(tree.root.findAllByType("Modal").length, 0);
  assert(txt(tree.root).includes("17 280"));
  tap("3 платежа");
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
    const choice = tree.root
      .findAllByType("Pressable")
      .find((button) => button.props.accessibilityLabel === "Условия");
    const style = Object.assign(
      {},
      ...choice.props.style({ pressed: false }).flat(Infinity),
    );
    assert.equal(textSize("Калькулятор"), 28);
    assert.equal(style.flexWrap, "wrap");
    assert.equal(style.height, undefined);
    tap("Условия");
    assert.match(txt(tree.root.findByType("Modal")), /Индивидуальные/);
    tap("Закрыть список");
    const view = tree.root
      .findAllByType("View")
      .find(
        (e) =>
          txt(e).startsWith("Платёж в месяц") &&
          Array.isArray(e.props.style) &&
          e.props.style.some((s) => s?.flexDirection === "column"),
      );
    assert(view);
    tap("6 платежей");
    const layer = tree.root.findByProps({ testID: "sheet-panel" });
    assert.equal(layer.props.style[0].transform[0].translateY, 0);
    assert.equal(layer.props.style[0].opacity, 1);
    assert.equal(
      tree.root
        .findByProps({ testID: "sheet-background" })
        .findAllByType("BlurView").length,
      0,
    );
    tap("Закрыть окно");
    assert.equal(tree.root.findAllByType("Modal").length, 0);
    type("Платежей", "0");
    assert.match(txt(tree.root), /от 1 до 120 платежей/);
    assert.doesNotMatch(txt(tree.root), /6 платежей/);
    type("Платежей", "6");
    tap("6 платежей");
    assert.match(txt(tree.root.findByType("Modal")), /График платежей/);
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
  tap("6 платежей");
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
    os + " • новый клиент, проверка телефона, график и продажа через «Ещё»",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      screen("More");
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
      tap("Новая рассрочка");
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
      tap("Отопление");
      tap("Расчёт стоимости");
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
  assert.doesNotMatch(
    txt(tree.root),
    /Журнал|История платежей|Возврат товара|Последний разговор/,
  );
  tap("Действия");
  tap("Завершить договор");
  screen(...action);
  type("Основание", "Тест");
  tap("Расчёты завершены");
  tap("Проверить");
  screen(...action);
  tap("Завершить договор");
  assert.equal(db.deals[0].returned.paid, 34000);
  assert.equal(o.summary(db.deals[0]).rest, 0);
  act(() => tree.unmount());
  tree = null;
});

for (const os of ["ios", "android"]) {
  test(os + " • хронология графика от первого до последнего платежа", (t) => {
    auditScreen(t, os);
    screen("Deal", { id: 124 });
    tap("График");
    const labels = tree.root
      .findAllByType("View")
      .filter((e) => !isHiddenPage(e) && e.props.accessible)
      .map((e) => e.props.accessibilityLabel)
      .filter((label) => /^Платёж \d+ из /.test(label));
    assert.equal(labels.length, 6);
    assert.match(labels[0], /^Платёж 1 из 6.*10 сентября 2026.*Закрыто/);
    assert.match(
      labels[3],
      /^Платёж 4 из 6.*10 декабря 2026.*Просрочено.*5 000/,
    );
    assert.match(labels[4], /^Платёж 5 из 6.*10 января 2027.*Следующий платёж/);
    assert.match(labels[5], /^Платёж 6 из 6.*10 февраля 2027.*Осталось 5 000/);
    assert.doesNotMatch(txt(tree.root), /печат/i);
    tap("Обзор");
    assert.match(txt(tree.root), /Записать платёж/);
  });
  test(
    os + " • хронология графика учитывает частичную оплату и возврат",
    (t) => {
      auditScreen(t, os);
      const deal = db.deals.find((d) => d.id === 124);
      deal.events.unshift({ key: "partial", value: 2000, date: o.day });
      screen("Deal", { id: 124, tab: 1 });
      assert.match(
        txt(tree.root),
        /10 декабря 2026.*Получено 2 000.*Просрочено 3 000/,
      );
      deal.returned = { paid: 32000, date: o.day };
      screen("Deal", { id: 124, tab: 1 });
      assert.match(txt(tree.root), /Исходный график.*10 февраля 2027/);
      assert.doesNotMatch(
        txt(tree.root),
        /Просрочено|Следующий платёж|Осталось|печат/i,
      );
    },
  );
}
for (const os of ["ios", "android"])
  test(os + " • выбор даты, недельный график без печати", () => {
    mocks["react-native"].Platform.OS = os;
    db = o.initial();
    screen("Checkout", { clientId: 1, item: 2, variant: 1, qty: 1 });
    tap("Гибкая настройка");
    tap("По неделям");
    tap("Дата первого платежа по графику");
    const picker = tree.root.findByType("DatePicker");
    act(() => picker.props.onValueChange({}, new Date(2027, 0, 15, 12)));
    if (os === "ios") tap("Готово");
    tap("Проверить график");
    assert.equal(action[1].rows[0].date, "2027-01-15");
    assert.equal(action[1].rows[1].date, "2027-01-22");
    screen("Deal", { id: 124 });
    tap("График");
    assert.match(txt(tree.root), /Первый платёж.*10 февраля 2027/);
    assert.doesNotMatch(txt(tree.root), /печат/i);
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
      assert(txt(tree.root).includes(o.money(54800)));
      tap("Сегодня по графику");
      assert.equal(action[0], "Calendar");
      tap("Все записи");
      screen(...action);
      assert(txt(tree.root).includes("Поступления"));
      tap("Марьям Султанова");
      assert.equal(action[0], "Deal");
      screen("Reports");
      tap("Сегодня");
      assert(txt(tree.root).includes(o.money(6300)));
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
      tap("Сегодня по графику");
      assert.deepEqual(action, ["Calendar", { back: "Отчёты" }]);
      screen(...action);
      assert(txt(tree.root).includes(o.money(12000)));
      tap("Получено");
      assert(txt(tree.root).includes(o.money(6300)));
      tap("По графику");
      tap("17 декабря 2026");
      assert(txt(tree.root).includes("На этот день платежей нет"));
      tap("Следующий месяц");
      tap("Сегодня");
      screen("Reports");
      tap("Из них просрочено");
      screen(...action);
      assert.match(txt(tree.root), /дн\. · \d+ плат/);
      tap("Открыть задачи");
      assert.equal(action[0], "Tasks");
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
      assert.equal(o.tasks(db).count, 4);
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
      assert(txt(tree.root).includes(o.money(56800)));
      act(() => tree.unmount());
      tree = null;
    },
  );

for (const os of ["ios", "android"]) {
  test(
    os + " • условия • шаблоны и гибкая настройка цены за весь заказ",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      db.items.find((x) => x.id === 4).unit = "м²";
      screen("Checkout", { clientId: 1, item: 4, variant: 0, qty: 2 });
      const fields = () => tree.root.findAllByType("TextInput");
      assert.equal(fields().length, 0);
      assert(!txt(tree.root).includes("По неделям"));
      assert(txt(tree.root).includes("2 м²"));
      tap("Короткая");
      tap("Проверить график");
      assert.deepEqual(
        action[1].rows.map((r) => r.value),
        [10800, 10800, 10800],
      );
      tap("Гибкая настройка");
      assert(!txt(tree.root).includes("25%"));
      type("Цена за всё", "27000");
      type("Первый платёж", "6000");
      type("Срок, платежей", "6");
      type("Наценка, %", "5");
      assert(txt(tree.root).includes(o.money(28050)));
      tap("Шаблоны");
      assert.equal(fields().length, 0);
      assert(txt(tree.root).includes(o.money(32400)));
      tap("Гибкая настройка");
      assert(txt(tree.root).includes(o.money(28050)));
      type("Цена за всё", "6000");
      assert(txt(tree.root).includes("Первый платёж должен быть меньше цены"));
      type("Цена за всё", "27000");
      tap("Вручную");
      tap("Проверить график");
      assert.equal(action[1].rows[0].value, 3675);
      screen(...action);
      assert(txt(tree.root).includes(o.money(27000)));
      assert(fields().some((e) => e.props.accessibilityLabel === "Сумма 1"));
      tap("Записать рассрочку");
      assert.equal(db.deals[0].total, 28050);
      assert.equal(db.items.find((i) => i.id === 4).variants[0][1], 15000);
      act(() => tree.unmount());
      tree = null;
    },
  );
  test(
    os + " • выход из оформления целиком или продолжение без потери условий",
    (t) => {
      mocks["react-native"].Platform.OS = os;
      db = o.initial();
      // Two units require a measurable service, not a flat installation fee.
      db.items.find((x) => x.id === 4).unit = "м²";
      const before = JSON.stringify(db);
      const routes = [
        { name: "More" },
        { name: "Catalog" },
        { name: "Item" },
        { name: "Clients", params: { pick: true } },
        { name: "ClientCard" },
        { name: "Checkout" },
      ];
      t.mock.method(nav, "getState", () => ({
        routes,
        index: routes.length - 1,
      }));
      t.mock.method(nav, "popToTop", () => {
        throw Error("Нельзя терять экран входа");
      });
      const back = t.mock.method(nav, "goBack", () => {});
      const exits = [];
      nav.pop = (count) => exits.push(count);
      t.after(() => {
        delete nav.pop;
        act(() => tree.unmount());
        tree = null;
      });
      const alert = t.mock.method(
        mocks["react-native"].Alert,
        "alert",
        () => {},
      );
      const confirm = () =>
        act(() =>
          alert.mock.calls
            .at(-1)
            .arguments[2].find((b) => b.style === "destructive")
            .onPress(),
        );
      screen("Checkout", { clientId: 1, item: 4, variant: 0, qty: 2 });
      tap("Отмена");
      assert.equal(alert.mock.callCount(), 1);
      assert.deepEqual(exits, []);
      tap("Гибкая настройка");
      type("Цена за всё", "29000");
      tap("Отмена");
      act(() =>
        alert.mock.calls
          .at(-1)
          .arguments[2].find((b) => b.style === "cancel")
          .onPress?.(),
      );
      assert.deepEqual(exits, []);
      assert(
        tree.root
          .findAllByType("TextInput")
          .some((e) => e.props.value === "29000"),
      );
      tap("Назад");
      assert.equal(back.mock.callCount(), 1);
      tap("Проверить график");
      routes.push({ name: "Review" });
      screen(...action);
      tap("Отмена");
      confirm();
      assert.deepEqual(exits, [4]);
      tap("Изменить покупателя");
      routes.push({ name: action[0], params: action[1] });
      screen(...action);
      tap("Отмена");
      confirm();
      assert.deepEqual(exits, [4, 5]);
      routes.splice(
        0,
        routes.length,
        { name: "List" },
        { name: "Clients" },
        { name: "ClientCard" },
        { name: "Catalog", params: { clientId: 1 } },
      );
      screen("Catalog", { clientId: 1 });
      tap("Отмена");
      confirm();
      assert.deepEqual(exits, [4, 5, 1]);
      routes.splice(
        0,
        routes.length,
        { name: "List" },
        { name: "Clients", params: { pick: true } },
        { name: "ClientCard", params: { pick: true, id: 1 } },
      );
      screen("ClientCard", routes.at(-1).params);
      tap("Отмена");
      confirm();
      assert.equal(exits.at(-1), 2);
      routes.push(
        { name: "Catalog", params: { clientId: 1 } },
        { name: "Item", params: { clientId: 1, id: 4 } },
      );
      screen("Item", routes.at(-1).params);
      tap("Отмена");
      confirm();
      assert.equal(exits.at(-1), 4);
      assert.equal(JSON.stringify(db), before);
    },
  );
}

test("Условия из калькулятора • свой срок, ползунок и проверка срока в неделях", () => {
  db = o.initial();
  screen("Checkout", {
    clientId: 1,
    item: 2,
    variant: 0,
    qty: 1,
    months: 5,
    pct: 2.5,
    custom: true,
    deposit: 10000,
  });
  assert.equal(tree.root.findAllByType("TextInput").length, 0);
  tap("Проверить график");
  assert.equal(action[1].rows.length, 5);
  assert.equal(action[1].rows[0].value, 10250);
  tap("Гибкая настройка");
  act(() => tree.root.findByType("Slider").props.onValueChange(20000));
  type("Цена за всё", "65000");
  type("Наценка, %", "1,5");
  tap("По неделям");
  type("Срок, платежей", "0");
  assert(txt(tree.root).includes("от 1 до 120 платежей"));
  type("Срок, платежей", "5");
  tap("Проверить график");
  assert.equal(action[1].rows[0].value, 9135);
  assert.equal(action[1].rows[1].date, "2026-12-30");
  screen(...action);
  tap("Записать рассрочку");
  assert.equal(db.deals[0].price, 65000);
  assert.equal(db.deals[0].total, 65675);
  assert.equal(db.deals[0].deposit, 20000);
  act(() => tree.unmount());
  tree = null;
});
for (const os of ["ios", "android"]) {
  test(os + " • обновление магазина • поиск, анкета и шаблоны", () => {
    mocks["react-native"].Platform.OS = os;
    db = o.workdayDemo();
    screen("Deals");
    type("Клиент, телефон или товар", "Амир");
    tap("iPhone 16");
    assert.deepEqual(action, ["Deal", { id: 124 }]);
    screen("More");
    tap("Клиенты");
    screen(...action);
    tap("Амир Алиев");
    screen(...action);
    tap("Изменить");
    screen(...action);
    tap("Данные");
    type("Адрес", "ул. Тестовая");
    tap("Поручитель");
    type("Имя поручителя", "Тест");
    type("Телефон поручителя", "+70000000899");
    tap("Контакты");
    tap("Сохранить");
    assert.equal(db.clients[0].address, "ул. Тестовая");
    screen("More");
    tap("Условия рассрочки");
    screen(...action);
    tap("Новый шаблон");
    screen(...action);
    type("Название", "Четыре");
    type("Срок в месяцах", "4");
    type("Первый платёж, %", "0");
    type("Наценка, %", "0");
    tap("Для новых продаж по умолчанию");
    tap("Сохранить");
    screen("Calculator");
    assert(txt(tree.root).includes(o.money(15000)));
    screen("Checkout", { clientId: 1, item: 2, variant: 0, qty: 1 });
    tap("Проверить график");
    assert.deepEqual(
      action[1].rows.map((x) => x.value),
      Array(4).fill(15000),
    );
    screen("More");
    tap("Мой магазин");
    screen(...action);
    type("Адрес", "ул. Мира");
    tap("Сохранить");
    assert.equal(db.shop.address, "ул. Мира");
    act(() => tree.unmount());
    tree = null;
  });
  test(
    os + " • обновление договора • график, журнал, перенос и завершение",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.workdayDemo();
      function go(label) {
        tap(label);
        screen(...action);
      }
      screen("Deal", { id: 124 });
      tap("Действия");
      go("Пересчитать график");
      type("Количество месяцев", "5");
      type("Основание изменения", "Договорились");
      go("Сверить изменения");
      tap("Изменения согласованы с клиентом");
      tap("Сохранить график");
      assert.equal(o.summary(db.deals[0]).next.value, 3000);
      screen("Deal", { id: 124 });
      tap("История");
      go("Новый график");
      assert(txt(tree.root).includes("До изменения"));
      screen("Deal", { id: 124 });
      tap("Действия");
      go("Исправить платёж");
      go("10 ноября");
      go("Другой договор");
      go("Ирина Белова");
      type("Причина переноса", "Ошибка");
      tap("Перенести запись");
      assert.equal(o.summary(db.deals[1]).rest, 23000);
      screen("Deal", { id: 124 });
      tap("Действия");
      go("Завершить договор");
      tap("Расторжение");
      type("К возврату клиенту, ₽", "19000");
      type("Основание", "Расторжение");
      tap("Расчёты завершены");
      go("Проверить");
      tap("Завершить договор");
      assert.equal(db.deals[0].returned.paid, 19000);
      act(() => tree.unmount());
      tree = null;
    },
  );
}
for (const os of ["ios", "android"])
  test(
    os + " • учебный вход, отдельный магазин, смена телефона и восстановление",
    (t) => {
      mocks["react-native"].Platform.OS = os;
      let all = o.loadStores(null);
      db = all.shops[0];
      function go(label) {
        tap(label);
        screen(...action);
      }
      accountTest = {
        get all() {
          return all;
        },
        session(fn) {
          all = fn(all);
        },
        commit(fn) {
          all = o.updateActive(all, fn);
          db = all.shops[all.active];
          return db;
        },
      };
      t.after(() => {
        accountTest = undefined;
        act(() => tree.unmount());
        tree = null;
      });
      screen("Access");
      go("Создать магазин");
      type("Телефон", "+70000000089");
      go("Продолжить");
      type("Код", "9999");
      tap("Подтвердить");
      assert(txt(tree.root).includes("Проверьте учебный код"));
      type("Код", "1624");
      go("Подтвердить");
      type("Название магазина", "Тепло");
      type("Имя владельца", "Тест");
      tap("Создать магазин");
      assert.equal(all.active, 1);
      db = all.shops[1];
      screen("Deals");
      assert(txt(tree.root).includes("Тепло"));
      go("Новая рассрочка");
      assert(txt(tree.root).includes("Новый клиент"));
      screen("Account");
      tap("Изменить номер для входа");
      type("Новый номер для входа", "+70000000090");
      tap("Продолжить");
      type("Код", "1624");
      tap("Изменить номер");
      all = o.loadStores(JSON.parse(JSON.stringify({ ...all, active: null })));
      screen("Access");
      go("Войти по телефону");
      type("Телефон", "+70000000090");
      go("Восстановить доступ");
      go("Продолжить");
      type("Код", "1624");
      tap("Подтвердить");
      assert.equal(all.active, 1);
      assert.equal(all.shops[1].shop.phone, "+70000000089");
      assert.equal(all.shops[1].deals.length, 0);
      assert(all.shops[0].deals.length > 0);
    },
  );
test("Калькулятор • ручной расчёт и оформление после возврата к шаблону", () => {
  db = o.workdayDemo();
  screen("Calculator");
  type("Стоимость, ₽", "30000");
  type("Первый платёж, ₽", "6000");
  type("Платежей", "6");
  type("Наценка за срок, %", "5");
  assert(txt(tree.root).includes(o.money(4200)));
  assert(txt(tree.root).includes(o.money(31200)));
  type("Платежей", "0");
  assert(txt(tree.root).includes("от 1 до 120 платежей"));
  tap("Условия");
  tap("Короткая");
  assert(txt(tree.root).includes(o.money(10800)));
  tap("Выбрать товар или услугу");
  tap("iPhone 16");
  tap("Подтвердить цену каталога");
  tap("Оформить по расчёту");
  assert.equal(action[0], "Clients");
  assert.equal(action[1].product.months, 3);
  act(() => tree.unmount());
  tree = null;
});
test("Состояния экрана • повтор хранит исправление только в примере", () => {
  db = o.workdayDemo();
  const shop = o.shopInfo(db);
  screen("Examples");
  tap("Нет сети");
  screen(...action);
  type("Адрес", "ул. Мира, 8");
  tap("Повторить");
  assert.equal(action[0], "Examples");
  screen(...action);
  assert(txt(tree.root).includes("ул. Мира, 8"));
  tap("Ошибка записи");
  screen(...action);
  assert.equal(
    tree.root.findByProps({ accessibilityLabel: "Адрес" }).props.value,
    "ул. Мира, 8",
  );
  assert.deepEqual(o.shopInfo(db), shop);
  act(() => tree.unmount());
  tree = null;
});

test("Сервер • карточка открывается только после подтверждения, форма переживает ошибку", (t) => {
  let command, confirm;
  const commit = () => assert.fail("Локальная запись в сетевом режиме");
  commit.remote = (op, ok) => {
    command = op;
    confirm = ok;
  };
  accountTest = { commit, remote: true };
  t.after(() => {
    accountTest = undefined;
    act(() => tree.unmount());
    tree = null;
  });
  db = { items: [], deals: [], clients: [] };
  action = null;
  screen("ClientForm");
  type("Имя и фамилия", "Тест");
  type("Телефон", "+70000000041");
  tap("Сохранить");
  assert.equal(action, null);
  assert.equal(command.type, "client");
  assert.equal(command.data.name, "Тест");
  tap("Сохранить");
  act(() => confirm({ clients: [{ id: 123 }] }));
  assert.equal(action[1].id, 123);
  screen("More");
  assert(!txt(tree.root).includes("Данные хранятся на этом устройстве"));
  screen("Section", { i: 7 });
  assert(!txt(tree.root).includes("Сбросить демоданные"));
});
test("Подключение приложения • вход, создание клиента, повторное чтение с другого сеанса и выход", async (t) => {
  const { makeServer } = await import("../../server/api.mjs");
  const { randomUUID } = require("node:crypto");
  const { once } = require("node:events");
  const server = makeServer({ path: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  const creds = {
    name: "Тест",
    owner: "Анна",
    phone: "+70000000008",
    password: randomUUID(),
  };
  const post = async (route, data) => {
    const r = await fetch(base + "/" + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    assert(r.ok);
    return r.json();
  };
  await post("register", creds);
  const storage = new Map();
  let loginMode, demoMode;
  const updatedMocks = {
    ...mocks,
    "expo-crypto": { randomUUID },
    "expo-secure-store": {
      getItemAsync: (k) => storage.get(k),
      setItemAsync: async (k, v) => storage.set(k, v),
      deleteItemAsync: (k) => storage.delete(k),
    },
    "react-native": {
      ...mocks["react-native"],
      AppState: { addEventListener: () => ({ remove() {} }) },
      ActivityIndicator: "ActivityIndicator",
    },
    "@react-navigation/native": {
    usePreventRemove: () => {},
      ...mocks["@react-navigation/native"],
      DefaultTheme: { colors: {} },
      NavigationContainer: ({ children }) => children,
    },
    "@react-navigation/native-stack": {
      createNativeStackNavigator: () => ({
        Navigator: ({ children }) => children,
        Screen: ({ children }) =>
          children({ route: { params: { mode: loginMode } }, navigation: nav }),
      }),
    },
  };
  const bundle = require("esbuild").buildSync({
    ...opts,
    stdin: {
      ...opts.stdin,
      contents:
        'export * from "./src/Connected";export * from "./src/Clients";export * from "./src/ui";',
    },
    define: {
      __DEV__: "true",
      "process.env.EXPO_PUBLIC_RASS_API_URL": JSON.stringify(
        "https://rass.test/v1",
      ),
    },
  });
  const mod = { exports: {} };
  new Function("module", "require", "fetch", bundle.outputFiles[0].text)(
    mod,
    (k) => updatedMocks[k],
    (url, options) => fetch(url.replace("https://rass.test/v1", base), options),
  );
  const components = mod.exports;
  let value;
  function Workspace(props) {
    value = props.value;
    return React.createElement(
      components.Store.Provider,
      { value },
      React.createElement(components.ClientForm, {
        navigation: nav,
        route: { params: {} },
      }),
    );
  }
  t.after(async () => {
    if (tree) await act(async () => tree.unmount());
    tree = null;
    server.close();
  });
  await act(async () => {
    tree = create(
      React.createElement(components.Connected, {
        Workspace,
        local: (mode) => {
          demoMode = mode;
        },
      }),
    );
  });
  tap("Открыть демоверсию");
  assert.equal(demoMode, "quick");
  assert(!storage.has("rass.session.v2"));
  loginMode = "login";
  await act(async () => {
    tree.update(
      React.createElement(components.Connected, {
        Workspace,
        local: (mode) => {
          demoMode = mode;
        },
      }),
    );
  });
  type("Телефон для входа", creds.phone);
  type("Пароль", creds.password);
  async function click(label) {
    const btn = tree.root
      .findAllByType("Pressable")
      .find((x) => txt(x) === label);
    assert(btn, label);
    await act(async () => {
      await btn.props.onPress();
    });
  }
  await click("Войти");
  assert(value.remote);
  const sessionBefore = storage.get("rass.session.v2");
  assert.ok(sessionBefore);
  demoMode = null;
  act(() => value.openDemo());
  assert.equal(demoMode, "quick");
  assert.equal(storage.get("rass.session.v2"), sessionBefore);
  type("Имя и фамилия", "Ирина");
  type("Телефон", "+70000000087");
  await click("Сохранить");
  for (let i = 0; i < 100 && !value.db.clients.length; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
  assert.equal(value.db.clients[0].name, "Ирина");
  assert.equal((await post("login", creds)).db.clients.length, 1);
  await act(async () => value.logout());
  assert(txt(tree.root).includes("Войти"));
  assert(!storage.has("rass.session.v2"));
});
for (const os of ["ios", "android"])
  test(
    os +
      " • сотрудники, новый доступ, запрет дубликата, отмена и восстановление",
    (t) => {
      mocks["react-native"].Platform.OS = os;
      db = o.workdayDemo();
      t.after(() => {
        act(() => tree.unmount());
        tree = null;
      });
      screen("More");
      tap("Сотрудники");
      screen(...action);
      assert(txt(tree.root).includes("Администратор"));
      tap("Новый сотрудник");
      screen(...action);
      assert(txt(tree.root).includes("3 из 6"));
      type("Имя", "Зарина");
      type("Логин", "Adam.SEVER");
      type("Пароль", require("node:crypto").randomUUID());
      tap("Показать пароль");
      tap("Скрыть пароль");
      tap("Добавить");
      assert(txt(tree.root).includes("Логин занят"));
      type("Логин", "zarina.sever");
      tap("Менять каталог");
      assert(txt(tree.root).includes("4 из 6"));
      tap("Добавить");
      assert(txt(tree.root).includes("Данные для входа"));
      assert(!JSON.stringify(db.staff).includes("password"));
      tap("Готово");
      screen("Team");
      tap("Зарина");
      screen(...action);
      tap("Задать новый пароль");
      screen(...action);
      const password = require("node:crypto").randomUUID();
      type("Пароль", password);
      tap("Заменить пароль");
      assert(!JSON.stringify(db).includes(password));
      tap("Готово");
      screen("Team");
      tap("Зарина");
      screen(...action);
      tap("Закрыть доступ");
      screen(...action);
      tap("Отмена");
      assert(!db.staff.at(-1).closed);
      tap("Закрыть доступ");
      assert(db.staff.at(-1).closed);
      screen("Team");
      tap("Зарина");
      screen(...action);
      tap("Открыть доступ");
      assert(!db.staff.at(-1).closed);
      assert.equal(db.staff.length, 4);
    },
  );
test("Меню сотрудника показывает только выданные действия", (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  db = {
    shop: { name: "Тест" },
    member: { name: "Анна", rights: ["payments"] },
    deals: [],
    clients: [],
    items: [],
  };
  screen("StaffHome");
  assert(txt(tree.root).includes("Записывать платежи"));
  assert(
    !/Менять каталог|Отчёт|Добавлять клиентов|Оформлять рассрочки/.test(
      txt(tree.root),
    ),
  );
  tap("Записывать платежи");
  assert.equal(action[0], "StaffPayment");
  db.member.rights = ["sales", "clients", "catalog", "reports"];
  db.reports = { received: 1, sold: 2, late: 3, debt: 4 };
  screen("StaffHome");
  assert(!txt(tree.root).includes("Записывать платежи"));
  tap("Оформлять рассрочки");
  assert.equal(action[0], "StaffSale");
  tap("Добавлять клиентов");
  assert.equal(action[0], "ClientForm");
  tap("Менять каталог");
  assert.equal(action[0], "StaffCatalog");
});
for (const [width, height, fontScale] of [
  [320, 568, 1.55],
  [375, 812, 1],
  [393, 852, 1],
  [430, 932, 1],
]) {
  test(
    "Вход сотрудника • " +
      width +
      " • поля, просмотр, смена прав, проверка без смены аккаунта",
    async (t) => {
      const native = mocks["react-native"],
        original = native.useWindowDimensions;
      native.useWindowDimensions = () => ({ width, height, fontScale });
      t.after(() => {
        native.useWindowDimensions = original;
        accountTest = undefined;
        act(() => tree.unmount());
        tree = null;
      });
      db = o.workdayDemo();
      screen("TeamForm", { id: 1 });
      tap("Менять каталог");
      assert(
        tree.root
          .findAllByType("Pressable")
          .find((b) => txt(b) === "Задать новый пароль").props.disabled,
      );
      tap("Менять каталог");
      tap("Задать новый пароль");
      screen(...action);
      assert(txt(tree.root).includes("Новый пароль"));
      const password = require("node:crypto").randomUUID();
      type("Пароль", password);
      tap("Заменить пароль");
      assert(!txt(tree.root).includes(password));
      tap("Показать пароль");
      assert(txt(tree.root).includes(password));
      tap("Скрыть пароль");
      tap("Проверить вход сотрудника");
      const [name, params] = action;
      assert.equal(name, "LoginCheck");
      assert(!JSON.stringify(action).includes(password));
      accountTest = {
        commit: {
          verifyStaff: async (input) => {
            assert.equal(input.login, "adam.sever");
            assert.equal(input.password, password);
            return { member: db.staff[0], shop: o.shopInfo(db) };
          },
        },
      };
      screen(name, params);
      assert.deepEqual(
        tree.root
          .findAllByType("TextInput")
          .map((f) => f.props.accessibilityLabel),
        ["Логин", "Пароль"],
      );
      type("Логин", "ADAM.sever");
      type("Пароль", password);
      const go = tree.root
        .findAllByType("Pressable")
        .find((b) => txt(b) === "Войти");
      await act(async () => go.props.onPress());
      assert(txt(tree.root).includes("ВАМ ДОСТУПНО"));
      assert(!txt(tree.root).includes("Смотреть отчёты"));
      assert.equal(db.member, undefined);
    },
  );
}
test("Первая продажа • пустой магазин сразу ведёт к созданию клиента и первой услуги", (t) => {
  db = {
    shop: { name: "Север", owner: "Владелец" },
    clients: [],
    items: [],
    deals: [],
  };
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  screen("Deals");
  assert(!txt(tree.root).includes("Открытые"));
  tap("Поиск по паспорту");
  assert.deepEqual(action, ["PassportSearch", { back: "Рассрочки" }]);
  tap("Новая рассрочка");
  assert.equal(action[0], "ClientForm");
  screen(...action);
  type("Имя и фамилия", "Проверка");
  type("Телефон", "+70000000068");
  tap("Сохранить");
  assert.equal(action[0], "Catalog");
  screen(...action);
  tap("Услуга");
  assert(action[1].service);
  assert(action[1].clientId);
  screen(...action);
  assert(txt(tree.root).includes("Сфера услуг"));
  tap("Отопление");
  assert(txt(tree.root).includes("Фиксированная цена"));
});

for (const [os, width] of [
  ["ios", 320],
  ["ios", 393],
  ["android", 360],
  ["android", 430],
])
  test(
    os + " " + width + " • приветствие, номер, ошибка кода, создание магазина",
    async (t) => {
      const rn = mocks["react-native"],
        dims = rn.useWindowDimensions;
      rn.Platform.OS = os;
      rn.useWindowDimensions = () => ({ width, height: 760, fontScale: 1 });
      t.after(() => {
        rn.useWindowDimensions = dims;
        act(() => tree.unmount());
        tree = null;
      });
      screen("Welcome");
      tap("Вход сотрудника");
      assert.deepEqual(action, ["AccountAccess", { mode: "employee" }]);
      tap("Я владелец");
      assert.deepEqual(action, ["AccountAccess", { mode: "owner" }]);
      let created,
        checks = 0;
      const request = async (route, input) => {
        if (route === "owner-code")
          return { challenge: "sample", retryAfter: 30 };
        if (route === "owner-verify") {
          checks++;
          assert.equal(input.challenge, "sample");
          if (input.code !== "1234") throw Error("Неверный код.");
          return { registration: "verified" };
        }
        created = input;
      };
      act(() => {
        tree.unmount();
        tree = create(
          React.createElement(o.OwnerStart, { navigation: nav, request }),
        );
      });
      assert(!txt(tree.root).includes("учебный"));
      const click = async (label) => {
        await act(async () => {
          await tree.root
            .findAllByType("Pressable")
            .find((x) => txt(x) === label)
            .props.onPress();
        });
      };
      const code = async (v) => {
        await act(async () => {
          await tree.root.findAllByType("TextInput")[0].props.onChangeText(v);
        });
      };
      await click("Получить код");
      assert.match(txt(tree.root), /Введите номер/);
      type("Номер телефона", "+70000000024");
      await click("Получить код");
      assert.match(txt(tree.root), /Повторить через/);
      await code("000");
      assert.equal(checks, 0);
      await code("0000");
      assert.match(txt(tree.root), /Неверный код/);
      await code("1234");
      assert.match(txt(tree.root), /Создайте магазин/);
      type("Название магазина", " Север ");
      assert.match(txt(tree.root), /Москва/);
      await click("Создать магазин");
      assert.deepEqual(created, {
        phone: "+70000000024",
        name: "Север",
        timeZone: "Europe/Moscow",
        registration: "verified",
      });
    },
  );
test("Владелец • без провайдера СМС сразу доступен серверный вход по паролю", async (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  const client = { health: async () => ({ ownerSms: false }) };
  await act(async () => {
    tree = create(React.createElement(o.Welcome, { navigation: nav, client }));
  });
  act(() =>
    tree.update(React.createElement(o.OwnerStart, { navigation: nav, client })),
  );
  assert(!txt(tree.root).includes("Получить код"));
  type("Номер телефона", "+70000000028");
  tap("Продолжить с паролем");
  assert.deepEqual(action, [
    "AccountAccess",
    { mode: "login", phone: "+70000000028" },
  ]);
});

test("Светлый знак • фиксированная высота и все 31 сочетание прав", (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  screen("Welcome");
  const logo = tree.root
    .findAllByType("Image")
    .find((x) => x.props.accessibilityLabel === "Rass Business");
  assert(logo.props.style.height <= 64);
  const keys = ["sales", "payments", "clients", "catalog", "reports"];
  for (let mask = 1; mask < 32; mask++) {
    const rights = keys.filter((_, i) => mask & (1 << i)),
      tabs = o.staffTabs(rights);
    assert.equal(tabs.includes("reports"), rights.includes("reports"));
    assert.equal(tabs.includes("calc"), rights.includes("sales"));
    assert.equal(tabs.includes("deals"), !!(mask & 3));
    assert(tabs.includes("access"));
    assert(new Set(tabs).size === tabs.length);
    for (const k of ["clients", "catalog"])
      assert(!tabs.includes(k) || rights.includes(k));
  }
});
test("Рабочее место • 16 состояний для шести ширин", (t) => {
  const rn = mocks["react-native"],
    dims = rn.useWindowDimensions;
  t.after(() => {
    rn.useWindowDimensions = dims;
    act(() => tree.unmount());
    tree = null;
  });
  for (const width of [320, 360, 375, 393, 402, 470]) {
    rn.useWindowDimensions = () => ({ width, height: 815, fontScale: 1 });
    for (const [key, sample] of Object.entries(o.employeeSamples)) {
      db = o.employeeSample(o.workdayDemo(), sample);
      const view =
        sample.screen ??
        {
          calc: "StaffCalculator",
          reports: "StaffReports",
          access: "StaffHome",
        }[sample.tab] ??
        { inventory: "StaffCatalog", people: "StaffClients" }[key] ??
        "StaffDeals";
      screen(view, sample.params);
      check();
      if (key === "amount") assert(txt(tree.root).includes("13 000"));
      if (key === "changed")
        assert(txt(tree.root).includes("Права изменились"));
      if (key === "estimate") assert(txt(tree.root).includes("9 200"));
      if (key === "permissions") assert(txt(tree.root).includes("Мой доступ"));
    }
    act(() => {
      tree.unmount();
      tree = create(React.createElement(o.StaffNotice, { closed: true }));
    });
    assert.match(txt(tree.root), /Доступ закрыт/);
    screen("EmployeeAccess");
  }
});

test("Сотрудник • сумма остаётся при изменении другого права, отзыв запрещает подтверждение", (t) => {
  const base = o.employeeSample(o.workdayDemo(), o.employeeSamples.combined);
  let writes = 0;
  const render = (rights) =>
    React.createElement(
      o.Store.Provider,
      {
        value: {
          db: { ...base, member: { ...base.member, rights } },
          rightsUpdated: rights.length !== base.member.rights.length,
          commit: () => {
            writes++;
          },
        },
      },
      React.createElement(o.StaffPayment, {
        route: { params: { id: 124 } },
        navigation: nav,
      }),
    );
  act(() => {
    tree = create(render(base.member.rights));
  });
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  type("Сумма в рублях", "1000");
  act(() => tree.update(render(["sales", "payments", "reports", "clients"])));
  assert.match(txt(tree.root), /Права обновлены/);
  assert.equal(tree.root.findAllByType("TextInput")[0].props.value, "1000");
  tap("Проверить запись");
  assert.match(txt(tree.root), /Всё верно/);
  act(() => tree.update(render(["sales", "clients"])));
  assert.match(txt(tree.root), /Платёж не записан/);
  assert(!txt(tree.root).includes("Всё верно"));
  assert.equal(writes, 0);
});
test("Сотрудник • калькулятор, выбор покупателя и товар по фактической цене", (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  db = o.employeeSample(o.workdayDemo(), o.employeeSamples.personal);
  screen("StaffCalculator");
  tap("Выбрать товар или услугу");
  assert.equal(action[0], "StaffSale");
  screen(...action);
  tap("Амир Алиев");
  assert.equal(action[0], "StaffItems");
  screen(...action);
  tap("Холодильник LG");
  assert.equal(action[0], "StaffVariant");
  screen(...action);
  tap("Выбрать условия");
  assert.equal(action[0], "Checkout");
  assert.equal(action[1].deposit, 15600);
  screen(...action);
  assert(txt(tree.root).includes("78 000"));
});

test("Архив • запрет при долге, карточка, совпадение телефона и отмена", (t) => {
  const save = db;
  t.after(() => {
    db = save;
    act(() => tree.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  screen("ClientCard", { id: 1 });
  tap("В архив");
  screen(...action);
  assert.match(txt(tree.root), /Рассрочка открыта/);
  tap("iPhone 16");
  assert.equal(action[0], "Deal");
  db = o.saveClient(db, { name: "Проверка", phone: "+70000000026" });
  const id = db.clients[0].id;
  screen("ClientCard", { id });
  assert(!txt(tree.root).includes("0 ₽"));
  tap("В архив");
  screen(...action);
  tap("Перенести в архив");
  screen(...action);
  assert.equal(db.clients[0].archivedAt, o.day);
  tap("Отменить");
  assert(!db.clients[0].archivedAt);
  screen("ArchiveConfirm", { kind: "client", id });
  tap("Перенести в архив");
  screen("ClientForm");
  type("Телефон", "80000000026");
  tap("Проверить карточку");
  screen(...action);
  assert.match(txt(tree.root), /К анкете/);
  tap("Восстановить клиента");
  assert(!db.clients[0].archivedAt);
});

test("Архив • 17 состояний на четырёх ширинах iOS и Android", (t) => {
  const rn = mocks["react-native"],
    dims = rn.useWindowDimensions,
    platform = rn.Platform.OS,
    old = db;
  t.after(() => {
    db = old;
    rn.Platform.OS = platform;
    rn.useWindowDimensions = dims;
    act(() => tree.unmount());
    tree = null;
  });
  const titles = [
    "КЛИЕНТЫ · 13",
    "Все рассрочки закрыты",
    "Перенести в архив?",
    "КЛИЕНТЫ · 2",
    "Восстановить клиента",
    "15 000",
    "Проверить карточку",
    "К анкете",
    "Каталог",
    "В архив",
    "128 ГБ, 256 ГБ",
    "Отменить",
    "ТОВАРЫ И УСЛУГИ · 3",
    "Восстановить товар",
    "Восстановить услугу",
    "Снова в списке",
    "Архив пуст",
  ];
  for (const os of ["ios", "android"])
    for (const width of [320, 375, 402, 470]) {
      rn.Platform.OS = os;
      rn.useWindowDimensions = () => ({ width, height: 830, fontScale: 1 });
      let i = 0;
      for (const [key, route] of Object.entries(o.archiveScreens)) {
        db = o.archiveSample(o.workdayDemo(), key);
        screen(...route);
        const text = txt(tree.root);
        assert(text.includes(titles[i]), key + ": " + text.slice(0, 125));
        if (key === "arEmpty")
          assert.equal(tree.root.findAllByType("TextInput").length, 0);
        if (key === "arPerson")
          assert(!text.includes("Остаток в нашем магазине"));
        if (key === "arCatalog")
          assert.equal(tree.root.findAllByType(o.CatalogTile).length, 5);
        if (key === "arList") {
          tap("Услуги");
          assert(!txt(tree.root).includes("iPhone 16"));
        }
        if (key === "arRestore") {
          assert(text.includes("72 000"));
          tap("Восстановить товар");
          assert.equal(action[0], "Catalog");
          assert(!db.items[1].archivedAt);
        }
        i++;
      }
      assert.equal(i, 17);
    }
});
test("05 • уменьшение платежа возвращает клиента из архива с причиной", () => {
  const db = o.archiveSample(o.workdayDemo(), "arCustomer");
  const d = db.deals.find((x) => x.clientId === 13),
    e = d.events[0];
  const event = {
    date: e.date,
    value: 0,
    key: "fix",
    replaces: e.key,
    reason: "Ошибка",
  };
  const next = o.record(db, d.id, event);
  assert(db.clients.find((x) => x.id === 13).archivedAt);
  assert(!next.clients.find((x) => x.id === 13).archivedAt);
  assert.equal(o.summary(next.deals.find((x) => x.id === d.id)).rest, e.value);
  assert(
    next.operations.some(
      (x) =>
        x.id === d.id &&
        x.reason.includes("Ошибка") &&
        x.title.includes("восстановлен"),
    ),
  );
  assert.equal(o.record(next, d.id, event), next);
});
test("Архив • отмена возвращает исходный поиск и фильтр, без доступа из новой продажи", (t) => {
  const old = db;
  t.after(() => {
    db = old;
    act(() => tree.unmount());
    tree = null;
  });
  db = o.archiveSample(o.workdayDemo(), "arUndo");
  screen("Catalog", { clientId: 1 });
  assert(!txt(tree.root).includes("iPhone 16"));
  assert(!txt(tree.root).includes("Архив"));
  assert.equal(o.lookup(db, "iPhone 16").items.length, 0);
  screen("Catalog");
  catalogFilter("Категория");
  tap("Товары");
  tap("Поиск");
  type("Название или вариант", "128 ГБ");
  act(() =>
    tree.update(
      React.createElement(Wrapper, {
        name: "Catalog",
        params: { archiveNotice: { kind: "item", id: 2, archived: true } },
      }),
    ),
  );
  catalogFilter("Категория");
  tap("Услуги");
  type("Название или вариант", "Монтаж");
  tap("Отменить");
  assert(txt(tree.root).includes("iPhone 16"));
  assert.equal(tree.root.findByType("TextInput").props.value, "128 ГБ");
  assert(!txt(tree.root).includes("Монтаж отопления"));
});

test("Safety • исправления объединяются только по цепочке записей, одинаковые платежи различаются", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  const id = 124;
  const pay = (key, value, replaces) => {
    db = o.record(db, id, {
      key,
      value,
      replaces,
      date: o.day,
      method: "Наличные",
      reason: replaces ? "Сверка" : undefined,
    });
  };
  pay("a", 5000);
  pay("b", 5000);
  screen("ReceiptHistory", { id });
  assert.equal(txt(tree.root).split("Зачтено").length - 1, 5);
  pay("c", 3000, "a");
  pay("d", 2000, "c");
  screen("ReceiptHistory", { id });
  assert.match(txt(tree.root), /Было 3 000/);
  tap("История изменений");
  assert.equal(action[0], "ReceiptDetail");
  screen(...action);
  assert(
    txt(tree.root).includes("с 5 000") && txt(tree.root).includes("с 3 000"),
  );
  tap("Отменить запись");
  assert.equal(action[1].cancel, true);
  pay("e", 0, "d");
  screen("ReceiptHistory", { id });
  assert.match(txt(tree.root), /Не входит в расчёт/);
  screen("ReceiptDetail", { id, edit: "e" });
  assert(!txt(tree.root).includes("Отменить запись"));
});

test("Safety • десять состояний, сверка одним нажатием и ручной повтор на iOS и Android", (t) => {
  const rn = mocks["react-native"],
    dims = rn.useWindowDimensions,
    platform = rn.Platform.OS;
  t.after(() => {
    rn.Platform.OS = platform;
    rn.useWindowDimensions = dims;
    accountTest = undefined;
    act(() => tree?.unmount());
    tree = null;
  });
  const labels = [
    "12 000",
    "Сумма изменена",
    "5 000",
    "Не входит в расчёт",
    "Связь прервалась",
    "Подтверждённый остаток",
    "10 000",
    "Не записано",
    "Платёж не записан",
    "Детали платежа",
  ];
  for (const os of ["ios", "android"])
    for (const width of [320, 375, 402, 470]) {
      rn.Platform.OS = os;
      rn.useWindowDimensions = () => ({ width, height: 830, fontScale: 1 });
      let i = 0;
      for (const [name, route] of Object.entries(o.safetyScreens)) {
        let checks = 0,
          retries = 0;
        accountTest = {
          ...o.safetySample(o.workdayDemo(), name),
          checkPayment: () => checks++,
          retryPayment: () => retries++,
        };
        screen(...route);
        const text = txt(tree.root);
        assert(text.includes(labels[i++]), name + " " + text.slice(0, 140));
        if (name === "safeEqual")
          assert.equal(text.split("Зачтено").length - 1, 2);
        if (name === "safeHold" || name === "safeWait") {
          assert(!text.includes("Повторить запись"));
          tap("Проверить запись");
          assert.equal(checks, 1);
          assert.equal(retries, 0);
          screen("Payment", { id: 124 });
          assert(txt(tree.root).includes("Проверяем платёж"));
        }
        if (name === "safeRetry") {
          assert.equal(retries, 0);
          tap("Повторить запись");
          assert.equal(retries, 1);
        }
        if (name === "safeMiss") {
          tap("Проверить перед повтором");
          assert.equal(action[0], "PaymentCheck");
        }
      }
      assert.equal(i, 10);
    }
});

test("04 • поиск телефона, график внутри договора, история и модель товара", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  const d = db.deals.find((x) => x.id === 124),
    c = db.clients.find((x) => x.id === d.clientId);
  assert(
    o
      .findDeals(db, "open", c.phone.replace(/\D/g, ""))
      .some((x) => x.id === d.id),
  );
  screen("Deals");
  type("Клиент, телефон или товар", c.phone);
  tap(d.client);
  screen("Deal", { id: 124 });
  tap("График");
  assert.match(txt(tree.root), /Первый платёж.*10 февраля 2027/);
  tap("История");
  tap("Платёж");
  assert.equal(action[0], "ReceiptDetail");
  tap("Товар");
  assert(txt(tree.root).includes("Цена товара"));
  tap("Обзор");
  assert(txt(tree.root).includes("Записать платёж"));
});
test("04 • похожий платёж требует отдельного подтверждения", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.record(o.workdayDemo(), 124, {
    key: "first",
    date: o.day,
    value: 2000,
    method: "Наличные",
  });
  screen("Payment", { id: 124 });
  type("Сумма в рублях", "2000");
  tap("Проверить запись");
  assert(txt(tree.root).includes("Похожий платёж"));
  assert(
    tree.root
      .findAllByType("Pressable")
      .some((x) => x.props.disabled && txt(x).includes("Записать ещё")),
  );
  tap("Это тот же платёж");
  assert.equal(o.summary(db.deals.find((x) => x.id === 124)).rest, 13000);
  tap("Проверить запись");
  tap("Это отдельный платёж");
  tap("Записать ещё");
  assert.equal(o.summary(db.deals.find((x) => x.id === 124)).rest, 11000);
});
test("04 • сверка наличных учитывает только фактические платежи одной рассрочки", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.safetySample(o.workdayDemo(), "safeHistory").db;
  db = o.record(db, 124, {
    key: "bank",
    date: o.day,
    value: 1700,
    method: "Карта",
  });
  screen("ReceiptHistory", { id: 124 });
  tap("Сверить наличные");
  assert.equal(action[0], "CashCheck");
  screen(...action);
  type("Получено наличными", "2000");
  assert(txt(tree.root).includes("меньше на 1 000"));
  type("Получено наличными", "3000");
  assert(txt(tree.root).includes("Суммы совпадают"));
  assert.equal(o.summary(db.deals[0]).rest, 10300);
});
test("04 • черновик сохраняется, открывается, удаляется с подтверждением и превращается в один договор", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  const count = db.deals.length;
  for (const remove of [true, false]) {
    screen("Checkout", { clientId: 1, item: 2, qty: 1, variant: 0 });
    tap("Сохранить и выйти");
    assert.equal(db.drafts.length, 1);
    assert.equal(db.deals.length, count);
    screen("Deals");
    tap("Черновики");
    assert.equal(action[0], "Drafts");
    screen("Drafts", { saved: true });
    if (remove) {
      tap("Удалить черновик");
      tap("Оставить черновик");
      assert.equal(db.drafts.length, 1);
      tap("Удалить черновик");
      tap("Удалить");
      assert.equal(db.drafts.length, 0);
    } else {
      tap("Продолжить");
      assert.equal(action[0], "Review");
      screen(...action);
      tap("Оставить в черновиках");
      assert.equal(db.drafts.length, 1);
      screen("Drafts");
      tap("Продолжить");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(db.deals.length, count + 1);
      assert.equal(db.drafts.length, 0);
    }
  }
});
test("04 • выбор позиции по варианту и типу в калькуляторе", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  screen("Calculator");
  const body = txt(tree.root);
  assert.match(body, /Стоимость₽.*Платёж в месяц/);
  assert(body.includes("Итого к оплате"));
  type("Стоимость, ₽", "60000");
  tap("Выбрать товар или услугу");
  type("Название или вариант", "256");
  assert(txt(tree.root).includes("iPhone 16"));
  tap("Услуги");
  assert(txt(tree.root).includes("Ничего не найдено"));
  tap("Товары");
  tap("iPhone 16");
  assert.match(txt(tree.root), /Цена изменилась/);
  tap("Подтвердить цену каталога");
  tap("Оформить по расчёту");
  assert.equal(action[0], "Clients");
  assert.equal(action[1].product.variant, 1);
});
test("04 • при смене остатка нет автоматического повтора платежа", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    accountTest = undefined;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  let calls = 0;
  accountTest = {
    commit: {
      remote: (data, done, issue) => {
        calls++;
        issue(
          "Другой сотрудник уже записал платёж",
          o.record(db, 124, {
            key: "other",
            value: 10000,
            date: o.day,
            method: "Карта",
          }),
        );
      },
    },
  };
  screen("Payment", { id: 124 });
  type("Сумма в рублях", "7000");
  tap("Проверить запись");
  tap("Записать платёж");
  assert(txt(tree.root).includes("Осталось получить"));
  tap("Вернуться к вводу");
  assert.equal(calls, 1);
});

test("05.03 • новая оплата из серверной очереди не редактирует предыдущую запись без ключа", async (t) => {
  const { project } = await import("../../server/access.mjs");
  const base = o.workdayDemo();
  db = project(
    { db: { ...base, shop: { name: "Север" } }, day: o.day },
    { id: "seller", rights: ["payments"] },
  ).db;
  const d = db.queue.find((d) => d.id === 124);
  assert(d.events.length && !d.events[0].key);
  screen("StaffPayment", { id: 124 });
  assert(!txt(tree.root).includes("Было записано"));
  type("Сумма в рублях", "2000");
  tap("Проверить запись");
  assert.match(txt(tree.root), /Как распределится платёж/);
  assert(txt(tree.root).includes(o.money(13000)));
  assert(!txt(tree.root).includes("Сохранить исправление"));
  act(() => tree.unmount());
  tree = null;
});
test("05.03 • исправление показывает изменение долга и поступлений на дату факта", () => {
  db = o.record(o.workdayDemo(), 124, {
    key: "old05",
    date: "2026-12-15",
    value: 5000,
  });
  const before = o.onDay(o.report(db), "2026-12-15").received;
  screen("Payment", { id: 124, edit: "old05" });
  type("Сумма в рублях", "3000");
  type("Причина исправления", "По квитанции");
  tap("Проверить запись");
  const text = txt(tree.root);
  for (const expected of [
    "Было",
    "Станет",
    "Поступления",
    o.money(12000),
    o.money(before - 2000),
  ])
    assert(text.includes(expected), expected);
  assert.equal(o.summary(db.deals[0]).rest, 10000);
  act(() => tree.unmount());
  tree = null;
});
test("05.03 • владелец выбирает способы, калькулятор пересчитывает первый платёж и очищает ручную цену", () => {
  db = o.workdayDemo();
  screen("Pricing");
  assert(txt(tree.root).includes("Что увидит продавец"));
  const toggles = () => tree.root.findAllByType("Switch");
  assert.equal(toggles().length, 3);
  assert(toggles()[1].props.disabled);
  act(() => toggles()[0].props.onValueChange(true));
  act(() => toggles()[2].props.onValueChange(true));
  tap("Сохранить");
  assert.deepEqual(db.pricing, ["base", "balance", "fixed"]);
  screen("Calculator");
  type("Стоимость, ₽", "100000");
  type("Первый платёж, ₽", "20000");
  type("Платежей", "10");
  type("Наценка за срок, %", "30");
  assert(txt(tree.root).includes(o.money(10400)));
  tap("Способ расчёта");
  tap("От цены");
  assert(txt(tree.root).includes(o.money(11000)));
  tap("Способ расчёта");
  tap("Своя цена");
  type("Итоговая цена с первым платежом", "125000");
  assert(txt(tree.root).includes(o.money(10500)));
  type("Стоимость, ₽", "110000");
  assert(!txt(tree.root).includes(o.money(10500)));
  act(() => tree.unmount());
  tree = null;
});
test("05.03 • фиксированная цена от выбора товара до записи договора", () => {
  db = { ...o.workdayDemo(), pricing: ["fixed"] };
  const x = db.items[0];
  screen("Checkout", {
    item: x.id,
    variant: 0,
    qty: 1,
    clientId: db.clients[0].id,
  });
  assert(!txt(tree.root).includes("Наценка за весь срок"));
  type("Итоговая цена с первым платежом", "125000");
  tap("Проверить график");
  assert.equal(action[1].fixed, 125000);
  assert.equal(action[1].pct, 0);
  assert.equal(action[1].pricing, "fixed");
  screen(...action);
  assert(txt(tree.root).includes(o.money(125000)));
  assert.equal(
    o.create(db, { ...action[1], key: "sale03" }).deals[0].total,
    125000,
  );
  act(() => tree.unmount());
  tree = null;
});
test("05.03 • выключение права на платежи сбрасывает исправления", () => {
  db = o.workdayDemo();
  screen("TeamForm");
  const sw = () =>
    tree.root
      .findAllByType("Switch")
      .find((x) => x.props.accessibilityLabel === "Исправлять свои платежи");
  assert(sw() && !sw().props.value);
  tap("Исправлять свои платежи");
  assert(sw().props.value);
  tap("Записывать платежи");
  assert(sw().props.disabled && !sw().props.value);
  tap("Записывать платежи");
  assert(!sw().props.disabled && !sw().props.value);
  act(() => tree.unmount());
  tree = null;
});
test("05.03 • сотруднику доступны только свои записи без переноса даты и отмены", () => {
  db = o.employeeSample(o.workdayDemo(), o.employeeSamples.combined);
  const d = db.queue.find((d) => d.id === 124);
  d.events = d.events.map(({ value, date, method }, i) => ({
    value,
    date,
    method,
    ...(!i ? { key: "mine", editableUntil: Date.now() + 3600000 } : {}),
  }));
  screen("StaffPayment", { id: 124, edit: "mine" });
  const text = txt(tree.root);
  assert(text.includes("Причина исправления"));
  assert(!text.includes("Для отмены записи") && !text.includes("Заметка"));
  type("Сумма в рублях", "0");
  assert(txt(tree.root).includes("Отменить запись может только владелец"));
  db = { ...db, member: { ...db.member, rights: ["payments"] } };
  screen("StaffPayment", { id: 124, edit: "mine" });
  assert(!txt(tree.root).includes("Причина исправления"));
  act(() => tree.unmount());
  tree = null;
});
test("Редакция 04 • цена, журнал и сверка на двух платформах", (t) => {
  const rn = mocks["react-native"],
    dims = rn.useWindowDimensions,
    os = rn.Platform.OS;
  t.after(() => {
    rn.useWindowDimensions = dims;
    rn.Platform.OS = os;
    accountTest = undefined;
    act(() => tree?.unmount());
    tree = null;
  });
  for (rn.Platform.OS of ["android", "ios"])
    for (const width of [320, 375, 402, 470]) {
      rn.useWindowDimensions = () => ({
        width,
        height: 815,
        fontScale: width === 320 ? 1.4 : 1,
      });
      db = o.workdayDemo();
      accountTest = undefined;
      const id = 124,
        d = db.deals.find((x) => x.id === id);
      screen("Deal", { id });
      tap("Действия");
      tap("Изменить цену");
      screen(...action);
      type("Новая итоговая цена", "29999");
      assert.match(txt(tree.root), /переплат/);
      type("Новая итоговая цена", "30000");
      type("Причина изменения", "Согласовано");
      tap("Проверить");
      tap("Изменить цену и закрыть");
      screen(...action);
      assert.match(txt(tree.root), /Рассрочка погашена/);
      assert.equal(o.summary(db.deals.find((x) => x.id === id)).rest, 0);
      screen("Ledger", { sales: true });
      assert.match(txt(tree.root), /Изменение цены/);
      screen("Reports");
      tap("Касса");
      assert.deepEqual(action, ["StoreCash"]);
      screen(...action);
      type("Наличные по факту", "3500");
      tap("Сохранить сверку");
      assert.equal(db.operations[0].value, 3500);
    }
});

// Optional full regression across the 158 reference states. These checks inspect
// component trees, labels and actions, not native layout or assistive technology.
if (process.env.RASS_MATRIX === "1")
  test("Матрица 04 • 158 состояний", (t) => {
    const native = mocks["react-native"],
      original = { os: native.Platform.OS, dims: native.useWindowDimensions };
    t.after(() => {
      native.Platform.OS = original.os;
      native.useWindowDimensions = original.dims;
      accountTest = undefined;
    });
    const markers = [
      "Я владелец",
      "Ваш телефон",
      "Код из СМС",
      "Создайте магазин",
      "Первая продажа",
      "Вход в магазин",
      "Код не подошёл",
      "Вход сотрудника",
      "К ОПЛАТЕ",
      "Только с просрочкой",
      "Профиль",
      "10 февраля 2027",
      "Договор",
      "Цена товара",
      "Амир Алиев",
      "Новая договорённость",
      "Фактически получено",
      "13 000",
      "0 ₽",
      "Сумма больше остатка",
      "Останется",
      "Платёж записан",
      "Похожий платёж",
      "Покупатель",
      "Новый клиент",
      "Этот номер уже есть",
      "Выбрать клиента",
      "Товар",
      "Выберите вариант",
      "Условия",
      "Проверка",
      "Готово",
      "Рассрочка записана",
      "Следующий платёж",
      "9 200",
      "Условия",
      "Условия рассрочки",
      "Новый шаблон",
      "Товары",
      "Каталог",
      "iPhone",
      "Монтаж",
      "iPhone",
      "Монтаж",
      "Категория товара",
      "Сфера услуг",
      "Характеристики",
      "Клиенты",
      "Анкета",
      "Адрес",
      "Имя поручителя",
      "Все рассрочки закрыты",
      "Перенести в архив",
      "Отменить",
      "Архив",
      "Восстановить клиента",
      "Рассрочка открыта",
      "номером в архиве",
      "Марат Орлов",
      "256 ГБ",
      "Радиатор Classic",
      "72 000",
      "Восстановить услугу",
      "Каталог",
      "Архив пуст",
      "Отчёты",
      "Поступления",
      "Продажи",
      "Долг клиентов",
      "Просрочки",
      "Календарь",
      "Получено",
      "На этот день платежей нет",
      "Задачи",
      "Амир Алиев",
      "Обещанная сумма",
      "Завтра",
      "Амир Алиев",
      "Записать платёж",
      "Платёж записан",
      "Перенести срок",
      "Перенос срока",
      "Отсрочка",
      "Новый график",
      "согласованы",
      "3 000",
      "3 000",
      "Новый график",
      "До изменения",
      "Платежи",
      "Исправление",
      "Куда зачислить",
      "Перенос платежа",
      "Возврат",
      "К возврату",
      "исключаются",
      "Журнал",
      "Платёж записан",
      "Архив",
      "Ещё",
      "Мой магазин",
      "Мой аккаунт",
      "Смена номера",
      "Подтверждение",
      "Амир Алиев",
      "iPhone",
      "124",
      "Первый покупатель",
      "Загружаем список",
      "Нет соединения",
      "Не удалось",
      "Сотрудники",
      "Новый сотрудник",
      "Менять каталог",
      "Адам Диев",
      "Закрыть доступ",
      "Открыть доступ",
      "Новый пароль",
      "Новая рассрочка",
      "Покупатель",
      "Товар",
      "Калькулятор",
      "Платежи",
      "13 000",
      "Записано",
      "Рассрочки",
      "Отчёты",
      "Мой доступ",
      "Каталог",
      "Клиенты",
      "Права обновлены",
      "Права изменились",
      "Доступ закрыт",
      "Вход сотрудника",
      "Дата получения",
      "Останется",
      "Платёж записан",
      "Это отдельный платёж",
      "Связь прервалась",
      "Подтверждённый остаток",
      "10 000",
      "Не записано",
      "Сервер подтвердил",
      "Остаток изменился",
      "больше остатка",
      "Детали платежа",
      "Сохранить исправление",
      "Было 5 000",
      "Сумма изменена",
      "Зачтено",
      "Отменить запись",
      "Не входит в расчёт",
      "меньше на 1 000",
      "Сохранить и выйти",
      "Черновик сохранён",
      "Оставить черновик",
      "Оставить в черновиках",
      "Рассрочка записана",
    ];
    let id = 124,
      clientId = 1,
      item = 2,
      order = { clientId, item, variant: 0, qty: 1 },
      contract = { id };
    function go(label) {
      tap(label);
      screen(...action);
    }
    function standalone(name, props) {
      act(() => {
        tree?.unmount();
        tree = create(React.createElement(o[name], props));
      });
      check();
    }
    function safety(k) {
      accountTest = o.safetySample(db, k);
      screen(...o.safetyScreens[k]);
    }
    function run(n) {
      const owner = {
        2: { step: "phone" },
        3: { step: "code" },
        4: { step: "shop", name: "Север" },
        6: { returning: true },
        7: { step: "code", error: "Код не подошёл. Попробуйте ещё раз." },
      };
      if (n === 1) return screen("Welcome");
      if (n === 6)
        return standalone("Welcome", { navigation: nav, returning: true });
      if (owner[n])
        return standalone("OwnerStart", {
          navigation: nav,
          preview: { phone: "+7 000 000 00 42", ...owner[n] },
        });
      if (n === 5) {
        db = { ...db, clients: [], items: [], deals: [] };
        return screen("Deals");
      }
      if (n === 8 || n === 134) return screen("EmployeeAccess");
      if ([9, 10, 99].includes(n)) {
        screen(n === 99 ? "DealArchive" : "Deals");
        if (n === 10) showOverdue();
        return;
      }
      if (n <= 14) {
        screen("Deal", contract);
        if (n > 11) tap(["График", "История", "Товар"][n - 12]);
        return;
      }
      if (n <= 16) {
        screen("ClientCard", { id: 1, fromDeal: true });
        if (n === 16) tap("Разговоры");
        return;
      }
      if (n <= 23 || [135, 136, 137, 138, 144, 145].includes(n)) {
        if ([23, 138].includes(n))
          db = o.record(db, id, {
            key: "previous",
            date: o.day,
            method: "Наличные",
            value: 5000,
          });
        if (n === 144)
          accountTest = {
            commit: {
              remote: (data, done, issue) => {
                accountTest.db = o.record(db, id, {
                  key: "other",
                  date: o.day,
                  method: "Карта",
                  value: 10000,
                });
                issue("Другой сотрудник уже записал платёж", accountTest.db);
              },
            },
          };
        screen("Payment", contract);
        const value =
          { 18: "2000", 19: "15000", 20: "16000", 144: "7000", 145: "16000" }[
            n
          ] || "5000";
        type("Сумма в рублях", value);
        if ([21, 22, 23, 136, 137, 138, 144].includes(n))
          tap("Проверить запись");
        if ([22, 137].includes(n)) go("Записать платёж");
        if (n === 144) tap("Записать платёж");
        return;
      }
      if (n === 24) return screen("Clients", { pick: true });
      if (n === 25 || n === 26) {
        screen("ClientForm");
        if (n === 26) type("Телефон", db.clients[0].phone);
        return;
      }
      if (n === 27) return screen("ClientCard", { id: 1, pick: true });
      if (n === 28) return screen("Catalog", { clientId });
      if (n === 29) {
        screen("Item", { id: item, clientId });
        tap("256");
        return;
      }
      if (n <= 34 || n >= 154) {
        screen("Checkout", order);
        if (n === 30 || n === 154) return;
        if (n === 157 || n === 158) {
          tap("Сохранить и выйти");
          screen("Drafts", action[1].params);
          go("Продолжить");
          if (n === 158) {
            tap("Записать рассрочку");
            screen("Deal", action[1].params);
          }
          return;
        }
        if (n === 155 || n === 156) {
          tap("Сохранить и выйти");
          screen("Drafts", action[1].params);
          if (n === 156) tap("Удалить черновик");
          return;
        }
        go("Проверить график");
        if (n === 32) tap("Изменить график");
        if ([33, 34, 158].includes(n)) {
          tap("Записать рассрочку");
          screen("Deal", action[1].params);
          if (n === 34) {
            tap("График");
            assert.doesNotMatch(txt(tree.root), /печат/i);
          }
        }
        return;
      }
      if (n === 35 || n === 39) {
        screen("Calculator");
        if (n === 39) tap("Выбрать товар или услугу");
        return;
      }
      if (n === 36) return screen("Plans");
      if (n <= 38)
        return screen("PlanForm", n === 37 ? { id: "standard" } : {});
      if (n <= 42) {
        screen("Catalog");
        if (n > 40) {
          catalogFilter("Категория");
          tap(n === 41 ? "Товары" : "Услуги");
        }
        return;
      }
      if (n === 43 || n === 44) return screen("Item", { id: n === 43 ? 2 : 1 });
      if (n <= 47)
        return screen("Editor", n === 47 ? { id: 2 } : { service: n === 46 });
      if (n === 48) return screen("Clients");
      if (n <= 51) {
        screen("ClientForm", { id: 1 });
        if (n > 49) tap(n === 50 ? "Данные" : "Поручитель");
        return;
      }
      if (n <= 65) {
        const key = [
          "arPerson",
          "arPersonConfirm",
          "arPersonConfirm",
          "arPeople",
          "arCustomer",
          "arBlocked",
          "arConflict",
          "arCheck",
          "arConfirm",
          "arList",
          "arRestore",
          "arService",
          "arDone",
          "arEmpty",
        ][n - 52];
        db = o.archiveSample(db, key);
        screen(...o.archiveScreens[key]);
        if (n === 54) go("Перенести в архив");
        return;
      }
      if (n === 66) return screen("Reports");
      if (n <= 68) return screen("Ledger", { period: 1, sales: n === 68 });
      if (n <= 70) return screen("Balances", { late: n === 70 });
      if (n <= 73) {
        screen("Calendar");
        if (n === 72) tap("Получено");
        if (n === 73) tap("17 декабря 2026");
        return;
      }
      if (n <= 80) {
        screen("Tasks");
        if (n === 74) return;
        go("Амир Алиев");
        if (n === 75) return;
        go("Записать разговор");
        tap("Обещал заплатить");
        type("Обещанная сумма", "5000");
        type("Итог разговора", "Завтра");
        if (n === 76) return;
        tap("Сохранить");
        if (n === 77) return screen("TaskDetail", contract);
        screen("Tasks");
        tap("Позже");
        if (n === 78) return;
        go("Амир Алиев");
        go("Записать платёж");
        type("Сумма в рублях", "2000");
        if (n === 80) {
          tap("Проверить запись");
          go("Записать платёж");
        }
        return;
      }
      if (n === 81) {
        screen("Deal", contract);
        return tap("Действия");
      }
      if (n <= 89) {
        screen("Revision", {
          id,
          mode: n === 82 ? "move" : n === 83 ? "delay" : "count",
        });
        if (n <= 84) return;
        type("Количество месяцев", "5");
        type("Основание изменения", "Договорились");
        go("Сверить изменения");
        if (n === 85) return;
        tap("Изменения согласованы с клиентом");
        tap("Сохранить график");
        screen("Deal", contract);
        if (n === 87) tap("График");
        if (n >= 88) {
          tap("Действия");
          go("Журнал рассрочки");
        }
        if (n === 89) go("Новый график");
        return;
      }
      if (n <= 93) {
        screen("Receipts", contract);
        if (n > 90) go("10 ноября");
        if (n > 91) go("Другой договор");
        if (n > 92) go("Ирина Белова");
        return;
      }
      if (n === 97) return screen("Journal");
      if (n === 98) {
        screen("Payment", contract);
        type("Сумма в рублях", "15000");
        tap("Проверить запись");
        go("Записать платёж");
        return;
      }
      if (n <= 96) {
        screen("Closure", contract);
        if (n === 95) tap("Расторжение");
        if (n === 96) tap("Ошибка оформления");
        return;
      }
      if (n === 100 || [105, 106, 107].includes(n)) {
        screen(n === 100 ? "More" : "Deals");
        if (n > 100)
          type("Клиент, телефон или товар", ["Амир", "iPhone", "124"][n - 105]);
        return;
      }
      if (n === 101) return screen("Shop");
      if (n === 102) return screen("Account");
      if (n < 105) {
        screen("Account");
        tap("Изменить номер для входа");
        if (n === 104) {
          type("Новый номер для входа", "+70000000089");
          tap("Продолжить");
        }
        return;
      }
      if (n <= 109)
        return screen("Examples", { state: n === 108 ? "empty" : "loading" });
      if (n <= 111)
        return screen("Shop", { demo: n === 110 ? "offline" : "failed" });
      if (n === 112) return screen("Team");
      if (n === 116) return screen("TeamClose", { id: 1 });
      if (n <= 118) {
        screen(
          "TeamForm",
          n === 117
            ? { id: 3 }
            : n === 118
              ? { id: 1, reset: true }
              : n === 115
                ? { id: 1 }
                : {},
        );
        if (n === 114) tap("Менять каталог");
        return;
      }
      if (n <= 132) {
        const key = Object.keys(o.employeeSamples)[n - 119],
          sample = o.employeeSamples[key];
        db = o.employeeSample(db, sample);
        accountTest = {
          rightsUpdated: sample.updated,
          receipt: sample.receipt,
        };
        screen(
          sample.screen ??
            {
              calc: "StaffCalculator",
              reports: "StaffReports",
              access: "StaffHome",
            }[sample.tab] ??
            { inventory: "StaffCatalog", people: "StaffClients" }[key] ??
            "StaffDeals",
          sample.params,
        );
        return;
      }
      if (n === 133) return standalone("StaffNotice", { closed: true });
      const key = {
        139: "safeWait",
        140: "safeHold",
        141: "safeDone",
        142: "safeMiss",
        143: "safeRetry",
        146: "safePlain",
        148: "safeHistory",
        149: "safeDetail",
        150: "safeEqual",
        152: "safeVoid",
      }[n];
      if (key) return safety(key);
      db = o.safetySample(db, "safePlain").db;
      if (n === 153) {
        screen("CashCheck", contract);
        type("Получено наличными", "4000");
        return;
      }
      screen("Payment", { id, edit: "original", cancel: n === 151 });
      if (n === 147) type("Сумма в рублях", "3000");
      type("Причина исправления", "По квитанции");
      tap("Проверить запись");
    }

    const failures = [];
    const normalize = (s) => s.toLowerCase().replace(/\s+/g, " ");
    for (const os of ["ios", "android"])
      for (const width of [320, 375, 402, 470]) {
        native.Platform.OS = os;
        native.useWindowDimensions = () => ({
          width,
          height: 830,
          fontScale: 1,
        });
        for (let i = 1; i <= markers.length; i++) {
          accountTest = undefined;
          action = undefined;
          db = o.workdayDemo();
          try {
            run(i);
            check();
            const text = normalize(txt(tree.root));
            assert(text.includes(normalize(markers[i - 1])), markers[i - 1]);
          } catch (e) {
            failures.push([i, os, width, e.message.slice(0, 100)]);
          } finally {
            act(() => tree?.unmount());
            tree = null;
          }
        }
        t.diagnostic(os + " " + width + " " + markers.length + " states");
      }
    assert.equal(markers.length, 158);
    assert.deepEqual(failures, []);
  });

test("04 • текст шаблона и пример меняются вместе со способом", (t) => {
  t.after(() => {
    act(() => tree?.unmount());
    tree = null;
  });
  db = { ...o.workdayDemo(), pricing: ["base", "balance", "fixed"] };
  screen("PlanForm");
  assert.match(txt(tree.root), /на остаток после первого платежа/);
  tap("От цены");
  assert.match(txt(tree.root), /на полную цену/);
  assert(txt(tree.root).includes(o.money(69000)));
  tap("Своя цена");
  assert.match(txt(tree.root), /включает первый платёж/);
  assert(!txt(tree.root).includes("на остаток после первого платежа"));
});

for (const os of ["ios", "android"]) {
  test(os + " • фильтр истории • платежи, просрочки, детали и возврат", (t) => {
    auditScreen(t, os);
    const toggle = "Только платежи и просрочки";
    db = o.record(db, 124, {
      key: "newSum",
      replaces: "receipt-124-0",
      date: "2026-11-10",
      value: 4200,
      reason: "Новая сумма",
      memo: "Внутренняя запись",
    });
    db.operations = [{ id: 124, title: "Отсрочка", date: o.day }];
    const before = JSON.stringify(db);
    screen("Deal", { id: 124 });
    tap("История");
    const all = txt(tree.root);
    assert.match(all, /Обещал заплатить/);
    assert.match(all, /Новая сумма.*Исходный платёж/);
    tap(toggle);
    const filtered = txt(tree.root);
    assert.match(
      filtered,
      /Сегодня2 просрочки36 дней.*Не оплачено5 000.*Недоплата800/,
    );
    assert.match(filtered, /4 200.*Первый платёж15 000/);
    assert.doesNotMatch(
      filtered,
      /Обещал|звонка|Отсрочка|Договор|Внутренняя запись|Новая сумма|Исходный платёж/,
    );
    tap("4 200");
    assert.deepEqual(action, ["ReceiptDetail", { id: 124, edit: "newSum" }]);
    tap("Обзор");
    tap("История");
    assert.equal(txt(tree.root), filtered);
    tap(toggle);
    assert.equal(txt(tree.root), all);
    assert.equal(JSON.stringify(db), before);
  });
  test(os + " • фильтр истории • только отменённый платёж, нет аванса", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    Object.assign(d, {
      deposit: 0,
      total: 30000,
      start: o.day,
      events: [
        {
          key: "cancelled",
          date: o.day,
          value: 0,
          previous: { key: "was", date: o.day, value: 900 },
        },
        { key: "memo", date: o.day, note: "Проверить позже" },
      ],
      task: null,
    });
    screen("Deal", { id: d.id });
    tap("История");
    const toggle = tree.root.findByType("Switch");
    act(() => toggle.props.onValueChange(true));
    assert.match(txt(tree.root), /Платежей и просрочек пока нет/);
    assert.doesNotMatch(txt(tree.root), /900|Первый платёж|Проверить позже/);
    act(() => toggle.props.onValueChange(false));
    assert.match(txt(tree.root), /Запись отменена/);
  });
  test(
    os + " • история 02 • дата, комментарий, обещание, просрочка и график",
    (t) => {
      auditScreen(t, os);
      const id = 124;
      db = o.conversation(db, id, {
        key: "history-follow-up",
        kind: "Обещал заплатить",
        amount: 5000,
        date: "2026-12-23",
        time: "18:00",
        note: "Переведёт после зарплаты",
      });
      const before = JSON.stringify(db);
      screen("Deal", { id });
      tap("История");
      const text = txt(tree.root);
      assert.match(
        text,
        /Сегодня1 просрочка6 днейОбещал заплатить 23 декабря5 000.*Переведёт после зарплаты.*Алина.*16 декабря.*Проверить оплату в 18:00Ранее/,
      );
      assert.match(
        text,
        /10 дек.*Не оплачено5 000.*10 нояб.*Платёж5 000.*Наличные.*Договор45 000/,
      );
      const visibleText = tree.root
        .findAllByType("Text")
        .filter((n) => !isHiddenPage(n));
      const style = (n) =>
        Object.assign({}, ...[n.props.style].flat(Infinity).filter(Boolean));
      const textStyle = (label) =>
        style(visibleText.find((n) => txt(n) === label));
      assert.equal(textStyle("1 просрочка").color, o.rust);
      assert.equal(textStyle("Сегодня").color, o.rust);
      assert.equal(textStyle("6 дней").color, o.rust);
      assert.equal(textStyle("Не оплачено").color, o.rust);
      assert.equal(textStyle("Обещал заплатить 23 декабря").fontSize, 17);
      assert.equal(text.split("Переведёт после зарплаты").length, 2);
      assert.equal(text.split("23 декабря").length, 2);
      assert.equal(textStyle("Платёж").fontSize, 14);
      assert(
        visibleText.some(
          (n) => txt(n) === o.money(5000) && style(n).color === o.good,
        ),
      );
      const bars = tree.root
        .findAllByType("View")
        .filter((n) => !isHiddenPage(n) && style(n).width === 3);
      assert(bars.some((n) => style(n).backgroundColor === o.rust));
      assert(bars.some((n) => style(n).backgroundColor === o.good));
      tap("1 просрочка");
      assert.match(txt(tree.root), /10 декабря 2026.*Просрочено 5 000/);
      assert.equal(JSON.stringify(db), before);
    },
  );
  test(os + " • история 02 • перенос, частичная оплата и завершение", (t) => {
    auditScreen(t, os);
    const id = 124;
    const show = () => {
      screen("Deal", { id });
      tap("История");
      return txt(tree.root);
    };
    db = o.conversation(db, id, {
      key: "promise-on-top",
      kind: "Обещал заплатить",
      date: "2026-12-23",
      time: "18:00",
      amount: 5000,
      note: "После зарплаты",
    });
    db = o.postpone(db, {
      id,
      key: "promise-on-top",
      from: "2026-12-23",
      date: "2026-12-28",
    });
    db = o.record(db, id, { key: "part-1", date: o.day, value: 2000 });
    const partial = show();
    assert.match(
      partial,
      /Обещал заплатить 28 декабря5 000.*Осталось по обещанию.*3 000.*После зарплаты/,
    );
    assert.match(partial, /10 дек.*Недоплата3 000/);
    assert.equal(partial.split("После зарплаты").length, 2);
    db = o.record(db, id, { key: "part-2", date: o.day, value: 3000 });
    const paid = show();
    assert.doesNotMatch(
      paid,
      /Сегодня1 просрочка|Осталось по обещанию|Проверить оплату|Недоплата/,
    );
    assert.match(paid, /Погашено 16 декабря/);
    assert.equal(paid.split("Задержка 6 дней").length, 2);
    assert.equal(paid.split("После зарплаты").length, 2);
    tap("Только платежи и просрочки");
    assert.doesNotMatch(txt(tree.root), /Обещал|После зарплаты/);
  });
  test(os + " • история 02 • несколько просрочек и раскрытие разговора", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    d.events = d.events.filter((e) => e.date === "2026-09-10");
    d.task = null;
    db = o.conversation(db, d.id, {
      key: "call-back",
      kind: "Не дозвонились",
      date: "2026-12-17",
      time: "11:00",
      note: "Позвонить ещё раз",
    });
    screen("Deal", { id: d.id });
    tap("История");
    assert.match(
      txt(tree.root),
      /Сегодня3 просрочки67 дней.*Не дозвонились.*Позвонить ещё раз/,
    );
    assert.equal(txt(tree.root).split("Не оплачено").length, 4);
    assert.doesNotMatch(txt(tree.root), /Звонок · 17 декабря/);
    tap("Не дозвонились");
    assert.match(txt(tree.root), /Алина.*Звонок · 17 декабря в 11:00/);
    tap("Не дозвонились");
    tap("Только платежи и просрочки");
    assert.match(txt(tree.root), /Сегодня3 просрочки67 дней/);
    assert.doesNotMatch(txt(tree.root), /Позвонить|дозвонились/);
    tap("Не оплачено");
    assert.match(txt(tree.root), /10 октября 2026/);
  });
  test(os + " • история 02 • 14 декабря оплачено 5 января", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    Object.assign(d, {
      start: "2026-08-14",
      deposit: 12000,
      total: 72000,
      parts: Array(5).fill(12000),
      task: null,
      events: ["11", "10", "09"].map((month) => ({
        key: month,
        date: "2026-" + month + "-14",
        value: 12000,
      })),
    });
    db = o.conversation(db, d.id, {
      key: "promised",
      kind: "Обещал заплатить",
      date: "2026-12-23",
      time: "18:00",
      note: "В день зарплаты",
      amount: 12000,
    });
    const previous = o.day;
    t.after(() => o.setBusinessDay(previous));
    o.setBusinessDay("2027-01-05");
    db = o.record(db, d.id, {
      key: "jan5",
      date: o.day,
      value: 12000,
      method: "Перевод",
    });
    screen("Deal", { id: d.id });
    tap("История");
    const text = txt(tree.root);
    assert.match(
      text,
      /5 янв.*Платёж.*12 000.*Перевод.*Срок 14 декабря.*Задержка 22 дня.*В день зарплаты.*14 дек.*Срок платежа.*Погашено 5 января/,
    );
    assert.doesNotMatch(text, /Сегодня1 просрочка|Не оплачено|Проверить оплату/);
    tap("Только платежи и просрочки");
    assert.equal(txt(tree.root).split(o.money(12000)).length - 1, 5);
    tap("Перевод");
    assert.deepEqual(action, ["ReceiptDetail", { id: d.id, edit: "jan5" }]);
  });
  test(os + " • история 02 • одна фраза на узком экране без просрочки", (t) => {
    auditScreen(t, os);
    const rn = mocks["react-native"],
      old = rn.useWindowDimensions;
    t.after(() => {
      rn.useWindowDimensions = old;
    });
    rn.useWindowDimensions = () => ({ width: 320, height: 690, fontScale: 1 });
    const d = db.deals[2];
    db = o.conversation(db, d.id, {
      key: "on-time",
      kind: "Обещал заплатить",
      amount: 12000,
      date: "2026-12-23",
      time: "18:00",
      note: "Внесёт лично",
    });
    screen("Deal", { id: d.id });
    tap("История");
    const heading = tree.root
      .findAllByType("Text")
      .find((e) => !isHiddenPage(e) && txt(e) === "Обещал заплатить 23 декабря");
    assert(heading);
    assert.equal(Object.assign({}, ...heading.props.style).fontSize, 15);
    assert.equal(heading.props.numberOfLines, undefined);
    assert.doesNotMatch(txt(tree.root), /Сегодня1 просрочка/);
    tap("Только платежи и просрочки");
    assert.doesNotMatch(
      txt(tree.root),
      /Внесёт лично|Проверить оплату|Обещал заплатить/,
    );
    tap("Только платежи и просрочки");
    assert.match(txt(tree.root), /Внесёт лично/);
  });
  test(os + " • хронология одного договора и смена обещания", (t) => {
    auditScreen(t, os);
    db = o.conversation(db, 124, {
      key: "first-call",
      kind: "Обещал заплатить",
      date: "2026-12-23",
      time: "11:00",
      amount: 4300,
      note: "После зарплаты",
    });
    db = o.conversation(db, 124, {
      key: "next-call",
      kind: "Перезвонить",
      date: "2026-12-24",
      time: "12:30",
      note: "Сверить оплату",
    });
    db.deals[1].events.push({
      key: "other",
      date: o.day,
      note: "Чужой разговор",
    });
    db.operations = [
      { id: 123, title: "Чужая операция", date: o.day },
      {
        id: 124,
        title: "Отсрочка",
        date: "2026-12-12",
        reason: "По просьбе клиента",
      },
    ];
    const before = JSON.stringify(db);
    screen("Deal", { id: 124 });
    tap("История");
    const text = txt(tree.root);
    assert.match(
      text,
      /Сверить оплату.*Обещал заплатить 23 декабря.*После зарплаты.*4 300.*Отсрочка.*По просьбе клиента.*Платёж.*Первый платёж.*Договор/,
    );
    assert.doesNotMatch(text, /Чуж|Журнал рассрочки|История платежей/);
    assert.equal(text.split("После зарплаты").length, 2);
    tap("Отсрочка");
    assert.equal(action[0], "Operation");
    assert.equal(action[1].entry.id, 124);
    assert.equal(JSON.stringify(db), before);
  });
  test(os + " • хронология исправлений и отмены платежа", (t) => {
    auditScreen(t, os);
    const first = db.deals[0].events.find((e) => e.value);
    db = o.record(db, 124, {
      key: "fix",
      date: first.date,
      value: 4100,
      replaces: first.key,
      reason: "Ошибка в сумме",
    });
    db = o.record(db, 124, {
      key: "cancel",
      date: first.date,
      value: 0,
      replaces: "fix",
      reason: "Дубль записи",
    });
    screen("Deal", { id: 124 });
    tap("История");
    assert.match(
      txt(tree.root),
      /Запись отменена.*Дубль записи.*Исправлен платёж.*Ошибка в сумме.*Исходный платёж/,
    );
    tap("Исходный платёж");
    assert.deepEqual(action, ["ReceiptDetail", { id: 124, edit: "cancel" }]);
  });
  test(os + " • мини-график • обещание и платёж по графику независимы", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    Object.assign(d, {
      start: "2026-08-14",
      deposit: 0,
      total: 72000,
      parts: Array(6).fill(12000),
      events: ["11", "10", "09"].map((month) => ({
        key: month,
        date: "2026-" + month + "-14",
        value: 12000,
      })),
      task: null,
    });
    db = o.conversation(db, d.id, {
      kind: "Обещал заплатить",
      key: "promise",
      amount: 12000,
      date: "2026-12-23",
      time: "18:00",
      note: "После зарплаты",
    });
    const show = () => {
      screen("Deal", { id: d.id });
      return txt(tree.root);
    };
    const text = show();
    assert.match(
      text,
      /По договоруГрафик14 нояб.*Оплачено12 000.*14 дек.*Пропущен платёж12 000.*СегодняОбещал оплатить23 дек.*14 янв.*Следующий платёж12 000/,
    );
    assert.doesNotMatch(text, /Все даты|График платежей/);
    db = o.postpone(db, {
      id: d.id,
      key: "promise",
      from: "2026-12-23",
      date: "2026-12-28",
    });
    assert.match(show(), /Обещал оплатить28 дек/);
    db = o.record(db, d.id, { key: "part", date: o.day, value: 4000 });
    assert.match(
      show(),
      /Недоплата8 000.*Оплачено4 000.*Обещал оплатить28 дек/,
    );
    db = o.record(db, d.id, { key: "rest", date: o.day, value: 8000 });
    assert.doesNotMatch(show(), /Недоплата|Пропущен платёж|Обещал оплатить/);
    tap("По договору");
    assert.match(txt(tree.root), /14 января 2027/);
  });
  test(os + " • мини-график • сегодня, просроченное обещание и звонок", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    d.task.date = o.shift(o.day, -1);
    d.task.since = o.shift(o.day, -2);
    d.dates = d.parts.map((_, i) => o.shift(o.day, i - 3));
    screen("Deal", { id: d.id });
    assert.match(txt(tree.root), /Срок обещания прошёл.*СегодняК оплате5 000/);
    d.task.amount = 0;
    d.task.kind = "Перезвонить";
    screen("Deal", { id: d.id });
    assert.doesNotMatch(
      txt(tree.root),
      /обещани|Обещал оплатить|Пропущен платёж/,
    );
  });
  test(os + " • UX 02 • долг, график, частичная оплата и закрытие", () => {
    mocks["react-native"].Platform.OS = os;
    db = o.workdayDemo();
    const d = db.deals[0],
      open = () => screen("Deal", { id: d.id });
    open();
    assert.match(txt(tree.root), /Оплачено 67%/);
    assert.match(txt(tree.root), /10 дек.*Пропущен платёж5 000/);
    assert(txt(tree.root).includes("Внесено " + o.money(30000)));
    assert(txt(tree.root).includes("10 янв.Следующий платёж" + o.money(5000)));
    tap("По договору");
    assert.match(txt(tree.root), /Первый платёж/);
    tap("Обзор");
    tap("Пропущен платёж");
    assert.match(txt(tree.root), /Первый платёж/);
    d.events.unshift({ key: "ux-6500", value: 6500, date: o.day });
    open();
    assert.doesNotMatch(
      txt(tree.root),
      /Просрочено|Пропущен платёж|Обещал оплатить/,
    );
    assert(txt(tree.root).includes("Следующий платёж" + o.money(3500)));
    d.events.unshift({ key: "ux-8499", value: 8499, date: o.day });
    open();
    assert.match(txt(tree.root), /Оплачено 99%/);
    d.events.unshift({ key: "ux-1", value: 1, date: o.day });
    open();
    assert.match(txt(tree.root), /Оплачено 100%/);
    assert.doesNotMatch(txt(tree.root), /Записать платёж|Следующий платёж/);
    tap("История");
    assert.doesNotMatch(txt(tree.root), /Журнал рассрочки|История платежей/);
    assert.match(txt(tree.root), /Договор/);
    d.returned = { paid: 45000 };
    open();
    assert.doesNotMatch(txt(tree.root), /Оплачено|По договоруГрафик/);
  });
  test(
    os + " • UX 02 • длинный график, несколько просрочек и сроки одного месяца",
    () => {
      mocks["react-native"].Platform.OS = os;
      db = o.workdayDemo();
      const d = db.deals[0];
      d.deposit = 0;
      d.total = 12000;
      d.parts = Array(12).fill(1000);
      d.dates = d.parts.map((_, i) => o.shift(o.day, i - 12));
      d.events = [{ key: "ux-9000", value: 9000, date: o.day }];
      screen("Deal", { id: d.id });
      assert.match(txt(tree.root), /13 дек.*Пропущено.*3 платежа.*3 000/);
      assert.doesNotMatch(txt(tree.root), /Следующий платёж/);
      tap("Пропущено");
      assert.match(txt(tree.root), /4 декабря 2026/);
    },
  );
  test(os + " • UX 02 • период отчёта, детализация и текущие долги", () => {
    mocks["react-native"].Platform.OS = os;
    db = o.workdayDemo();
    screen("Reports");
    assert.match(txt(tree.root), /2 продажи за неделю/);
    assert.match(txt(tree.root), /14 открытых рассрочек/);
    assert.match(txt(tree.root), /4 рассрочки/);
    assert(txt(tree.root).includes("Осталось получить" + o.money(12000)));
    tap("За месяц");
    assert(txt(tree.root).includes(o.money(o.report(db, 2).received)));
    assert(txt(tree.root).includes(o.money(353700)));
    tap("11 декабря 2026 · " + o.money(27000));
    assert.equal(action[0], "Ledger");
    assert.equal(action[1].period, 2);
    assert.equal(action[1].iso, "2026-12-11");
    tap("Продажи");
    assert.deepEqual(action, ["Ledger", { sales: true, period: 2 }]);
    db.deals = [];
    screen("Reports");
    assert.match(txt(tree.root), /Нет платежей/);
    tap("Сегодня по графику");
    assert.equal(action[0], "Calendar");
  });
}
test("UX 02 • переходы на четырёх ширинах и при крупном шрифте", (t) => {
  const native = mocks["react-native"],
    dims = native.useWindowDimensions,
    os = native.Platform.OS;
  t.after(() => {
    native.Platform.OS = os;
    native.useWindowDimensions = dims;
    act(() => tree?.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  for (const platform of ["ios", "android"])
    for (const [width, fontScale] of [
      [320, 1],
      [375, 1],
      [402, 1],
      [430, 1],
      [320, 1.55],
    ]) {
      native.Platform.OS = platform;
      native.useWindowDimensions = () => ({ width, height: 832, fontScale });
      screen("Deal", { id: 124 });
      tap("Следующий платёж");
      assert.match(txt(tree.root), /Первый платёж/);
      tap("Обзор");
      tap("Записать платёж");
      assert.deepEqual(action, ["Payment", { id: 124 }]);
      tap("Действия");
      assert.match(txt(tree.root.findByType("Modal")), /Дать отсрочку/);
      tap("Закрыть меню действий");
      screen("More");
      tap("Каталог");
      assert.equal(action[0], "Catalog");
      const hasShortcut = (label) =>
        tree.root.findAllByType("Pressable").some(
          (button) => button.props.accessibilityLabel === label,
        );
      screen("Calendar");
      assert.equal(hasShortcut("Задачи"), false);
      tap("Следующий месяц");
      tap("Сегодня");
      screen("Tasks");
      assert.equal(hasShortcut("Календарь"), false);
      tap("Новая задача");
      assert.match(txt(tree.root.findByType("Modal")), /Выберите договор/);
      screen("Reports");
      tap("Сегодня");
      tap("Касса");
      assert.deepEqual(action, ["StoreCash"]);
      tap("Все записи");
      assert.deepEqual(action, ["Ledger", { period: 0 }]);
      tap("За месяц");
      tap("Касса");
      assert.deepEqual(action, ["StoreCash"]);
      tap("Все записи");
      assert.deepEqual(action, ["Ledger", { period: 2 }]);
      tap("Сегодня по графику");
      assert.deepEqual(action, ["Calendar", { back: "Отчёты" }]);
    }
});
for (const platform of ["ios", "android"])
  test(
    platform + " • Timeline • обзор, вкладка, расчёт, снятие и паспорт",
    () => {
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      screen("Deal", { id: 124 });
      tap("Действия");
      tap("Отметить прекращение платежей");
      screen(...action);
      type("Причина", "Нет ответа");
      tap("Платежи проверены");
      tap("Отметить прекращение платежей");
      assert(db.deals[0].stop);
      screen("Deal", { id: 124 });
      tap("Платежи прекращены");
      screen(...action);
      type("Причина снятия", "Уточнили даты");
      tap("Платежи проверены");
      tap("Снять отметку");
      assert(!db.deals[0].stop);
      screen("ClientCard", { id: 1 });
      tap("Премиум");
      tap("Пример по сети");
      screen(...action);
      assert(txt(tree.root).includes(o.money(28000)));
      tap("Расчёт");
      screen(...action);
      assert.match(txt(tree.root), /15 ÷ 27 × 100 ≈ 56/);
      screen("Clients");
      tap("Поиск по паспорту");
      screen(...action);
      type("Паспорт · серия и номер", "12");
      tap("Найти клиента");
      assert.match(txt(tree.root), /4 цифры/);
      screen("Shop");
      tap("Требовать паспорт");
      tap("Сохранить");
      assert(db.shop.passportRequired);
    },
  );
for (const platform of ["ios", "android"])
  test(
    platform + " • Паспорт • три результата и сверка на выдаче",
    async () => {
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      const label = "Паспорт · серия и номер";
      const lookup = async (n) => {
        screen("Clients", { pick: true });
        tap("Поиск по паспорту");
        assert.deepEqual(action, ["PassportSearch", { pick: true }]);
        screen(...action);
        type(label, "0000 00000" + n);
        await act(async () => tap("Найти клиента"));
        assert(!JSON.stringify(action).includes("000000000" + n));
        assert.equal(tree.root.findByType("TextInput").props.value, "");
      };
      await lookup(1);
      assert.match(txt(tree.root), /Амир Алиев/);
      assert.match(txt(tree.root), /15 из 27/);
      tap("Паспорт сверен · К товарам");
      assert.equal(action[0], "Catalog");
      await lookup(2);
      assert.match(txt(tree.root), /9 из 10/);
      tap("Добавить клиента");
      assert(!JSON.stringify(action).includes("0000000002"));
      screen(...action);
      assert(
        tree.root
          .findAllByType("TextInput")
          .some((x) => x.props.value === "0000 000002"),
      );
      await lookup(3);
      tap("Новый клиент");
      screen(...action);
      type("Имя и фамилия", "Учебный клиент");
      type("Телефон", "+70000000085");
      await act(async () => tap("Сохранить"));
      assert(db.clients[0].hasPassport);
      assert(!JSON.stringify(db).includes("0000000003"));
      db = o.workdayDemo();
      screen("Shop");
      tap("Требовать паспорт");
      tap("Сохранить");
      const count = db.deals.length;
      screen("Checkout", { clientId: 1, item: 2, qty: 1, variant: 0 });
      tap("Сохранить и выйти");
      screen("Drafts");
      tap("Продолжить");
      screen(...action);
      tap("Записать рассрочку");
      type(label, "0000 000002");
      await act(async () => tap("Сверить паспорт"));
      assert.match(txt(tree.root), /Паспорт не совпадает/);
      assert.equal(db.deals.length, count);
      type(label, "0000 000001");
      await act(async () => tap("Сверить паспорт"));
      tap("Записать рассрочку");
      assert.equal(db.deals.length, count + 1);
    },
  );

test("5.2.1 • остаток изменился, ввод сохранён, закрытие требует нового решения", (t) => {
  const saved = db;
  t.after(() => {
    db = saved;
    accountTest = undefined;
    act(() => tree?.unmount());
    tree = null;
  });
  for (const kind of ["part", "paid", "price", "pricePaid"]) {
    const price = kind.startsWith("price"),
      closed = kind === "paid" || kind === "pricePaid";
    db = o.workdayDemo();
    const id = 124,
      d = db.deals.find((x) => x.id === id);
    Object.assign(d, {
      total: 100000,
      deposit: price ? 90000 : 70000,
      parts: price ? [10000] : [10000, 10000, 10000],
      dates: undefined,
      events: [],
    });
    const calls = [];
    accountTest = {
      db,
      commit: {
        remote: (cmd, done, issue) => {
          calls.push(cmd);
          if (calls.length === 1) {
            accountTest.db = o.record({ ...db, actingAs: "Диана" }, id, {
              key: "other",
              date: o.day,
              value: closed ? o.summary(d).rest : price ? 2000 : 20000,
              method: "Карта",
            });
            tree.update(
              React.createElement(Wrapper, {
                name: price ? "Settlement" : "Payment",
                params: { id },
              }),
            );
            issue("Договор изменился", accountTest.db);
          } else done(accountTest.db);
        },
      },
    };
    screen(price ? "Settlement" : "Payment", { id });
    if (price) {
      type("Причина изменения", "Согласовано");
      tap("Проверить");
      tap("Отмена");
      assert.equal(calls.length, 0);
      tap("Проверить");
      tap("Изменить цену и закрыть");
    } else {
      type("Сумма в рублях", "15000");
      tap("Проверить запись");
      tap("Записать платёж");
    }
    assert.equal(calls.length, 1);
    assert(
      txt(tree.root).includes(
        closed
          ? "Рассрочка погашена"
          : price
            ? "Получен платёж"
            : "Сверх остатка",
      ),
      kind + " " + txt(tree.root).slice(-220),
    );
    tap("Последние платежи");
    assert.match(txt(tree.root), /Диана/);
    assert.match(txt(tree.root), /Карта/);
    if (closed) {
      tap("К рассрочке");
      assert.equal(calls.length, 1);
      continue;
    }
    if (price) {
      tap("Пересчитать цену");
      assert(
        tree.root
          .findAllByType("TextInput")
          .some((x) => x.props.value === "Согласовано"),
      );
      tap("Проверить");
      assert.match(txt(tree.root), /92.000/);
      assert.equal(calls.length, 1);
      tap("Изменить цену и закрыть");
      assert.equal(calls[1].data.value, 92000);
      assert.equal(calls[1].data.reason, "Согласовано");
    } else {
      tap("Вернуться к вводу");
      assert(
        tree.root
          .findAllByType("TextInput")
          .some((x) => x.props.value === "15000"),
      );
      assert.throws(() => tap("Проверить запись"));
      type("Сумма в рублях", "10000");
      tap("Проверить запись");
      tap("Записать платёж");
      assert.equal(calls[1].data.event.value, 10000);
      assert.notEqual(calls[0].data.event.key, calls[1].data.event.key);
    }
    assert.equal(calls.length, 2);
  }
});

test("Вход без скачка • медленный ответ не меняет открытую форму и не отправляет СМС", async (t) => {
  let finish,
    calls = 0;
  const client = {
    health: () => {
      calls++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  };
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  act(() => {
    tree?.unmount();
    tree = create(React.createElement(o.Welcome, { navigation: nav, client }));
  });
  assert.equal(calls, 1);
  tap("Я владелец");
  act(() =>
    tree.update(React.createElement(o.OwnerStart, { navigation: nav, client })),
  );
  const first = txt(tree.root);
  assert.doesNotMatch(first, /Проверяем подключение/);
  type("Номер телефона", "+70000000028");
  await act(async () => finish({ ownerSms: false }));
  assert.equal(txt(tree.root), first);
  assert.equal(calls, 1);
  await act(async () =>
    tree.root
      .findAllByType("Pressable")
      .find((b) => txt(b) === "Продолжить")
      .props.onPress(),
  );
  assert.deepEqual(action, [
    "AccountAccess",
    { mode: "login", phone: "+70000000028" },
  ]);
});

for (const platform of ["ios", "android"]) {
  test(
    platform + " • карточки без скачка • общая шапка и выбор клиента",
    (t) => {
      const old = db,
        rn = mocks["react-native"],
        os = rn.Platform.OS;
      t.after(() => {
        db = old;
        rn.Platform.OS = os;
        act(() => tree.unmount());
        tree = null;
      });
      rn.Platform.OS = platform;
      db = o.workdayDemo();
      screen("Deal", { id: 124 });
      const btn = (label) =>
        tree.root
          .findAllByType("Pressable")
          .find((e) => e.props.accessibilityLabel === label);
      const head = btn("Данные договора");
      const title = txt(head);
      const profile = btn(
        "Профиль · " + db.deals.find((x) => x.id === 124).client,
      );
      assert(profile);
      for (const label of ["График", "История", "Товар", "Обзор"]) {
        tap(label);
        assert.equal(txt(head), title);
        assert.equal(btn(profile.props.accessibilityLabel) === profile, true);
      }
      tap("График");
      tap(profile.props.accessibilityLabel);
      assert.equal(action[0], "ClientCard");
      screen(...action);
      for (const label of ["Разговоры", "Премиум", "Рассрочки"]) {
        tap(label);
        assert.match(txt(tree.root), /Остаток в нашем магазине/);
        assert(btn("Новая рассрочка"));
      }
      screen("ClientCard", { id: 1, premium: true, pick: true });
      assert.match(txt(tree.root), /Остаток в нашем магазине/);
      assert.equal(
        tree.root
          .findAllByType("Pressable")
          .filter((b) => txt(b) === "Выбрать клиента").length,
        1,
      );
    },
  );
  test(
    platform + " • жест вкладок • два направления, края, отмена, прокрутка",
    (t) => {
      const old = db,
        rn = mocks["react-native"],
        os = rn.Platform.OS;
      t.after(() => {
        db = old;
        rn.Platform.OS = os;
        act(() => tree.unmount());
        tree = null;
      });
      rn.Platform.OS = platform;
      db = o.workdayDemo();
      const selected = () =>
        tree.root
          .findAllByType("Pressable")
          .filter(
            (e) =>
              e.props.accessibilityRole === "tab" &&
              e.props.accessibilityState.selected,
          )
          .map(txt);
      const pager = () => tree.root.findByType("Pager").props;
      const drag = (position, end) => {
        const p = pager();
        act(() => {
          p.onScrollBeginDrag(pagerEvent(position * 393));
          p.onScroll({ contentOffset: { x: position * 393 } });
        });
        act(() => {
          p.onMomentumScrollEnd(pagerEvent(end * 393));
        });
      };
      screen("Deal", { id: 124 });
      assert(
        pager().pagingEnabled &&
          pager().horizontal &&
          pager().directionalLockEnabled,
      );
      assert.equal(pager().bounces, platform === "ios");
      const edge = tree.root.findAllByProps({ testID: "native-back-edge" });
      assert.equal(edge.length, platform === "ios" ? 1 : 0);
      if (edge.length) {
        assert.equal(edge[0].props.pointerEvents, "box-only");
        assert.equal(edge[0].findAllByType("Pager").length, 0);
        assert.equal(
          tree.root
            .findByType("Pager")
            .findAllByProps({ testID: "native-back-edge" }).length,
          0,
        );
      }
      assert(
        !tree.root
          .findAllByType("View")
          .some((n) => n.props.onMoveShouldSetResponderCapture),
      );
      const pages = () =>
        tree.root
          .findAllByType("View")
          .filter((n) => n.props.testID?.startsWith("card-page-"));
      assert.equal(pages().length, 4);
      const overview = pages()[0];
      drag(0.45, 0);
      assert.deepEqual(selected(), ["Обзор"]);
      drag(0.6, 1);
      assert.deepEqual(selected(), ["График"]);
      assert.equal(pages()[0], overview);
      assert(pages()[0].props.accessibilityElementsHidden);
      assert.equal(pages()[1].props.accessibilityElementsHidden, false);
      assert.equal(tree.root.findByType("ScrollView").props.scrollsToTop, true);
      drag(1.4, 2);
      assert.deepEqual(selected(), ["История"]);
      drag(1.3, 1);
      assert.deepEqual(selected(), ["График"]);
      tap("Товар");
      drag(3, 3);
      assert.deepEqual(selected(), ["Товар"]);
      screen("ClientCard", { id: 1 });
      assert.equal(pages().length, 3);
      assert.equal(
        tree.root.findByType("ScrollView").props.stickyHeaderIndices,
        undefined,
      );
      drag(0.5, 1);
      assert.deepEqual(selected(), ["Разговоры"]);
      drag(1.5, 2);
      assert.deepEqual(selected(), ["Премиум"]);
      drag(1.5, 1);
      assert.deepEqual(selected(), ["Разговоры"]);
      holdPage = true;
      t.after(() => {
        holdPage = false;
      });
      tap("Рассрочки");
      tap("Премиум");
      act(() => pager().onMomentumScrollEnd(pagerEvent(0)));
      assert.deepEqual(selected(), ["Разговоры"]);
      act(() => pager().onMomentumScrollEnd(pagerEvent(786)));
      assert.deepEqual(selected(), ["Премиум"]);
      tap("Рассрочки");
      drag(1.6, 1);
      assert.deepEqual(selected(), ["Разговоры"]);
      act(() => pager().onLayout({ nativeEvent: { layout: { width: 320 } } }));
      assert.equal(pageCommands.at(-1).x, 320);
      assert.equal(pageCommands.at(-1).animated, false);
      act(() => pager().onMomentumScrollEnd(pagerEvent(0, 393)));
      assert.deepEqual(selected(), ["Разговоры"]);
    },
  );
}

test("Вход без скачка • смена сервера, потеря связи и уход со страницы", async (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  let requests = 0;
  const request = async () => {
    requests++;
  };
  const visit = async (client) => {
    await act(async () => {
      tree?.unmount();
      tree = create(
        React.createElement(o.Welcome, { navigation: nav, client }),
      );
    });
    act(() =>
      tree.update(
        React.createElement(o.OwnerStart, { navigation: nav, client, request }),
      ),
    );
  };
  await visit({ health: async () => ({ ownerSms: true }) });
  assert.match(txt(tree.root), /Получить код/);
  await visit({
    health: async () => {
      throw Error("timeout");
    },
  });
  tap("Войти по паролю");
  assert.equal(action[1].mode, "login");
  let finish;
  await visit({
    health: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  type("Номер телефона", "+70000000028");
  tap("Продолжить");
  act(() => tree.unmount());
  await act(async () => finish({ ownerSms: true }));
  assert.equal(requests, 0);
});

test("Жест вкладок • крупный шрифт, уменьшение движения, возврат пальца", (t) => {
  const rn = mocks["react-native"],
    dims = rn.useWindowDimensions;
  t.after(() => {
    rn.useWindowDimensions = dims;
    act(() => tree.unmount());
    tree = null;
  });
  rn.useWindowDimensions = () => ({ width: 320, fontScale: 1.6, height: 640 });
  let selected = 1;
  act(() => {
    tree?.unmount();
    tree = create(
      React.createElement(
        o.Effects.Provider,
        { value: { reduceMotion: true } },
        React.createElement(o.CardTabs, {
          labels: ["Обзор", "График", "История"],
          children: (i) => React.createElement("Text", null, String(i)),
          index: 1,
          set: (i) => {
            selected = i;
          },
        }),
      ),
    );
  });
  const p = tree.root.findByType("Pager").props;
  act(() => p.onMomentumScrollEnd(pagerEvent(320, 320)));
  assert.equal(selected, 1);
  tap("История");
  assert.equal(pageCommands.at(-1).animated, false);
  assert.equal(pageCommands.at(-1).x, 640);
  assert.equal(selected, 2);
});

for (const platform of ["ios", "android"])
  test(platform + " • 5.5 • сверка дня и перенос обещания", (t) => {
    const old = db,
      rn = mocks["react-native"],
      os = rn.Platform.OS;
    t.after(() => {
      db = old;
      rn.Platform.OS = os;
      act(() => tree.unmount());
      tree = null;
    });
    rn.Platform.OS = platform;
    db = o.workdayDemo();
    const before = JSON.stringify(db);
    screen("StoreCash");
    assert.match(txt(tree.root), /Чистый приток/);
    assert(txt(tree.root).includes("Способ не указан" + o.money(6300)));
    tap("Журнал дня");
    screen(...action);
    assert.match(txt(tree.root), /Журнал дня/);
    screen("PracticeDay");
    for (let i = 0; i < 9; i++) tap("Следующий шаг");
    for (const value of [93000, 3000, 20000, 15000, 55000, 90000])
      assert(txt(tree.root).includes(o.money(value)));
    const reduction = tree.root
      .findAllByType("Text")
      .find((e) => txt(e) === o.money(-10000));
    assert.equal(Object.assign({}, ...reduction.props.style).flexShrink, 0);
    assert(!txt(tree.root).includes("Способ не указан"));
    tap("Журнал дня");
    assert.match(txt(tree.root), /Платёж найден/);
    tap("К сверке");
    tap("Начать заново");
    assert.equal(JSON.stringify(db), before);
    const id = db.deals[0].id;
    db = o.conversation(db, id, {
      kind: "Обещал заплатить",
      key: "promise",
      date: o.day,
      amount: 5000,
      time: "16:00",
    });
    screen("TaskDetail", { id });
    tap("Перенести срок");
    tap("Сохранить новый срок");
    assert.equal(db.deals[0].task.date, o.shift(o.day, 1));
    assert.equal(o.taskFor(db.deals[0]).left, 5000);
  });

test("5.5 • учебный излишек отдельно до явной выдачи", (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  const before = JSON.stringify(db);
  screen("PracticeChange");
  assert.match(txt(tree.root), /К зачёту/);
  tap("Проверить возврат");
  tap("Назад к сверке");
  assert.match(txt(tree.root), /К зачёту/);
  tap("Проверить возврат");
  tap("Выдал " + o.money(5000) + " наличными");
  assert.match(txt(tree.root), /Сверка завершена/);
  assert.match(txt(tree.root), /Осталось вернуть0/);
  assert.equal(JSON.stringify(db), before);
});

test("5.3 • учебные переходы не меняют доступ и не удаляют магазин", (t) => {
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
  });
  const before = JSON.stringify(db);
  const open = (label) => {
    tap(label);
    screen(...action);
  };
  screen("More");
  open("Учебные сценарии доступа");
  open("Удалить аккаунт");
  assert.doesNotMatch(txt(tree.root), /Запросить удаление/);
  open("Проверить передачу");
  open("Передать на подтверждение");
  assert.match(txt(tree.root), /Ожидаем ответа/);
  screen("PracticeAccess");
  open("Удалить аккаунт");
  open("Магазин уже передан");
  open("Запросить удаление");
  assert.match(txt(tree.root), /Учебная заявка/);
  screen("PracticeAccess");
  open("Первый вход");
  tap("Сменить учебный пароль");
  assert.match(txt(tree.root), /Проверьте длину/);
  type("Новый пароль", "пример-пароля");
  type("Повторите пароль", "пример-пароля");
  open("Сменить учебный пароль");
  assert.match(txt(tree.root), /Пароль обновлён/);
  assert.equal(JSON.stringify(db), before);
});

function assistantFixture() {
  db = o.initial();
  db.deals[0] = {
    ...db.deals[0],
    total: 100000,
    deposit: 70000,
    parts: [10000, 10000, 10000],
    dates: ["2026-12-10", "2027-01-10", "2027-02-10"],
    events: [{ date: o.day, key: "last", value: 7000, method: "Наличные" }],
  };
  return db;
}
const promptCancel =
  "Последние 7 000 ₽ клиент не оплачивал. Пересчитай остаток.";
test("Помощник • проверка трёх сумм, редактирование и одна отмена без выдачи", async () => {
  const before = assistantFixture();
  screen("Deal", { id: 124 });
  tap("ИИ");
  type("Напишите задачу", promptCancel);
  tap("Отправить");
  for (const n of [23000, 30000, 3000, 10000, 77000, 70000])
    assert(txt(tree.root.findByType("Modal")).includes(o.money(n)));
  tap("Изменить запрос");
  assert.equal(before, db);
  tap("Отправить");
  const cancel = tree.root
    .findAllByType("Pressable")
    .find((e) => txt(e).startsWith("Отменить запись на"));
  await act(async () => {
    cancel.props.onPress();
    cancel.props.onPress();
  });
  assert(txt(tree.root).includes("Запись отменена"));
  const s = o.summary(db.deals[0]);
  assert.deepEqual([s.rest, s.late, s.paid], [30000, 10000, 70000]);
  assert.equal(db.deals[0].events[0].previous.key, "last");
  assert.deepEqual(db.deals.slice(1), before.deals.slice(1));
  tap("История платежей");
  assert.deepEqual(action, ["ReceiptHistory", { id: 124 }]);
});
test("Помощник • из профиля выбор договора, остаток и подтверждение звонка", async () => {
  const start = assistantFixture();
  screen("ClientCard", { id: 1 });
  tap("ИИ");
  tap("iPhone 16 · № 124");
  type("Напишите задачу", "Покажи остаток");
  tap("Отправить");
  assert(txt(tree.root.findByType("Modal")).includes(o.money(23000)));
  tap("Изменить запрос");
  type("Напишите задачу", "Напомни завтра в 14:35 позвонить клиенту");
  tap("Отправить");
  assert.equal(start, db);
  await act(async () => tap("Создать задачу"));
  assert.equal(db.deals[0].task.time, "14:35");
  assert.equal(db.deals[0].task.date, "2026-12-17");
  assert.deepEqual(db.deals.slice(1), start.deals.slice(1));
});
test("Хронология • старая версия без даты остаётся доступной", (t) => {
  auditScreen(t, "ios");
  assistantFixture();
  db.deals[0].events[0].previous = { key: "old", value: 7000 };
  screen("Deal", { id: 124 });
  tap("История");
  assert.match(txt(tree.root), /Договор.*Без даты.*Исходный платёж/);
  tap("Исходный платёж");
  screen(...action);
  assert.match(txt(tree.root), /Без даты/);
  assert.doesNotMatch(txt(tree.root), /Invalid Date/);
});
test("Помощник • чужие суммы, двусмысленные запросы, перенос, активная задача и сотрудник", () => {
  const start = assistantFixture();
  screen("Deal", { id: 124 });
  tap("ИИ");
  for (const q of [
    promptCancel.replace("7 000", "8 000"),
    promptCancel + " Другой клиент",
    "Напомни завтра в 25:00 позвонить клиенту",
    "Не отменяй последний платёж",
  ]) {
    type("Напишите задачу", q);
    tap("Отправить");
    assert(!/Отменить запись на|Создать задачу/.test(txt(tree.root)));
  }
  assert.equal(start, db);
  for (const add of [
    { transferred: true },
    { related: 22 },
    { previous: { key: "x", value: 7000 } },
  ]) {
    assistantFixture();
    Object.assign(db.deals[0].events[0], add);
    screen("Deal", { id: 124 });
    tap("ИИ");
    tap("Проверить последний платёж");
    assert(!txt(tree.root).includes("Отменить запись на"));
  }
  db = o.workdayDemo();
  screen("Deal", { id: 124 });
  tap("ИИ");
  tap("Напомнить о звонке");
  tap("Отправить");
  assert(!txt(tree.root).includes("Создать задачу"));
  db = { ...db, member: { rights: [] } };
  screen("Deal", { id: 124 });
  assert(!txt(tree.root).includes("ИИ"));
});
test("Помощник • повтор, потеря ответа, блокировка и отсутствие текста в команде", async () => {
  const before = assistantFixture(),
    calls = [];
  const commit = {
    remote: async (c) => {
      calls.push(c);
    },
  };
  try {
    accountTest = { commit };
    screen("Deal", { id: 124 });
    tap("ИИ");
    type("Напишите задачу", promptCancel);
    tap("Отправить");
    const button = tree.root
      .findAllByType("Pressable")
      .find((e) => txt(e).startsWith("Отменить запись на"));
    await act(async () => {
      button.props.onPress();
      button.props.onPress();
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].data.event.replaces, "last");
    assert.equal(calls[0].data.event.value, 0);
    assert(!JSON.stringify(calls).includes(promptCancel));
    assert(!txt(tree.root).includes("Запись отменена"));
    assert.equal(before, db);
    accountTest = { pendingDeals: [124] };
    screen("Deal", { id: 124 });
    tap("ИИ");
    assert(!txt(tree.root).includes("Проверить последний платёж"));
  } finally {
    accountTest = undefined;
  }
});
test("Помощник • не применяет предварительный расчёт к изменённым данным", async () => {
  assistantFixture();
  screen("Deal", { id: 124 });
  tap("ИИ");
  tap("Проверить последний платёж");
  tap("Отправить");
  const before = { ...db, shop: { name: "Другой магазин" } };
  db = before;
  await act(async () => tap("Отменить запись на"));
  assert.equal(db, before);
  assert(!txt(tree.root).includes("Запись отменена"));
});
test("Помощник • микрофон по нажатию, отказ, остановка, воспроизведение и очистка", async () => {
  const before = assistantFixture(),
    calls = [];
  let allowed = false;
  const audio = mocks["expo-audio"];
  const rec = {
    prepareToRecordAsync: async () => {},
    uri: "file:///voice.m4a",
    record: (opts) => calls.push(opts.forDuration),
    stop: async () => calls.push("stop"),
  };
  Object.assign(audio, {
    useAudioRecorder: () => rec,
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorderState: () => ({ durationMillis: 6000 }),
    setAudioModeAsync: async () => {},
    requestRecordingPermissionsAsync: async () => {
      calls.push("ask");
      return { granted: allowed };
    },
    useAudioPlayer: () => ({
      seekTo: async () => {},
      play: () => calls.push("play"),
    }),
  });
  mocks["expo-file-system"].File = class {
    delete() {
      calls.push("delete");
    }
    get exists() {
      return true;
    }
  };
  screen("Deal", { id: 124 });
  tap("ИИ");
  assert.deepEqual(calls, []);
  await act(async () => tap("Голос"));
  assert(txt(tree.root).includes("доступ к микрофону"));
  allowed = true;
  await act(async () => tap("Голос"));
  assert(txt(tree.root).includes("00:06"));
  await act(async () => tap("Остановить"));
  await act(async () => tap("Прослушать"));
  tap("Закрыть");
  assert.deepEqual(calls, ["ask", "ask", 60, "stop", "play", "delete"]);
  assert.equal(db, before);
});
test("Помощник • редактируемые подсказки, пример без знака рубля и отмена окна", () => {
  const before = assistantFixture();
  screen("Deal", { id: 124 });
  tap("ИИ");
  tap("Проверить последний платёж");
  assert(tree.root.findByType("TextInput").props.value.includes("7 000"));
  type(
    "Напишите задачу",
    "Последние 7000 клиент не оплачивал. Пересчитай остаток",
  );
  tap("Отправить");
  assert(txt(tree.root).includes("Отменить запись на"));
  tap("Закрыть");
  tap("ИИ");
  tap("Напомнить о звонке");
  assert(tree.root.findByType("TextInput").props.value.includes("11:00"));
  tap("Закрыть");
  assert.equal(db, before);
});
test("Жест вкладок • движение индикатора до выбора, RTL и отмена на границе", (t) => {
  const rn = mocks["react-native"];
  const old = db;
  t.after(() => {
    delete rn.I18nManager;
    db = old;
    act(() => tree.unmount());
    tree = null;
  });
  db = o.workdayDemo();
  rn.I18nManager = { isRTL: true };
  screen("ClientCard", { id: 1, tab: 1 });
  const pager = () => tree.root.findByType("Pager").props;
  const headers = tree.root
    .findAllByType("Pressable")
    .filter((x) => x.props.accessibilityRole === "tab");
  act(() =>
    headers.forEach((b, i) =>
      b.props.onLayout({
        nativeEvent: {
          layout: { x: 240 - i * 110, y: 0, width: 96, height: 48 },
        },
      }),
    ),
  );
  const line = () =>
    tree.root.findByType("AnimatedView").props.style[1].transform[0].translateX;
  assert.equal(line(), 130);
  const drag = (x) => act(() => pager().onScroll({ contentOffset: { x } }));
  drag(393 / 2);
  assert.equal(line(), 75);
  assert(headers[1].props.accessibilityState.selected);
  act(() => pager().onMomentumScrollEnd(pagerEvent(393)));
  assert.equal(line(), 130);
  act(() => pager().onScrollEndDrag(pagerEvent(0)));
  assert(headers[2].props.accessibilityState.selected);
  tap("Рассрочки");
  assert.equal(pageCommands.at(-1).x, 786);
});

for (const platform of ["ios", "android"]) {
  test(
    platform + " • Ещё без вложенных разделов и смена номера на месте",
    (t) => {
      const previous = nav.goBack,
        old = db;
      const os = mocks["react-native"].Platform.OS;
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      let backs = 0;
      nav.goBack = () => backs++;
      t.after(() => {
        nav.goBack = previous;
        db = old;
        mocks["react-native"].Platform.OS = os;
        act(() => tree.unmount());
        tree = null;
      });
      for (const [label, route] of [
        ["Мой магазин", "Shop"],
        ["Мой аккаунт", "Account"],
        ["Сотрудники", "Team"],
        ["Настройки", "Section"],
      ]) {
        screen("More");
        tap(label);
        assert.equal(action[0], route);
        screen(...action);
        action = null;
        if (route === "Shop")
          assert.doesNotMatch(txt(tree.root), /Перейти в аккаунт|ВЛАДЕЛЕЦ/);
        if (route === "Account") {
          assert.doesNotMatch(
            txt(tree.root),
            /Настройки|Сотрудники|Учебные сценарии доступа/,
          );
          type("Имя владельца", "Тест");
          tap("Изменить номер для входа");
          type("Новый номер для входа", "+70000000090");
          tap("Продолжить");
          type("Код", "0000");
          tap("Изменить номер");
          assert.match(txt(tree.root), /Проверьте учебный код/);
          tap("Отменить смену номера");
          assert.equal(action, null);
          assert.ok(
            tree.root
              .findAllByType("TextInput")
              .some((e) => e.props.value === "Тест"),
          );
        }
        tap(route === "Shop" ? "Отмена" : "Ещё");
      }
      assert.equal(backs, 4);
    },
  );
  test(
    platform + " • быстрый вход в демоверсию и выход без регистрации",
    (t) => {
      const old = db,
        os = mocks["react-native"].Platform.OS;
      mocks["react-native"].Platform.OS = platform;
      let entries = 0,
        exits = 0;
      t.after(() => {
        db = old;
        mocks["react-native"].Platform.OS = os;
        accountTest = undefined;
        act(() => tree.unmount());
        tree = null;
      });
      for (const returning of [false, true]) {
        act(() => {
          tree?.unmount();
          tree = create(
            React.createElement(o.Welcome, {
              navigation: nav,
              returning,
              openDemo: () => entries++,
            }),
          );
        });
        action = null;
        tap("Открыть демоверсию");
        assert.equal(action, null);
      }
      assert.equal(entries, 2);
      db = o.quickDemoStores(null).shops[0];
      accountTest = { quickDemo: true, logout: () => exits++ };
      screen("Deals");
      assert.match(txt(tree.root), /Демоверсия/);
      screen("More");
      tap("Выйти из демоверсии");
      assert.equal(exits, 1);
      accountTest = { remote: true };
      screen("More");
      assert.doesNotMatch(
        txt(tree.root),
        /Выйти из демоверсии|Учебные сценарии доступа/,
      );
    },
  );
}
test("Изоляция быстрой демоверсии • только один учебный магазин", () => {
  const sample = o.quickDemoStores(null);
  assert.equal(sample.active, 0);
  assert.ok(sample.shops[0].deals.length > 0);
  sample.shops[0].shop = { name: "Учебный" };
  sample.active = null;
  assert.equal(o.quickDemoStores(sample).shops[0].shop.name, "Учебный");
  assert.equal(o.quickDemoStores(sample).active, 0);
  assert.throws(() =>
    o.quickDemoStores({
      ...sample,
      shops: [{ ...sample.shops[0], demo: false }],
    }),
  );
  assert.throws(() =>
    o.quickDemoStores({ ...sample, shops: [...sample.shops, ...sample.shops] }),
  );
});

for (const platform of ["ios", "android"]) {
  test(
    platform + " • Glass 02 • просрочки через «К оплате», архив и возврат к поиску",
    (t) => {
      const previous = db,
        os = mocks["react-native"].Platform.OS;
      t.after(() => {
        act(() => tree.unmount());
        tree = null;
        db = previous;
        mocks["react-native"].Platform.OS = os;
      });
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      screen("Deals");
      assert.doesNotMatch(txt(tree.root), /Архив/);
      assert.doesNotMatch(txt(tree.root), /Открытые|Просрочка|Только с просрочкой/);
      assert(!tree.root.findAllByType("Pressable").some(b => b.props.accessibilityRole === "tab"));
      assert.match(txt(tree.root), /Просрочено/);
      tap("К ОПЛАТЕ");
      assert.match(txt(tree.root), /Все открытые · 14Только с просрочкой · 4/);
      tap("Только с просрочкой");
      assert.equal((txt(tree.root).match(/Просрочено/g) || []).length, 4);
      const main = tree;
      tree = null;
      screen("More");
      tap("Архив рассрочек");
      assert.equal(action[0], "DealArchive");
      screen(...action);
      assert.match(txt(tree.root), /Установка котла/);
      type("Клиент, телефон или товар", "iPhone");
      assert.match(txt(tree.root), /Ничего не найдено/);
      type("Клиент, телефон или товар", "котла");
      tap("Установка котла");
      assert.deepEqual(action, ["Deal", { id: 120, fromArchive: true }]);
      const archive = tree;
      tree = null;
      screen(...action);
      assert.match(txt(tree.root), /Архив/);
      act(() => tree.unmount());
      tree = archive;
      assert.equal(tree.root.findByType("TextInput").props.value, "котла");
      act(() => tree.unmount());
      tree = main;
      assert.match(txt(tree.root), /Только с просрочкой/);
      tap("Сортировка");
      assert(tree.root.findAllByType("Pressable").some(
        b => txt(b).startsWith("Только с просрочкой") && b.props.accessibilityState?.selected,
      ));
      tap("Все открытые");
      assert.doesNotMatch(txt(tree.root), /Только с просрочкой/);
      db = { ...db, deals: [] };
      screen("DealArchive");
      assert.match(txt(tree.root), /Архив пуст/);
      assert.doesNotMatch(txt(tree.root), /Первая продажа/);
    },
  );
  test(
    platform + " • Glass 02 • свайп на строке графика не становится нажатием",
    (t) => {
      const previous = db,
        os = mocks["react-native"].Platform.OS;
      t.after(() => {
        act(() => tree.unmount());
        tree = null;
        db = previous;
        mocks["react-native"].Platform.OS = os;
      });
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      screen("Deal", { id: 124 });
      const graph = tree.root
        .findAllByType("Pressable")
        .find((b) => b.props.accessibilityLabel?.startsWith("По договору."));
      const event = (x) => ({ nativeEvent: { pageX: x, pageY: 401 } });
      act(() => {
        graph.props.onTouchStart?.(event(70));
        graph.props.onTouchMove?.(event(240));
        graph.props.onPress(event(330));
      });
      assert.match(txt(tree.root), /Записать платёж/);
      act(() => {
        graph.props.onTouchStart?.(event(70));
        graph.props.onPress(event(72));
      });
      assert.match(txt(tree.root), /Первый платёж.*10 февраля 2027/);
    },
  );
}

for (const platform of ["ios", "android"]) {
  test(
    platform + " • клавиатура K01–K07 • поля, сводка и закрытие без записи",
    (t) => {
      const rn = mocks["react-native"],
        previous = db,
        os = rn.Platform.OS,
        oldAction = action,
        oldDismiss = rn.Keyboard.dismiss;
      t.after(() => {
        act(() => tree.unmount());
        tree = null;
        db = previous;
        rn.Platform.OS = os;
        action = oldAction;
        rn.Keyboard.dismiss = oldDismiss;
      });
      rn.Platform.OS = platform;
      let dismissed = 0;
      rn.Keyboard.dismiss = () => {
        dismissed++;
      };
      db = o.workdayDemo();
      const input = (label) =>
        tree.root
          .findAllByType("TextInput")
          .find((n) => n.props.accessibilityLabel === label).props;
      const focus = (label) => act(() => input(label).onFocus());
      const arrow = (label) =>
        tree.root
          .findAllByType("Pressable")
          .find((n) => n.props.accessibilityLabel === label).props;
      screen("Calculator");
      focus("Стоимость, ₽");
      assert.match(txt(tree.root), /Поле 1 из 4/);
      assert(arrow("Предыдущее поле").disabled);
      if (platform === "ios") {
        const area = tree.root.findByType("KeyboardAvoidingView");
        assert.equal(area.props.behavior, "padding");
        assert.equal(input("Платежей").returnKeyType, "default");
        const scroll = area.findByType("ScrollView");
        assert.equal(scroll.props.automaticallyAdjustKeyboardInsets, false);
        assert.doesNotMatch(txt(scroll), /Поле 1 из 4/);
        assert.match(txt(area), /Поле 1 из 4/);
      }
      type("Стоимость, ₽", "55555");
      type("Первый платёж, ₽", "11111");
      type("Платежей", "6");
      type("Наценка за срок, %", "15");
      assert(txt(tree.root).includes(o.money(8518)));
      assert.doesNotMatch(txt(tree.root), /Итого к оплате/);
      focus("Платежей");
      type("Платежей", "58856");
      assert.match(txt(tree.root), /От 1 до 120.*Проверьте поля.*Поле 3 из 4/);
      type("Платежей", "6");
      focus("Наценка за срок, %");
      assert.equal(input("Наценка за срок, %").keyboardType, "decimal-pad");
      assert(arrow("Следующее поле").disabled);
      type("Наценка за срок, %", "15,5");
      assert(txt(tree.root).includes(o.money(8555)));
      type("Наценка за срок, %", "15");
      tap("Готово");
      assert.equal(input("Платежей").value, "6");
      for (const n of [8521, 6667, 51111, 62222])
        assert(txt(tree.root).includes(o.money(n)));
      screen("ClientForm");
      focus("Имя и фамилия");
      assert.match(txt(tree.root), /Поле 1 из 3/);
      assert.equal(input("Имя и фамилия").returnKeyType, "next");
      focus("Телефон");
      assert.match(txt(tree.root), /Поле 2 из 3/);
      assert.equal(input("Телефон").keyboardType, "phone-pad");
      tap("Готово");
      screen("Payment", { id: 124 });
      const initial = db,
        before = action,
        rest = o.summary(db.deals.find((d) => d.id === 124)).rest;
      focus("Сумма в рублях");
      type("Сумма в рублях", "5000");
      assert.match(txt(tree.root), /Поле 1 из 1/);
      assert(
        txt(tree.root).includes("Остаток после платежа" + o.money(rest - 5000)),
      );
      tap("Готово");
      assert.equal(input("Сумма в рублях").value, "5000");
      assert.equal(db, initial);
      assert.equal(action, before);
      assert(dismissed >= 3);
      screen("Deals");
      assert.equal(
        tree.root.findByType("TextInput").props.returnKeyType,
        "search",
      );
    },
  );
}

test("Клавиатура • переход стрелками, прокрутка и смена высоты", async (t) => {
  const rn = mocks["react-native"],
    previous = db,
    keyboard = rn.Keyboard,
    os = rn.Platform.OS;
  const listeners = {},
    scrolls = [];
  let boundary = 510;
  rn.Platform.OS = "ios";
  rn.Keyboard = {
    ...keyboard,
    metrics: () => ({ screenY: boundary }),
    addListener: (name, fn) => {
      listeners[name] = fn;
      return { remove: () => delete listeners[name] };
    },
  };
  t.after(() => {
    act(() => tree.unmount());
    tree = null;
    db = previous;
    rn.Platform.OS = os;
    rn.Keyboard = keyboard;
  });
  db = o.workdayDemo();
  const measure = (top, height) => (cb) => cb(0, top, 370, height);
  act(() => {
    if (tree) tree.unmount();
    tree = create(
      React.createElement(Wrapper, { name: "Calculator", params: {} }),
      {
        createNodeMock({ type, props }) {
          if (type === "ScrollView")
            return {
              measureInWindow: measure(0, 852),
              scrollTo: ({ y }) => scrolls.push(y),
            };
          if (type === "TextInput")
            return {
              focus: props.onFocus,
              measureInWindow: measure(
                props.testID === "estimate-deposit" ? 500 : 270,
                48,
              ),
            };
          return null;
        },
      },
    );
  });
  act(() => tree.root.findAllByType("TextInput")[0].props.onFocus());
  tap("Следующее поле");
  assert.match(txt(tree.root), /Поле 2 из 4/);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(scrolls, [74]);
  boundary = 470;
  listeners.keyboardDidChangeFrame();
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(scrolls, [74, 114]);
  tap("Предыдущее поле");
  assert.match(txt(tree.root), /Поле 1 из 4/);
  tap("Готово");
  assert.deepEqual(Object.keys(listeners), []);
});

for (const platform of ["ios", "android"]) {
  test(platform + " • A01 • архив сортирует по показанной сумме", (t) => {
    const prev = db,
      os = mocks["react-native"].Platform.OS;
    t.after(() => {
      act(() => tree?.unmount());
      tree = null;
      db = prev;
      mocks["react-native"].Platform.OS = os;
    });
    mocks["react-native"].Platform.OS = platform;
    db = o.initial();
    const closed = o.findDeals(db, "closed").sort((a, b) => a.total - b.total);
    assert(closed.length >= 2 && closed[0].total < closed.at(-1).total);
    for (const deals of [closed, closed.slice().reverse()]) {
      db = { ...db, deals };
      screen("DealArchive");
      tap("Сортировка");
      tap("Сначала крупные суммы");
      const expected = deals
        .slice()
        .sort((a, b) => b.total - a.total)
        .map((d) => d.name);
      assert.deepEqual(
        tree.root
          .findAllByType("Text")
          .map(txt)
          .filter((v) => expected.includes(v)),
        expected,
      );
    }
  });
  test(
    platform + " • F01 • вставка денег не склеивает строки и ячейки",
    (t) => {
      const prev = db,
        os = mocks["react-native"].Platform.OS;
      t.after(() => {
        act(() => tree?.unmount());
        tree = null;
        db = prev;
        mocks["react-native"].Platform.OS = os;
      });
      mocks["react-native"].Platform.OS = platform;
      db = o.workdayDemo();
      const bad = [
        "1\n000",
        "1\r\n000",
        "1\t000",
        "1 00",
        "1  000",
        "1e3",
        "1,50",
        "−2",
      ];
      screen("Calculator");
      type("Первый платёж, ₽", "0");
      for (const value of bad) {
        type("Стоимость, ₽", value);
        assert.match(txt(tree.root), /Проверьте цену товара/);
      }
      screen("Payment", { id: 124 });
      for (const value of [...bad, "1\u2028000"]) {
        type("Сумма в рублях", value);
        assert.match(txt(tree.root), /Укажите сумму в целых рублях/);
        assert.doesNotMatch(txt(tree.root), /Как зачтётся платёж/);
      }
      for (const value of ["1 000", "1\u00a0000", "1\u202f000"]) {
        type("Сумма в рублях", value);
        assert.match(txt(tree.root), /Как зачтётся платёж/);
      }
    },
  );
}

test("Профиль • прокрутка данных и Премиума под общей панелью", (t) => {
  const previous = db;
  t.after(() => {
    act(() => tree?.unmount());
    tree = null;
    db = previous;
  });
  db = o.workdayDemo();
  const scrolls = [];
  act(() => {
    tree?.unmount();
    tree = create(
      React.createElement(Wrapper, {
        name: "ClientCard",
        params: { id: 1, premium: true },
      }),
      {
        createNodeMock: ({ props }) =>
          props.testID === "client-scroll"
            ? { scrollTo: ({ y }) => scrolls.push(y) }
            : null,
      },
    );
  });
  const container = tree.root.findByType("ScrollView");
  assert.equal(container.props.testID, "client-scroll");
  assert.match(
    txt(container),
    /Остаток в нашем магазине.*Новая рассрочка.*Премиум.*История платежей/,
  );
  assert.doesNotMatch(txt(container), /Изменить/);
  assert.equal(container.findAllByType("Pager").length, 1);
  act(() =>
    container.props.onScroll({ nativeEvent: { contentOffset: { y: 158 } } }),
  );
  tap("Разговоры");
  assert.equal(scrolls.at(-1), 0);
  tap("Премиум");
  assert.equal(scrolls.at(-1), 158);
});

for (const platform of ["ios", "android"])
  test(
    platform +
      " • договор • товар и клиент уходят вверх, закрепляются только вкладки",
    (t) => {
      const old = db,
        rn = mocks["react-native"],
        os = rn.Platform.OS;
      t.after(() => {
        act(() => tree?.unmount());
        tree = null;
        db = old;
        rn.Platform.OS = os;
      });
      rn.Platform.OS = platform;
      db = o.workdayDemo();
      const scrolls = [];
      act(() => {
        tree?.unmount();
        tree = create(
          React.createElement(Wrapper, {
            name: "Deal",
            params: { id: 124, fromClient: true },
          }),
          {
            createNodeMock: ({ type }) =>
              type === "ScrollView"
                ? { scrollTo: ({ y }) => scrolls.push(y) }
                : null,
          },
        );
      });
      const lists = tree.root
        .findAllByType("ScrollView")
        .filter((n) => !n.props.horizontal);
      assert.equal(
        lists.length,
        1,
        "Вся карточка должна прокручиваться одним жестом",
      );
      const list = lists[0],
        [details, strip, pager] = list.children;
      assert.match(txt(details), /iPhone 16.*Амир Алиев.*Профиль/);
      assert.doesNotMatch(txt(list), /ИИ/);
      assert.deepEqual(list.props.stickyHeaderIndices, [1]);
      assert.equal(txt(strip), "ОбзорГрафикИсторияТовар");
      assert.match(txt(pager), /Записать платёж/);
      const measure = (n, y, height) =>
        act(() =>
          n.props.onLayout({
            nativeEvent: { layout: { y, height, width: 393 } },
          }),
        );
      const scroll = (y) =>
        act(() =>
          list.props.onScroll({ nativeEvent: { contentOffset: { y } } }),
        );
      measure(list, 0, 720);
      measure(strip, 156, 62);
      assert.equal(tree.root.findByType("Pager").props.style.minHeight, 658);
      scroll(77);
      tap("График");
      assert.equal(scrolls.at(-1), 77);
      scroll(403);
      tap("Товар");
      assert.equal(scrolls.at(-1), 156);
      tap("График");
      assert.equal(scrolls.at(-1), 403);
      scroll(156);
      tap("Обзор");
      assert.equal(scrolls.at(-1), 156);
      scroll(0);
      tap("История");
      assert.equal(scrolls.at(-1), 0);
      measure(strip, 202, 110);
      assert.equal(tree.root.findByType("Pager").props.style.minHeight, 610);
      scroll(241);
      tap("Товар");
      assert.equal(scrolls.at(-1), 202);
      tap("Профиль");
      assert.equal(action[0], "ClientCard");
      assert.equal(action[1].id, 1);
    },
  );

function auditScreen(t, os) {
  const previous = db,
    platform = mocks["react-native"].Platform.OS;
  t.after(() => {
    act(() => tree?.unmount());
    tree = null;
    db = previous;
    mocks["react-native"].Platform.OS = platform;
  });
  db = o.workdayDemo();
  mocks["react-native"].Platform.OS = os;
}
function manualEstimate() {
  screen("Calculator");
  type("Стоимость, ₽", "60000");
  type("Первый платёж, ₽", "10000");
  type("Платежей", "5");
  type("Наценка за срок, %", "2,5");
  assert(txt(tree.root).includes(o.money(61250)));
}
function chooseBuyer() {
  screen(...action);
  tap("Амир Алиев");
  screen(...action);
  tap("Выбрать клиента");
  screen(...action);
}
for (const os of ["ios", "android"]) {
  function selectPhone() {
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
  }
  test(os + " • Вариант 02 • цена от каталога, процент и запись", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    type("Первый платёж, ₽", "12000");
    selectPhone();
    tap("Меню цены");
    const menu = txt(tree.root.findByType("Modal"));
    for (const value of [60000, 57000, 54000, 63000, 66000])
      assert(menu.includes(o.money(value)));
    tap("Скидка 10%");
    assert(txt(tree.root).includes(o.money(54000)));
    tap("Меню цены");
    tap("Доплата 5%");
    assert(txt(tree.root).includes(o.money(63000)));
    tap("Меню цены");
    const priceMenu = tree.root.findAll(
      (n) =>
        typeof n.props.dismissLabel === "string" &&
        n.props.dismissLabel === "Закрыть меню цены",
    )[0];
    tap("Ввести свою цену");
    if (os === "ios") act(() => priceMenu.props.onDismiss());
    const sheet = () => txt(tree.root.findByType("Modal"));
    assert.match(sheet(), /iPhone 16.*128 ГБ.*Цена для этой рассрочки/);
    type("Новая цена, ₽", "57000");
    for (const value of [60000, 3000, 8625, 63750])
      assert(sheet().includes(o.money(value)), String(value));
    tap("Применить");
    tap("Увеличить наценку");
    assert(txt(tree.root).includes(o.money(8700)));
    assert(txt(tree.root).includes(o.money(64200)));
    tap("Оформить по расчёту");
    chooseBuyer();
    tap("Проверить график");
    assert.equal(action[1].pct, 16);
    assert.equal(action[1].price, 57000);
    assert.equal(action[1].deposit, 12000);
    screen(...action);
    tap("Записать рассрочку");
    assert.equal(db.deals[0].total, 64200);
    assert.deepEqual(db.deals[0].parts, Array(6).fill(8700));
    assert.equal(db.deals[0].unitPrice, 60000);
  });
  test(os + " • Вариант 02 • набор цифр через разделитель тысяч", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    selectPhone();
    tap("Изменить цену");
    const price = () =>
      tree.root
        .findAllByType("TextInput")
        .find((n) => n.props.accessibilityLabel === "Новая цена, ₽").props;
    type("Новая цена, ₽", "5700");
    type("Новая цена, ₽", price().value + "0");
    assert.match(price().value, /^57\s000$/);
    type("Новая цена, ₽", price().value.slice(0, -1));
    assert.match(price().value, /^5\s700$/);
    type("Новая цена, ₽", "5 00");
    assert.match(price().accessibilityHint, /Введите цену/);
  });
  test(os + " • Вариант 02 • шаги, дробные проценты и границы", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    const input = (label) =>
      tree.root
        .findAllByType("TextInput")
        .find((n) => n.props.accessibilityLabel === label).props.value;
    const disabled = (label) =>
      tree.root
        .findAllByType("Pressable")
        .find((n) => n.props.accessibilityLabel === label).props.disabled;
    const rate = "Наценка за срок, %";
    type(rate, "15,25");
    tap("Увеличить наценку");
    assert.equal(input(rate), "16,25");
    tap("Уменьшить наценку");
    assert.equal(input(rate), "15,25");
    type(rate, "0");
    assert(disabled("Уменьшить наценку"));
    type(rate, "99,9");
    tap("Увеличить наценку");
    assert.equal(input(rate), "100");
    assert(disabled("Увеличить наценку"));
    type("Платежей", "1");
    assert(disabled("Уменьшить число платежей"));
    tap("Увеличить число платежей");
    assert.equal(input("Платежей"), "2");
    type("Платежей", "120");
    assert(disabled("Увеличить число платежей"));
    tap("Уменьшить число платежей");
    assert.equal(input("Платежей"), "119");
  });
  test(os + " • Вариант 02 • отмена меню и возврат к каталогу", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    selectPhone();
    tap("Меню цены");
    tap("Скидка 5%");
    tap("Меню цены");
    act(() => tree.root.findByType("Modal").props.onRequestClose());
    tap("Оформить по расчёту");
    assert.equal(action[1].product.price, 57000);
    assert.equal(action[1].product.deposit, 11400);
    tap("Меню цены");
    tap("По каталогу");
    tap("Оформить по расчёту");
    assert.equal(action[1].product.price, undefined);
    assert.equal(action[1].product.expectedPrice, 60000);
  });
  test(os + " • Цена сделки • каталог по умолчанию и отмена", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    tap("Выбрать товар или услугу");
    type("Название или вариант", "256");
    tap("iPhone 16");
    assert.doesNotMatch(txt(tree.root), /Подтвердить цену|Вернуть цену/);
    assert.equal(tree.root.findAllByType("Modal").length, 0);
    const original = txt(tree.root);
    tap("Изменить цену");
    type("Новая цена, ₽", "50000");
    act(() => tree.root.findByType("Modal").props.onRequestClose());
    assert.equal(txt(tree.root), original);
    tap("Оформить по расчёту");
    assert.equal(action[1].product.expectedPrice, 72000);
    assert.equal(action[1].product.deposit, 14400);
  });
  test(os + " • Цена сделки • скидка до записи договора", (t) => {
    auditScreen(t, os);
    const item = db.items.find((i) => i.name === "iPhone 16");
    item.variants[0][1] = 51200;
    screen("Calculator");
    type("Первый платёж, ₽", "10240");
    selectPhone();
    tap("Изменить цену");
    const field = tree.root
      .findAllByType("TextInput")
      .find((n) => n.props.accessibilityLabel === "Новая цена, ₽");
    assert.equal(field.props.keyboardType, "number-pad");
    for (const invalid of ["", "0", "10000", "5 00", "1000000001"]) {
      type("Новая цена, ₽", invalid);
      assert(
        tree.root.findAllByType("Pressable").find((n) => txt(n) === "Применить")
          .props.disabled,
      );
    }
    type("Новая цена, ₽", "50 000");
    const sheet = txt(tree.root.findByType("Modal"));
    assert.match(sheet, /Скидка/);
    assert(sheet.includes(o.money(1200)));
    tap("Применить");
    assert(txt(tree.root).includes(o.money(55964)));
    tap("Оформить по расчёту");
    assert.equal(action[1].product.expectedPrice, 51200);
    assert.equal(action[1].product.price, 50000);
    chooseBuyer();
    tap("Проверить график");
    assert.equal(action[1].price, 50000);
    assert.equal(action[1].expectedPrice, 51200);
    screen(...action);
    tap("Записать рассрочку");
    const deal = db.deals[0];
    assert.equal(deal.total, 55964);
    assert.equal(deal.unitPrice, 51200);
    assert.equal(deal.deposit, 10240);
    assert.deepEqual(deal.parts, [7620, 7620, 7620, 7620, 7620, 7624]);
    assert.equal(db.items.find((x) => x.id === item.id).variants[0][1], 51200);
  });
  test(os + " • Цена сделки • повышение, возврат, смена варианта", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    selectPhone();
    function increase() {
      tap("Изменить цену");
      type("Новая цена, ₽", "65000");
      assert.match(txt(tree.root.findByType("Modal")), /Доплата/);
      tap("Применить");
    }
    increase();
    tap("Оформить по расчёту");
    assert.equal(action[1].product.deposit, 13000);
    assert.equal(action[1].product.price, 65000);
    tap("Меню цены");
    tap("По каталогу");
    assert(txt(tree.root).includes(o.money(67200)));
    increase();
    tap("128 ГБ");
    tap("256 ГБ");
    assert.doesNotMatch(txt(tree.root), /Вернуть цену/);
    tap("Подтвердить цену каталога");
    tap("Оформить по расчёту");
    assert.equal(action[1].product.expectedPrice, 72000);
    assert.equal(action[1].product.price, undefined);
  });
  test(os + " • Цена сделки • услуга и смена шаблона", (t) => {
    auditScreen(t, os);
    const item = db.items.find((i) => i.name === "iPhone 16");
    item.service = true;
    item.name = "Доставка";
    item.variants = [["По городу", 5000]];
    screen("Calculator");
    tap("Выбрать товар или услугу");
    tap("Услуги");
    tap("Доставка");
    tap("Изменить цену");
    type("Новая цена, ₽", "4000");
    tap("Применить");
    tap("Оформить по расчёту");
    chooseBuyer();
    tap("Стандарт");
    tap("Проверить график");
    assert.equal(action[1].price, 4000);
    assert.equal(action[1].deposit, 800);
    assert.equal(action[1].expectedPrice, 5000);
    db.member = { rights: ["sales"] };
    screen(...action);
    assert.match(txt(tree.root), /Проверьте условия/);
    assert.doesNotMatch(txt(tree.root), /Записать рассрочку/);
  });
  test(os + " • Цена сделки • обновление каталога во время правки", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    selectPhone();
    tap("Изменить цену");
    type("Новая цена, ₽", "50000");
    db.items.find((x) => x.name === "iPhone 16").variants[0][1] = 61000;
    act(() =>
      tree.update(React.createElement(Wrapper, { name: "Calculator" })),
    );
    assert.match(txt(tree.root.findByType("Modal")), /Условия изменились/);
    act(() => tree.root.findByType("Modal").props.onRequestClose());
    tap("Подтвердить цену каталога");
    tap("Оформить по расчёту");
    assert.equal(action[1].product.expectedPrice, 61000);
    assert.equal(action[1].product.price, undefined);
  });
}
for (const os of ["ios", "android"]) {
  test(os + " • F02 • отмена сброса и сумма записанного договора", (t) => {
    auditScreen(t, os);
    manualEstimate();
    assert.doesNotMatch(txt(tree.root), /Новая рассрочка/);
    tap("Условия");
    tap("Начать заново");
    const modal = tree.root.findByType("Modal");
    for (const n of [61250, 67200]) assert(txt(modal).includes(o.money(n)));
    act(() => modal.props.onRequestClose());
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    tap("Оформить по расчёту");
    chooseBuyer();
    tap("Проверить график");
    screen(...action);
    assert(txt(tree.root).includes(o.money(61250)));
    tap("Записать рассрочку");
    assert.equal(db.deals[0].total, 61250);
    assert.equal(db.deals[0].deposit, 10000);
    assert.deepEqual(db.deals[0].parts, [10250, 10250, 10250, 10250, 10250]);
  });
  test(os + " • F02 • стандартный шаблон только после подтверждения", (t) => {
    auditScreen(t, os);
    manualEstimate();
    tap("Условия");
    tap("Начать заново");
    tap("Применить шаблон");
    assert(txt(tree.root).includes(o.money(67200)));
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    tap("Оформить по расчёту");
    chooseBuyer();
    tap("Проверить график");
    assert.equal(action[1].deposit, 12000);
    assert.deepEqual(
      action[1].rows.map((r) => r.value),
      Array(6).fill(9200),
    );
  });
  test(
    os + " • F02 • своя цена при выборе товара и возврате из шаблона",
    (t) => {
      auditScreen(t, os);
      db.pricing = ["balance", "fixed"];
      screen("Calculator");
      tap("Способ расчёта");
      tap("Своя цена");
      type("Итоговая цена с первым платежом", "64123");
      tap("Выбрать товар или услугу");
      tap("iPhone 16");
      assert(txt(tree.root).includes(o.money(64123)));
      tap("Оформить по расчёту");
      chooseBuyer();
      tap("Стандарт");
      tap("Из калькулятора");
      tap("Проверить график");
      assert.equal(action[1].fixed, 64123);
    },
  );
  test(os + " • F02 • изменилась цена во время выбора клиента", (t) => {
    auditScreen(t, os);
    const item = db.items.find((i) => i.name === "iPhone 16");
    screen("Checkout", {
      clientId: 1,
      item: item.id,
      qty: 1,
      variant: 0,
      expectedPrice: 61000,
      months: 5,
      deposit: 10000,
      pct: 2.5,
      pricing: "balance",
    });
    assert.doesNotMatch(txt(tree.root), /Проверить график/);
    assert.match(txt(tree.root), /Проверьте условия/);
  });
  test(os + " • K03 K04 • второй телефон и поля оформления", (t) => {
    auditScreen(t, os);
    const focus = (label, i, n) => {
      const input = tree.root
        .findAllByType("TextInput")
        .find((x) => x.props.accessibilityLabel === label);
      act(() => input.props.onFocus());
      assert(txt(tree.root).includes("Поле " + i + " из " + n), label);
      tap("Готово");
    };
    screen("ClientForm");
    focus("Другой телефон · по желанию", 3, 3);
    screen("Calculator");
    tap("Условия");
    tap("Индивидуальные");
    focus("Платежей", 3, 4);
    focus("Наценка за срок, %", 4, 4);
    screen("Checkout", {
      clientId: 1,
      item: db.items[0].id,
      qty: 1,
      variant: 0,
    });
    tap("Гибкая настройка");
    focus("Первый платёж", 2, 4);
    focus("Наценка, %", 4, 4);
    tap("Проверить график");
    screen(...action);
    tap("Изменить график");
    focus("Сумма 1", 1, 6);
    db = o.employeeSample(o.workdayDemo(), o.employeeSamples.personal);
    screen("StaffCalculator");
    focus("Платежей", 3, 4);
  });
  test(os + " • A02 A04 T01 • точный номер и счётчики результатов", (t) => {
    auditScreen(t, os);
    screen("Deals");
    const search = (q) => type("Клиент, телефон или товар", q);
    search("№ 12");
    assert.match(txt(tree.root), /Ничего не найдено/);
    search("№ 122");
    tap("Сортировка");
    assert.match(txt(tree.root), /Все открытые · 1Только с просрочкой · 0/);
    tap("Только с просрочкой");
    assert.match(txt(tree.root), /Ничего не найдено/);
    tap("Сортировка");
    tap("Все открытые");
    assert.equal(tree.root.findByType("TextInput").props.value, "№ 122");
    tap("Адам Диев");
    assert.deepEqual(action, ["Deal", { id: 122 }]);
    search("№ 9999");
    tap("Сортировка");
    assert.match(txt(tree.root), /Все открытые · 0Только с просрочкой · 0/);
    tap("Закрыть");
    search("12");
    assert.doesNotMatch(txt(tree.root), /Ничего не найдено/);
    tap("Очистить поиск");
    tap("Сортировка");
    assert.match(txt(tree.root), /Все открытые · 14Только с просрочкой · 4/);
  });
  test(os + " • A03 • в архиве учитывается фактическое закрытие", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    db.deals = [
      {
        ...d,
        id: 2,
        name: "Возврат товара",
        start: "2026-01-01",
        returned: { date: "2026-12-15" },
      },
      {
        ...d,
        id: 3,
        name: "Скидка",
        start: "2026-02-01",
        total: 100,
        deposit: 100,
        parts: [],
        events: [],
        priceChange: { date: "2026-12-16" },
      },
      {
        ...d,
        id: 4,
        name: "Погашение",
        start: "2026-03-01",
        total: 100,
        deposit: 0,
        parts: [100],
        events: [{ key: "paid", value: 100, date: "2026-12-14" }],
      },
    ];
    screen("DealArchive");
    tap("Сортировка");
    tap("По дате закрытия");
    assert.match(
      txt(tree.root),
      /Скидка.*16 декабря 2026.*Возврат товара.*15 декабря 2026.*Погашение.*14 декабря 2026/,
    );
  });
}
for (const os of ["ios", "android"]) {
  test(os + " • A02 • точный номер у владельца и у кассира", (t) => {
    auditScreen(t, os);
    screen("Deals");
    type("Клиент, телефон или товар", "№ 12");
    assert.match(txt(tree.root), /Ничего не найдено/);
    type("Клиент, телефон или товар", "№124");
    tap("iPhone 16");
    assert.equal(action[1].id, 124);
    db = o.employeeSample(o.workdayDemo(), o.employeeSamples.cash);
    screen("StaffDeals");
    type("Клиент, телефон или товар", "№ 124");
    tap("iPhone 16");
    assert.deepEqual(action, ["StaffPayment", { id: 124 }]);
  });
  test(os + " • F02 F03 • у продавца своя цена до проверки договора", (t) => {
    auditScreen(t, os);
    db = o.employeeSample(db, o.employeeSamples.personal);
    db.pricing = ["balance", "fixed"];
    screen("StaffCalculator");
    tap("Своя цена");
    type("Итоговая цена с первым платежом", "64\t123");
    assert.match(txt(tree.root), /в целых рублях/);
    type("Итоговая цена с первым платежом", "64 123");
    tap("Выбрать товар или услугу");
    screen(...action);
    tap("Амир Алиев");
    screen(...action);
    tap("iPhone 16");
    screen(...action);
    tap("Выбрать условия");
    screen(...action);
    tap("Проверить график");
    assert.equal(action[1].fixed, 64123);
    screen(...action);
    assert(txt(tree.root).includes(o.money(64123)));
  });
  test(os + " • R04 • поиск и переход в договор без системного стекла", (t) => {
    auditScreen(t, os);
    const glass = mocks["expo-glass-effect"],
      original = glass.isGlassEffectAPIAvailable;
    glass.isGlassEffectAPIAvailable = () => false;
    t.after(() => {
      glass.isGlassEffectAPIAvailable = original;
    });
    screen("Deals");
    assert.equal(tree.root.findAllByType("GlassView").length, 0);
    type("Клиент, телефон или товар", "№124");
    tap("iPhone 16");
    assert.deepEqual(action, ["Deal", { id: 124 }]);
  });
  test(
    os + " • F02 • новый договор из списка по-прежнему использует шаблон",
    (t) => {
      auditScreen(t, os);
      manualEstimate();
      screen("Deals");
      tap("Новая рассрочка");
      chooseBuyer();
      tap("iPhone 16");
      screen(...action);
      tap("Выбрать условия");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      assert(txt(tree.root).includes(o.money(67200)));
    },
  );
}

test("K05 • ошибка срока доступна у поля и исчезает после исправления", (t) => {
  auditScreen(t, "android");
  manualEstimate();
  const field = () =>
    tree.root
      .findAllByType("TextInput")
      .find((n) => n.props.accessibilityLabel === "Платежей");
  act(() => field().props.onFocus());
  type("Платежей", "121");
  assert.match(field().props.accessibilityHint || "", /1 до 120/);
  assert(
    tree.root
      .findAllByType("Text")
      .some(
        (el) =>
          el.props.accessibilityLiveRegion === "polite" &&
          txt(el).includes("1 до 120"),
      ),
  );
  type("Платежей", "5");
  assert(!field().props.accessibilityHint);
  tap("Готово");
  assert(txt(tree.root).includes(o.money(61250)));
});
test("F02 • смена цены товара у сотрудника сохраняет ручной платёж и пересчитывает шаблон", (t) => {
  auditScreen(t, "ios");
  db = o.employeeSample(db, o.employeeSamples.personal);
  for (const manual of [false, true]) {
    screen("StaffCalculator");
    type("Стоимость, ₽", "30000");
    if (manual) type("Первый платёж, ₽", "10000");
    tap("Выбрать товар или услугу");
    screen(...action);
    tap("Амир Алиев");
    screen(...action);
    tap("iPhone 16");
    screen(...action);
    tap("Выбрать условия");
    assert.equal(action[1].deposit, manual ? 10000 : 12000);
  }
});
test("F02 • повторный выбор более дорогого варианта не отменяет проверку цены", (t) => {
  auditScreen(t, "ios");
  manualEstimate();
  tap("Выбрать товар или услугу");
  tap("iPhone 16");
  tap("128 ГБ");
  tap("256 ГБ");
  assert.match(txt(tree.root), /Подтвердить цену каталога/);
  tap("256 ГБ");
  tap("256 ГБ");
  assert.match(txt(tree.root), /Подтвердить цену каталога/);
  tap("Подтвердить цену каталога");
  tap("Оформить по расчёту");
  chooseBuyer();
  tap("Проверить график");
  assert.equal(action[1].price, 72000);
  assert.equal(action[1].deposit, 10000);
});

for (const os of ["ios", "android"]) {
  test(os + " • меню договора • символы команд и доступность стекла", (t) => {
    auditScreen(t, os);
    const native = mocks["react-native"];
    const original = native.useColorScheme;
    t.after(() => {
      native.useColorScheme = original;
    });
    for (const scheme of ["light", "dark"]) {
      native.useColorScheme = () => scheme;
      screen("Deal", { id: 124 });
      tap("Действия");
      const menu = tree.root.findByType("Modal");
      const rows = menu.findByType("ScrollView").findAllByType("Pressable");
      const symbols = new Set();
      for (const row of rows) {
        const label = txt(row);
        assert.equal(row.props.accessibilityLabel, label);
        const icons = row.findAll(
          (el) => el.props.strokeWidth && el.props.size,
        );
        assert.equal(icons.length, 1, label);
        assert.equal(icons[0].props.accessible, false);
        symbols.add(icons[0].type);
        assert.ok(row.props.style({ pressed: true }).minHeight >= 48);
      }
      assert.equal(symbols.size, rows.length);
      const glass = menu.findAllByType("GlassView");
      assert.equal(glass.length, os === "ios" ? 1 : 0);
      if (os === "ios") {
        assert.equal(glass[0].props.glassEffectStyle, "regular");
        assert.equal(glass[0].props.colorScheme, scheme);
      }
      tap("Закрыть меню действий");
    }
    act(() => {
      tree.unmount();
      tree = create(
        React.createElement(
          o.Effects.Provider,
          { value: { reduceTransparency: true, reduceMotion: true } },
          React.createElement(Wrapper, { name: "Deal", params: { id: 124 } }),
        ),
      );
    });
    tap("Действия");
    const menu = tree.root.findByType("Modal");
    assert.equal(menu.findAllByType("GlassView").length, 0);
    assert.equal(menu.props.animationType, "none");
    tap("Журнал рассрочки");
    assert.deepEqual(action, ["Journal", { id: 124 }]);
  });
  test(
    os + " • меню договора • отмена, возврат и прямой переход к отсрочке",
    (t) => {
      auditScreen(t, os);
      const before = JSON.stringify(db);
      action = undefined;
      const { width, height } = mocks["react-native"].useWindowDimensions();
      let y = height - 100;
      screen(
        "Deal",
        { id: 124 },
        {
          createNodeMock: (e) =>
            e.props.testID === "deal-actions"
              ? { measureInWindow: (read) => read(width - 152, y, 132, 48) }
              : null,
        },
      );
      const page = tree.root.findByType("Pager");
      const position = () =>
        tree.root.findByType("Modal").findByProps({
          accessibilityViewIsModal: true,
        }).props.style;
      tap("Действия");
      assert.equal(position().bottom, height - y + 6);
      assert.equal(action, undefined);
      assert.match(
        txt(tree.root.findByType("Modal")),
        /Перенести срок.*Дать отсрочку.*Пересчитать график/,
      );
      tap("Закрыть меню действий");
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      assert.equal(tree.root.findByType("Pager"), page);
      y = 82;
      tap("Действия");
      assert.equal(position().top, y + 48 + 6);
      act(() => tree.root.findByType("Modal").props.onRequestClose());
      assert.equal(action, undefined);
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      tap("Действия");
      const button = tree.root
        .findByType("Modal")
        .findAllByType("Pressable")
        .find((e) => txt(e) === "Дать отсрочку");
      act(() => {
        button.props.onPress();
        assert.deepEqual(action, ["Revision", { id: 124, mode: "delay" }]);
        action = undefined;
        button.props.onPress();
        assert.equal(action, undefined);
      });
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      assert.equal(JSON.stringify(db), before);
      screen("Revision", { id: 124, mode: "delay" });
      assert.match(txt(tree.root), /Рассрочка.*Отсрочка/);
    },
  );
  test(
    os +
      " • меню договора • ограничения для ожидающего платежа, возврата и архива",
    (t) => {
      auditScreen(t, os);
      t.after(() => {
        accountTest = undefined;
      });
      const d = db.deals[0];
      accountTest = { pendingDeals: [d.id], pending: { dealId: 123 } };
      screen("Deal", { id: d.id });
      tap("Действия");
      assert.doesNotMatch(txt(tree.root.findByType("Modal")), /Изменить цену/);
      tap("Проверить ожидающий платёж");
      assert.deepEqual(action, ["PaymentCheck", { id: d.id }]);
      accountTest = undefined;
      d.refundRequest = { value: 3500 };
      screen("Deal", { id: d.id });
      tap("Действия");
      const refund = txt(tree.root.findByType("Modal"));
      assert.match(refund, /Ожидается выдача.*3 500/);
      assert.doesNotMatch(
        refund,
        /Перенести срок|Исправить платёж|Пересчитать график/,
      );
      tap("Журнал рассрочки");
      assert.deepEqual(action, ["Journal", { id: d.id }]);
      screen("Deal", { id: 120, fromArchive: true });
      tap("Действия");
      const closed = txt(tree.root.findByType("Modal"));
      assert.doesNotMatch(closed, /Перенести срок|Дать отсрочку|Изменить цену/);
      assert.match(closed, /Исправить платёж/);
    },
  );
}

for (const os of ["ios", "android"]) {
  test(os + " • Паспорт • отдельная кнопка из поиска и выбор покупателя", async (t) => {
    auditScreen(t, os);
    const label = "Поиск по паспорту";
    function open(back) {
      assert.equal(tree.root.findAllByType("Pressable").filter(
        x => x.props.accessibilityLabel === label && x.props.accessibilityRole === "button",
      ).length, 1);
      tap(label);
      assert.equal(action[0], "PassportSearch");
      screen(...action);
      assert(txt(tree.root).includes(back));
    }
    screen("Deals");
    open("Рассрочки");
    type("Паспорт · серия и номер", "0000 000001");
    await act(async () => tap("Найти клиента"));
    tap("Открыть карточку");
    assert.equal(action[0], "ClientCard");
    assert.equal(action[1].id, 1);
    screen("DealArchive");
    assert(!txt(tree.root).includes(label));
    screen("More");
    open("Ещё");
    screen("Clients");
    open("Клиенты");
    screen("Clients", { pick: true, product: { itemId: 9 } });
    open("Покупатель");
    type("Паспорт · серия и номер", "0000 000001");
    await act(async () => tap("Найти клиента"));
    tap("Паспорт сверен · К товарам");
    assert.deepEqual(action, ["Checkout", { itemId: 9, clientId: 1 }]);
    db = o.employeeSample(o.workdayDemo(), o.employeeSamples.cash);
    screen("StaffDeals");
    assert(!txt(tree.root).includes(label));
    db = o.employeeSample(o.workdayDemo(), o.employeeSamples.personal);
    screen("StaffDeals");
    open("Рассрочки");
    screen("StaffClients");
    open("Клиенты");
    screen("StaffSale", { estimate: { months: 6 } });
    open("Покупатель");
    assert.equal(action[1].estimate.months, 6);
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • Паспорт • в строке поиска рассрочек, рядом с плюсом в других разделах", (t) => {
    auditScreen(t, os);
    const rn = mocks["react-native"], dims = rn.useWindowDimensions;
    t.after(() => { rn.useWindowDimensions = dims; });
    const label = "Поиск по паспорту";
    function pair(name, add) {
      screen(name);
      const buttons = tree.root.findAllByType("Pressable");
      const labels = buttons.map(x => x.props.accessibilityLabel);
      const i = labels.indexOf(label);
      assert.equal(labels.filter(x => x === label).length, 1);
      assert.equal(labels[i + 1], add);
      assert.equal(txt(buttons[i]), "");
      for (const b of buttons.slice(i, i + 2)) {
        const style = Object.assign({}, ...b.props.style({ pressed: false }).flat(Infinity));
        assert.deepEqual([style.width, style.height, style.borderRadius], [48, 48, 24]);
      }
      tap(label);
      assert.equal(action[0], "PassportSearch");
    }
    for (const [width, fontScale] of [[320, 1], [393, 1], [360, 1.6]]) {
      rn.useWindowDimensions = () => ({ width, height: 800, fontScale });
      screen("Deals");
      const field = tree.root.findByType("TextInput");
      const passport = tree.root.findAllByType("Pressable").filter(b => b.props.accessibilityLabel === label);
      assert.equal(passport.length, 1);
      assert.equal(txt(passport[0]), "По паспорту");
      assert(tree.root.findByType(o.SearchBox).findAllByType("Pressable").includes(passport[0]));
      assert.doesNotMatch(txt(tree.root), /Клиенты/);
      assert(!tree.root.findAllByType("Pressable").some(b => b.props.accessibilityLabel === "Клиенты"));
      type("Клиент, телефон или товар", "Амир");
      tap("По паспорту");
      assert.deepEqual(action, ["PassportSearch", { back: "Рассрочки" }]);
      assert.equal(field.props.value, "Амир");
      tap("Очистить поиск");
      tap("Новая рассрочка");
      assert.deepEqual(action, ["Clients", { pick: true }]);
      pair("Clients", "Новый клиент");
    }
    db = o.employeeSample(o.workdayDemo(), o.employeeSamples.combined);
    pair("StaffDeals", "Новая рассрочка");
    pair("StaffClients", "Новый клиент");
  });
}

for (const os of ["ios", "android"]) {
  test(
    os + " • корзина • три позиции, следующий договор и карточка клиента",
    (t) => {
      auditScreen(t, os);
      screen("Catalog", { clientId: 1 });
      tap("Выбрать несколько");
      tap("iPhone 16 · 128 ГБ");
      tap("Установка котла");
      tap("Радиатор · 6 секций");
      tap("Готово");
      assert.equal(action[0], "Checkout");
      screen(...action);
      tap("Радиатор · 6 секций");
      type("Количество", "2");
      type("Цена за единицу", "4500");
      tap("Применить");
      tap("Проверить график");
      assert.equal(action[1].price, 84000);
      assert.equal(action[1].deposit, 16800);
      assert.equal(action[1].lines.length, 3);
      screen(...action);
      tap("Записать рассрочку");
      const first = db.deals[0];
      assert.equal(first.total, 94080);
      screen("Deal", action[1].params);
      tap("Ещё одна рассрочка этому клиенту");
      assert.deepEqual(action, ["Catalog", { clientId: 1 }]);
      screen(...action);
      tap("Выбрать несколько");
      tap("Холодильник LG");
      tap("Установка котла");
      tap("Готово");
      screen(...action);
      assert(!txt(tree.root).includes("Короткая"));
      tap("Условия");
      tap("Короткая");
      tap("Проверить график");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(db.deals[0].lines.length, 2);
      assert.equal(db.deals[0].total, 100440);
      assert.equal(db.deals[0].clientId, first.clientId);
      screen("ClientCard", { id: 1 });
      for (const id of [first.id, db.deals[0].id])
        assert(txt(tree.root).includes("№ " + id));
      screen("Deal", { id: first.id });
      tap("Товары");
      assert(txt(tree.root).includes(o.money(9000)));
    },
  );
  test(
    os + " • карточка калькулятора • добавить над товаром, обе цены и отмена",
    (t) => {
      auditScreen(t, os);
      screen("Calculator");
      tap("Выбрать товар или услугу");
      tap("Диван");
      tap("Изменить цену");
      type("Новая цена, ₽", "52000");
      tap("Применить");
      const before = txt(tree.root);
      assert.match(
        before,
        /Товары и услугиДобавитьДиван.*52 000.*В каталоге · 54 000/,
      );
      assert.doesNotMatch(before, /Добавить товар/);
      tap("Добавить");
      tap("Установка котла");
      tap("Закрыть");
      assert.equal(txt(tree.root), before);
      tap("Добавить");
      tap("Установка котла");
      tap("Готово");
      assert.match(
        txt(tree.root),
        /2 позицииДобавитьДиван.*52 000.*Установка котла/,
      );
    },
  );
  test(os + " • корзина • из калькулятора в черновик и обратно", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    tap("Меню цены");
    tap("Скидка 10%");
    tap("Добавить");
    tap("Установка котла");
    tap("Готово");
    tap("Оформить по расчёту");
    chooseBuyer();
    tap("Сохранить и выйти");
    assert.equal(db.drafts[0].price, 69000);
    screen("Drafts");
    tap("Продолжить");
    screen(...action);
    tap("Записать рассрочку");
    assert.equal(db.deals[0].lines[0].price, 54000);
    assert.equal(db.deals[0].deposit, 13800);
    assert.equal(db.drafts.length, 0);
  });
}
test("Корзина продавца • без права менять цену, отмена выбора и пересчёт платежа", (t) => {
  auditScreen(t, "android");
  db = o.employeeSample(db, o.employeeSamples.personal);
  screen("StaffItems", {
    clientId: 1,
    estimate: {
      base: 60000,
      months: 6,
      deposit: 12000,
      depositRate: 20,
      pct: 15,
      plan: "standard",
    },
  });
  tap("Выбрать несколько");
  tap("Радиатор · 6 секций");
  tap("Установка котла");
  tap("Готово");
  screen(...action);
  tap("Радиатор · 6 секций");
  assert(
    !tree.root
      .findAllByType("TextInput")
      .some((n) => n.props.accessibilityLabel === "Цена за единицу"),
  );
  type("Количество", "2");
  tap("Применить");
  tap("Добавить товар");
  tap("iPhone 16 · 128 ГБ");
  tap("Закрыть");
  tap("Проверить график");
  assert.equal(action[1].price, 24600);
  assert.equal(action[1].deposit, 4920);
  assert.equal(action[1].lines.length, 2);
});
test("Корзина • фиксированный итог очищается после добавления, ручной платёж сохраняется", (t) => {
  auditScreen(t, "ios");
  db.pricing = ["balance", "fixed"];
  screen("Checkout", {
    item: 2,
    clientId: 1,
    variant: 0,
    qty: 1,
    pricing: "fixed",
    fixed: 68000,
    deposit: 13000,
    months: 6,
    pct: 0,
  });
  tap("Добавить товар");
  tap("Установка котла");
  tap("Готово");
  type("Итоговая цена с первым платежом", "80000");
  tap("Проверить график");
  assert.equal(action[1].price, 75000);
  assert.equal(action[1].deposit, 13000);
  assert.equal(action[1].fixed, 80000);
  db.items.find((i) => i.id === 4).variants[0][1]++;
  screen(...action);
  assert(!txt(tree.root).includes("Записать рассрочку"));
});
test("Корзина • дробное количество не меняет цену за метр при повторном вводе", (t) => {
  auditScreen(t, "ios");
  const meter = db.items.find((i) => i.id === 1);
  meter.variants[0][1] = 1201;
  screen("Checkout", { item: 1, variant: 0, qty: 0.25, clientId: 1 });
  tap("Монтаж отопления · Базовый");
  type("Количество", "2");
  tap("Применить");
  tap("Проверить график");
  assert.equal(action[1].price, 2402);
});
test("Корзина • единичная цена услуги сохраняется при смене площади", (t) => {
  auditScreen(t, "ios");
  screen("Catalog", { clientId: 1 });
  tap("Выбрать несколько");
  tap("Монтаж отопления · Базовый");
  tap("Установка котла");
  tap("Готово");
  screen(...action);
  tap("Монтаж отопления · Базовый");
  type("Количество", "0,25");
  type("Цена за единицу", "1101");
  tap("Применить");
  tap("Монтаж отопления · Базовый");
  type("Количество", "2");
  tap("Применить");
  tap("Проверить график");
  assert.equal(action[1].price, 17202);
});

for (const os of ["ios", "android"]) {
  test(
    os + " • Новый каталог • телефон по коду, комплектации, последняя единица",
    (t) => {
      auditScreen(t, os);
      screen("Editor");
      tap("Товар");
      tap("Смартфоны");
      tap("Справочник телефонов");
      type("Модель, бренд или код", "A3081");
      tap("iPhone 16");
      type("Цена, ₽", "60000");
      tap("Цвет");
      tap("Чёрный");
      tap("Розовый");
      tap("Готово");
      tap("Память");
      tap("128 ГБ");
      tap("256 ГБ");
      tap("Готово");
      tap("Цены и остатки");
      type("Остаток 1", "1");
      type("Цена 2", "72000");
      tap("Сохранить товар");
      const phone = db.items[0];
      assert.equal(phone.variants.length, 4);
      assert.equal(phone.market.rows[0].stock, 1);
      screen("Item", { id: phone.id, clientId: 1 });
      tap("256 ГБ");
      assert(txt(tree.root).includes("Нет в наличии"));
      tap("128 ГБ");
      tap("Выбрать условия");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(db.items[0].market.rows[0].stock, 0);
    },
  );
  test(
    os + " • Новый каталог • услуга со своей сферой без фиксированной цены",
    (t) => {
      auditScreen(t, os);
      screen("Editor");
      tap("Услуга");
      type("Найти или вписать свою сферу", "Настройка сети");
      tap("Добавить «Настройка сети»");
      tap("Сохранить услугу");
      const id = db.items[0].id;
      screen("Catalog", { clientId: 1 });
      type("Названия и варианты", "Настройка сети");
      assert(txt(tree.root).includes("По договорённости"));
      tap("Настройка сети");
      screen(...action);
      type("Стоимость услуги, ₽", "9900");
      tap("Выбрать условия");
      screen(...action);
      tap("Проверить график");
      screen(...action);
      tap("Записать рассрочку");
      assert.equal(db.deals[0].price, 9900);
      assert.equal(db.deals[0].itemId, id);
      assert.equal(db.items[0].market.rows[0].stock, null);
    },
  );
}
for (const os of ["ios", "android"]) {
  test(
    os + " • Новый каталог • выбор комплектации и услуги из калькулятора",
    (t) => {
      auditScreen(t, os);
      db = o.saveItem(db, {
        name: "Монитор",
        unit: "шт.",
        service: false,
        variants: [
          ["Белый", 20000],
          ["Чёрный", 30000],
        ],
        market: {
          category: "Мониторы",
          fields: [["Цвет", "Белый", "Чёрный"]],
          rows: [
            { stock: 0, sku: "p-1" },
            { stock: 1, sku: "p-2" },
          ],
        },
      });
      db = o.saveItem(db, {
        name: "Настройка сети",
        service: true,
        unit: "услуга",
        variants: [["", 0]],
        market: { category: "Сети", fields: [], rows: [{ stock: null }] },
      });
      screen("Calculator");
      tap("Выбрать товар или услугу");
      tap("Монитор");
      tap("Белый");
      assert(txt(tree.root).includes("Нет в наличии"));
      tap("Чёрный");
      tap("Выбрать вариант");
      tap("Оформить по расчёту");
      assert.equal(action[1].product.sku, "p-2");
      screen("Calculator");
      tap("Выбрать товар или услугу");
      tap("Настройка сети");
      type("Стоимость услуги, ₽", "9200");
      tap("Выбрать услугу");
      tap("Оформить по расчёту");
      assert.equal(action[1].product.price, 9200);
      tap("Настройка сети");
      tap("Убрать из расчёта");
      assert.doesNotMatch(txt(tree.root), /Настройка сети|Оформить по расчёту/);
    },
  );
}
for (const os of ["ios", "android"]) {
  test(os + " • кнопка выбора в каталоге и отмена на узком экране", (t) => {
    auditScreen(t, os);
    const rn = mocks["react-native"],
      dimensions = rn.useWindowDimensions;
    rn.useWindowDimensions = () => ({
      width: 320,
      height: 640,
      fontScale: 1.5,
    });
    t.after(() => {
      rn.useWindowDimensions = dimensions;
    });
    screen("Catalog");
    assert.equal(tree.root.findByType(mocks["react-native"].FlatList).props.numColumns, 1);
    catalogFilter("Выбрать несколько");
    tap("iPhone 16");
    assert.match(txt(tree.root), /Выбрано 1 из/);
    const cancel = tree.root.findAllByType(o.Surface).find((e) => txt(e) === "Отмена");
    assert.equal(cancel.findByType("Pressable").props.accessibilityLabel, "Отмена");
    tap("Отмена");
    assert(tree.root.findByProps({ accessibilityLabel: "Новая позиция" }));
    catalogFilter("Выбрать несколько");
    assert.match(txt(tree.root), /Выбрано 0 из/);
  });
  test(
    os +
      " • каталог • массовый выбор, фильтр, витрина, корзина и восстановление",
    (t) => {
      auditScreen(t, os);
      screen("Catalog");
      catalogFilter("Выбрать несколько");
      tap("Выбрать все");
      tap("Поиск");
      type("Название или вариант", "iPhone 16");
      tap("Действия · 1");
      tap("Показать на витрине");
      tap("Показать на витрине · 1");
      const phone = () => db.items.find((i) => i.name === "iPhone 16");
      assert.equal(phone().visibility, "shown");
      catalogFilter("Статус");
      tap("Витрина");
      assert(txt(tree.root).includes("Предпросмотр для клиента · 1"));
      screen("Catalog");
      catalogFilter("Выбрать несколько");
      tap("iPhone 16");
      tap("Действия · 1");
      tap("Удалить");
      tap("Удалить · 1");
      assert(phone().archivedAt);
      catalogFilter("Статус");
      tap("В корзине");
      catalogFilter("Выбрать несколько");
      tap("Выбрать все");
      tap("Действия · 1");
      tap("Восстановить");
      tap("Восстановить · 1");
      assert.equal(phone().visibility, "hidden");
    },
  );
}
test("Каталог • старые варианты сохраняются без включения учёта", (t) => {
  auditScreen(t, "ios");
  const item = db.items.find((i) => i.name === "iPhone 16");
  screen("Editor", { id: item.id });
  tap("Цены и остатки");
  tap("Сохранить товар");
  const saved = db.items.find((i) => i.id === item.id);
  assert.deepEqual(saved.variants, item.variants);
  assert(saved.market.rows.every((r) => r.stock === null));
});
test("Массовые цены • у услуги без цены спрашиваем сумму в калькуляторе", (t) => {
  auditScreen(t, "ios");
  screen("Catalog");
  catalogFilter("Выбрать несколько");
  tap("Установка котла");
  tap("Действия · 1");
  tap("Изменить цены");
  type("Цена · Установка котла", "");
  tap("Сохранить цены");
  assert.equal(
    db.items.find((i) => i.name === "Установка котла").variants[0][1],
    0,
  );
  screen("Calculator");
  tap("Выбрать товар или услугу");
  tap("Установка котла");
  type("Стоимость услуги, ₽", "9000");
  tap("Выбрать услугу");
  tap("Оформить по расчёту");
  assert.equal(action[1].product.price, 9000);
});
test("Каталог • запас простой позиции переносится ровно на один вариант", (t) => {
  auditScreen(t, "ios");
  db = o.saveItem(db, {
    name: "Дверь",
    service: false,
    unit: "шт.",
    variants: [["", 20000]],
    market: { category: "Двери", fields: [], rows: [{ stock: 4, sku: "D1" }] },
  });
  const { id } = db.items[0],
    previous = db.items[0].market.rows[0].id;
  screen("Editor", { id });
  tap("Своя");
  type("Название характеристики", "Отделка");
  type("Найти или добавить значение", "Лён, Дуб, дуб");
  tap("Добавить «");
  tap("Готово");
  tap("Цены и остатки");
  tap("Лён");
  tap("Сохранить товар");
  const item = db.items[0];
  assert.deepEqual(
    item.market.rows.map((r) => r.stock),
    [4, 0],
  );
  assert.equal(item.market.rows[0].id, previous);
  assert.equal(item.market.rows[0].sku, "D1");
});

for (const os of ["ios", "android"]) {
  test(
    os + " • уведомления из пустого списка, сводка, выбор договора и настройки",
    (t) => {
      auditScreen(t, os);
      t.after(() => {
        accountTest = undefined;
      });
      const sample = db;
      accountTest = { inbox: { count: 5 } };
      screen("Deals");
      const badge = tree.root.findAllByType("Pressable").find(b => b.props.accessibilityLabel === "Уведомления");
      assert.equal(txt(badge), "Уведомления5");
      assert.match(badge.props.accessibilityValue.text, /5/);
      accountTest = undefined;
      db = { ...db, deals: [] };
      screen("Deals");
      assert.match(txt(tree.root), /Уведомления/);
      tap("Уведомления");
      assert.equal(action[0], "Notifications");
      db = sample;
      const read = [];
      accountTest = {
        inbox: {
          rows: [
            {
              id: "one",
              date: o.day,
              kind: "morning",
              title: "Сводка на сегодня",
              open: true,
              time: "09:00",
              detail: "Один платёж",
              groups: [
                {
                  label: "Платежи сегодня",
                  clients: [
                    {
                      id: 1,
                      name: "Пример",
                      amount: 5000,
                      deals: [{ id: 124, date: o.day, amount: 5000 }],
                    },
                  ],
                },
              ],
            },
          ],
          read: (ids) => read.push(...ids),
          reload: () => {},
        },
      };
      screen("More");
      tap("Уведомления");
      screen(...action);
      tap("Сводка на сегодня");
      assert.deepEqual(read, ["one"]);
      screen(...action);
      tap("Пример");
      assert.equal(action[0], "Deal");
      assert.equal(action[1].id, 124);
      screen("Notifications");
      tap("Настройки");
      screen(...action);
      assert.match(txt(tree.root), /Тихие часы/);
      assert.match(txt(tree.root), /09:00/);
    },
  );
}

for (const os of ["ios", "android"]) {
  test(os + " • белый фон списка на светлых страницах и закреплённых вкладках", (t) => {
    auditScreen(t, os);
    function background(node) {
      return Object.assign({}, ...[node.props.style].flat(Infinity)).backgroundColor;
    }
    function pageColor(name, params) {
      screen(name, params);
      return background(tree.root.findAll((node) =>
        typeof node.type === "string" && background(node) != null
      )[0]);
    }
    const base = pageColor("Deals");
    assert.equal(base, "#fff");
    assert.equal(pageColor("Deal", { id: 124 }), base);
    for (const tab of ["Обзор", "График", "История", "Товар"]) {
      tap(tab);
      const scroll = tree.root.findByProps({ testID: "deal-scroll" });
      assert.equal(background(scroll.children[1]), base);
    }
    for (const name of ["DealArchive", "Calculator", "Reports", "More"])
      assert.equal(pageColor(name), base, name);
    assert.equal(pageColor("ClientCard", { id: 1 }), o.night);
    const client = tree.root.findByProps({ testID: "client-scroll" });
    assert.equal(background(client.children[1]), o.night);
    db = { ...db, deals: [] };
    assert.equal(pageColor("Deals"), base);
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • вкладки договора • одно стекло и доступный выбор без прозрачности", (t) => {
    auditScreen(t, os);
    const strip = () => tree.root.findByProps({ testID: "deal-scroll" }).children[1];
    function checkStrip(glass, label) {
      const surfaces = strip().findAllByType("GlassView");
      assert.equal(surfaces.length, glass ? 1 : 0);
      if (glass) assert.equal(surfaces[0].props.glassEffectStyle, "regular");
      const tabs = strip().findAllByType("Pressable")
        .filter((x) => x.props.accessibilityRole === "tab");
      assert.deepEqual(tabs.map(txt), ["Обзор", "График", "История", "Товар"]);
      assert.deepEqual(tabs.filter((x) => x.props.accessibilityState.selected).map(txt), [label]);
    }
    screen("Deal", { id: 124 });
    checkStrip(os === "ios", "Обзор");
    tap("История");
    checkStrip(os === "ios", "История");
    act(() => {
      tree.unmount();
      tree = create(React.createElement(
        o.Effects.Provider,
        { value: { reduceMotion: true, reduceTransparency: true } },
        React.createElement(Wrapper, { name: "Deal", params: { id: 124 } }),
      ));
    });
    tap("График");
    checkStrip(false, "График");
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • калькулятор • стекло для добавления и всей сводки", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    tap("Выбрать товар или услугу");
    tap("iPhone 16");
    const surfaces = tree.root.findAllByType("GlassView");
    const add = surfaces.filter((x) => txt(x) === "Добавить");
    const totals = surfaces.filter((x) =>
      /Платёж в месяц.*Первый платёж.*Остаток.*Наценка.*После первого платежа.*Итого к оплате/.test(txt(x)),
    );
    assert.equal(add.length, os === "ios" ? 1 : 0);
    assert.equal(totals.length, os === "ios" ? 1 : 0);
    if (os === "ios") {
      assert.equal(add[0].props.isInteractive, true);
      assert.equal(totals[0].props.isInteractive, false);
    }
    const before = txt(tree.root);
    tap("Показать даты платежей");
    assert.match(txt(tree.root.findByType("Modal")), /График платежей/);
    tap("Закрыть");
    tap("Добавить товар или услугу");
    assert.match(txt(tree.root.findByType("Modal")), /Товары и услуги/);
    tap("Закрыть");
    assert.equal(txt(tree.root), before);
  });
}

for (const os of ["ios", "android"]) {
  test(
    os + " • общие переключатели • период, журнал и карточка клиента",
    (t) => {
      auditScreen(t, os);
      function verify(labels, selected, scheme = "light") {
        const buttons = tree.root
          .findAllByType("Pressable")
          .filter(
            (x) =>
              x.props.accessibilityRole === "tab" && labels.includes(txt(x)),
          );
        assert.deepEqual(buttons.map(txt), labels);
        assert.deepEqual(
          buttons.filter((b) => b.props.accessibilityState.selected).map(txt),
          [selected],
        );
        const tracks = tree.root
          .findAllByType("GlassView")
          .filter((x) => txt(x) === labels.join(""));
        assert.equal(tracks.length, os === "ios" ? 1 : 0);
        if (tracks.length) {
          assert.equal(tracks[0].props.colorScheme, scheme);
          assert.equal(tracks[0].props.glassEffectStyle, "regular");
        }
      }
      const periods = ["Сегодня", "7 дней", "За месяц"];
      screen("Reports");
      verify(periods, "7 дней");
      tap("За месяц");
      tap("Все записи");
      screen(...action);
      verify(periods, "За месяц");
      tap("Сегодня");
      verify(periods, "Сегодня");
      screen("Calendar");
      tap("Получено");
      verify(["По графику", "Получено"], "Получено");
      screen("Tasks");
      tap("Позже");
      verify(["Сегодня", "Позже", "Готово"], "Позже");
      screen("Journal");
      tap("7 дней");
      verify(["Всё время", "7 дней", "Сегодня"], "7 дней");
      verify(["Все", "Платежи", "Условия", "Исправления", "Продажи"], "Все");
      screen("ClientCard", { id: 1 });
      tap("Разговоры");
      verify(["Рассрочки", "Разговоры", "Премиум"], "Разговоры", "dark");
      screen("Calculator");
      tap("Выбрать товар или услугу");
      tap("Услуги");
      verify(["Все", "Товары", "Услуги"], "Услуги");
      t.after(() => {
        accountTest = undefined;
      });
      accountTest = { inbox: { rows: [], reload: () => {} } };
      screen("Notifications");
      tap("Все");
      verify(["Требуют внимания", "Все"], "Все");
    },
  );
}

test("Период отчёта • без прозрачности сохраняет выбор и открывает продажи", (t) => {
  auditScreen(t, "ios");
  act(() => {
    tree = create(
      React.createElement(
        o.Effects.Provider,
        { value: { reduceTransparency: true, reduceMotion: true } },
        React.createElement(Wrapper, { name: "Reports", params: {} }),
      ),
    );
  });
  assert.equal(tree.root.findAllByType("GlassView").length, 0);
  tap("Сегодня");
  tap("Продажи");
  assert.deepEqual(action, ["Ledger", { sales: true, period: 0 }]);
});

for (const os of ["ios", "android"]) {
  test(os + " • отчёты • листание дат без серой полосы", (t) => {
    auditScreen(t, os);
    screen("Reports");
    tap("За месяц");
    const chart = tree.root
      .findAllByType("ScrollView")
      .find((x) => x.props.horizontal);
    assert.equal(chart.props.showsHorizontalScrollIndicator, false);
    assert.notEqual(chart.props.scrollEnabled, false);
    const bars = chart.findAllByType("Pressable");
    assert.ok(bars.length > 7);
    act(() => bars.at(-1).props.onPress());
    assert.equal(action[0], "Ledger");
    assert.equal(action[1].iso, o.day);
  });
  test(os + " • магазин • текстовая отмена и возврат", (t) => {
    auditScreen(t, os);
    screen("Shop");
    const cancel = tree.root
      .findAllByType("Pressable")
      .find((x) => txt(x) === "Отмена");
    assert.equal(cancel.findAllByType("ChevronLeft").length, 0);
    type("Адрес", "Другой адрес");
    tap("Отмена");
    assert.notEqual(o.shopInfo(db).address, "Другой адрес");
    screen("Account");
    assert.equal(tree.root.findAllByType("ChevronLeft").length, 0);
    screen("Deal", { id: 124 });
    const back = tree.root
      .findAllByType("Pressable")
      .find((x) => txt(x) === "Рассрочки");
    assert.equal(back.findAllByType("ChevronLeft").length, 0);
    tap("История");
    assert.doesNotMatch(txt(tree.root), /взнос/i);
    assert.match(txt(tree.root), /Только платежи и просрочки/);
  });
  test(
    os + " • магазин • город, московское время и рабочий WhatsApp",
    async (t) => {
      auditScreen(t, os);
      const rn = mocks["react-native"],
        login = o.shopInfo(db).login;
      const links = [];
      rn.Linking = { openURL: async (url) => links.push(url) };
      t.after(() => {
        delete rn.Linking;
      });
      screen("Shop");
      assert.match(txt(tree.root), /Москва/);
      assert.doesNotMatch(txt(tree.root), /Europe\/|смена зоны/);
      assert.ok(
        !tree.root
          .findAllByType("TextInput")
          .some((x) => x.props.accessibilityLabel === "Часовой пояс"),
      );
      tap("Выбрать город");
      type("Поиск города", "назр");
      tap("Назрань");
      tap("Использовать телефон магазина");
      tap("Открыть WhatsApp");
      assert.equal(links.pop(), "https://wa.me/70000000042");
      tap("Назрань");
      type("Поиск города", "Другой город");
      tap("Закрыть");
      assert.match(txt(tree.root), /Назрань/);
      type("Рабочий WhatsApp", "123");
      tap("Сохранить");
      assert.match(txt(tree.root), /Проверьте номер WhatsApp/);
      assert.equal(o.shopInfo(db).city, undefined);
      type("Рабочий WhatsApp", "8 (000) 000-00-32");
      tap("Открыть WhatsApp");
      assert.deepEqual(links, ["https://wa.me/70000000032"]);
      tap("Сохранить");
      assert.equal(db.shop.login, login);
      assert.equal(db.shop.city, "Назрань");
      assert.equal(db.shop.whatsapp, "8 (000) 000-00-32");
      assert.equal(db.shop.timeZone, "Europe/Moscow");
      screen("Shop");
      tap("Назрань");
      type("Поиск города", "Мой город");
      tap("Выбрать «Мой город»");
      type("Рабочий WhatsApp", "");
      tap("Сохранить");
      assert.equal(db.shop.city, "Мой город");
      assert.equal(db.shop.whatsapp, "");
      screen("Shop");
      tap("Мой город");
      tap("Убрать город");
      tap("Сохранить");
      assert.equal(db.shop.city, "");
      type("Рабочий WhatsApp", "+70000000055");
      rn.Linking.openURL = async () => {
        throw Error("offline");
      };
      await act(async () => {
        await tree.root
          .findAllByType("Pressable")
          .find((x) => txt(x) === "Открыть WhatsApp")
          .props.onPress();
      });
      assert.match(txt(tree.root), /Не удалось открыть WhatsApp/);
      assert.equal(db.shop.whatsapp, "");
    },
  );
}

for (const os of ["ios", "android"]) {
  test(os + " • мини-график • ситуация на сегодня и погашение", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    Object.assign(d, {
      start: "2026-08-14",
      total: 21000,
      deposit: 0,
      parts: Array(6).fill(3500),
      dates: undefined,
      task: null,
      events: ["11", "10", "09"].map((month) => ({
        key: month,
        date: "2026-" + month + "-14",
        value: 3500,
      })),
    });
    const show = () => {
      screen("Deal", { id: d.id });
      return txt(tree.root);
    };
    assert.match(
      show(),
      /14 дек.*Пропущен платёж3 500.*Сегодня1 просрочка2 дня14 янв.*Следующий платёж3 500/,
    );
    const status = tree.root
      .findAllByType("Text")
      .find((x) => !isHiddenPage(x) && txt(x) === "1 просрочка");
    assert.equal(
      Object.assign({}, ...[status.props.style].flat(Infinity)).color,
      o.rust,
    );
    d.events.shift();
    assert.match(show(), /Сегодня2 просрочки32 дня/);
    d.events.unshift({ key: "partial", date: o.day, value: 4000 });
    assert.match(show(), /Недоплата3 000.*Сегодня1 просрочка2 дня/);
    d.events.unshift({ key: "rest", date: o.day, value: 3000 });
    assert.match(show(), /СегодняБез просрочек.*14 янв/);
    assert.doesNotMatch(txt(tree.root), /1 просрочка|Недоплата/);
    d.events.unshift({ key: "final", date: o.day, value: 7000 });
    assert.match(show(), /СегодняДолг погашен/);
    tap("По договору");
    assert.match(txt(tree.root), /14 января 2027/);
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • границы графика • оформление и текущий итог", (t) => {
    auditScreen(t, os);
    const d = db.deals[0];
    Object.assign(d, {
      start: "2026-08-14",
      total: 72000,
      deposit: 0,
      parts: Array(6).fill(12000),
      dates: undefined,
      task: null,
      events: [],
    });
    screen("Deal", { id: d.id });
    assert.match(
      txt(tree.root),
      /По договоруГрафикОформлено14 августа 2026Сумма договора72 000/,
    );
    tap("По договору");
    assert.match(
      txt(tree.root),
      /Оформлено14 августа 2026Сумма договора72 000.*Первый платёж0.*14 сентября 2026/,
    );
    d.events = ["11", "10", "09"].map((month) => ({
      key: month,
      date: "2026-" + month + "-14",
      value: 12000,
    }));
    screen("Deal", { id: d.id, tab: 1 });
    assert.match(
      txt(tree.root),
      /14 февраля 2027.*Окончание по графику14 февраля 2027Внесено36 000.*Осталось36 000.*Из них просрочено12 000/,
    );
    assert.doesNotMatch(txt(tree.root), /Рассрочка погашена/);
    tap("Обзор");
    assert.match(txt(tree.root), /Оплачено12 000/);
  });

  test(
    os + " • границы графика • дата погашения, перенос и отмена оплаты",
    (t) => {
      auditScreen(t, os);
      const d = db.deals[0];
      Object.assign(d, {
        start: "2026-09-14",
        total: 15000,
        deposit: 3000,
        parts: [6000, 6000],
        dates: ["2026-10-14", "2026-12-14"],
        task: null,
        events: [
          { key: "earlier", value: 6000, date: "2026-10-14" },
          { key: "last", value: 6000, date: "2026-12-16" },
        ],
      });
      const show = () => {
        screen("Deal", { id: d.id, tab: 1 });
        return txt(tree.root);
      };
      assert.match(
        show(),
        /Рассрочка погашена16 декабря 2026.*С задержкой на 2 дня.*Внесено15 000/,
      );
      const result = tree.root
        .findAllByType("View")
        .find(
          (node) =>
            !isHiddenPage(node) &&
            node.props.accessibilityLabel?.startsWith("Рассрочка погашена"),
        );
      assert.match(
        result?.props.accessibilityLabel || "",
        /16 декабря 2026.*С задержкой на 2 дня.*Внесено 15 000/,
      );
      d.events[1].date = "2026-12-14";
      assert.match(show(), /Рассрочка погашена14 декабря 2026.*В срок/);
      d.events[1].date = "2026-12-03";
      assert.match(
        show(),
        /Рассрочка погашена3 декабря 2026.*Досрочно на 11 дней/,
      );
      d.events.pop();
      assert.match(
        show(),
        /Окончание по графику14 декабря 2026.*Осталось6 000/,
      );
      assert.doesNotMatch(txt(tree.root), /Рассрочка погашена/);
      d.returned = {
        date: o.day,
        paid: 9000,
        kind: "return",
        title: "Полный возврат",
      };
      assert.match(show(), /Полный возврат16 декабря 2026Возвращено9 000/);
      assert.doesNotMatch(
        txt(tree.root),
        /Рассрочка погашена|Окончание по графику/,
      );
      d.returned = {
        date: o.day,
        paid: 6000,
        received: 9000,
        kind: "end",
        title: "Расторжение",
      };
      assert.match(
        show(),
        /Расторжение16 декабря 2026Возвращено6 000.*Удержано3 000/,
      );
      d.returned = {
        date: o.day,
        paid: 0,
        received: 9000,
        kind: "void",
        title: "Ошибка оформления",
      };
      assert.match(
        show(),
        /Ошибка оформления16 декабря 2026Исключено из итогов9 000/,
      );
      delete d.returned;
      Object.assign(d, {
        priceChange: { date: o.day },
        originalTotal: 15000,
        total: 3000,
        parts: [],
        dates: [],
        events: [],
      });
      assert.match(
        show(),
        /Сумма договора15 000.*Закрыта после изменения цены16 декабря 2026Внесено3 000/,
      );
    },
  );
}

for (const os of ["ios", "android"]) {
  test(
    os + " • стекло кассы • журнал, выбор даты и сверка без учебных кнопок",
    (t) => {
      auditScreen(t, os);
      const deals = JSON.stringify(db.deals);
      screen("StoreCash");
      const form = () => txt(tree.root);
      assert.doesNotMatch(
        form(),
        /Контрольный день|Пример переплаты|Сверка сохраняет|на начало смены|долги не изменятся/i,
      );
      assert.match(
        form(),
        /Наличные по журналу.*Наличные по факту.*Сохранить сверку.*Итоги дня/,
      );
      assert.match(form(), /Операции без способа оплаты не учтены/);
      const glass = tree.root.findAllByType("GlassView");
      if (os === "ios") {
        for (const label of ["Журнал дня", o.date(o.day, true)]) {
          const control = glass.find((x) => txt(x) === label);
          assert.equal(control.props.glassEffectStyle, "regular");
          assert.equal(control.props.isInteractive, true);
        }
        const summary = glass.find((x) =>
          txt(x).includes("Наличные по журналу"),
        );
        assert.equal(summary.props.isInteractive, false);
      } else assert.equal(glass.length, 0);
      const save = () =>
        tree.root
          .findAllByType("Pressable")
          .find((x) => txt(x) === "Сохранить сверку");
      assert.equal(save().props.disabled, true);
      type("Наличные по факту", "150");
      assert.match(form(), /Расхождение\+150/);
      tap("Дата сверки");
      act(() => tree.root.findByType("DatePicker").props.onDismiss());
      assert.match(form(), /Расхождение\+150/);
      tap("Дата сверки");
      act(() =>
        tree.root
          .findByType("DatePicker")
          .props.onValueChange({}, new Date(2026, 11, 15, 12)),
      );
      if (os === "ios") tap("Готово");
      assert.equal(save().props.disabled, true);
      assert.doesNotMatch(form(), /Расхождение|Долг клиентов/);
      tap("Журнал дня");
      assert.deepEqual(action, ["DayJournal", { date: "2026-12-15" }]);
      type("Наличные по факту", "0");
      tap("Сохранить сверку");
      assert.equal(db.operations[0].actual, "2026-12-15");
      assert.equal(db.operations[0].value, 0);
      assert.equal(JSON.stringify(db.deals), deals);
      assert.match(form(), /Сверка сохранена.*Сохранённые сверки/);
      assert.equal(save(), undefined);
      type("Наличные по факту", "200");
      assert.doesNotMatch(form(), /Сверка сохранена/);
      assert.equal(save().props.disabled, false);
    },
  );
}

test("касса без прозрачности • пустой день и ожидающий платёж", (t) => {
  auditScreen(t, "ios");
  db = { ...db, deals: [], operations: [] };
  accountTest = { pending: { dealId: 124 } };
  t.after(() => {
    accountTest = undefined;
  });
  act(() => {
    tree = create(
      React.createElement(
        o.Effects.Provider,
        { value: { reduceTransparency: true, reduceMotion: true } },
        React.createElement(Wrapper, { name: "StoreCash", params: {} }),
      ),
    );
  });
  assert.equal(tree.root.findAllByType("GlassView").length, 0);
  type("Наличные по факту", "0");
  assert.match(txt(tree.root), /Наличные по журналу0.*ожидающий платёж/);
  assert.doesNotMatch(txt(tree.root), /Способ не указан|Сохранённые сверки/);
  assert.ok(
    tree.root
      .findAllByType("Pressable")
      .find((x) => txt(x) === "Сохранить сверку").props.disabled,
  );
});

test("касса • недостача, совпадение и ошибка сохранения", (t) => {
  auditScreen(t, "ios");
  const deal = db.deals[0];
  deal.events.unshift({
    key: "cash",
    date: o.day,
    value: 3000,
    method: "Наличные",
  });
  db.deals = [deal];
  accountTest = {
    commit: Object.assign(() => {}, {
      remote: (_, done, issue) => issue("Не удалось сохранить сверку"),
    }),
  };
  t.after(() => {
    accountTest = undefined;
  });
  screen("StoreCash");
  type("Наличные по факту", "2600");
  assert.match(txt(tree.root), /Расхождение-400/);
  type("Наличные по факту", "3000");
  assert.match(txt(tree.root), /Расхождение0/);
  tap("Сохранить сверку");
  assert.match(txt(tree.root), /Не удалось сохранить сверку/);
  assert.doesNotMatch(txt(tree.root), /Сверка сохранена/);
  assert.equal(tree.root.findByType("TextInput").props.value, "3000");
});

for (const os of ["ios", "android"]) {
  test(
    os + " • выделение фильтров • категория, статус и порядок в каталоге",
    (t) => {
      auditScreen(t, os);
      const before = JSON.stringify(db.items);
      screen("Catalog");
      const sheet = () => tree.root.findByType("Modal");
      const row = (name) =>
        sheet()
          .findAllByType("Pressable")
          .find((x) => x.props.accessibilityLabel === name);
      const style = (node) =>
        Object.assign(
          {},
          ...node.props.style({ pressed: false }).flat(Infinity),
        );
      const category = () => tree.root.findByProps({accessibilityLabel:"Изменить фильтры"});
      assert.doesNotMatch(txt(tree.root), /Ещё|Витрина|Позиций ·|Корзина/);
      tap("Фильтры");
      for (const name of ["Статус", "Категория"]) {
        const filter = row(name);
        assert.ok(style(filter).minHeight >= 48);
        assert.equal(filter.findAllByType("ChevronRight").length, 0);
      }
      tap("Закрыть");
      const checkSelection = (name) => {
        const panel = sheet().findByProps({ testID: "sheet-panel" });
        assert.equal(Object.assign({}, ...panel.props.style).backgroundColor, o.paper);
        assert.equal(sheet().findAllByType("ChevronRight").length, 0);
        assert.equal(sheet().findAllByType("Check").length, 1);
        const selected = row(name);
        const glass = selected.findAllByType("GlassView");
        assert.equal(glass.length, os === "ios" ? 1 : 0);
        assert.equal(sheet().findAllByType("GlassView").length, glass.length);
        if (glass.length) assert.equal(glass[0].props.glassEffectStyle, "regular");
        assert.ok(selected.props.accessibilityState.selected);
        assert.equal(selected.findAllByType("Check").length, 1);
        assert.ok(style(selected).minHeight >= 48);
        assert.ok(style(selected).backgroundColor);
        assert.ok(style(selected).borderRadius >= 10);
      };
      catalogFilter("Категория");
      checkSelection("Все категории");
      for (const name of ["Все категории", "Товары", "Услуги"]) {
        assert.equal(txt(row(name)), name);
        assert.equal(row(name).props.accessibilityValue, undefined);
      }
      assert.equal(style(row("Все категории")).backgroundColor, o.paper);
      assert.notEqual(
        style(row("Товары")).backgroundColor,
        style(row("Все категории")).backgroundColor,
      );
      type("Найти категорию", "това");
      assert.equal(row("Услуги"), undefined);
      act(() => row("Товары").props.onPress());
      assert.equal(tree.root.findAllByType("Modal").length, 0);
      assert.equal(txt(category()), "Товары");
      assert.equal(tree.root.findAllByType(o.CatalogTile).length, 5);
      assert.equal(txt(tree.root).match(/Товары/g)?.length, 1);
      assert.doesNotMatch(txt(tree.root), /Монтаж отопления|Установка котла/);
      catalogFilter("Категория");
      checkSelection("Товары");
      tap("Услуги");
      assert.doesNotMatch(txt(tree.root), /iPhone 16/);
      assert.equal(tree.root.findAllByType(o.CatalogTile).length, 2);
      assert.match(txt(tree.root), /Монтаж отопления/);
      catalogFilter("Категория");
      checkSelection("Услуги");
      type("Найти категорию", "zzz");
      assert.match(txt(sheet()), /Категория не найдена/);
      act(() => sheet().props.onRequestClose());
      assert.equal(txt(category()), "Услуги");
      tap("Сортировка");
      checkSelection("По названию");
      tap("Сначала дороже");
      const list = txt(tree.root);
      assert.ok(
        list.indexOf("Установка котла") < list.indexOf("Монтаж отопления"),
      );
      tap("Сортировка");
      checkSelection("Сначала дороже");
      tap("Закрыть");
      catalogFilter("Статус");
      checkSelection("Все статусы");
      tap("Скрыто");
      catalogFilter("Статус");
      checkSelection("Скрыто");
      tap("Все статусы");
      catalogFilter("Статус");
      tap("В корзине");
      catalogFilter("Статус");
      checkSelection("В корзине");
      tap("Закрыть");
      assert.equal(JSON.stringify(db.items), before);
    },
  );
  test(
    os + " • выделение фильтров • независимая сортировка рассрочек и архива",
    (t) => {
      auditScreen(t, os);
      const rn = mocks["react-native"],
        old = rn.useWindowDimensions;
      rn.useWindowDimensions = () => ({
        width: 320,
        height: 660,
        fontScale: 1.5,
      });
      t.after(() => {
        rn.useWindowDimensions = old;
      });
      for (const name of ["Deals", "DealArchive"]) {
        screen(name);
        const selector = () =>
          tree.root
            .findAllByType("Pressable")
            .find((b) => b.props.accessibilityLabel === "Сортировка");
        assert.equal(selector().findAllByType("ChevronDown").length, 0);
        if (name === "Deals") {
          tap("Сортировка");
          tap("Только с просрочкой");
        }
        tap("Сортировка");
        tap("Сначала новые");
        tap("Сортировка");
        const rows = tree.root
          .findByType("Modal")
          .findAllByType("Pressable")
          .filter((x) => x.props.accessibilityState?.selected);
        assert.equal(rows.length, name === "Deals" ? 2 : 1);
        assert.ok(rows.some((x) => txt(x) === "Сначала новые"));
        for (const r of rows) {
          assert.ok(
            Object.assign(
              {},
              ...r.props.style({ pressed: false }).flat(Infinity),
            ).backgroundColor,
          );
          assert.equal(r.findAllByType("Check").length, 1);
        }
        tap("Закрыть");
        assert.match(selector().props.accessibilityValue.text, /Сначала новые/);
      }
    },
  );
}

test("Каталог • категории без стекла при снижении прозрачности", (t) => {
  auditScreen(t, "ios");
  act(() => {
    tree = create(React.createElement(
      o.Effects.Provider,
      { value: { reduceMotion: true, reduceTransparency: true } },
      React.createElement(Wrapper, { name: "Catalog", params: {} }),
    ));
  });
  catalogFilter("Категория");
  const modal = tree.root.findByType("Modal");
  const panel = modal.findByProps({ testID: "sheet-panel" });
  assert.equal(Object.assign({}, ...panel.props.style).backgroundColor, o.paper);
  assert.equal(modal.findAllByType("GlassView").length, 0);
  assert.equal(modal.findAllByType("BlurView").length, 0);
  assert.equal(modal.findAllByType("Check").length, 1);
  assert.equal(txt(modal.findByProps({ accessibilityLabel: "Товары" })), "Товары");
  tap("Закрыть");
  assert.equal(tree.root.findAllByType("Modal").length, 0);
});

for (const os of ["ios", "android"]) {
  test(os + " • калькулятор • снять позицию без удаления из каталога", (t) => {
    auditScreen(t, os);
    const before = JSON.stringify(db.items);
    screen("Calculator");
    type("Стоимость, ₽", "4500");
    tap("Выбрать товар или услугу");
    tap("Монтаж отопления");
    const variant = tree.root.findByProps({ accessibilityLabel: "Выбрать вариант" });
    assert.equal(variant.findAllByType("ChevronDown").length, 0);
    tap("Выбрать вариант");
    tap("С тёплым полом");
    assert.match(txt(tree.root), /С тёплым полом/);
    tap("Убрать из расчёта");
    assert.doesNotMatch(txt(tree.root), /Монтаж отопления|Оформить по расчёту|Подтвердить цену/);
    assert.equal(tree.root.findAllByType("TextInput").find(
      (n) => n.props.accessibilityLabel === "Стоимость, ₽",
    ).props.value, "4 500");
    tap("Выбрать товар или услугу");
    tap("Диван");
    tap("Убрать из расчёта");
    assert.equal(JSON.stringify(db.items), before);
    assert.match(txt(tree.root), /Выбрать товар или услугу/);
  });
  test(os + " • калькулятор • очистить выбор и снять последнюю услугу", (t) => {
    auditScreen(t, os);
    screen("Calculator");
    tap("Выбрать товар или услугу");
    tap("Монтаж отопления");
    tap("Добавить");
    tap("Монтаж отопления · Базовый");
    tap("Закрыть");
    assert.match(txt(tree.root), /Монтаж отопления/);
    tap("Добавить");
    tap("Установка котла");
    tap("Готово");
    tap("Установка котла");
    tap("Убрать из расчёта");
    assert.doesNotMatch(txt(tree.root), /Установка котла/);
    tap("Добавить");
    tap("Монтаж отопления · Базовый");
    tap("Очистить выбор");
    assert.doesNotMatch(txt(tree.root), /Монтаж отопления|Оформить по расчёту/);
    assert.match(txt(tree.root), /Выбрать товар или услугу/);
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • Ещё • основные переходы на светлом стекле", (t) => {
    auditScreen(t, os);
    screen("More");
    for (const [name, route] of [
      ["Каталог", "Catalog"],
      ["Клиенты", "Clients"],
      ["Журнал операций", "Journal"],
      ["Поступления", "Ledger"],
    ]) {
      const surfaces = tree.root.findAllByType("GlassView").filter(
        (v) => v.findAllByProps({ accessibilityLabel: name }).length,
      );
      assert.equal(surfaces.length, os === "ios" ? 1 : 0);
      if (os === "ios") {
        assert.equal(surfaces[0].props.colorScheme, "light");
        assert.equal(surfaces[0].props.glassEffectStyle, "regular");
        assert.equal(surfaces[0].props.isInteractive, true);
      }
      tap(name);
      assert.equal(action[0], route);
    }
  });
}

for (const os of ["ios", "android"]) {
  test(os + " • сетка каталога • поиск, возврат и удержание", (t) => {
    auditScreen(t, os);
    screen("Catalog");
    const tiles = () => tree.root.findAllByProps({ testID: "catalog-tile" })
      .filter((n) => n.type === "Pressable");
    const list = () => tree.root.findByType(mocks["react-native"].FlatList);
    assert.equal(list().props.numColumns, 2);
    assert.equal(tiles().length, db.items.length);
    assert.equal(tree.root.findAllByType("TextInput").length, 0);
    assert.doesNotMatch(txt(tree.root), /Выбрать|Витрина|Корзина|Все статусы|Категория|Порядок/);
    assert.match(txt(tree.root), /КаталогПо названию/);
    const phone = tiles().find((p) => txt(p).includes("iPhone 16"));
    assert.equal(tiles()[0].props.accessibilityLabel, "iPhone 16");
    assert.match(phone.props.accessibilityValue.text, /Скрыто/);
    assert.match(txt(phone), /от 60 000/);
    tap("Поиск");
    type("Название или вариант", "256 ГБ");
    assert.equal(tiles().length, 1);
    tap("iPhone 16");
    assert.equal(action[0], "Item");
    assert.equal(action[1].variant, 1);
    tap("Закрыть поиск");
    assert.equal(tiles().length, db.items.length);
    act(() => tiles()[0].props.onLongPress());
    assert.match(txt(tree.root), /Выбрано 1 из/);
    assert.equal(tiles()[0].props.accessibilityState.checked, true);
    tap("Отмена");
    assert.ok(!tiles()[0].props.accessibilityState?.checked);
    screen("Catalog", {clientId: 1});
    assert.equal(tiles().length, 0);
    assert.ok(tree.root.findByProps({accessibilityLabel: "Названия и варианты"}));
  });
  test(os + " • иллюстрации каталога • фото, категория и запасной значок", (t) => {
    auditScreen(t, os);
    const artwork = (item) => {
      act(() => {
        if (tree) tree.unmount();
        tree = create(React.createElement(o.Thumb, {item}));
      });
      return tree.root.findByType("Image").props.source;
    };
    const laptop = artwork({name: "MacBook Air"});
    const repair = artwork({name: "Монтаж отопления", service: true});
    const phone = artwork({name: "iPhone 16"});
    const unknown = artwork({name: "X-100"});
    assert.equal(new Set([laptop, repair, phone, unknown]).size, 4);
    assert.equal(artwork({name:"X-100",market:{category:"Ноутбуки"}}), laptop);
    assert.equal(artwork({name:"X-100",service:true}), repair);
    assert.equal(artwork({name:"Ремонт смартфонов",service:true}), repair);
    const photo = artwork({name:"iPhone",photo:0});
    assert.ok(photo !== phone && photo === artwork({name:"Диван",photo:0}));
    assert.deepEqual(artwork({name:"Котёл",photo:"file:///photo.jpg"}),{uri:"file:///photo.jpg"});
    act(() => tree.root.findByType("Image").props.onError());
    const backup = tree.root.findByType("Image").props.source;
    assert.ok(backup === artwork({name:"Котёл"}));
    assert.ok(backup !== artwork({name:"Диван"}));
    const catalog = ["Котёл", "Гаечный ключ", "Термометр", "Радиатор", "Стиральная машина", "Холодильник", "Кондиционер"];
    assert.equal(new Set(catalog.map(name => artwork({name}))).size, catalog.length);
  });
}
