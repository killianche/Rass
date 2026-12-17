import React from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { ChevronUp, ChevronDown } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ios = () => Platform.OS === "ios";
const panel = "#e6e8ed";
function Toolbar({ index, count, move, finish }) {
  const { fontScale, width } = useWindowDimensions();
  const compact = width / fontScale < 310;
  return (
    <View
      testID="field-toolbar"
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 8,
        paddingVertical: 3,
        backgroundColor: panel,
      }}
    >
      {[-1, 1].map((step) => {
        const Icon = step < 0 ? ChevronUp : ChevronDown;
        const disabled = index + step < 0 || index + step >= count;
        return (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={step < 0 ? "Предыдущее поле" : "Следующее поле"}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => move(index + step)}
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              alignItems: "center",
              justifyContent: "center",
              opacity: disabled ? 0.3 : pressed ? 0.55 : 1,
            })}
          >
            <Icon color="#222428" size={24} />
          </Pressable>
        );
      })}
      <Text
        style={{ flex: 1, textAlign: "center", color: "#41434a", fontSize: 14 }}
        accessibilityLabel={`Поле ${index + 1} из ${count}`}
      >
        {compact ? `${index + 1}/${count}` : `Поле ${index + 1} из ${count}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Готово"
        onPress={finish}
        style={({ pressed }) => ({
          minHeight: 48,
          justifyContent: "center",
          opacity: pressed ? 0.65 : 1,
          flexShrink: 1,
        })}
      >
        <Text
          style={{
            color: "white",
            fontWeight: "600",
            fontSize: 16,
            paddingHorizontal: 14,
            paddingVertical: 9,
            backgroundColor: "#0065c9",
            borderRadius: 24,
            overflow: "hidden",
          }}
        >
          Готово
        </Text>
      </Pressable>
    </View>
  );
}

// One scroll owner per screen. Never submit or discard the form from the accessory.
export function useFormKeyboard(count, previewHeight = 0) {
  const [active, setActive] = React.useState(null);
  const current = React.useRef(null),
    inputs = React.useRef([]),
    scroll = React.useRef(null),
    offset = React.useRef(0);
  const { fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const timer = React.useRef();
  const reveal = React.useCallback(() => {
    const i = current.current,
      field = inputs.current[i],
      page = scroll.current;
    if (i == null || !field || !page) return;
    page.measureInWindow((x, top, w, h) => {
      field.measureInWindow((_, y, width, height) => {
        if (
          current.current !== i ||
          field !== inputs.current[i] ||
          !height ||
          !h
        )
          return;
        const upper = top + safe.top + 8;
        const lower =
          Math.min(top + h, Keyboard.metrics()?.screenY ?? Infinity) - 12;
        const start = y - 32 * fontScale;
        const end = y + height + 24 * fontScale;
        // Keep the preview too when it fits. Give the label and error priority.
        const extra =
          end - start + previewHeight <= lower - upper ? previewHeight : 0;
        const delta =
          start < upper
            ? start - upper
            : Math.min(
                Math.max(0, start - upper),
                Math.max(0, end + extra - lower),
              );
        if (Math.abs(delta) > 1)
          page.scrollTo({
            y: Math.max(0, offset.current + delta),
            animated: true,
          });
      });
    });
  }, [fontScale, previewHeight, safe.top]);
  const schedule = React.useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(reveal, 65);
  }, [reveal]);
  const reset = React.useCallback(() => {
    current.current = null;
    setActive(null);
    clearTimeout(timer.current);
  }, []);
  const finish = () => {
    reset();
    Keyboard.dismiss();
  };
  React.useEffect(() => {
    if (active == null) return;
    schedule();
    const listeners = ["keyboardDidShow", "keyboardDidChangeFrame"].map(
      (event) => Keyboard.addListener?.(event, schedule),
    );
    listeners.push(
      Keyboard.addListener?.("keyboardDidHide", () => {
        if (!ios()) inputs.current[current.current]?.blur();
        reset();
      }),
    );
    return () => {
      clearTimeout(timer.current);
      listeners.forEach((l) => l?.remove());
    };
  }, [active, reset, schedule]);
  function move(index) {
    const field = inputs.current[index];
    if (!field) return;
    // Blur from the previous field must not expand the result between taps.
    current.current = index;
    field.focus();
  }
  function input(i, text = false) {
    const next = i + 1 < count;
    return {
      ref: (ref) => {
        inputs.current[i] = ref;
      },
      onFocus: () => {
        current.current = i;
        setActive(i);
      },
      onBlur: () => {
        if (current.current === i) reset();
      },
      // RN adds another accessory to number pads for "next" and "done".
      returnKeyType: ios() && !text ? "default" : next ? "next" : "done",
      submitBehavior: "submit",
      onSubmitEditing: next ? () => move(i + 1) : finish,
    };
  }
  const bar = (
    <Toolbar index={active ?? 0} count={count} move={move} finish={finish} />
  );
  return {
    input,
    active,
    finish,
    scrollProps: {
      ref: scroll,
      scrollEventThrottle: 16,
      onScroll: (e) => {
        offset.current = e.nativeEvent.contentOffset.y;
      },
      onLayout: schedule,
      onContentSizeChange: schedule,
    },
    toolbar: active != null ? bar : null,
  };
}
