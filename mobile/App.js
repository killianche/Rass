import {
  Notifications,
  NoticeSettings,
  NoticeDetail,
} from "./src/Notifications";
import { useInbox } from "./src/useInbox";
import {
  saveDraft,
  dayAfterMonths,
  day as businessDate,
  quote,
  schedule,
} from "./src/store.mjs";
import { demoNetwork, networkExample } from "./src/timeline.mjs";
import {
  PassportSearch,
  PremiumDetail,
  StopPayments,
  Stopped,
} from "./src/Timeline";
import { Drafts } from "./src/Drafts";
import {
  CashCheck,
  ReceiptDetail,
  ReceiptHistory,
  PaymentCheck,
} from "./src/Safety";
import { safetyScreens, safetySample } from "./src/safetySamples";
import { archiveScreens, archiveSample } from "./src/archiveSamples";
import { ArchiveList, ArchiveConfirm, ArchiveCard } from "./src/Archive";
import {
  digestStringAsync,
  CryptoDigestAlgorithm,
  randomUUID,
} from "expo-crypto";
import {
  StaffHome,
  StaffCatalog,
  StaffSale,
  StaffPayment,
  StaffItems,
  StaffVariant,
  StaffReports,
  StaffDeals,
  StaffClients,
  StaffCalculator,
  StaffNotice,
  staffTabs,
} from "./src/StaffWorkspace";
import { LoginCheck, Team, TeamClose, TeamForm } from "./src/Team";
import { Connected } from "./src/Connected";
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Platform,
  Settings,
  ActivityIndicator,
  Alert,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  NavigationContainer,
  getFocusedRouteNameFromRoute,
  DefaultTheme,
  DarkTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeBottomTabNavigator } from "@react-navigation/bottom-tabs/unstable";
import {
  BookOpen,
  ChartColumn,
  Calculator as CalcIcon,
  Ellipsis,
  UserRound,
  Box,
  UsersRound,
} from "lucide-react-native";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { SourceSerif4_500Medium } from "@expo-google-fonts/source-serif-4/500Medium";
import { Deals, Deal, DealArchive } from "./src/Deals";
import { Catalog, Item, Editor } from "./src/Catalog";
import { Checkout, Review } from "./src/Checkout";
import { Clients, ClientForm, ClientCard } from "./src/Clients";
import { Payment } from "./src/Payments";
import { Calculator } from "./src/Calculator";
import {
  Reports,
  Ledger,
  StoreCash,
  DayJournal,
  PracticeDay,
  PracticeChange,
  Balances,
  Calendar,
  Tasks,
  TaskDetail,
  Conversation,
} from "./src/WorkdayScreens";
import { More, Section } from "./src/More";
import { Profile } from "./src/Profile";
import {
  Store,
  useStore,
  EffectPreferences,
  T,
  Button,
  styles,
  ink,
  rust,
  paper,
  night,
  gold,
  dim,
} from "./src/ui";
import {
  shopInfo,
  loadStores,
  updateActive,
  quickDemoStores,
} from "./src/shops.mjs";
import {
  Access,
  Shop,
  Account,
  PracticeAccess,
  Pricing,
  Plans,
  PlanForm,
  Examples,
} from "./src/Settings";
import {
  Receipts,
  Correction,
  Destination,
  Transfer,
  Revision,
  Compare,
  Journal,
  Operation,
  Closure,
  Settlement,
  Settled,
} from "./src/Lifecycle";
import { workdayDemo as initial } from "./src/workday.mjs";

import { employeeSamples, employeeSample } from "./src/employeeSamples";
const ios = Platform.OS === "ios",
  Tab = ios ? createNativeBottomTabNavigator() : createBottomTabNavigator();
const preview =
  process.env.EXPO_PUBLIC_SCREENSHOTS === "1" && ios
    ? Settings.get("RassPreview")
    : null;
const employeePreview = preview ? employeeSamples[preview] : null;
const sampleEmployee = preview
  ? {
      name: "Зарина Осмоева",
      login: "zarina.sever",
      rights: ["sales", "payments", "clients"],
    }
  : undefined;
import { Welcome, OwnerStart } from "./src/Welcome";
function WelcomePreview({ navigation, route }) {
  const params = route.params;
  if (!params.step)
    return (
      <Welcome
        navigation={navigation}
        returning={params.returning}
        openDemo={() => navigation.replace("List")}
      />
    );
  return (
    <OwnerStart
      navigation={navigation}
      preview={{ phone: "+7 000 000 00 42", ...params }}
      request={async () => {}}
    />
  );
}
function ClosedPreview() {
  return <StaffNotice closed done={() => {}} />;
}
import {
  ConflictPreview,
  conflictScreens,
  conflictData,
} from "./src/conflictSamples";
const demos = {
  ...conflictScreens,
  timelineStop: ["Deal", { id: 124 }],
  timelinePaid: ["Deal", { id: 124 }],
  timelineView: ["ClientCard", { id: 1, premium: true }],
  timelineNetwork: ["PremiumDetail", { id: 1, example: true }],
  timelineScore: ["PremiumDetail", { id: 1, example: true, mode: "score" }],
  timelineHistory: ["PremiumDetail", { id: 1, example: true, mode: "history" }],
  timelineSearch: ["PassportSearch", { pick: true, preview: 1 }],
  timelineOther: ["PassportSearch", { pick: true, preview: 2 }],
  dealArchive: ["DealArchive", {}],
  account: ["Account", {}],
  timelineShop: ["Shop", {}],
  ...archiveScreens,
  tabOwner: ["WelcomePreview", { step: "phone", ownerSms: false, phone: "" }],
  tabTalk: ["ClientCard", { id: 1, fromDeal: true, tab: 1 }],
  tabPremium: ["ClientCard", { id: 1, fromDeal: true, premium: true }],
  assistantDeal: ["Deal", { id: 124, assistant: true }],
  assistantProfile: ["ClientCard", { id: 1, assistant: true }],
  practiceEnd: ["PracticeDay", { step: 9 }],
  practiceCash: ["StoreCash", {}],
  uPlan: ["Deal", { id: 124, tab: 1 }],
  uHistory: ["Deal", { id: 124, tab: 2 }],
  uProduct: ["Deal", { id: 124, tab: 3 }],
  uClient: ["ClientCard", { id: 1, fromDeal: true }],
  uCash: ["CashCheck", { id: 124 }],
  uDraft: ["Drafts", { saved: "sample" }],
  ...safetyScreens,
  locked: ["ClosedPreview", {}],
  signin: ["LoginCheck", {}],
  welcome: ["WelcomePreview", {}],
  phone: ["WelcomePreview", { step: "phone" }],
  otp: ["WelcomePreview", { step: "code" }],
  create: ["WelcomePreview", { step: "shop", name: "Север" }],
  newclient: ["ClientForm", { firstSale: true }],
  firstitem: ["Catalog", { clientId: 1 }],
  returning: ["WelcomePreview", { returning: true }],
  wrongpin: [
    "WelcomePreview",
    { step: "code", error: "Код не подошёл. Попробуйте ещё раз." },
  ],
  team: ["Team", {}],
  addstaff: ["TeamForm", { sample: sampleEmployee }],
  handoff: ["TeamForm", { sample: sampleEmployee, handoff: true }],
  taken: [
    "TeamForm",
    { sample: { name: "Иван", login: "adam.sever" }, conflict: true },
  ],
  entry: ["LoginCheck", { sample: sampleEmployee }],
  staffhome: ["LoginCheck", { preview: true, sample: sampleEmployee }],
  resetstaff: ["TeamForm", { id: 2, reset: true }],
  editstaff: ["TeamForm", { id: 2 }],
  closestaff: ["TeamClose", { id: 2 }],
  restorestaff: ["TeamForm", { id: 3 }],
  plans: ["Plans", {}],
  clients: ["Clients", {}],
  actions: ["Deal", { id: 124, showActions: true }],
  ledger: ["Ledger", { period: 1 }],
  sales: ["Ledger", { sales: true, period: 1 }],
  debt: ["Balances", {}],
  overdue: ["Balances", { late: true }],
  calendar: ["Calendar", {}],
  tasks: ["Tasks", { back: "Ещё" }],
  reminder: ["TaskDetail", { id: 124 }],
  conversation: ["Conversation", { id: 124, fromTask: true }],
  deal: ["Deal", { id: 124 }],
  schedule: ["Deal", { id: 124, tab: 1 }],
  item: ["Item", { id: 1, variant: 1, qty: 80 }],
  checkout: ["Checkout", { clientId: 1, item: 1, variant: 1, qty: 80 }],
  profile: ["Profile", { client: "Амир Алиев" }],
  catalog: ["Catalog", {}],
};
const tabs = [
  ["Рассрочки", "List", Deals, "book.fill", BookOpen],
  ["Отчёты", "Reports", Reports, "chart.bar.fill", ChartColumn],
  ["Калькулятор", "Calculate", Calculator, "plus.forwardslash.minus", CalcIcon],
  ["Ещё", "More", More, "ellipsis", Ellipsis],
];
const Stack = createNativeStackNavigator();
const extraScreens = {
  Notifications,
  NoticeSettings,
  NoticeDetail,
  DealArchive,
  PassportSearch,
  PremiumDetail,
  StopPayments,
  Stopped,
  Drafts,
  CashCheck,
  ReceiptDetail,
  ReceiptHistory,
  PaymentCheck,
  ArchiveList,
  ArchiveConfirm,
  ArchiveCard,
  ...(preview ? { WelcomePreview, ClosedPreview, ConflictPreview } : {}),
  Team,
  LoginCheck,
  TeamForm,
  TeamClose,
  Shop,
  Account,
  PracticeAccess,
  Pricing,
  Plans,
  PlanForm,
  Examples,
  Receipts,
  Correction,
  Destination,
  Transfer,
  Revision,
  Compare,
  Journal,
  Operation,
  Closure,
  Settlement,
  Settled,
};
const screens = {
  ...extraScreens,
  Ledger,
  StoreCash,
  DayJournal,
  PracticeDay,
  PracticeChange,
  Balances,
  Calendar,
  Tasks,
  TaskDetail,
  Conversation,
  Clients,
  ClientForm,
  ClientCard,
  Review,
  Payment,
  Deal,
  Profile,
  Catalog,
  Editor,
  Item,
  Checkout,
  Section,
};
function group(first, Component) {
  return function Group() {
    const sample = first === "List" && demos[preview];
    return (
      <Stack.Navigator
        initialRouteName={sample?.[0] || first}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: paper },
        }}
      >
        <Stack.Screen
          name={first}
          component={Component}
          initialParams={
            first === "Calculate" && preview === "motion"
              ? { captureSheet: true }
              : first === "Calculate" && preview === "calcEntry"
                ? { captureEntry: true }
                : undefined
          }
        />
        {Object.entries(screens).map(([name, screen]) => (
          <Stack.Screen
            key={name}
            name={name}
            component={screen}
            initialParams={sample?.[0] === name ? sample[1] : undefined}
            options={{
              ...(["Profile", "ClientCard", "PremiumDetail"].includes(name)
                ? { contentStyle: { backgroundColor: night } }
                : {}),
              ...(["Deal", "ClientCard"].includes(name)
                ? {
                    gestureEnabled: true,
                    fullScreenGestureEnabled: ios,
                    ...(ios ? { gestureResponseDistance: { end: 32 } } : {}),
                  }
                : {}),
            }}
          />
        ))}
      </Stack.Navigator>
    );
  };
}
const groups = tabs.map(([, name, c]) => group(name, c));

export default function App() {
  return (
    <SafeAreaProvider>
      <EffectPreferences>
        <Root />
      </EffectPreferences>
    </SafeAreaProvider>
  );
}
function Root() {
  const [local, setLocal] = useState(!!preview);
  const [ready, fontError] = useFonts({
    Regular: Inter_400Regular,
    Bold: Inter_600SemiBold,
    Display: SourceSerif4_500Medium,
  });
  if (fontError) return <T>Не удалось загрузить шрифты.</T>;
  if (!ready) return <ActivityIndicator color={rust} />;
  return local ? (
    <Demo
      quickDemo={local === "quick" || preview === "quickList"}
      back={() => setLocal(false)}
    />
  ) : (
    <Connected
      Workspace={Workspace}
      local={(mode) => setLocal(mode === "quick" ? "quick" : true)}
    />
  );
}
function Demo({ back, quickDemo }) {
  const storageKey = quickDemo ? "rass.quick-demo.v1" : "rass.local.sample.v1";
  const read = quickDemo ? quickDemoStores : loadStores;
  const proofs = useRef(new Map());
  const [all, set] = useState(null),
    current = useRef(null),
    queue = useRef(Promise.resolve()),
    [error, show] = useState(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!alive) return;
        const data = read(raw ? JSON.parse(raw) : null);
        if (preview) data.active = 0;
        if (conflictScreens[preview])
          data.shops[0] = conflictData(data.shops[0], preview);
        if (preview === "timelineShop")
          data.shops[0].shop = {
            ...shopInfo(data.shops[0]),
            passportRequired: true,
          };
        if (["timelineStop", "timelinePaid"].includes(preview)) {
          const d = data.shops[0].deals.find((d) => d.id === 124);
          const check = preview === "timelinePaid";
          Object.assign(d, networkExample()[0], {
            stop: { date: "2026-12-14", reason: "Платежи проверены", check },
          });
          if (check) d.events.unshift({ date: businessDate, value: 5000 });
        }
        if (preview === "uCash")
          data.shops[0] = safetySample(data.shops[0], "safePlain").db;
        if (preview === "uDraft") {
          const draft = {
            key: "sample",
            clientId: 1,
            item: 3,
            variant: 0,
            qty: 1,
            price: 78000,
            deposit: 18000,
            months: 6,
            pct: 0,
          };
          data.shops[0] = saveDraft(data.shops[0], {
            ...draft,
            rows: schedule(
              quote(78000, 18000, 6, 0),
              dayAfterMonths(businessDate, 1),
              "month",
            ),
          });
        }
        if (archiveScreens[preview])
          data.shops[0] = archiveSample(data.shops[0], preview);
        if (["first", "firstitem", "newclient"].includes(preview)) {
          data.shops[0] = {
            items: [],
            deals: [],
            clients: [],
            shop: {
              name: "Север",
              owner: "Владелец",
              login: "+7 000 000 00 42",
              phone: "+7 000 000 00 42",
            },
            demo: true,
          };
        }
        current.current = data;
        set(data);
      })
      .catch(() => {
        if (alive) show(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (
      process.env.EXPO_PUBLIC_SCREENSHOTS !== "1" ||
      !all ||
      !preview ||
      !/^\w+$/.test(preview)
    )
      return;
    const timer = setTimeout(() => {
      const { File, Paths } = require("expo-file-system");
      new File(Paths.document, "ready-" + preview).write("1");
    }, 1800);
    return () => clearTimeout(timer);
  }, [all]);
  function session(fn) {
    const next = fn(current.current);
    if (next !== current.current) {
      current.current = next;
      set(next);
      queue.current = queue.current
        .then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next)))
        .catch(() =>
          Alert.alert(
            "Не удалось сохранить",
            "Данные пока доступны только до закрытия приложения.",
          ),
        );
    }
    return next;
  }
  if (error || !all)
    return (
      <View
        style={[
          styles.center,
          { flex: 1, backgroundColor: paper, padding: 24 },
        ]}
      >
        {error ? (
          <>
            <T>Не удалось загрузить демоданные.</T>
            <Button onPress={back}>Назад</Button>
            {error && (
              <Button
                onPress={() =>
                  Alert.alert(
                    "Сбросить локальные данные?",
                    "Изменения на этом устройстве будут потеряны.",
                    [
                      { text: "Отмена" },
                      {
                        text: "Сбросить",
                        onPress: () => {
                          session(() =>
                            quickDemo
                              ? quickDemoStores(null)
                              : loadStores(initial()),
                          );
                          show(false);
                        },
                      },
                    ],
                  )
                }
              >
                Вернуть демоданные
              </Button>
            )}
          </>
        ) : (
          <ActivityIndicator color={rust} />
        )}
      </View>
    );
  if (all.active === null)
    return (
      <Store.Provider value={{ all, session, back }}>
        <NavigationContainer
          key="login"
          theme={{
            ...DefaultTheme,
            colors: { ...DefaultTheme.colors, background: paper },
          }}
        >
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: paper },
            }}
          >
            <Stack.Screen name="Access" component={Access} />
          </Stack.Navigator>
        </NavigationContainer>
      </Store.Provider>
    );
  const db = all.shops[all.active];
  function commit(fn) {
    return session((old) => {
      if (old.active !== all.active) throw Error("Магазин изменился.");
      return updateActive(old, fn);
    }).shops[all.active];
  }
  commit.demoNetwork = (tag) => demoNetwork(all.shops, tag);
  const proofKey = (m) => JSON.stringify([all.active, m.id, m.login]);
  const proof = (salt, password) =>
    digestStringAsync(CryptoDigestAlgorithm.SHA256, salt + password);
  commit.rememberDemo = (member, password) => {
    const salt = randomUUID();
    proofs.current.set(proofKey(member), {
      salt,
      result: proof(salt, password),
    });
  };
  commit.checkDemo = async (member, password) => {
    const saved = proofs.current.get(proofKey(member));
    return (
      !!saved && (await saved.result) === (await proof(saved.salt, password))
    );
  };
  function logout() {
    proofs.current.clear();
    if (quickDemo) return back();
    session((old) => ({ ...old, active: null }));
  }
  if (safetyScreens[preview])
    return (
      <Workspace value={{ ...safetySample(db, preview), commit, logout }} />
    );
  if (employeePreview)
    return (
      <Workspace
        value={{
          db: employeeSample(db, employeePreview),
          commit,
          logout,
          rightsUpdated: employeePreview.updated,
        }}
      />
    );
  return <Workspace value={{ db, commit, logout, quickDemo }} />;
}
const staffSections = {
  deals: [StaffDeals, "Рассрочки", "book", BookOpen],
  reports: [StaffReports, "Отчёты", "chart.bar", ChartColumn],
  calc: [StaffCalculator, "Калькулятор", "plus.forwardslash.minus", CalcIcon],
  catalog: [StaffCatalog, "Каталог", "shippingbox", Box],
  clients: [StaffClients, "Клиенты", "person.2", UsersRound],
  access: [StaffHome, "Ещё", "person", UserRound],
};
function StaffRoot() {
  const { db } = useStore(),
    rights = db.member.rights,
    names = staffTabs(rights);
  const inset = useSafeAreaInsets();
  return (
    <Tab.Navigator
      key={names.join("-")}
      initialRouteName={
        names.includes(employeePreview?.tab) ? employeePreview.tab : names[0]
      }
      screenOptions={{
        headerShown: false,
        overrideScrollViewContentInsetAdjustmentBehavior: false,
        tabBarActiveTintColor: rust,
        tabBarInactiveTintColor: ink,
        ...(!ios
          ? {
              tabBarHideOnKeyboard: true,
              tabBarLabelStyle: { fontSize: 11, fontFamily: "Bold" },
              tabBarStyle: {
                position: "absolute",
                bottom: Math.max(12, inset.bottom),
                borderRadius: 32,
                height: 66,
                paddingVertical: 6,
                marginHorizontal: 12,
                backgroundColor: "#fffcf6",
              },
            }
          : {}),
      }}
    >
      {names.map((name) => {
        const [component, label, symbol, Icon] = staffSections[name];
        const title =
          name === "deals" && !rights.includes("sales")
            ? "Платежи"
            : name === "access" && names.length === 2
              ? "Профиль"
              : label;
        return (
          <Tab.Screen
            name={name}
            key={name}
            component={component}
            options={{
              title,
              tabBarIcon: ios
                ? { type: "sfSymbol", name: symbol }
                : ({ color }) => <Icon size={21} color={color} />,
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
}
function StaffStack({ value }) {
  const [receipt, paid] = useState(employeePreview?.receipt);
  useEffect(() => {
    if (!receipt) return;
    const id = setTimeout(() => paid(null), employeePreview ? 60000 : 5500);
    return () => clearTimeout(id);
  }, [receipt]);
  const has = (k) => value.db.member.rights.includes(k);
  const staffScreens = {
    Notifications,
    NoticeSettings,
    NoticeDetail,
    ...(has("sales") || has("clients")
      ? { PassportSearch, PremiumDetail }
      : {}),
    StaffRoot,
    ...(has("payments") ? { PaymentCheck } : {}),
    ...(has("payments") || value.rightsUpdated ? { StaffPayment } : {}),
    ...(has("sales")
      ? { StaffSale, StaffItems, StaffVariant, Checkout, Review }
      : {}),
    ...(has("catalog") ? { StaffCatalog, Editor } : {}),
    ...(has("clients") ? { StaffClients, ClientForm } : {}),
  };
  return (
    <Store.Provider value={{ ...value, receipt, paid }}>
      <NavigationContainer
        ref={value.inbox.nav}
        theme={{
          ...DefaultTheme,
          colors: { ...DefaultTheme.colors, background: paper, primary: rust },
        }}
      >
        <Stack.Navigator
          initialRouteName={employeePreview?.screen || "StaffRoot"}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: paper },
          }}
        >
          {Object.entries(staffScreens).map(([name, component]) => (
            <Stack.Screen
              key={name}
              name={name}
              component={component}
              initialParams={
                employeePreview?.screen === name
                  ? employeePreview.params
                  : undefined
              }
              options={
                name === "StaffPayment" && !has("payments")
                  ? { gestureEnabled: false }
                  : undefined
              }
            />
          ))}
        </Stack.Navigator>
      </NavigationContainer>
    </Store.Provider>
  );
}
function Workspace({ value }) {
  const inbox = useInbox(value);
  value = { ...value, inbox };
  const insets = useSafeAreaInsets();
  const [dark, theme] = useState(
    [
      "profile",
      "uClient",
      "tabTalk",
      "tabPremium",
      "assistantProfile",
    ].includes(preview),
  );
  if (value.db.member) return <StaffStack value={value} />;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <Store.Provider value={value}>
      <NavigationContainer
        ref={inbox.nav}
        key="shop"
        theme={{
          ...base,
          colors: {
            ...base.colors,
            background: dark ? night : paper,
            primary: dark ? gold : rust,
          },
        }}
        onStateChange={(state) => {
          while (state?.routes[state.index]?.state)
            state = state.routes[state.index].state;
          theme(
            ["Profile", "ClientCard", "PremiumDetail"].includes(
              state?.routes[state.index]?.name,
            ),
          );
        }}
      >
        <Tab.Navigator
          initialRouteName={
            preview === "reports"
              ? "Отчёты"
              : preview === "calc" ||
                  preview === "calcEntry" ||
                  preview === "motion"
                ? "Калькулятор"
                : preview === "more"
                  ? "Ещё"
                  : "Рассрочки"
          }
          screenOptions={{
            headerShown: false,
            overrideScrollViewContentInsetAdjustmentBehavior: false,
            tabBarActiveTintColor: dark ? gold : rust,
            tabBarInactiveTintColor: dark ? dim : ink,
            ...(!ios
              ? {
                  tabBarHideOnKeyboard: true,
                  tabBarStyle: {
                    position: "absolute",
                    bottom: Math.max(insets.bottom, 12),
                    borderRadius: 32,
                    backgroundColor: dark ? "#292829" : "#fffcf6",
                    borderTopWidth: 0,
                    height: 66,
                    elevation: 8,
                    paddingTop: 6,
                    paddingBottom: 6,
                    marginHorizontal: 12,
                  },
                  tabBarLabelStyle: { fontSize: 11, fontFamily: "Bold" },
                }
              : {}),
          }}
        >
          {tabs.map(([title, , , symbol, Icon], i) => (
            <Tab.Screen
              key={title}
              name={title}
              component={groups[i]}
              options={({ route }) => ({
                ...([
                  ...Object.keys(extraScreens),
                  "Ledger",
                  "Balances",
                  "Calendar",
                  "Tasks",
                  "TaskDetail",
                  "Conversation",
                  "Clients",
                  "ClientForm",
                  "ClientCard",
                  "Deal",
                  "Review",
                  "Payment",
                  "Catalog",
                  "Item",
                  "Checkout",
                  "Editor",
                ].includes(
                  getFocusedRouteNameFromRoute(route) ??
                    (i === 0 ? demos[preview]?.[0] : undefined),
                )
                  ? { tabBarStyle: { display: "none" } }
                  : {}),
                tabBarIcon: ios
                  ? { type: "sfSymbol", name: symbol }
                  : ({ color }) => (
                      <Icon color={color} size={21} strokeWidth={2.4} />
                    ),
              })}
            />
          ))}
        </Tab.Navigator>
      </NavigationContainer>
    </Store.Provider>
  );
}
