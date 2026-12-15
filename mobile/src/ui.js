import React, { useContext, useState } from "react";
import {
  Text,
  TextInput,
  View,
  Pressable,
  ScrollView,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  StatusBar,
} from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Search,
  Heater,
  Wrench,
  Box,
  Laptop,
  Sofa,
  Check,
} from "lucide-react-native";
export const Store = React.createContext();
export const useStore = () => useContext(Store);
export const ink = "#292720",
  paper = "#faf8f2",
  rust = "#a63e22",
  sub = "#706a60",
  border = "#e1dbd0",
  soft = "#eeebe3",
  good = "#336650",
  gold = "#f1ce9f",
  white = "#fffdf9",
  dim = "#c4c1bd",
  pink = "#ffab91",
  night = "#171719";
export const styles = StyleSheet.create({
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: border },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 9,
  },
  center: { alignItems: "center", justifyContent: "center" },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  field: {
    backgroundColor: soft,
    borderRadius: 13,
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: "Regular",
    color: ink,
    fontSize: 16,
    letterSpacing: -0.35,
  },
});
export const flex = { flex: 1 };
export function T({
  children,
  size = 15,
  b,
  color = ink,
  style,
  title,
  center,
  ...rest
}) {
  return (
    <Text
      accessibilityRole={title ? "header" : undefined}
      style={[
        {
          color,
          fontFamily: title ? "Display" : b ? "Bold" : "Regular",
          fontSize: size,
          letterSpacing: title ? -size * 0.045 : -size * 0.025,
          flexShrink: 1,
          textAlign: center ? "center" : "auto",
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
export function Small({ color = sub, style, ...props }) {
  return (
    <T
      size={13}
      color={color}
      style={[{ letterSpacing: -0.15 }, style]}
      {...props}
    />
  );
}
export function Heading({ size = 35, style, ...p }) {
  return (
    <T
      title
      size={size}
      style={[{ marginTop: 9, marginBottom: 16 }, style]}
      {...p}
    />
  );
}
export function Row({ children, style, line, adapt, ...props }) {
  const { width, fontScale } = useWindowDimensions();
  return (
    <View
      style={[
        styles.row,
        line && styles.line,
        adapt &&
          width / fontScale < 320 && {
            flexDirection: "column",
            alignItems: "stretch",
          },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}
export function Hr({ dark, space = 0 }) {
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: dark ? "#ffffff27" : border,
        marginVertical: space,
      }}
    />
  );
}
export function Tap({ style, label, onPress, children, disabled, ...props }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        { justifyContent: "center", minHeight: 44 },
        style,
        { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 },
      ]}
      {...props}
    >
      {children}
    </Pressable>
  );
}
export function Link({
  children,
  color = rust,
  onPress,
  style,
  icon: Icon,
  end,
  ...p
}) {
  return (
    <Tap
      onPress={onPress}
      style={[{ flexDirection: "row", alignItems: "center", gap: 5 }, style]}
      {...p}
    >
      {Icon && <Icon size={17} color={color} />}
      <T b size={14} color={color}>
        {children}
      </T>
      {end && <ChevronRight size={15} color={color} />}
    </Tap>
  );
}
export function Add({ onPress, label }) {
  return (
    <Tap
      label={label}
      style={[styles.circle, { backgroundColor: ink }]}
      onPress={onPress}
    >
      <Plus color={paper} strokeWidth={1.6} size={24} />
    </Tap>
  );
}
export function Button({ children, onPress, style, disabled, icon: Icon }) {
  return (
    <Tap
      style={[
        {
          backgroundColor: ink,
          borderRadius: 16,
          paddingHorizontal: 18,
          paddingVertical: 14,
          minHeight: 53,
        },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Row style={!Icon && { justifyContent: "center" }}>
        <T b size={16} color={white}>
          {children}
        </T>
        {Icon && <Icon size={20} color={paper} />}
      </Row>
    </Tap>
  );
}
export function Page({ children, style, bg = paper, dark = false, scrollRef }) {
  const safe = useSafeAreaInsets(),
    focused = useIsFocused();
  const { width } = useWindowDimensions();
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {focused && (
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      )}
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollsToTop={focused}
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          {
            paddingTop: safe.top + 5,
            paddingBottom: Math.max(108, safe.bottom + 82),
            paddingHorizontal: width < 370 ? 16 : 22,
            maxWidth: 640,
            width: "100%",
            alignSelf: "center",
            flexGrow: 1,
          },
          style,
        ]}
      >
        {children}
      </ScrollView>
      {Platform.OS === "ios" ? (
        <BlurView
          pointerEvents="none"
          intensity={50}
          tint={dark ? "dark" : "light"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: safe.top,
          }}
        />
      ) : (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: safe.top,
            backgroundColor: bg,
          }}
        />
      )}
    </View>
  );
}
export function Bar({ back, children, dark, onBack }) {
  const nav = useNavigation();
  return (
    <Row style={{ marginBottom: 10, minHeight: 44 }}>
      {back ? (
        <Link
          color={dark ? white : ink}
          icon={ChevronLeft}
          style={{ marginLeft: -7 }}
          onPress={onBack || (() => nav.goBack())}
        >
          {back}
        </Link>
      ) : (
        <T title size={24}>
          Rass
        </T>
      )}
      {children}
    </Row>
  );
}
export function Tabs({ labels, index, set, dark, counts, style }) {
  const { width, fontScale } = useWindowDimensions();
  const accent = dark ? gold : rust;
  const wrap = width / fontScale < 345;
  return (
    <Row
      style={[
        {
          borderBottomWidth: 1,
          borderColor: dark ? "#ffffff24" : border,
          gap: 12,
          flexWrap: "wrap",
        },
        counts && { justifyContent: "flex-start", gap: 23 },
        wrap && { justifyContent: "flex-start", columnGap: 16, rowGap: 0 },
        style,
      ]}
    >
      {labels.map((s, i) => (
        <Tap
          key={s}
          accessibilityRole="tab"
          accessibilityState={{ selected: i === index }}
          onPress={() => set(i)}
          style={{
            borderBottomWidth: 2,
            borderColor: i === index ? accent : "transparent",
            minHeight: 46,
            paddingVertical: 8,
            marginBottom: -1,
          }}
        >
          <T
            size={15}
            b={i === index}
            color={i === index ? accent : dark ? dim : sub}
          >
            {s}
            {counts?.[i] != null ? "   " + counts[i] : ""}
          </T>
        </Tap>
      ))}
    </Row>
  );
}
export function Field({ label, value, set, numeric, style, ...p }) {
  const [focus, change] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType={numeric ? "number-pad" : "default"}
      value={String(value ?? "")}
      onFocus={() => change(true)}
      onBlur={() => change(false)}
      onChangeText={set}
      placeholderTextColor={sub}
      style={[
        styles.field,
        style,
        focus && { borderColor: rust, borderWidth: 1 },
      ]}
      {...p}
    />
  );
}
export function SearchBox({ text, set, placeholder = "Поиск по названию" }) {
  return (
    <Row
      style={{
        backgroundColor: soft,
        borderRadius: 14,
        paddingHorizontal: 11,
        marginBottom: 8,
      }}
    >
      <Search color={sub} size={19} />
      <Field
        label={placeholder}
        style={[flex, { paddingHorizontal: 2 }]}
        value={text}
        placeholder={placeholder}
        set={set}
        clearButtonMode="while-editing"
      />
    </Row>
  );
}
export function Pair({ label, value, style, b, color = ink, small, line }) {
  return (
    <Row
      line={line}
      adapt
      style={[{ minHeight: small ? 33 : 45, paddingVertical: 5 }, style]}
    >
      <T color={color} b={b} size={small ? 14 : 15}>
        {label}
      </T>
      <T b size={small ? 14 : 16} color={color}>
        {value}
      </T>
    </Row>
  );
}
export function Sheet({ show, close, title, children, dark }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={!!show}
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end" }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel="Закрыть окно"
          accessibilityRole="button"
        >
          <BlurView
            tint="dark"
            intensity={22}
            style={[StyleSheet.absoluteFill, { backgroundColor: "#18130c44" }]}
          />
        </Pressable>
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: "88%",
            backgroundColor: dark ? "#242426" : paper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 22,
          }}
        >
          <View
            style={{
              height: 5,
              width: 38,
              borderRadius: 3,
              backgroundColor: "#988f8560",
              alignSelf: "center",
              marginVertical: 11,
            }}
          />
          <Row style={{ marginBottom: 8 }}>
            <T title color={dark ? white : ink} size={27}>
              {title}
            </T>
            <Tap
              label="Закрыть"
              style={[
                styles.circle,
                { backgroundColor: dark ? "#ffffff13" : soft },
              ]}
              onPress={close}
            >
              <X color={dark ? white : ink} size={19} />
            </Tap>
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            scrollsToTop={false}
            contentContainerStyle={{
              paddingBottom: Math.max(24, insets.bottom + 8),
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Options({ show, close, title, labels = [], choose, index }) {
  return (
    <Sheet {...{ show, close, title }}>
      {labels.map((s, i) => (
        <Tap
          key={i}
          onPress={() => {
            close();
            choose(i);
          }}
          style={[styles.line, { minHeight: 55 }]}
        >
          <Row>
            <T b={index === i}>{s}</T>
            {index === i && <Check size={19} color={rust} />}
          </Row>
        </Tap>
      ))}
    </Sheet>
  );
}
const pics = [
  require("../assets/item0.jpg"),
  require("../assets/item1.jpg"),
  require("../assets/item2.jpg"),
  require("../assets/item3.jpg"),
];
export function Thumb({ item, size = 57, style }) {
  const Icon =
    { heat: Heater, tool: Wrench, laptop: Laptop, sofa: Sofa }[item.icon] ||
    Box;
  const photo =
    typeof item.photo === "string" ? { uri: item.photo } : pics[item.photo];
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          backgroundColor: photo ? "white" : "#f1e6d8",
          borderRadius: Math.min(15, size * 0.21),
          overflow: "hidden",
        },
        style,
      ]}
    >
      {photo ? (
        <Image
          resizeMode="contain"
          source={photo}
          style={{ width: "92%", height: "92%" }}
        />
      ) : (
        <Icon
          size={Math.min(32, size * 0.51)}
          strokeWidth={1.6}
          color="#90552e"
        />
      )}
    </View>
  );
}
