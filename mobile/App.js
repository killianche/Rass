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
} from "lucide-react-native";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { SourceSerif4_500Medium } from "@expo-google-fonts/source-serif-4/500Medium";
import { Deals, Deal } from "./src/Deals";
import { Catalog, Item, Editor } from "./src/Catalog";
import { Checkout, Review } from "./src/Checkout";
import { Clients, ClientForm, ClientCard } from "./src/Clients";
import { Payment, Schedule } from "./src/Payments";
import { Calculator } from "./src/Calculator";
import {
  Reports,
  Ledger,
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
import { withClients } from "./src/store.mjs";
import { workdayDemo as initial } from "./src/workday.mjs";

const ios = Platform.OS === "ios",
  Tab = ios ? createNativeBottomTabNavigator() : createBottomTabNavigator();
const preview =
  process.env.EXPO_PUBLIC_SCREENSHOTS === "1" && ios
    ? Settings.get("RassPreview")
    : null;
const demos = {
  ledger: ["Ledger", { period: 1 }],
  sales: ["Ledger", { sales: true, period: 1 }],
  debt: ["Balances", {}],
  overdue: ["Balances", { late: true }],
  calendar: ["Calendar", {}],
  tasks: ["Tasks", { back: "Ещё" }],
  reminder: ["TaskDetail", { id: 124 }],
  conversation: ["Conversation", { id: 124, fromTask: true }],
  deal: ["Deal", { id: 124 }],
  schedule: ["Schedule", { id: 124 }],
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
const screens = {
  Ledger,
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
  Schedule,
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
              : undefined
          }
        />
        {Object.entries(screens).map(([name, screen]) => (
          <Stack.Screen
            key={name}
            name={name}
            component={screen}
            initialParams={sample?.[0] === name ? sample[1] : undefined}
            options={
              ["Profile", "ClientCard"].includes(name)
                ? { contentStyle: { backgroundColor: night } }
                : {}
            }
          />
        ))}
      </Stack.Navigator>
    );
  };
}
const groups = tabs.map(([, name, c]) => group(name, c));
const storageKey = "rass.local.sample.v1";
export default function App() {
  return (
    <SafeAreaProvider>
      <EffectPreferences>
        <Demo />
      </EffectPreferences>
    </SafeAreaProvider>
  );
}
function Demo() {
  const insets = useSafeAreaInsets();
  const [ready, fontError] = useFonts({
    Regular: Inter_400Regular,
    Bold: Inter_600SemiBold,
    Display: SourceSerif4_500Medium,
  });
  const [db, set] = useState(null),
    current = useRef(null),
    queue = useRef(Promise.resolve()),
    [error, show] = useState(false),
    [dark, theme] = useState(preview === "profile");
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!alive) return;
        const data = raw ? withClients(JSON.parse(raw)) : initial();
        if (!Array.isArray(data.items) || !Array.isArray(data.deals))
          throw Error();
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
  function commit(fn) {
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
  if (error || fontError || !db || !ready)
    return (
      <View
        style={[
          styles.center,
          { flex: 1, backgroundColor: paper, padding: 24 },
        ]}
      >
        {error || fontError ? (
          <>
            <T>Не удалось загрузить {fontError ? "шрифты" : "демоданные"}.</T>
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
                          commit(initial);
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
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <Store.Provider value={{ db, commit }}>
      <NavigationContainer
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
            ["Profile", "ClientCard"].includes(
              state?.routes[state.index]?.name,
            ),
          );
        }}
      >
        <Tab.Navigator
          initialRouteName={
            preview === "reports"
              ? "Отчёты"
              : preview === "calc" || preview === "motion"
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
                  "Schedule",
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
