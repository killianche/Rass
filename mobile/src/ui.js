import React, { useContext, useState } from "react";
import {
  I18nManager,
  Keyboard,
  AccessibilityInfo,
  Text,
  TextInput,
  View,
  Pressable,
  ScrollView,
  FlatList,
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
import {
  GlassView,
  isLiquidGlassAvailable,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";
import { BlurView } from "expo-blur";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  ChevronRight,
  Plus,
  X,
  Search,
  FileSearch,
  Check,
} from "lucide-react-native";
import { catalogArt } from "./catalog-art";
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
  paper = "#fff",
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
// A pan over a full-width link at a pager boundary may still deliver a press.
const InPager = React.createContext(false);
function PagePress({ onPress, ...props }) {
  const origin = React.useRef(null);
  function moved(event) {
    const p = origin.current,
      t = event?.nativeEvent;
    if (!p || !t) return false;
    if (Math.abs(t.pageX - p.x) > 10 || Math.abs(t.pageY - p.y) > 10)
      p.moved = true;
    return p.moved;
  }
  return (
    <Pressable
      {...props}
      onTouchStart={({ nativeEvent: t }) => {
        origin.current = { x: t.pageX, y: t.pageY, moved: false };
      }}
      onTouchMove={moved}
      onPress={(event) => {
        const cancel = moved(event);
        origin.current = null;
        if (!cancel) onPress?.(event);
      }}
    />
  );
}
export function Surface({ dark = false, interactive = true, style, children }) {
  const { reduceTransparency } = useContext(Effects);
  const native =
    Platform.OS === "ios" &&
    !reduceTransparency &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable();
  const shape = [{ borderRadius: 26, flexShrink: 1 }, style];
  if (native)
    return (
      <GlassView
        colorScheme={dark ? "dark" : "light"}
        glassEffectStyle="regular"
        isInteractive={interactive}
        style={shape}
      >
        {children}
      </GlassView>
    );
  return (
    <View
      style={[
        shape,
        {
          backgroundColor: dark ? "#2b2a28" : white,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: dark ? "#ffffff40" : border,
        },
      ]}
    >
      {children}
    </View>
  );
}
export function Tap({ style, label, onPress, children, disabled, ...props }) {
  const Press = useContext(InPager) ? PagePress : Pressable;
  return (
    <Press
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
    </Press>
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
  list,
  form,
  refresh,
}) {
  const store = useStore();
  const safe = useSafeAreaInsets(),
    focused = useIsFocused();
  const { width } = useWindowDimensions();
  // Keep form navigation in the same native stack as the inputs. An iOS
  // input accessory can disappear under native tabs on the first focus.
  const avoid = !!form && Platform.OS === "ios";
  const Content = list ? FlatList : ScrollView;
  const Frame = avoid ? KeyboardAvoidingView : View;
  return (
    <Frame
      {...(avoid ? { behavior: "padding" } : {})}
      style={{ flex: 1, backgroundColor: bg }}
    >
      {focused && (
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      )}
      <Content
        {...list}
        ref={scrollRef}
        {...form?.scrollProps}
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
        automaticallyAdjustKeyboardInsets={!avoid}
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
      </Content>
      {form?.toolbar}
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
    </Frame>
  );
}
export function Bar({ back, children, dark, onBack, storeName }) {
  const nav = useNavigation();
  return (
    <Row adapt={!!storeName} style={{ marginBottom: 10, minHeight: 44 }}>
      {back ? (
        <Surface dark={dark}>
          <Link
            color={dark ? white : ink}
            style={{ paddingHorizontal: 16 }}
            onPress={onBack || (() => nav.goBack())}
          >
            {back}
          </Link>
        </Surface>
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
// Navigation owns the leading edge. All other pans are resolved by the
// horizontal native pager and its vertical parent.
export function CardPage({ dark, children }) {
  const safe = useSafeAreaInsets();
  const focused = useIsFocused();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: dark ? night : paper,
        paddingTop: safe.top + 5,
        paddingLeft: safe.left,
        paddingRight: safe.right,
      }}
    >
      {focused && (
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      )}
      <View
        style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}
      >
        {children}
      </View>
      {/* Keep initial edge touches out of both nested scroll recognizers.
          UIKit owns the entire back interaction, including cancellation. */}
      {Platform.OS === "ios" && (
        <View
          testID="native-back-edge"
          accessible={false}
          collapsable={false}
          pointerEvents="box-only"
          style={{
            position: "absolute",
            start: 0,
            top: 0,
            bottom: 0,
            width: 16,
          }}
        />
      )}
    </View>
  );
}

export function CardHeader({ bar }) {
  const { width } = useWindowDimensions();
  return (
    <View style={{ paddingHorizontal: width < 370 ? 16 : 22 }}>{bar}</View>
  );
}

const pinnedStrip = [1];
export function CardTabs({
  labels,
  index,
  set,
  dark,
  header,
  pinTabs = false,
  children,
}) {
  const { width: windowWidth } = useWindowDimensions();
  const safe = useSafeAreaInsets(),
    focused = useIsFocused();
  const { reduceMotion } = useContext(Effects);
  const [width, resize] = useState(
    Math.min(640, windowWidth - safe.left - safe.right),
  );
  const pager = React.useRef(null);
  const count = labels.length,
    rtl = !!I18nManager?.isRTL;
  const physical = (i) => (rtl ? count - 1 - i : i);
  const initial = React.useRef({ x: physical(index) * width, y: 0 });
  const pending = React.useRef(null);
  const position = useSharedValue(index);
  const target = useSharedValue(-1);
  function finish(i) {
    if (pending.current !== null && pending.current !== i) return;
    pending.current = null;
    target.set(-1);
    if (index !== i) set(i);
  }
  const onScroll = useAnimatedScrollHandler((e) => {
    const x = Math.max(0, Math.min(count - 1, e.contentOffset.x / width));
    const p = rtl ? count - 1 - x : x;
    position.set(p);
    // Android may finish an imperative scroll without a momentum-end event.
    if (target.get() >= 0 && Math.abs(p - target.get()) * width < 0.6) {
      const i = target.get();
      target.set(-1);
      scheduleOnRN(finish, i);
    }
  });
  function go(i) {
    if (i < 0 || i >= count || !pager.current) return;
    pending.current = i;
    target.set(reduceMotion ? -1 : i);
    pager.current.scrollTo({
      x: physical(i) * width,
      y: 0,
      animated: !reduceMotion,
    });
    if (reduceMotion) {
      position.set(i);
      finish(i);
    }
  }
  function settle({ nativeEvent: e }) {
    if (Math.abs(e.layoutMeasurement.width - width) > 1) return;
    const x = e.contentOffset.x;
    const slot = Math.round(x / width);
    if (slot < 0 || slot >= count || Math.abs(x - slot * width) > 1) return;
    const i = physical(slot);
    if (pending.current !== null && pending.current !== i) return;
    position.set(i);
    finish(i);
  }
  function begin() {
    pending.current = null;
    target.set(-1);
  }
  function layout({
    nativeEvent: {
      layout: { width: w },
    },
  }) {
    if (w > 0 && Math.abs(w - width) > 0.25) resize(w);
  }
  React.useLayoutEffect(() => {
    begin();
    position.set(index);
    pager.current?.scrollTo({
      x: physical(index) * width,
      y: 0,
      animated: false,
    });
  }, [width, rtl]);
  const pad = windowWidth < 370 ? 16 : 22;
  // The native ScrollView owns vertical movement, including docking the strip.
  // Keep only the depth below a pinned strip per tab. The part of the product
  // header still visible belongs to the entire deal, even during a short swipe.
  const outer = React.useRef(null);
  const offsets = React.useRef([]);
  const collapse = React.useRef(0);
  const pinY = React.useRef(0);
  const [viewport, setViewport] = useState(0);
  const [stripHeight, setStripHeight] = useState(0);
  const [heights, measurePages] = useState([]);
  React.useLayoutEffect(() => {
    const y =
      pinTabs && collapse.current < pinY.current
        ? collapse.current
        : pinY.current + (offsets.current[index] ?? 0);
    outer.current?.scrollTo({ y, animated: false });
  }, [index, pinTabs]);
  return (
    <ScrollView
      testID={pinTabs ? "deal-scroll" : "client-scroll"}
      ref={outer}
      style={{ flex: 1 }}
      contentContainerStyle={{ flexGrow: 1 }}
      contentInsetAdjustmentBehavior="never"
      directionalLockEnabled
      scrollsToTop={focused}
      stickyHeaderIndices={pinTabs ? pinnedStrip : undefined}
      onLayout={
        pinTabs ? (e) => setViewport(e.nativeEvent.layout.height) : undefined
      }
      scrollEventThrottle={16}
      onScroll={(e) => {
        const y = Math.max(0, e.nativeEvent.contentOffset.y);
        collapse.current = Math.min(y, pinY.current);
        offsets.current[index] = y - collapse.current;
      }}
    >
      <View style={{ paddingHorizontal: pad }}>{header}</View>
      <View
        style={{
          paddingHorizontal: pad,
          backgroundColor: dark ? night : paper,
        }}
        onLayout={
          pinTabs
            ? ({ nativeEvent: { layout } }) => {
                pinY.current = layout.y;
                setStripHeight(layout.height);
              }
            : undefined
        }
      >
        <Tabs
          labels={labels}
          index={index}
          set={go}
          dark={dark}
          position={position}
        />
      </View>
      <Animated.ScrollView
        ref={pager}
        testID="card-pager"
        horizontal
        pagingEnabled
        directionalLockEnabled
        style={{
          flexGrow: 1,
          flexShrink: 0,
          height: heights[index],
          // A short tab must allow the same amount of header collapse.
          minHeight: pinTabs ? Math.max(0, viewport - stripHeight) : undefined,
          direction: "ltr",
        }}
        contentContainerStyle={{ direction: "ltr", alignItems: "flex-start" }}
        alwaysBounceVertical={false}
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        bounces={Platform.OS === "ios"}
        overScrollMode="never"
        removeClippedSubviews={false}
        onLayout={layout}
        contentOffset={initial.current}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={begin}
        onScrollEndDrag={(e) => {
          const n = e.nativeEvent;
          if (
            !n.velocity?.x &&
            (!n.targetContentOffset ||
              Math.abs(n.targetContentOffset.x - n.contentOffset.x) < 1)
          )
            settle(e);
        }}
        onMomentumScrollEnd={settle}
      >
        {labels.map((_, slot) => {
          const i = physical(slot),
            active = index === i;
          return (
            <View
              key={i}
              testID={"card-page-" + i}
              style={{
                width,
                flexGrow: 0,
                flexShrink: 0,
                direction: rtl ? "rtl" : "ltr",
              }}
              onLayout={({
                nativeEvent: {
                  layout: { height },
                },
              }) =>
                measurePages((prev) => {
                  if (prev[i] === height) return prev;
                  const next = prev.slice();
                  next[i] = height;
                  return next;
                })
              }
              accessibilityElementsHidden={!active}
              importantForAccessibility={
                active ? "auto" : "no-hide-descendants"
              }
              pointerEvents={active ? "auto" : "none"}
            >
              <View
                style={{
                  paddingHorizontal: pad,
                  paddingBottom: Math.max(40, safe.bottom + 20),
                }}
              >
                <InPager.Provider value={true}>
                  {children(i, go)}
                </InPager.Provider>
              </View>
            </View>
          );
        })}
      </Animated.ScrollView>
    </ScrollView>
  );
}

function SelectionPill({ position, frames, color }) {
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(position.get(), frames.length - 1));
    const i = Math.floor(p),
      t = p - i;
    const a = frames[i],
      b = frames[Math.min(i + 1, frames.length - 1)];
    // With large fonts labels may occupy two rows. Fade across the break.
    const wrap = Math.abs(a.y - b.y) > 1;
    const mix = wrap ? Math.round(t) : t;
    return {
      width: a.width + (b.width - a.width) * mix,
      top: a.y + (b.y - a.y) * mix,
      height: a.height + (b.height - a.height) * mix,
      opacity: wrap ? Math.abs(2 * t - 1) : 1,
      transform: [{ translateX: a.x + (b.x - a.x) * mix }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: 0,
          borderRadius: 26,
          backgroundColor: color,
          shadowColor: "#221c13",
          shadowOpacity: 0.09,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 1 },
        },
        style,
      ]}
    />
  );
}
export function Tabs({
  labels,
  index,
  set,
  dark = false,
  counts,
  position,
  fitLabels = false,
}) {
  const { width, fontScale } = useWindowDimensions();
  const [frames, measure] = useState([]);
  const { reduceMotion } = useContext(Effects);
  const selection = useSharedValue(index);
  React.useEffect(() => {
    if (!position)
      selection.set(
        reduceMotion ? index : withTiming(index, { duration: 190 }),
      );
  }, [index, reduceMotion, position]);
  const ready =
    index >= 0 &&
    frames.length === labels.length &&
    labels.every((_, i) => frames[i]);
  function save(i, { nativeEvent: { layout } }) {
    measure((old) => {
      if (["x", "y", "width", "height"].every((k) => layout[k] === old[i]?.[k]))
        return old;
      const next = old.slice(0, labels.length);
      next[i] = layout;
      return next;
    });
  }
  const accent = dark ? gold : rust;
  const selectedColor = dark ? "#484744" : paper;
  const size =
    labels.length >= 4
      ? width >= 366
        ? 13.5
        : 13
      : labels.length === 3
        ? 14
        : 15;
  // Keep short tabs equal. Let longer choices and counts wrap at label boundaries.
  const natural = fitLabels || !!counts || labels.length > 4;
  const basis = natural ? "auto" : width / fontScale < 320 ? "50%" : 0;
  return (
    <Surface
      dark={dark}
      interactive={false}
      style={{ borderRadius: 28, marginVertical: 4, flexShrink: 0 }}
    >
      <Row
        style={{
          backgroundColor: dark ? "#ffffff0d" : "#36445e0d",
          borderRadius: 28,
          padding: 3,
          gap: 0,
          flexWrap: "wrap",
          alignItems: "stretch",
        }}
      >
        {ready && (
          <SelectionPill
            position={position || selection}
            frames={frames}
            color={selectedColor}
          />
        )}
        {labels.map((label, i) => (
          <Tap
            key={label}
            testID={
              position
                ? "card-tab-" + i + (index === i ? "-active" : "")
                : undefined
            }
            onLayout={(e) => save(i, e)}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === index }}
            onPress={() => set(i)}
            style={{
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: basis,
              maxWidth: "100%",
              minHeight: 48,
              minWidth: 48,
              paddingHorizontal: natural ? 7 : 3,
              paddingVertical: 6,
              borderRadius: 24,
              backgroundColor:
                !ready && i === index ? selectedColor : "transparent",
            }}
          >
            <T
              center
              b
              size={size}
              color={i === index ? accent : dark ? dim : ink}
            >
              {label}
              {counts?.[i] != null ? " " + counts[i] : ""}
            </T>
          </Tap>
        ))}
      </Row>
    </Surface>
  );
}
export function Field({
  label,
  value,
  set,
  numeric,
  style,
  onFocus,
  onBlur,
  ...p
}) {
  const [focus, change] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType={numeric ? "number-pad" : "default"}
      value={String(value ?? "")}
      onFocus={(e) => {
        change(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        change(false);
        onBlur?.(e);
      }}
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
export function PassportActions({ navigation, params, label, onAdd }) {
  return (
    <Row style={{ gap: 8, alignSelf: "center" }}>
      <Tap
        label="Поиск по паспорту"
        accessibilityHint="Открывает поиск клиента по серии и номеру паспорта"
        onPress={() => navigation.navigate("PassportSearch", params)}
        style={[styles.circle, { backgroundColor: ink }]}
      >
        <FileSearch color={paper} strokeWidth={1.8} size={25} />
      </Tap>
      <Add label={label} onPress={onAdd} />
    </Row>
  );
}

export function PassportHeading({ title, children }) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 340;
  return (
    <Row style={{ marginTop: 5, marginBottom: 12, flexWrap: "wrap" }}>
      <Heading
        size={compact ? 28 : 36}
        style={{ marginTop: 0, marginBottom: 0 }}
      >
        {title}
      </Heading>
      <View style={{ marginLeft: "auto" }}>{children}</View>
    </Row>
  );
}

export function PassportButton({ navigation, params }) {
  return (
    <Tap
      label="Поиск по паспорту"
      onPress={() => navigation.navigate("PassportSearch", params)}
      style={{
        minHeight: 48,
        paddingVertical: 10,
        paddingHorizontal: 16,
        marginBottom: 12,
        backgroundColor: white,
        borderWidth: 1,
        borderColor: border,
        borderRadius: 8,
      }}
    >
      <T b size={16} center>
        Поиск по паспорту
      </T>
    </Tap>
  );
}
export function SearchBox({
  text,
  set,
  placeholder = "Поиск по названию",
  onPassport,
}) {
  const { width, fontScale } = useWindowDimensions();
  const available = width / fontScale;
  const stacked = !!onPassport && available < 280;
  const prompt = !onPassport
    ? placeholder
    : available < 380
      ? "Поиск"
      : "Имя, телефон, товар";
  return (
    <Surface interactive={false} style={{ marginBottom: 8, flexShrink: 0 }}>
      <Row
        style={
          onPassport
            ? {
                paddingLeft: 14,
                paddingRight: 8,
                columnGap: 6,
                rowGap: 0,
                flexWrap: stacked ? "wrap" : "nowrap",
              }
            : { paddingHorizontal: 14 }
        }
      >
        <Search color={sub} size={19} />
        <Field
          label={placeholder}
          style={[
            flex,
            { paddingHorizontal: 2, backgroundColor: "transparent" },
          ]}
          value={text}
          placeholder={prompt}
          set={set}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
        />
        {!!text && (
          <Tap
            label="Очистить поиск"
            onPress={() => set("")}
            style={{
              width: 48,
              alignItems: "center",
              marginRight: onPassport ? 0 : -10,
            }}
          >
            <X size={17} color={sub} />
          </Tap>
        )}
        {onPassport && (
          <Tap
            label="Поиск по паспорту"
            accessibilityHint="Открывает поиск клиента по серии и номеру паспорта"
            onPress={onPassport}
            style={
              stacked
                ? {
                    width: "100%",
                    borderColor: border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  }
                : { paddingRight: 8 }
            }
          >
            <View
              style={
                !stacked && {
                  borderLeftWidth: StyleSheet.hairlineWidth,
                  borderColor: border,
                  paddingLeft: 12,
                  paddingVertical: 2,
                }
              }
            >
              <T b center size={15} color={rust}>
                По паспорту
              </T>
            </View>
          </Tap>
        )}
      </Row>
    </Surface>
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

function SheetLayer({
  open,
  title,
  children,
  dark,
  close,
  didClose,
  form,
  footer,
  list,
  showsVerticalScrollIndicator = true,
}) {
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
          {list ? (
            <FlatList
              key="directory"
              showsVerticalScrollIndicator={showsVerticalScrollIndicator}
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1 }}
              contentContainerStyle={{
                paddingBottom: Math.max(24, insets.bottom + 8),
              }}
              {...list}
            />
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={showsVerticalScrollIndicator}
              {...form?.scrollProps}
              keyboardShouldPersistTaps="handled"
              scrollsToTop={false}
              contentContainerStyle={{
                paddingBottom: footer ? 6 : Math.max(24, insets.bottom + 8),
              }}
            >
              {children}
            </ScrollView>
          )}
          {footer && (
            <View style={{ paddingBottom: Math.max(24, insets.bottom + 8) }}>
              {footer}
            </View>
          )}
          {form?.toolbar}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const filterStyles = StyleSheet.create({
  capsule: { maxWidth: "100%", padding: 3, borderRadius: 27, flexShrink: 0 },
  trigger: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 24 },
  selected: { backgroundColor: "#edeef0" },
  option: {
    minHeight: 56,
    marginVertical: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  glassSelection: {
    backgroundColor: paper,
    borderRadius: 26,
    shadowColor: ink,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  mark: { width: 23, height: 23, borderRadius: 12, ...styles.center },
});

export function FilterButton({
  label,
  value,
  active,
  expanded,
  hint,
  onPress,
  children,
}) {
  return (
    <Surface style={filterStyles.capsule}>
      <Tap
        label={label}
        accessibilityHint={hint}
        accessibilityValue={value ? { text: value } : undefined}
        accessibilityState={{ selected: active, expanded }}
        onPress={onPress}
        style={[filterStyles.trigger, active && filterStyles.selected]}
      >
        <T b center size={15} color={active ? rust : ink}>
          {children}
        </T>
      </Tap>
    </Surface>
  );
}

export function ChoiceRow({ title, glass = false, selected, onPress }) {
  const accent = glass ? rust : ink;
  return (
    <Tap
      label={title}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        filterStyles.option,
        selected &&
          (glass ? filterStyles.glassSelection : filterStyles.selected),
      ]}
    >
      {glass && selected && (
        <Surface
          interactive={false}
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 26, pointerEvents: "none" },
          ]}
        />
      )}
      <Row>
        <T b={selected} size={16} color={selected ? accent : ink} style={flex}>
          {title}
        </T>
        {selected && (
          <View
            accessible={false}
            style={[filterStyles.mark, { backgroundColor: accent }]}
          >
            <Check accessible={false} size={15} strokeWidth={3} color={paper} />
          </View>
        )}
      </Row>
    </Tap>
  );
}

export function OptionRows({ labels = [], choose, index, close }) {
  return labels.map((s, i) => (
    <ChoiceRow
      key={i}
      title={s}
      selected={index === i}
      onPress={() => {
        close();
        choose(i);
      }}
    />
  ));
}
export function Options({
  show,
  close,
  title,
  labels,
  choose,
  index,
  children,
}) {
  return (
    <Sheet {...{ show, close, title }}>
      {children}
      <OptionRows {...{ labels, choose, index, close }} />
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
  const [failedPhoto, markFailed] = useState(null);
  const photo =
    typeof item.photo === "string"
      ? imageSource
        ? imageSource(item.photo)
        : { uri: item.photo }
      : pics[item.photo];
  const hasPhoto = !!photo && failedPhoto !== item.photo;
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          backgroundColor: hasPhoto ? "white" : "#f6f6f7",
          borderRadius: Math.min(15, size * 0.21),
          overflow: "hidden",
        },
        style,
      ]}
    >
      <Image
        accessible={false}
        resizeMode="contain"
        source={hasPhoto ? photo : catalogArt(item)}
        onError={hasPhoto ? () => markFailed(item.photo) : undefined}
        style={{
          width: hasPhoto ? "92%" : "76%",
          height: hasPhoto ? "92%" : "76%",
        }}
      />
    </View>
  );
}
