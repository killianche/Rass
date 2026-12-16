import { catalog, dayAfterMonths, withClients } from "../src/store.mjs";
export function initial() {
  const items = catalog();
  function seed(
    id,
    client,
    name,
    rate,
    start,
    count = 3,
    deposit = 0,
    extra = 0,
    details = {},
  ) {
    const total = deposit + rate * 6;
    const events = Array.from({ length: count }, (_, j) => ({
      value: rate,
      date: dayAfterMonths(start, count - j),
      key: id + "-" + j,
    }));
    return {
      id,
      client,
      name,
      title: name,
      price: total - extra,
      start,
      parts: Array(6).fill(rate),
      deposit,
      extra,
      total,
      events,
      ...details,
    };
  }
  const amir = "Амир Алиев",
    adam = "Адам Диев";
  const deals = [
    seed(124, amir, "iPhone 16", 5000, "2026-08-10", 3, 15000, 5000, {
      title: "Apple iPhone 16",
      photo: 0,
      spec: "128 ГБ · Чёрный",
      desc: "Новый, в заводской упаковке. В комплекте телефон и кабель USB-C.",
      code: "IP16-128-BK",
      serial: "DEMO-016-0124",
    }),
    seed(123, "Ирина Белова", "Холодильник", 3500, "2026-07-12", 3, 0, 0, {
      photo: 3,
    }),
    seed(121, adam, "MacBook Air", 12000, "2026-08-16", 3, 0, 0, {
      icon: "laptop",
    }),
    seed(120, "Лейла Осмиева", "Диван", 3500, "2026-08-16", 3, 0, 0, {
      icon: "sofa",
    }),
    seed(119, "Тимур Ахриев", "Телевизор", 8000, "2026-08-15"),
    seed(118, "Зарина Озова", "Кофемашина", 3000, "2026-08-18"),
    seed(122, adam, "Холодильник LG", 12000, "2026-08-16", 3, 6000, 6000, {
      photo: 3,
      title:
        "Холодильник LG LF21G6201S French Door Counter-Depth MAX, нержавеющая сталь",
      spec: "3 двери · Стальной",
      desc: "Новый, три двери, нижняя морозильная камера.",
      code: "LF21G6201S",
    }),
    ...[
      "Анна",
      "Руслан",
      "Алина",
      "Ева",
      "Тимур",
      "Ася",
      "Роман",
      "Милана",
      "Амина",
      "Егор",
      "Александр",
    ].map((n, i) =>
      seed(
        117 - i,
        n,
        ["Телевизор", "Диван", "Ноутбук"][i % 3],
        2000 + i * 500,
        "2026-08-" + (19 + i),
      ),
    ),
    seed(90, amir, "AirPods Pro", 4000, "2026-01-12", 6),
    seed(89, amir, "Apple Watch SE", 3000, "2025-05-08", 6),
  ];
  deals[18].events[0].date = "2026-07-14";
  for (const i of [0, 6])
    deals[i].events.unshift({
      key: "note" + i,
      date: "2026-12-12",
      note: i
        ? "Уточнить поступление сегодня после 12:00."
        : "Попросил перезвонить 14 декабря после 11:00.",
    });
  return withClients({ items, deals });
}
