// Render the app components with native host views and navigation replaced by test doubles.
const { test } = require("node:test");
const React = require("react"),
  { act, create } = require("react-test-renderer"),
  assert = require("node:assert/strict");
global.IS_REACT_ACT_ENVIRONMENT = true;
const opts = {
  stdin: {
    contents:
      'export * from "./src/Deals"; export * from "./src/Catalog";export * from "./src/Calculator"; export * from "./src/Profile"; export * from "./src/More";export * from "./src/store.mjs";export * from "./src/ui";',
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
  let b = tree.root
    .findAllByType("Pressable")
    .filter((e) => e.props.accessibilityLabel === t || txt(e).includes(t))
    .at(-1);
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
      type("Сумма в рублях", "2000");
      tap("Записать платёж");
      assert.equal(o.summary(db.deals[0]).rest, 13000);
      assert.deepEqual(db.deals.slice(1), o.initial().deals.slice(1));
      tap("Записать разговор");
      type("Разговор", "Проверка");
      tap("Сохранить разговор");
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
      tap("Записать рассрочку");
      assert.equal(action[1].params.id, 125);
      assert.equal(db.deals[0].parts[0], 22080);
      screen("Calculator");
      tap("Выбрать товар");
      tap("iPhone 16");
      tap("Оформить рассрочку");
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
