import React, { useLayoutEffect, useState } from "react";
import {
  ActionSheetIOS,
  BackHandler,
  Modal,
  View,
  Platform,
  Pressable,
  ScrollView,
  Keyboard,
  Alert,
  StyleSheet,
  Settings,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StoreTabs } from "./store-tabs";
import { StoreList, Tap } from "./store-home";
import { Dashboard, Plans, Estimate } from "./store-dashboard";
import { palette as c, space } from "./design";

const sections = [
  { key: "home", title: "Главная", symbol: "house" },
  { key: "late", title: "Задачи", symbol: "checklist" },
  { key: "add", title: "Добавить", symbol: "plus.circle" },
  { key: "clients", title: "Клиенты", symbol: "person.2" },
  { key: "plans", title: "Рассрочки", symbol: "doc.text" },
];

export function StoreHome(props) {
  const preview =
    Platform.OS === "ios" &&
    props.demo &&
    process.env.EXPO_PUBLIC_CAPTURE === "1"
      ? Settings.get("RassScreen")
      : null;
  const [state, setState] = useState({
    selectedScreenKey: ["late", "clients", "plans"].includes(preview)
      ? preview
      : "home",
    baseProvenance: 0,
  });
  const [masked, mask] = useState(false);
  const [menu, setMenu] = useState(false);
  const [routes, update] = useState(
    preview === "calendar" ? { home: { page: "payments", period: 7 } } : {},
  );
  const safe = useSafeAreaInsets();
  const current = state.selectedScreenKey;
  const { active, shop, busy, rows } = props;
  const write = shop.role !== "read";
  const late = rows.filter((x) => x.late > 0).length;
  const tabs = sections.map((x) =>
    x.key === "late" && late
      ? { ...x, badge: late > 99 ? "99+" : String(late) }
      : x,
  );
  const select = (key, version) => {
    if (key === "add") return;
    Keyboard.dismiss();
    setState((old) =>
      old.baseProvenance > version ||
      (old.baseProvenance === version && old.selectedScreenKey === key)
        ? old
        : { selectedScreenKey: key, baseProvenance: version },
    );
  };
  function open(page, period, day) {
    Keyboard.dismiss();
    update((old) => ({
      ...old,
      [current]: page ? { page, period, day } : null,
    }));
  }
  const close = () => open(null);
  useLayoutEffect(() => {
    if (Platform.OS !== "android" || !active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (routes[current]) close();
      else if (current !== "home") select("home", 0);
      else return false;
      return true;
    });
    return () => sub.remove();
  });
  function start() {
    if (rows.length) open("choose");
    else if (shop.verified) props.onAdd();
    else
      Alert.alert(
        "Нет клиентов",
        "Для добавления первого клиента нужно подтвердить магазин.",
      );
  }
  const commands = [
    ["Новая рассрочка", start],
    ...(shop.verified ? [["Добавить клиента", props.onAdd]] : []),
    ["Записать платёж", () => open("payment")],
    ["Быстрый расчёт", () => open("estimate")],
  ];
  function add() {
    if (!active || busy) return;
    Keyboard.dismiss();
    if (!write)
      return Alert.alert(
        "Только просмотр",
        "Для записи нужен доступ сотрудника.",
      );
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: "Добавить",
          options: [...commands.map((x) => x[0]), "Отмена"],
          cancelButtonIndex: commands.length,
        },
        (i) => commands[i]?.[1](),
      );
    } else setMenu(true);
  }
  function render(key) {
    const route = routes[key],
      page = route?.page;
    const common = {
      ...props,
      active: active && key === current,
      masked,
      mask,
    };
    const child = { ...common, onExit: close };
    if (page === "estimate")
      return (
        <Estimate
          onExit={close}
          onAccept={(draft) =>
            update((old) => ({ ...old, [key]: { page: "choose", draft } }))
          }
        />
      );
    if (page === "choose")
      return (
        <StoreList
          key="choose"
          {...child}
          screen="clients"
          onChoose={(id) => props.onCreateForClient(id, route.draft)}
        />
      );
    if (page === "payment") return <Plans key="payment" {...child} picking />;
    if (page === "payments")
      return (
        <StoreList
          {...child}
          screen="payments"
          initialPeriod={route.period}
          initialDay={route.day}
        />
      );
    if (page === "late" || page === "promise")
      return (
        <StoreList
          key={page}
          {...child}
          screen="late"
          initialSort={page === "promise" ? "promise" : false}
          dueOnly={page === "promise"}
        />
      );
    if (key === "home")
      return <Dashboard {...common} open={open} onStart={start} />;
    if (key === "plans") return <Plans {...common} />;
    return <StoreList {...common} screen={key} />;
  }
  return (
    <View style={s.root}>
      <StoreTabs
        tabs={tabs}
        state={state}
        onSelect={select}
        onAdd={add}
        render={render}
      />
      {menu && (
        <Modal
          transparent
          animationType="slide"
          onRequestClose={() => setMenu(false)}
        >
          <View accessibilityViewIsModal style={s.overlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Закрыть"
              style={StyleSheet.absoluteFill}
              onPress={() => setMenu(false)}
            />
            <ScrollView
              style={s.sheet}
              contentContainerStyle={{
                gap: 12,
                padding: 20,
                paddingBottom: safe.bottom + 16,
              }}
            >
              {commands.map(([name, run], i) => (
                <Tap
                  key={name}
                  kind={i ? "soft" : "dark"}
                  onPress={() => {
                    setMenu(false);
                    run();
                  }}
                >
                  {name}
                </Tap>
              ))}
              <Tap kind="clear" onPress={() => setMenu(false)}>
                Отмена
              </Tap>
            </ScrollView>
          </View>
        </Modal>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.canvas },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: c.scrim },
  sheet: {
    backgroundColor: c.canvas,
    flexGrow: 0,
    maxHeight: "90%",
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
  },
});
