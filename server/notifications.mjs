import { randomUUID } from "node:crypto";
import { project } from "./access.mjs";
import {
  reminderDate,
  buildNotices,
  clock,
  settings,
  preferences,
  syncNotices,
  canDeliver,
  pushPayload,
} from "../mobile/src/notifications.mjs";

function check(ok) {
  if (!ok)
    throw Object.assign(Error("Проверьте параметры уведомлений."), {
      status: 422,
    });
}

export async function expoPush(path, body) {
  const token = process.env.RASS_EXPO_ACCESS_TOKEN;
  const res = await fetch("https://exp.host/--/api/v2/push/" + path, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error("Push provider unavailable");
  return (await res.json()).data;
}

export function notificationStore(
  sql,
  snapshot,
  transaction,
  provider,
  now = Date.now,
) {
  sql.exec(`
 CREATE TABLE IF NOT EXISTS inbox(shop INTEGER REFERENCES shops(id),actor INTEGER,prefs TEXT NOT NULL,entries TEXT NOT NULL, PRIMARY KEY(shop,actor));
 CREATE TABLE IF NOT EXISTS push_devices(hash TEXT PRIMARY KEY REFERENCES sessions(hash) ON DELETE CASCADE,token TEXT UNIQUE NOT NULL,installation TEXT UNIQUE NOT NULL);
 CREATE TABLE IF NOT EXISTS push_jobs(hash TEXT REFERENCES push_devices(hash) ON DELETE CASCADE,event TEXT NOT NULL,slot TEXT NOT NULL,attempts INTEGER DEFAULT 0,next INTEGER DEFAULT 0,ticket TEXT,expires INTEGER NOT NULL,PRIMARY KEY(hash,slot));
 CREATE INDEX IF NOT EXISTS push_wait ON push_jobs(next);`);
  const run = (q, ...a) => sql.prepare(q).run(...a),
    all = (q, ...a) => sql.prepare(q).all(...a),
    get = (q, ...a) => sql.prepare(q).get(...a);
  const devices = `SELECT d.hash,d.token,s.shop,coalesce(f.member,0) actor FROM push_devices d JOIN sessions s USING(hash) LEFT JOIN staff_sessions f USING(hash) LEFT JOIN live_staff l USING(hash) WHERE s.expires>? AND coalesce(l.blocked,0)=0`;
  function reconcile(state, member, input = {}, hash) {
    const { shopId: shop, day } = state,
      actor = member?.id ?? 0;
    const old = get(
      "SELECT * FROM inbox WHERE shop=? AND actor=?",
      shop,
      actor,
    );
    const p =
      input.settings !== undefined
        ? settings(input.settings)
        : old
          ? JSON.parse(old.prefs)
          : preferences;
    const time = clock(state.db.shop?.timeZone, now());
    const { db } = project(state, member);
    const history = old ? JSON.parse(old.entries) : [];
    const reminders = history
      .filter((r) => r.open && r.kind === "draft" && r.ref !== input.draft?.key)
      .map((r) => ({ key: r.ref, date: r.date, time: r.time }));
    if (input.draft) {
      check(
        !member &&
          db.drafts?.some((d) => d.key === input.draft.key) &&
          typeof input.draft.on === "boolean",
      );
      if (input.draft.on)
        reminders.push({
          key: input.draft.key,
          date: reminderDate(day, p.days),
          time: p.at,
        });
    }
    const list = buildNotices(db, day, time, p, reminders);
    if (!member)
      list.push(
        ...history.filter(
          (r) =>
            r.kind === "security" &&
            r.open &&
            !r.read &&
            !(input.read || []).includes(r.id),
        ),
      );
    const accessible = member
      ? history.filter((e) =>
          e.kind === "stock"
            ? member.rights.includes("catalog")
            : member.rights.includes("payments"),
        )
      : history;
    const rows = syncNotices(accessible, list, day, input.read, () =>
      randomUUID(),
    );
    if (input.opened) {
      const row = rows.find((e) => e.id === input.opened);
      if (row) row.opened = true;
    }
    const entries = JSON.stringify(rows),
      prefs = JSON.stringify(p);
    if (entries !== old?.entries || prefs !== old?.prefs)
      run(
        "INSERT OR REPLACE INTO inbox VALUES(?,?,?,?)",
        shop,
        actor,
        prefs,
        entries,
      );
    const recipients = all(
      devices + " AND s.shop=? AND coalesce(f.member,0)=?",
      now(),
      shop,
      actor,
    );
    for (const device of recipients) {
      for (const row of rows) {
        if (!canDeliver(row, p, day, time) || row.read) continue;
        const slot = ["morning", "evening", "stock"].includes(row.kind)
          ? row.kind + "/" + day
          : row.id;
        // Repoint an unsent grouped alert if its first item was resolved.
        run(
          `INSERT INTO push_jobs(hash,event,slot,expires) VALUES(?,?,?,?)
 ON CONFLICT(hash,slot) DO UPDATE SET event=excluded.event WHERE attempts=0`,
          device.hash,
          row.id,
          slot,
          now() + 86400000,
        );
      }
    }
    return {
      rows,
      settings: p,
      version: state.version,
      day,
      time,
      enabled: recipients.some((d) => d.hash === hash),
      configured: !!provider,
    };
  }
  function request(state, member, hash, input) {
    check(
      input.read === undefined ||
        (Array.isArray(input.read) &&
          input.read.every((id) => typeof id === "string" && id.length <= 64)),
    );
    if (input.device !== undefined) {
      if (input.device === null)
        run("DELETE FROM push_devices WHERE hash=?", hash);
      else {
        const { token, installation } = input.device;
        check(
          provider &&
            typeof token === "string" &&
            /^(Expo|Exponent)PushToken\[[\w-]{8,200}\]$/.test(token) &&
            typeof installation === "string" &&
            /^[\da-f-]{36}$/i.test(installation),
        );
        const same = get(
          "SELECT hash FROM push_devices WHERE hash=? AND token=? AND installation=?",
          hash,
          token,
          installation,
        );
        if (!same)
          run(
            "INSERT OR REPLACE INTO push_devices VALUES(?,?,?)",
            hash,
            token,
            installation,
          );
      }
    }
    return reconcile(state, member, input, hash);
  }
  function security(shop, title, detail, ref) {
    const account = get(
      "SELECT entries FROM inbox WHERE shop=? AND actor=0",
      shop,
    );
    if (!account) return;
    const state = snapshot(shop),
      id = randomUUID();
    const entry = {
      id,
      key: id,
      kind: "security",
      open: true,
      read: false,
      title,
      detail,
      ref,
      date: state.day,
      time: clock(state.db.shop?.timeZone, now()),
    };
    run(
      "UPDATE inbox SET entries=? WHERE shop=? AND actor=0",
      JSON.stringify([entry, ...JSON.parse(account.entries)]),
      shop,
    );
  }
  function changed(shop) {
    const accounts = all("SELECT actor FROM inbox WHERE shop=?", shop);
    if (!accounts.length) return;
    const state = snapshot(shop);
    for (const { actor } of accounts) {
      const member = state.db.staff?.find((m) => m.id === actor && !m.closed);
      if (actor && !member) {
        run(
          "DELETE FROM push_devices WHERE hash IN (SELECT hash FROM sessions JOIN staff_sessions USING(hash) WHERE shop=? AND member=?)",
          shop,
          actor,
        );
        run("DELETE FROM inbox WHERE shop=? AND actor=?", shop, actor);
      } else reconcile(state, member);
    }
  }
  function claim(job) {
    const { hash, event, slot } = job;
    const device = get(devices + " AND d.hash=?", now(), hash);
    if (!device) return;
    const state = snapshot(device.shop);
    const member = state.db.staff?.find(
      (m) => m.id === device.actor && !m.closed,
    );
    if (device.actor && !member) return;
    const { rows, settings: p, day, time } = reconcile(state, member, {}, hash);
    const row = rows.find((x) => x.id === event);
    if (!job.ticket && (row?.read || !canDeliver(row, p, day, time))) {
      run(
        "DELETE FROM push_jobs WHERE hash=? AND event=? AND ticket IS NULL",
        hash,
        event,
      );
      return;
    }
    const lock = run(
      "UPDATE push_jobs SET next=?,attempts=attempts+1 WHERE hash=? AND slot=? AND event=? AND next<=? AND attempts<8",
      now() + 90000,
      hash,
      slot,
      event,
      now(),
    );
    if (!lock.changes) return;
    return {
      token: device.token,
      message: job.ticket
        ? null
        : pushPayload(row, device.token, rows.filter((e) => !e.read).length),
    };
  }
  let stopped = false,
    busy = false;
  async function tick() {
    if (!provider || stopped || busy) return;
    busy = true;
    try {
      transaction(() => {
        run("DELETE FROM push_jobs WHERE expires<=?", now());
        run(
          "DELETE FROM push_devices WHERE hash IN (SELECT hash FROM sessions WHERE expires<=?)",
          now(),
        );
        for (const { shop } of all(
          "SELECT DISTINCT shop FROM (" + devices + ")",
          now(),
        ))
          changed(shop);
      });
      const jobs = all(
        "SELECT * FROM push_jobs WHERE next<=? AND attempts<8 ORDER BY next",
        now(),
      );
      for (const job of jobs) {
        if (stopped) break;
        const item = transaction(() => claim(job));
        if (!item) continue;
        const { ticket, hash, event, attempts } = job;
        let result;
        try {
          if (ticket)
            result = (await provider("getReceipts", { ids: [ticket] }))?.[
              ticket
            ];
          else result = (await provider("send", [item.message]))?.[0];
        } catch {
          /* A network failure is retried while the event is still current. */
        }
        if (stopped) return;
        if (result?.details?.error === "DeviceNotRegistered") {
          run(
            "DELETE FROM push_devices WHERE hash=? AND token=?",
            hash,
            item.token,
          );
          continue;
        }
        const accepted = !ticket && result?.status === "ok" && result.id;
        const finished =
          (ticket && result?.status === "ok") ||
          (result?.status === "error" &&
            result.details?.error !== "MessageRateExceeded");
        const retry = now() + Math.min(900000, 30000 * 2 ** attempts);
        run(
          "UPDATE push_jobs SET ticket=?,next=? WHERE hash=? AND event=?",
          accepted || ticket,
          finished ? job.expires : accepted ? now() + 900000 : retry,
          hash,
          event,
        );
      }
    } finally {
      busy = false;
    }
  }
  return {
    request,
    security,
    changed,
    tick,
    stop() {
      stopped = true;
    },
  };
}
