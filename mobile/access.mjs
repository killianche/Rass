// undefined — обычный вход, null — явный переход в личный режим.
export function destination({ shops, linked }, preferred) {
  if (preferred === null && linked) return { page: "home", shop: null };
  if (preferred && shops.some((s) => s.id === preferred))
    return { page: "home", shop: preferred };
  if (shops.length === 1) return { page: "home", shop: shops[0].id };
  if (shops.length > 1) return { page: "choose", shop: null };
  return { page: linked ? "home" : "setup", shop: null };
}

export function credentials(form, register) {
  const login = (form.login || "").trim().toLowerCase();
  const password = form.password || "";
  const errors = {};
  const args = { login, password };
  if (register) {
    args.name = (form.name || "").trim();
    if (!args.name || args.name.length > 80)
      errors.name = "Введите имя длиной до 80 символов";
  }
  if (!/^[a-z0-9_.-]{3,40}$/.test(login))
    errors.login =
      "От 3 до 40 символов. Латинские буквы, цифры, точка, дефис и подчёркивание.";
  const length = Array.from(password).length;
  if (!length) errors.password = "Введите пароль";
  else if (length > 128) errors.password = "Максимум 128 символов";
  else if (register && length < 15) errors.password = "Минимум 15 символов";
  return { args, errors };
}
