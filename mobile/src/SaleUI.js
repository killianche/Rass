import React, { useState } from "react";
import {
  Alert,
  View,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CalendarDays } from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Tap,
  Sheet,
  Button,
  Bar,
  Link,
  styles,
  soft,
  paper,
  rust,
  ink,
  sub,
  border,
} from "./ui";

export const sale = StyleSheet.create({
  block: {
    padding: 15,
    borderRadius: 16,
    backgroundColor: soft,
    gap: 5,
    marginVertical: 12,
  },
  gap: { marginVertical: 16 },
  line: { ...styles.line, paddingVertical: 14, gap: 5 },
  label: { marginTop: 16, marginBottom: 7 },
  issue: {
    color: rust,
    padding: 13,
    borderRadius: 12,
    backgroundColor: "#f5e9df",
    marginVertical: 10,
  },
});
export function Problem({ message }) {
  return message ? (
    <T style={sale.issue} accessibilityRole="alert">
      {message}
    </T>
  ) : null;
}
export function CancelSale({ color }) {
  const navigation = useNavigation();
  function exit() {
    const { routes, index } = navigation.getState();
    // Keep the screen that launched the sale, including a standalone product or client.
    const start = routes.findIndex(
      ({ name, params }) =>
        ["StaffSale", "StaffItems", "StaffVariant"].includes(name) ||
        (name === "Clients" && params?.pick && !params.review) ||
        (name === "Catalog" && params?.clientId != null) ||
        name === "Checkout",
    );
    if (start > 0) navigation.pop(index - start + 1);
    else navigation.popToTop();
  }
  return (
    <Link
      color={color}
      label="Отмена оформления"
      onPress={() =>
        Alert.alert(
          "Выйти из оформления?",
          "Рассрочка не будет создана. Введённые условия и график не сохранятся.",
          [
            { text: "Продолжить", style: "cancel" },
            { text: "Выйти", style: "destructive", onPress: exit },
          ],
        )
      }
    >
      Отмена
    </Link>
  );
}
export function Step({ n, review = false }) {
  const { width, fontScale } = useWindowDimensions();
  const canGoBack = n > 1 || review;
  const stacked = canGoBack && width / fontScale < 350;
  const progress = <Small>Шаг {n} из 4</Small>;
  return (
    <>
      <Bar back={canGoBack ? "Назад" : "Отмена"}>
        {!stacked && progress}
        {canGoBack && <CancelSale />}
      </Bar>
      {stacked && progress}
      <Row style={{ gap: 5, marginVertical: 8 }}>
        {[1, 2, 3, 4].map((x) => (
          <View
            key={x}
            style={{
              flex: 1,
              height: 3,
              backgroundColor: x <= n ? rust : border,
            }}
          />
        ))}
      </Row>
    </>
  );
}
export function Choices({ labels, value, set }) {
  return (
    <Row
      style={{
        backgroundColor: soft,
        padding: 4,
        gap: 4,
        borderRadius: 14,
        flexWrap: "wrap",
      }}
    >
      {labels.map((l) => (
        <Tap
          key={l}
          accessibilityState={{ selected: l === value }}
          onPress={() => set(l)}
          style={{
            flexGrow: 1,
            paddingHorizontal: 6,
            paddingVertical: 6,
            borderRadius: 11,
            backgroundColor: l === value ? paper : soft,
          }}
        >
          <T b={l === value} size={15} center color={l === value ? ink : sub}>
            {l}
          </T>
        </Tap>
      ))}
    </Row>
  );
}
const local = (iso) => new Date(iso + "T12:00:00");
const isoDate = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function PickDate({ value, set, min, max, label }) {
  const [pending, change] = useState(null);
  const close = () => change(null);
  const ios = Platform.OS === "ios";
  const picker = pending && (
    <DateTimePicker
      value={local(pending)}
      mode="date"
      display={ios ? "spinner" : "default"}
      themeVariant="light"
      locale="ru-RU"
      minimumDate={min ? local(min) : undefined}
      maximumDate={max ? local(max) : undefined}
      onDismiss={close}
      onValueChange={(_, d) => {
        if (!d) return close();
        if (ios) change(isoDate(d));
        else {
          set(isoDate(d));
          close();
        }
      }}
    />
  );
  const text = value.split("-").reverse().join(".");
  return (
    <>
      <Tap
        label={label}
        accessibilityValue={{ text }}
        style={[styles.field, { flexShrink: 1 }]}
        onPress={() => change(value)}
      >
        <Row>
          <T>{text}</T>
          <CalendarDays size={17} color={sub} />
        </Row>
      </Tap>
      {ios ? (
        <Sheet title={label} show={!!pending} close={close}>
          {picker}
          <Button
            onPress={() => {
              set(pending);
              close();
            }}
          >
            Готово
          </Button>
        </Sheet>
      ) : (
        picker
      )}
    </>
  );
}
export function Avatar({ client, dark }) {
  const colors = [
    ["#eee2d4", "#914620"],
    ["#dfe9e6", "#376a5f"],
    ["#e8e2ee", "#66527c"],
    ["#eae5d9", "#746039"],
  ];
  const [bg, fg] = colors[(client.id - 1) % colors.length];
  return (
    <View
      style={[
        styles.circle,
        styles.center,
        { backgroundColor: dark ? "#f1cb9a" : bg },
      ]}
    >
      <T b color={dark ? ink : fg}>
        {client.name
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")}
      </T>
    </View>
  );
}
