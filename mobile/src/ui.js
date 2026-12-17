import React, { useContext, useState } from "react";
import {
  Keyboard,
  AccessibilityInfo,
  Text,
  TextInput,
  View,
  Pressable,
  ScrollView,
  RefreshControl,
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
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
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
export const Effects = React.createContext({
  reduceMotion: false,
  reduceTransparency: false,
});
export function EffectPreferences({ children }) {
  const [value, set] = useState({
    reduceMotion: false,
    reduceTransparency: false,
  });
  React.useEffect(() => {
    function watch(name, read) {
      let active = true,
        changed = false;
      function update(v) {
        if (active)
          set((old) => (old[name] === v ? old : { ...old, [name]: v }));
      }
      const sub = AccessibilityInfo.addEventListener(name + "Changed", (v) => {
        changed = true;
        update(v);
      });
      read()
        .then((v) => {
          if (!changed) update(v);
        })
        .catch(() => {});
      return () => {
        active = false;
        sub.remove();
      };
    }
    const stopMotion = watch("reduceMotion", () =>
      AccessibilityInfo.isReduceMotionEnabled(),
    );
    const stopTransparency =
      Platform.OS === "ios" &&
      watch("reduceTransparency", () =>
        AccessibilityInfo.isReduceTransparencyEnabled(),
      );
    return () => {
      stopMotion();
      if (stopTransparency) stopTransparency();
    };
  }, []);
  return <Effects.Provider value={value}>{children}</Effects.Provider>;
}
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
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  field: {
    backgroundColor: soft,
    borderRadius: 13,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: "Regular",
    color: ink,
    fontSize: 17,
    letterSpacing: -0.35,
  },
});
export const flex = { flex: 1 };
export function counted(n, one, few, many) {
  const last = n % 10;
  const word =
    n % 100 >= 11 && n % 100 <= 14
      ? many
      : last === 1
        ? one
        : last >= 2 && last <= 4
          ? few
          : many;
  return n + " " + word;
}
export function T({
  children,
  size = 17,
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
          letterSpacing: title ? -size * 0.045 : -size * 0.015,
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
      size={15}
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
          width / fontScale < 339 && {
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
        { justifyContent: "center", minHeight: 48 },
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
      style={[
        { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
        style,
      ]}
      {...p}
    >
      {Icon && <Icon size={17} color={color} />}
      <T b size={16} color={color}>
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
          minHeight: 56,
        },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Row style={!Icon && { justifyContent: "center" }}>
        <T b size={17} center color={white}>
          {children}
        </T>
        {Icon && <Icon size={20} color={paper} />}
      </Row>
    </Tap>
  );
}
export function Page({
  children,
  style,
  bg = paper,
  dark = false,
  scrollRef,
  refresh,
}) {
  const store = useStore();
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
        refreshControl={
          refresh && store?.refresh ? (
            <RefreshControl
              refreshing={store.refreshing}
              onRefresh={store.refresh}
            />
          ) : undefined
        }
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
export function Bar({ back, children, dark, onBack, storeName }) {
  const nav = useNavigation();
  return (
    <Row adapt={!!storeName} style={{ marginBottom: 10, minHeight: 44 }}>
      {back ? (
        <Link
          color={dark ? white : ink}
          icon={ChevronLeft}
          style={{ marginLeft: -7 }}
          onPress={onBack || (() => nav.goBack())}
        >
          {back}
        </Link>
      ) : storeName ? (
        <Row style={{ flexShrink: 1, justifyContent: "flex-start" }}>
          <Image
            source={require("../assets/mark.png")}
            style={{ width: 36, height: 36, marginLeft: -5 }}
            resizeMode="contain"
          />
          <T title size={19}>
            {storeName}
          </T>
        </Row>
      ) : (
        <Row style={{ flexShrink: 1, gap: 5 }}>
          <Image
            source={require("../assets/mark.png")}
            style={{ width: 24, height: 24 }}
            resizeMode="contain"
          />
          <T title size={21}>
            Rass Business
          </T>
        </Row>
      )}
      {children}
    </Row>
  );
}
// Only the selected panel mounts. A cancelled drag never loads another client's data.
export function CardTabs({ labels, index, set, dark, children }) {
  const { width } = useWindowDimensions();
  const { reduceMotion } = useContext(Effects);
  const start = React.useRef(null);
  const previous = React.useRef(index);
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(offset.get()) / 120, 0.45),
    transform: [{ translateX: reduceMotion ? 0 : offset.get() }],
  }));
  function settle() {
    offset.set(
      withTiming(0, {
        duration: reduceMotion ? 110 : 200,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      }),
    );
  }
  React.useLayoutEffect(() => {
    if (previous.current === index) return;
    start.current = null;
    offset.set(Math.sign(index - previous.current) * 36);
    previous.current = index;
    settle();
  }, [index]);
  function begin({ nativeEvent: e }) {
    start.current =
      e.touches.length === 1 && e.pageX > 32 && e.pageX < width - 32
        ? { x: e.pageX, y: e.pageY }
        : null;
    return false;
  }
  function target(e, min) {
    const origin = start.current;
    if (!origin) return index;
    const dx = e.pageX - origin.x,
      dy = e.pageY - origin.y;
    if (
      e.touches.length > 1 ||
      (Math.abs(dy) > 10 && Math.abs(dx) < 1.5 * Math.abs(dy))
    ) {
      start.current = null;
      return index;
    }
    if (Math.abs(dx) < min || Math.abs(dx) < 1.5 * Math.abs(dy)) return index;
    const next = index - Math.sign(dx);
    return next >= 0 && next < labels.length ? next : index;
  }
  function cancel() {
    start.current = null;
    settle();
  }
  function finish({ nativeEvent: e }) {
    const next = target(e, Math.min(76, width * 0.16));
    if (next === index) return cancel();
    start.current = null;
    set(next);
  }
  return (
    <View
      style={{ flexGrow: 1 }}
      onStartShouldSetResponderCapture={begin}
      onMoveShouldSetResponderCapture={({ nativeEvent: e }) =>
        target(e, 12) !== index
      }
      onResponderMove={({ nativeEvent: e }) => {
        const next = target(e, 1);
        if (!reduceMotion)
          offset.set(
            next === index
              ? 0
              : Math.max(-50, Math.min(50, (e.pageX - start.current.x) * 0.42)),
          );
      }}
      onResponderStart={({ nativeEvent: e }) => {
        if (e.touches.length > 1) cancel();
      }}
      onResponderTerminate={cancel}
      onResponderRelease={finish}
    >
      <Tabs labels={labels} index={index} set={set} dark={dark} stable />
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}
export function Tabs({ labels, index, set, dark, counts, style, stable }) {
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
            minHeight: 48,
            paddingVertical: 8,
            marginBottom: -1,
          }}
        >
          <T
            size={16}
            b={stable || i === index}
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
      <T color={color} b={b} size={small ? 15 : 17}>
        {label}
      </T>
      <T b size={small ? 15 : 17} color={color}>
        {value}
      </T>
    </Row>
  );
}
// Keep the last committed form while closing. Its parent can already have
// cleared the selected dialog or changed the fields to another form.
export function Sheet({ show, ...content }) {
  const open = Boolean(show);
  const last = React.useRef(null);
  const [mounted, setMounted] = useState(open);
  React.useLayoutEffect(() => {
    if (open) {
      last.current = content;
      setMounted(true);
    }
  });
  const didClose = React.useCallback(() => {
    last.current = null;
    setMounted(false);
  }, []);
  if (!open && !mounted) return null;
  return (
    <SheetLayer
      {...(open ? content : last.current)}
      open={open}
      didClose={didClose}
    />
  );
}

const AnimatedBlur = Animated.createAnimatedComponent(BlurView);

function SheetLayer({ open, title, children, dark, close, didClose }) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const distance = useSharedValue(height);
  const progress = useSharedValue(0);
  const { reduceMotion, reduceTransparency } = useContext(Effects);
  React.useEffect(() => {
    if (!open) Keyboard.dismiss();
    progress.set(
      withTiming(
        open ? 1 : 0,
        {
          duration: reduceMotion ? 150 : open ? 300 : 230,
          easing: open
            ? Easing.bezier(0.32, 0.72, 0, 1)
            : Easing.bezier(0.4, 0, 0.6, 1),
          // The reduced motion path below uses a short dissolve only.
          reduceMotion: ReduceMotion.Never,
        },
        (finished) => {
          if (finished && !open) scheduleOnRN(didClose);
        },
      ),
    );
    return () => cancelAnimation(progress);
  }, [open, progress, reduceMotion, didClose]);

  // Keep the native blur and all its ancestors fully opaque on iOS.
  const blur = useAnimatedProps(() => ({ intensity: 22 * progress.get() }));
  const dimming = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const motion = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: progress.get(), transform: [{ translateY: 0 }] }
      : {
          opacity: 1,
          transform: [{ translateY: (1 - progress.get()) * distance.get() }],
        },
  );
  // The keyboard only affects the panel. Its full-screen sibling never moves.
  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated
    >
      <Pressable
        testID="sheet-background"
        style={StyleSheet.absoluteFill}
        onPress={close}
        disabled={!open}
        accessibilityLabel="Закрыть окно"
        accessibilityRole="button"
      >
        {Platform.OS === "ios" && !reduceTransparency && (
          <AnimatedBlur
            pointerEvents="none"
            tint="dark"
            intensity={0}
            animatedProps={blur}
            style={StyleSheet.absoluteFill}
          />
        )}
        <Animated.View
          pointerEvents="none"
          testID="sheet-dim"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: reduceTransparency
                ? "#18130cb3"
                : Platform.OS === "ios"
                  ? "#18130c44"
                  : "#18130c75",
            },
            dimming,
          ]}
        />
      </Pressable>
      <KeyboardAvoidingView
        pointerEvents="box-none"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingTop: insets.top + 8,
        }}
      >
        <Animated.View
          testID="sheet-panel"
          pointerEvents={open ? "auto" : "none"}
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          onLayout={(e) => distance.set(e.nativeEvent.layout.height)}
          style={[
            motion,
            {
              flexShrink: 1,
              maxHeight: "100%",
              backgroundColor: dark ? "#242426" : paper,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingHorizontal: width < 370 ? 16 : 22,
            },
          ]}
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
        </Animated.View>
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
          accessibilityState={{ selected: index === i }}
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
  const imageSource = useStore()?.imageSource;
  const Icon =
    { heat: Heater, tool: Wrench, laptop: Laptop, sofa: Sofa }[item.icon] ||
    Box;
  const photo =
    typeof item.photo === "string"
      ? imageSource
        ? imageSource(item.photo)
        : { uri: item.photo }
      : pics[item.photo];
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
