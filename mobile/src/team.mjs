export const defaultRights = ["sales", "payments", "clients"];
export const rightsList = [
  "sales",
  "payments",
  "correctOwn",
  "clients",
  "catalog",
  "reports",
];
const example = [
  { id: 1, name: "Адам Диев", login: "adam.sever", rights: defaultRights },
  { id: 2, name: "Мария Громова", login: "maria.sever", rights: ["payments"] },
  {
    id: 3,
    name: "Тимур Ахриев",
    login: "timur.sever",
    rights: ["sales", "clients", "catalog"],
    closed: true,
  },
];
export const getStaff = (db) =>
  db.staff ?? (db.shop && !db.demo ? [] : example);
export const normalizeLogin = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
export const validLogin = (login) => /^[a-z0-9._-]{3,32}$/.test(login);
export const validPassword = (p) =>
  typeof p === "string" && p.trim().length >= 12 && p.length <= 128;
export const busyLogin =
  "Логин занят. Попробуйте другой, например с названием магазина.";
export function editStaff(db, x) {
  const staff = getStaff(db),
    current = staff.find((m) => m.id === x.id);
  if (x.id !== undefined && !current) throw Error("Сотрудник не найден.");
  function patch(data) {
    return {
      ...db,
      staff: staff.map((m) => (m === current ? { ...m, ...data } : m)),
    };
  }
  if (x.closed === true) {
    if (!current || current.closed || x.password !== undefined)
      throw Error("Проверьте доступ сотрудника.");
    return patch({ closed: true });
  }
  if (!current || x.password !== undefined) {
    if (!validPassword(x.password))
      throw Error("Введите пароль от 12 до 128 символов.");
    if (current?.closed || (current && x.rights !== undefined))
      throw Error("Сначала сохраните разрешения.");
    if (current?.login) {
      if (x.login !== undefined) throw Error("Логин нельзя изменить.");
      return patch({});
    }
    const login = normalizeLogin(x.login);
    if (!validLogin(login))
      throw Error(
        "Логин от 3 до 32 знаков. Используйте латинские буквы, цифры, точку, дефис или подчёркивание.",
      );
    if (staff.some((m) => normalizeLogin(m.login) === login))
      throw Error(busyLogin);
    if (current) return patch({ login });
  }
  const rights = x.rights;
  if (
    !Array.isArray(rights) ||
    !rights.length ||
    rights.length > rightsList.length ||
    (rights.includes("correctOwn") && !rights.includes("payments")) ||
    new Set(rights).size !== rights.length ||
    !rights.every((r) => rightsList.includes(r))
  )
    throw Error("Выберите хотя бы одно разрешение.");
  if (current) return patch({ closed: false, rights });
  if (typeof x.name !== "string" || !x.name.trim() || x.name.length > 100)
    throw Error("Укажите имя сотрудника.");
  return {
    ...db,
    staff: [
      ...staff,
      {
        id: Math.max(0, ...staff.map((m) => m.id)) + 1,
        name: x.name.trim(),
        login: normalizeLogin(x.login),
        rights,
        closed: false,
      },
    ],
  };
}
