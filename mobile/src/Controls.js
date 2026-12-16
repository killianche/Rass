import React from "react";
import { View } from "react-native";
import { Check, ChevronRight } from "lucide-react-native";
import {
  Small,
  Field,
  Tap,
  Row,
  flex,
  T,
  ink,
  white,
  rust,
  sub,
  soft,
  styles,
} from "./ui";
import { sale } from "./SaleUI";

export function Input({ label, ...props }) {
  return (
    <View>
      <Small style={sale.label}>{label}</Small>
      <Field label={label} maxLength={150} {...props} />
    </View>
  );
}
export function Toggle({ label, value, set, disabled }) {
  return (
    <Tap
      label={label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => set(!value)}
    >
      <Row>
        <View
          style={[
            styles.center,
            {
              width: 22,
              height: 22,
              borderWidth: 1,
              borderRadius: 5,
              borderColor: ink,
              backgroundColor: value ? ink : soft,
            },
          ]}
        >
          {value && <Check color={white} size={17} />}
        </View>
        <T style={flex} size={16}>
          {label}
        </T>
      </Row>
    </Tap>
  );
}
export function MenuRow({
  title,
  detail,
  icon: Icon,
  onPress,
  color = ink,
  amount,
}) {
  return (
    <Tap style={sale.line} onPress={onPress}>
      <Row>
        {Icon && (
          <View
            style={[
              styles.center,
              {
                width: 42,
                height: 42,
                borderRadius: 14,
                backgroundColor: soft,
              },
            ]}
          >
            <Icon color={ink} size={20} />
          </View>
        )}
        <View style={flex}>
          <T b color={color}>
            {title}
          </T>
          {!!detail && <Small style={{ marginTop: 4 }}>{detail}</Small>}
        </View>
        {amount != null && (
          <T b color={rust}>
            {amount}
          </T>
        )}
        <ChevronRight size={16} color={sub} />
      </Row>
    </Tap>
  );
}
