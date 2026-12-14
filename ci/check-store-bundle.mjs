import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Expo uses Hermes on both platforms. Test the actual release output after resolution and tree shaking.
function check(platform, bytes) {
  for (const value of [
    ...(platform === "ios" ? ["RNCSegmentedControl", "RNSTabsHost"] : []),
    "Остаток по магазину",
    "Остаток долга",
    "Все поступления за день",
    "Задачи",
    "Календарь",
    "Выберите рассрочку",
    "Быстрый расчёт",
    "Просрочки",
    "30 дней",
    "Проверить оплату",
    "checkPayment",
    "Детали оплаты",
    "Первоначальный взнос, ₽",
    "Журнал действий",
    "Действия сотрудника",
    "Отключить доступ",
    "Показать все 30 дней",
    "Сохранить заметку",
    "Сохранить дату",
    "Проверить исправление",
    "Дата оплаты · сегодня",
    ...(process.env.EXPO_PUBLIC_DEMO === "1"
      ? ["Это учебная команда"]
      : ["Рассрочка сохранена", "checkPlan"]),
    process.env.EXPO_PUBLIC_DEMO === "1" ? "Сбросить демо" : "Войти",
  ]) {
    if (
      !bytes.includes(Buffer.from(value, "utf16le")) &&
      !bytes.includes(Buffer.from(value, "utf8"))
    )
      throw Error(platform + ": missing store screen code for " + value);
  }
  console.log(platform + ": store screens included");
}
if (process.argv[2]) check(process.argv[2], readFileSync(0));
else
  for (const platform of ["ios", "android"]) {
    const dir = fileURLToPath(
      new URL(
        "../mobile/dist/_expo/static/js/" + platform + "/",
        import.meta.url,
      ),
    );
    const bundles = readdirSync(dir).filter(
      (s) => s.endsWith(".hbc") || s.endsWith(".js"),
    );
    if (!bundles.length) throw Error("Missing " + platform + " bundle");
    const bytes = Buffer.concat(
      bundles.map((name) => readFileSync(join(dir, name))),
    );
    check(platform, bytes);
  }
