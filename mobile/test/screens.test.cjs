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
    Modal: ({ visible, children }) => (visible ? children : null),
    Platform: { OS: "ios" },
    StyleSheet: { create: (v) => v, hairlineWidth: 1, absoluteFill: {} },
    useWindowDimensions: () => ({ width: 393, height: 852, fontScale: 1 }),
    Keyboard: { dismiss: () => {} },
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
