import { phoneKey } from "./store.mjs";
import { shopInfo, validPhone } from "./shops.mjs";
export const defaultRights = ["sales", "payments", "clients"];
export const rightsList = [...defaultRights, "catalog", "reports"];
const example = [
  {
    id: 1,
    name: "Адам Диев",
    phone: "+7 000 000 00 21",
    rights: defaultRights,
  },
  {
    id: 2,
    name: "Мария Громова",
    phone: "+7 000 000 00 22",
    rights: ["payments"],
  },
  {
    id: 3,
    name: "Тимур Ахриев",
    phone: "+7 000 000 00 23",
    rights: ["sales", "clients", "catalog"],
    closed: true,
  },
];
export const getStaff = (db) =>
  db.staff ?? (db.shop && !db.demo ? [] : example);
export function editStaff(db, x) {
  const staff = getStaff(db);
  const current = staff.find((m) => m.id === x.id);
  if (x.id !== undefined && !current) throw Error("Сотрудник не найден.");
  if (x.closed === true) {
    if (!current || current.closed) throw Error("Доступ уже закрыт.");
    return {
      ...db,
      staff: staff.map((m) => (m === current ? { ...m, closed: true } : m)),
    };
  }
  const rights = x.rights;
  if (
    !Array.isArray(rights) ||
    !rights.length ||
    rights.length > 5 ||
    new Set(rights).size !== rights.length ||
    !rights.every((r) => rightsList.includes(r))
  )
    throw Error("Выберите хотя бы одно разрешение.");
  if (current)
    return {
      ...db,
      staff: staff.map((m) =>
        m === current ? { ...m, closed: false, rights } : m,
      ),
    };
  if (
    typeof x.name !== "string" ||
    !x.name.trim() ||
    x.name.length > 100 ||
    typeof x.phone !== "string" ||
    !validPhone(x.phone)
  )
    throw Error("Укажите имя и телефон с кодом страны.");
  const phone = phoneKey(x.phone);
  if (
    phoneKey(shopInfo(db).login) === phone ||
    staff.some((m) => phoneKey(m.phone) === phone)
  )
    throw Error("Этот номер уже есть в магазине.");
  return {
    ...db,
    staff: [
      ...staff,
      {
        id: Math.max(0, ...staff.map((m) => m.id)) + 1,
        name: x.name.trim(),
        phone: x.phone.trim(),
        rights,
        closed: false,
      },
    ],
  };
}
