const icon = 24;

// Base sizes in logical units. Text itself is scaled once by the native platform.
export function metrics(platform) {
  const ios = platform === "ios";
  return Object.freeze({
    body: ios ? 17 : 16,
    caption: 14,
    label: 15,
    button: ios ? 17 : 16,
    navigation: 12,
    title: 22,
    bar: 20,
    amount: 18,
    input: 17,
    icon,
    touch: 48,
    action: 57,
  });
}

export function layoutFor(width, fontScale = 1) {
  const readableWidth = width / Math.max(1, fontScale);
  return {
    iconSize: icon + Math.min(4, Math.round(6 * (Math.max(1, fontScale) - 1))),
    compact: width < 375 || readableWidth < 340,
    stack: readableWidth < 310 || fontScale > 1.3,
    nav: readableWidth < 309 ? "icons" : "labels",
  };
}

// Keep large balances prominent. For unusually long totals, allow line breaks
// between groups of thousands instead of scaling all the way down to tiny text.
export function amountSize(value, width, fontScale = 1, max = 54) {
  const digits = String(value).length;
  const units = digits * 0.68 + Math.floor((digits - 1) / 3) * 0.3 + 1.05;
  return Math.max(
    Math.max(17, 20 / Math.max(1, fontScale)),
    Math.min(max, Math.floor(width / (units * Math.max(1, fontScale)))),
  );
}
