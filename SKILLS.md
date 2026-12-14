# Навыки Rass

Перед любой работой с дизайном каждый агент выполняет `python3 tools/skills.py --read-design` и полностью читает [Liquid Glass](LIQUID-GLASS.md), [взаимодействия iOS](IOS-INTERACTIONS.md) и [оформление Rass по Cal.com](DESIGN.md). Обычный запуск `python3 tools/skills.py` напоминает об этом требовании.

В чистой копии и GitHub Actions команда `python3 tools/skills.py --guides-only` проверяет обязательные ссылки в AGENTS.md, наличие трёх документов, упоминание Cal.com и контрольную сумму памятки. При намеренном обновлении памятки проверь изменения относительно руководства владельца и обнови `GLASS_SHA256` в tools/skills.py по результату `sha256sum LIQUID-GLASS.md` для файла с переводами строк LF. Автоматическая проверка не подтверждает чтение агентом или поведение на устройстве.

Двенадцать рабочих навыков и один для поиска. Условия обязательного применения записаны в [AGENTS.md](AGENTS.md). Разные роли и задачи требуют разных проверок. Примеры кода в навыках нужно сверять с версиями Expo и React Native в проекте.

Источники закреплены по коммиту и контрольной сумме в [tools/skills.lock.json](tools/skills.lock.json). Количество установок семи новых навыков округлено на момент отбора по [каталогу Skills](https://skills.sh/). Прочерк означает, что навык был установлен раньше. Популярность учитывалась вместе с авторством и содержанием.

| Исходник на GitHub | Назначение | Установки |
|---|---|---|
| [expo-data-fetching](https://github.com/expo/skills/tree/6ec5639dbb9c75b2e5ee89ff7f0b2c1c0bae9f1f/plugins/expo/skills/expo-data-fetching) | HTTP, кэш, ошибки, повтор запросов | 40,2 тыс. |
| [react-native-architecture](https://github.com/wshobson/agents/tree/36715e2bc3094d584612ec4cf91d290bfb526ac8/plugins/frontend-mobile-development/skills/react-native-architecture) | Состояние, навигация, границы модулей | 16,3 тыс. |
| [react-native-best-practices](https://github.com/callstackincubator/agent-skills/tree/59e9d17446a248b21d86f078fcd0bd2d36db1ca4/skills/react-native-best-practices) | Производительность и измерения | 35,9 тыс. |
| [spec-driven-development](https://github.com/addyosmani/agent-skills/tree/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/spec-driven-development) | Роли, границы, критерии приёмки до реализации | 93,8 тыс. |
| [systematic-debugging](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/systematic-debugging) | Причина дефекта и проверка гипотезы | 374,9 тыс. |
| [test-driven-development](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/test-driven-development) | Падающий тест до изменения логики | 313,8 тыс. |
| [verification-before-completion](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/verification-before-completion) | Подтверждение результата свежим запуском | 315,6 тыс. |
| [expo-native-ui](https://github.com/expo/skills/tree/6ec5639dbb9c75b2e5ee89ff7f0b2c1c0bae9f1f/plugins/expo/skills/expo-native-ui) | Нативные компоненты Expo | — |
| [find-skills](https://github.com/vercel-labs/skills/tree/d6a9216cb6f70efaec9906aa923dd4a3d4b1f5a3/skills/find-skills) | Поиск и отбор навыков | — |
| [mobile-android-design](https://github.com/wshobson/agents/tree/36715e2bc3094d584612ec4cf91d290bfb526ac8/plugins/ui-design/skills/mobile-android-design) | Паттерны Android | — |
| [mobile-ios-design](https://github.com/wshobson/agents/tree/36715e2bc3094d584612ec4cf91d290bfb526ac8/plugins/ui-design/skills/mobile-ios-design) | Эргономика iOS | — |
| [react-native-design](https://github.com/wshobson/agents/tree/36715e2bc3094d584612ec4cf91d290bfb526ac8/plugins/ui-design/skills/react-native-design) | Композиция общих мобильных экранов | — |
| [vercel-react-native-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-native-skills) | Рендеринг, списки, взаимодействие | — |
## Восстановление в новой рабочей копии

Из корня вызвать `python3 tools/skills.py --install`, затем `python3 tools/skills.py`. Используется стандартная библиотека Python 3.10+. Скрипт загружает с GitHub только недостающие пакеты по закреплённым ревизиям, сверяет хеши и не запускает содержимое. Изменённый каталог не заменяется автоматически. Любое обновление версии должно проходить отдельное сравнение исходников и проверку хеша. Эти инструменты нужны разработчику и не включаются в мобильное приложение.
