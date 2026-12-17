// Validate before removing separators. Line breaks and tabs may separate
// different cells. Keep the original input untouched until it is parsed.
export function rubles(value) {
  const text = String(value ?? "");
  if (
    text.length > 21 ||
    !/^(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)$/.test(text)
  )
    return NaN;
  const amount = Number(text.replace(/[ \u00a0\u202f]/g, ""));
  return Number.isSafeInteger(amount) ? amount : NaN;
}
