import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Push from "expo-notifications";
import Constants from "expo-constants";
import * as vault from "expo-secure-store";
import { randomUUID } from "expo-crypto";
import { useNavigationContainerRef } from "@react-navigation/native";
import { buildNotices, preferences, syncNotices } from "./notifications.mjs";
import { day } from "./store.mjs";

const projectId =
  Constants.expoConfig?.extra?.eas?.projectId ||
  Constants.easConfig?.projectId ||
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const channels = {
  tasks: "Звонки и задачи",
  summary: "Сводки",
  operations: "Операции",
  catalog: "Каталог",
};

Push.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
async function subscribe(devicePushToken) {
  const key = "rass.push.installation";
  let installation = await vault.getItemAsync(key);
  if (!installation) {
    installation = randomUUID();
    await vault.setItemAsync(key, installation);
  }
  const { data: token } = await Push.getExpoPushTokenAsync({
    projectId,
    devicePushToken,
  });
  return { installation, token };
}
async function requestPermission() {
  if (Platform.OS === "android") {
    for (const [id, name] of Object.entries(channels))
      await Push.setNotificationChannelAsync(id, {
        name,
        importance:
          id === "tasks"
            ? Push.AndroidImportance.DEFAULT
            : Push.AndroidImportance.LOW,
        lockscreenVisibility: Push.AndroidNotificationVisibility.PRIVATE,
        bypassDnd: false,
      });
  }
  return Push.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
}
export function useInbox({
  db,
  remote,
  noticeRequest,
  noticeVersion,
  commit,
  refresh,
  pending,
}) {
  const nav = useNavigationContainerRef();
  const [feed, setFeed] = useState(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [permission, permit] = useState("undetermined");
  const [pendingId, showPending] = useState(null);
  const [readPending, markPending] = useState(null);
  const alive = useRef(true),
    queue = useRef(Promise.resolve()),
    saving = useRef(false),
    opening = useRef(null);
  const staff = !!db.member;
  const local = useMemo(() => {
    if (remote) return null;
    const before = db.inbox || {};
    const settings = before.settings || preferences;
    return {
      settings,
      rows: syncNotices(
        before.rows || [],
        buildNotices(db, day, "12:00", settings),
        day,
      ),
    };
  }, [db, remote]);
  const live = remote ? feed : local;
  const rights = db.member?.rights;
  const rows = (live?.rows || []).filter(
    (row) =>
      !rights ||
      (row.kind === "stock"
        ? rights.includes("catalog")
        : ["morning", "late"].includes(row.kind) &&
          rights.includes("payments")),
  );

  const visible =
    pendingId &&
    pending?.id === pendingId &&
    (!staff || db.member.rights.includes("payments"))
      ? [
          {
            id: pendingId,
            kind: "pending",
            title: "Проверьте платёж",
            detail: "Договор № " + pending.dealId,
            ref: pending.dealId,
            date: day,
            time: "На устройстве",
            open: true,
            read: readPending === pendingId,
          },
          ...rows,
        ]
      : rows;
  const count = visible.filter((x) => !x.read).length;
  const stale = !!feed && (feed.version !== noticeVersion || feed.day !== day);
  function sync(data = {}) {
    if (!remote) return Promise.resolve(local);
    // Serialize reads, saves and refresh so a late poll cannot resurrect an unread badge.
    queue.current = queue.current.then(async () => {
      if (!alive.current) return;
      try {
        const result = await noticeRequest(data);
        if (!alive.current) return;
        setFeed({ ...result, updated: new Date().toLocaleString("ru-RU") });
        fail("");
        return result;
      } catch (e) {
        if (alive.current) {
          if (e.status === 401 || e.status === 403) setFeed(null);
          fail(
            e.status === 404
              ? "Обновите сервер для синхронизации уведомлений."
              : "Не удалось обновить уведомления.",
          );
        }
      }
    });
    return queue.current;
  }
  async function write(fn) {
    if (saving.current) return false;
    saving.current = true;
    wait(true);
    try {
      return !!(await fn());
    } catch {
      if (alive.current)
        fail("Не удалось сохранить настройки. Попробуйте ещё раз.");
      return false;
    } finally {
      saving.current = false;
      if (alive.current) wait(false);
    }
  }
  function update(data) {
    if (remote) return sync(data);
    commit((current) => {
      const p = data.settings || local.settings;
      return {
        ...current,
        inbox: {
          settings: p,
          rows: syncNotices(
            local.rows,
            buildNotices(current, day, "12:00", p),
            day,
            data.read,
          ),
        },
      };
    });
    return true;
  }
  function read(ids) {
    if (ids.includes(pendingId)) markPending(pendingId);
    const read = ids.filter((id) => id !== pendingId);
    if (read.length) return write(() => update({ read }));
  }
  async function verify(row, go) {
    if (!remote || row.kind === "pending") return go(row);
    await write(async () => {
      const fresh = await sync({ read: [row.id], opened: row.id });
      if (!fresh || !nav.isReady()) return false;
      const current = fresh.rows.find((x) => x.id === row.id);
      if (fresh.version === noticeVersion && fresh.day === day && current?.open)
        go(current);
      else if (!current?.open) fail("Запись уже закрыта или недоступна.");
      return true;
    });
  }
  async function enable(on) {
    return write(async () => {
      if (!on) return sync({ device: null });
      const status = await requestPermission();
      permit(status.status);
      if (!status.granted) return false;
      return sync({ device: await subscribe() });
    });
  }
  useEffect(() => {
    if (!pending) return;
    const timeout = setTimeout(
      () => showPending(pending.id),
      pending.status === "waiting" ? 60000 : 0,
    );
    return () => clearTimeout(timeout);
  }, [pending?.id, pending?.status]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!remote) return;
    const refreshFeed = () => {
      if (AppState.currentState === "active") sync();
    };
    const resume = async () => {
      const next = await sync();
      if (!next || !alive.current) return;
      try {
        const s = await Push.getPermissionsAsync();
        if (!alive.current) return;
        permit(s.status);
        if (next.enabled && !s.granted) await sync({ device: null });
        else if (next.enabled && projectId)
          await sync({ device: await subscribe() });
      } catch {
        if (alive.current)
          fail("Проверьте разрешение на уведомления в настройках телефона.");
      }
    };
    const response = async (res) => {
      const id = res?.notification?.request?.content?.data?.notice;
      if (typeof id !== "string" || opening.current === id) return;
      opening.current = id;
      const fresh = await sync({ opened: id, read: [id] });
      if (!fresh || !alive.current || !nav.isReady()) {
        opening.current = null;
        return;
      }
      Push.clearLastNotificationResponse();
      const row = fresh.rows.find((x) => x.id === id);
      const params = { notice: row?.id };
      if (staff) nav.navigate("NoticeDetail", params);
      else
        nav.navigate("Рассрочки", {
          screen: "NoticeDetail",
          params,
          initial: false,
        });
      opening.current = null;
    };
    const subs = [
      AppState.addEventListener("change", (v) => {
        if (v === "active") resume();
      }),
      Push.addNotificationReceivedListener(refreshFeed),
      Push.addNotificationResponseReceivedListener(response),
      Push.addPushTokenListener(async (token) => {
        try {
          const fresh = await sync();
          if (fresh?.enabled && projectId)
            await sync({ device: await subscribe(token) });
        } catch {
          if (alive.current) fail("Не удалось обновить доставку на телефон.");
        }
      }),
    ];
    const timer = setInterval(refreshFeed, 60000);
    resume();
    response(Push.getLastNotificationResponse());
    return () => {
      clearInterval(timer);
      subs.forEach((s) => s.remove());
    };
  }, [noticeRequest]);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current && remote) sync();
    mounted.current = true;
  }, [noticeVersion, day, rights?.join(",")]);
  useEffect(() => {
    if (remote && permission === "granted") {
      Push.setBadgeCountAsync(feed?.enabled ? count : 0).catch(() => {});
      if (feed)
        Push.getPresentedNotificationsAsync()
          .then((items) => {
            if (!alive.current) return;
            const valid = new Set(
              feed.rows.filter((r) => r.open && !r.read).map((r) => r.id),
            );
            for (const { request } of items) {
              const id = request.content.data?.notice;
              if (id && !valid.has(id))
                Push.dismissNotificationAsync(request.identifier).catch(
                  () => {},
                );
            }
          })
          .catch(() => {});
    }
  }, [permission, count, feed]);
  useEffect(
    () => () => {
      if (remote) {
        Push.setBadgeCountAsync(0).catch(() => {});
        Push.dismissAllNotificationsAsync().catch(() => {});
      }
    },
    [remote],
  );
  return {
    nav,
    rows: visible,
    count,
    settings: live?.settings || preferences,
    permission,
    error,
    busy,
    updated: feed?.updated,
    loading: remote && !feed && !error,
    stale,
    enabled: feed?.enabled,
    configured: !!projectId && feed?.configured,
    sync,
    remind: (key, on) => write(() => sync({ draft: { key, on } })),
    reload: stale ? refresh : () => sync(),
    read,
    enable,
    verify: remote ? verify : undefined,
    save: (settings) => write(() => update({ settings })),
  };
}
