import { daybook } from "../mobile/daybook.mjs";
import { operations } from "./operations.mjs";
import { statement } from "../mobile/store.mjs";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";

const hash = promisify(scrypt),
  token = (n = 32) => randomBytes(n).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
function check(ok, message = "Нет доступа") {
  if (!ok) throw new Error(message);
}
function conflict(message = "Параметры записи изменились. Проверьте историю.") {
  throw Object.assign(Error(message), { status: 409 });
}
function field(x, max = 80) {
  check(
    typeof x === "string" && x.trim() && x.length <= max,
    "Проверьте заполнение полей",
  );
  return x.trim();
}
function amount(n) {
  check(
    Number.isSafeInteger(n) && n > 0 && n <= 1e9,
    "Введите целую сумму в рублях",
  );
  return n;
}
const timestamp = () =>
  new Date(Date.now() + 10800000).toISOString().slice(0, 19) + "+03:00";
const day = () => timestamp().slice(0, 10);
export function balance(plan, paid, today = day()) {
  const { first, months } = plan,
    total = plan.total - (plan.deposit ?? 0),
    start = new Date(first + "T00:00:00Z");
  let next = null,
    due = 0,
    late = 0;
  for (let i = 0; i < months; i++) {
    const d = new Date(start);
    d.setUTCMonth(start.getUTCMonth() + i + 1, 0);
    d.setUTCDate(Math.min(start.getUTCDate(), d.getUTCDate()));
    const date = d.toISOString().slice(0, 10),
      left = Math.floor((total * (i + 1)) / months) - paid;
    if (left > 0 && !next) {
      next = date;
      due = left;
    }
    if (date < today) late = Math.max(0, left);
  }
  return { remaining: total - paid, next, due, late };
}
export function app(
  path = "rass.sqlite",
  push = false,
  secret = process.env.RASS_SECRET,
) {
  check(secret?.length >= 32, "Задайте RASS_SECRET длиной от 32 символов");
  const db = new DatabaseSync(path);
  db.exec(`
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,name TEXT,salt TEXT,password BLOB);
 CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,user INTEGER,expires INTEGER,device TEXT);
 CREATE TABLE IF NOT EXISTS shops(id INTEGER PRIMARY KEY,name TEXT,verified INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS members(shop INTEGER,user INTEGER,role TEXT,PRIMARY KEY(shop,user));
 CREATE TABLE IF NOT EXISTS persons(id INTEGER PRIMARY KEY,passport TEXT UNIQUE,name TEXT,phone TEXT,user INTEGER UNIQUE,origin INTEGER);
 CREATE TABLE IF NOT EXISTS access_log(shop INTEGER,employee INTEGER,person INTEGER,action TEXT,at INTEGER);
 CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY,shop INTEGER,person INTEGER,UNIQUE(shop,person));
 CREATE TABLE IF NOT EXISTS invites(key TEXT PRIMARY KEY,shop INTEGER,client INTEGER,role TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY,client INTEGER,total INTEGER,months INTEGER,first TEXT,author INTEGER,created TEXT,request TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,plan INTEGER,value INTEGER,author INTEGER,created TEXT,request TEXT UNIQUE);
 CREATE INDEX IF NOT EXISTS plans_by_client ON plans(client);
 CREATE INDEX IF NOT EXISTS payments_by_plan ON payments(plan);
 CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY,user INTEGER,body TEXT,created TEXT,onceKey TEXT UNIQUE);
 `);
  const all = (sql, ...p) => db.prepare(sql).all(...p),
    one = (sql, ...p) => db.prepare(sql).get(...p),
    run = (sql, ...p) => db.prepare(sql).run(...p);
  if (!all("PRAGMA table_info(plans)").some((col) => col.name === "deposit"))
    db.exec("ALTER TABLE plans ADD COLUMN deposit INTEGER NOT NULL DEFAULT 0");
  if (!all("PRAGMA table_info(payments)").some((col) => col.name === "paidOn"))
    db.exec("ALTER TABLE payments ADD COLUMN paidOn TEXT");
  const ops = operations(db, {
    all,
    one,
    run,
    field,
    check,
    conflict,
    timestamp,
    day,
  });
  const notices = [];
  function notify(user, body, key = null) {
    if (
      user &&
      run(
        "INSERT OR IGNORE INTO notices(user,body,created,onceKey) VALUES(?,?,?,?)",
        user,
        body,
        day(),
        key,
      ).changes
    )
      notices.push(user);
  }
  function flush() {
    for (const u of new Set(notices.splice(0))) {
      if (!push) continue;
      for (const { device } of all(
        "SELECT DISTINCT device FROM sessions WHERE user=? AND expires>? AND device IS NOT NULL",
        u,
        Date.now(),
      ))
        fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: device,
            title: "Rass",
            body: "Откройте приложение, чтобы посмотреть уведомление",
            sound: "default",
          }),
          signal: AbortSignal.timeout(10000),
        })
          .then(async (r) => {
            if ((await r.json()).data?.status !== "ok")
              console.warn("Push delivery error");
          })
          .catch(() => console.warn("Push unavailable"));
    }
  }
  function plans(where, id, staff = false) {
    return all(
      "SELECT p.id,p.total,p.deposit,p.months,p.first,p.created,p.version,p.promised,p.agreed,s.name AS store,c.shop FROM current_plans p JOIN clients c ON c.id=p.client JOIN persons a ON a.id=c.person JOIN shops s ON s.id=c.shop WHERE " +
        where +
        "=? ORDER BY p.id DESC",
      id,
    ).map((p) => {
      const payments = all(
        "SELECT value,created,paidOn" +
          (staff
            ? ",t.id AS id,u.name AS employee,t.correction,t.edited,(SELECT name FROM users WHERE id=t.editor) AS editor"
            : "") +
          " FROM current_payments t JOIN users u ON u.id=t.author WHERE plan=? ORDER BY t.id DESC",
        p.id,
      );
      const { promised, agreed, version, ...base } = p;
      const amounts = balance(
        p,
        payments.reduce((a, x) => a + x.value, 0),
      );
      if (staff)
        for (const x of payments)
          if (x.correction) x.correction = JSON.parse(x.correction);
      return {
        ...base,
        ...(staff
          ? {
              version,
              promise: amounts.late && amounts.next < agreed ? promised : null,
            }
          : {}),
        payments: p.deposit
          ? [
              ...payments,
              {
                initial: true,
                value: p.deposit,
                created: p.created,
                ...(staff
                  ? {
                      employee: one(
                        "SELECT u.name FROM users u JOIN plans p ON u.id=p.author WHERE p.id=?",
                        p.id,
                      ).name,
                    }
                  : {}),
              },
            ]
          : payments,
        ...amounts,
      };
    });
  }
  function clients(shop, today) {
    const rows = all(
      `SELECT c.id,a.name,a.phone FROM clients c JOIN persons a ON c.person=a.id
        WHERE c.shop=? ORDER BY c.id DESC`,
      shop,
    );
    const byId = new Map(rows.map((r) => [r.id, []]));
    const debts = all(
      `SELECT p.id,p.client,p.promised,p.agreed,p.total,p.deposit,p.months,p.first,p.created,
      p.total-p.deposit-coalesce(sum(t.value),0) AS remaining,
      sum(CASE WHEN coalesce(t.paidOn,substr(t.created,1,10))=? THEN t.value ELSE 0 END) AS receivedToday
      FROM clients c JOIN current_plans p ON p.client=c.id LEFT JOIN current_payments t ON t.plan=p.id
      WHERE c.shop=? GROUP BY p.id`,
      today,
      shop,
    );
    for (const plan of debts) byId.get(plan.client).push(plan);
    return rows.map((r) =>
      Object.assign(
        r,
        statement(byId.get(r.id), today),
        daybook(byId.get(r.id), today),
      ),
    );
  }
  function remind() {
    for (const { user } of all(
      "SELECT DISTINCT user FROM persons WHERE user IS NOT NULL",
    )) {
      for (const p of plans("a.user", user)) {
        const days = (Date.parse(p.next) - Date.parse(day())) / 86400000;
        if ([1, 0, -1].includes(days))
          notify(
            user,
            p.store +
              " · " +
              { 1: "Завтра", 0: "Сегодня", "-1": "Просрочено" }[days] +
              " " +
              p.due +
              " ₽",
            "due:" + p.id + ":" + day(),
          );
      }
    }
    flush();
  }
  const attempts = new Map();
  function limit(key, n) {
    const now = Date.now();
    if (!attempts.has(key) || attempts.get(key).until < now)
      attempts.set(key, { until: now + 600000, count: 0 });
    check(
      ++attempts.get(key).count <= n,
      "Слишком много попыток. Попробуйте через 10 минут",
    );
  }
  async function action(b, bearer, ip) {
    const { op, shop, client } = b;
    if (op === "register" || op === "login") {
      limit(ip, 60);
      const login = field(b.login).toLowerCase();
      const registering = op === "register";
      check(
        /^[a-z0-9_.-]{3,40}$/.test(login),
        registering ? "Проверьте логин" : "Неверный логин или пароль",
      );
      check(
        typeof b.password === "string" &&
          (registering
            ? Array.from(b.password).length >= 15
            : b.password.length >= 8) &&
          Array.from(b.password).length <= 128,
        registering
          ? "Пароль должен содержать от 15 до 128 символов"
          : "Неверный логин или пароль",
      );
      const existing = one("SELECT * FROM users WHERE login=?", login),
        salt = existing?.salt || token(16);
      const pass = await hash(b.password, salt, 64);
      let user;
      if (op === "register") {
        check(!one("SELECT 1 FROM users WHERE login=?", login), "Логин занят");
        user = run(
          "INSERT INTO users(login,name,salt,password) VALUES(?,?,?,?)",
          login,
          field(b.name),
          salt,
          pass,
        ).lastInsertRowid;
      } else {
        check(
          existing && timingSafeEqual(pass, existing.password),
          "Неверный логин или пароль",
        );
        user = existing.id;
      }
      const key = token();
      run(
        "INSERT INTO sessions(key,user,expires) VALUES(?,?,?)",
        digest(key),
        user,
        Date.now() + 30 * 86400000,
      );
      return { key };
    }
    const key = digest(bearer),
      u = one(
        "SELECT u.id,u.name FROM users u JOIN sessions s ON u.id=s.user WHERE s.key=? AND expires>?",
        key,
        Date.now(),
      );
    check(u, "Войдите снова");
    const uid = u.id;
    if (op === "logout") {
      run("DELETE FROM sessions WHERE key=?", key);
      return {};
    }
    if (op === "device") {
      check(/^(Expo|Exponent)PushToken\[[\w-]+\]$/.test(field(b.device, 200)));
      run("UPDATE sessions SET device=NULL WHERE device=?", b.device);
      run("UPDATE sessions SET device=? WHERE key=?", b.device, key);
      return {};
    }
    if (op === "state")
      return {
        u,
        shops: all(
          "SELECT s.*,role FROM shops s JOIN members m ON m.shop=s.id WHERE m.user=?",
          uid,
        ),
        linked: !!one("SELECT 1 FROM persons WHERE user=?", uid),
        plans: plans("a.user", uid),
        notices: all(
          "SELECT * FROM notices WHERE user=? ORDER BY id DESC LIMIT 30",
          uid,
        ),
      };
    if (op === "createShop") {
      const id = run(
        "INSERT INTO shops(name) VALUES(?)",
        field(b.name),
      ).lastInsertRowid;
      run("INSERT INTO members VALUES(?,?,'owner')", id, uid);
      return { id };
    }
    if (op === "join" || op === "preview") {
      limit("invite" + uid, 20);
      const code = digest(field(b.code).toLowerCase()),
        inv = one(
          "SELECT i.*,s.name FROM invites i JOIN shops s ON s.id=i.shop WHERE key=? AND expires>?",
          code,
          Date.now(),
        );
      check(inv, "Код недействителен");
      if (op === "preview") return { name: inv.name, role: inv.role };
      if (inv.client) {
        check(
          !one("SELECT 1 FROM persons WHERE user=?", uid),
          "Аккаунт уже связан с профилем",
        );
        check(
          run(
            "UPDATE persons SET user=? WHERE id=(SELECT person FROM clients WHERE id=?) AND user IS NULL AND origin IN (SELECT id FROM shops WHERE verified=1)",
            uid,
            inv.client,
          ).changes,
        );
        notify(uid, "Добавлен магазин «" + inv.name + "»");
      } else
        check(
          run(
            "INSERT OR IGNORE INTO members VALUES(?,?,?)",
            inv.shop,
            uid,
            inv.role,
          ).changes,
          "Вы уже сотрудник",
        );
      run("DELETE FROM invites WHERE key=?", code);
      return { shop: inv.client ? null : inv.shop };
    }
    const role = one(
      "SELECT role FROM members WHERE shop=? AND user=?",
      shop,
      uid,
    )?.role;
    check(role);
    if (op === "list") {
      const businessDay = day();
      return {
        businessDay,
        clients: clients(shop, businessDay),
        team:
          role === "owner"
            ? all(
                "SELECT u.id,u.name,m.role FROM members m JOIN users u ON u.id=m.user WHERE m.shop=?",
                shop,
              )
            : [],
      };
    }
    if (op === "activity") {
      check(role === "owner");
      return ops.list(shop, b.before, b.employee);
    }
    if (op === "role" || op === "remove") {
      check(role === "owner" && Number.isSafeInteger(b.id) && b.id !== uid);
      if (op === "role") check(["edit", "read"].includes(b.role));
      db.exec("BEGIN IMMEDIATE");
      try {
        const changed =
          op === "role"
            ? run(
                "UPDATE members SET role=? WHERE shop=? AND user=? AND role!='owner'",
                b.role,
                shop,
                b.id,
              )
            : run(
                "DELETE FROM members WHERE shop=? AND user=? AND role!='owner'",
                shop,
                b.id,
              );
        check(changed.changes);
        ops.access(shop, uid, op, b.id, op === "role" ? b.role : null);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return {};
    }
    if (op === "staff") {
      check(role === "owner" && ["edit", "read"].includes(b.role));
      const code = token(6);
      run(
        "INSERT INTO invites VALUES(?,?,NULL,?,?)",
        digest(code),
        shop,
        b.role,
        Date.now() + 900000,
      );
      return { code };
    }
    check(role !== "read" || op === "detail");
    const verified = one(
      "SELECT verified FROM shops WHERE id=?",
      shop,
    ).verified;
    const audit = (id) =>
      run(
        "INSERT INTO access_log VALUES(?,?,?,?,?)",
        shop,
        uid,
        id,
        op,
        Date.now(),
      );
    if (op === "lookup" || op === "add") {
      check(verified, "Магазин ещё не проверен");
      limit("passport" + shop, 60);
      const raw = field(b.passport).replace(/\s/g, "");
      check(/^\d{10}$/.test(raw), "Введите 4 цифры серии и 6 цифр номера");
      const passport = createHmac("sha256", secret).update(raw).digest("hex");
      const person = one(
        "SELECT id,name,phone FROM persons WHERE passport=?",
        passport,
      );
      audit(person?.id ?? null);
      if (op === "lookup") {
        if (!person) return { found: false };
        return {
          found: true,
          name: person.name,
          phone: person.phone,
          plans: plans("c.person", person.id),
          existing: one(
            "SELECT id FROM clients WHERE shop=? AND person=?",
            shop,
            person.id,
          )?.id,
        };
      }
      let id = person?.id;
      if (!id) {
        const phone = field(b.phone)
          .replace(/\D/g, "")
          .replace(/^8(?=\d{10}$)/, "7");
        check(/^\d{10,15}$/.test(phone), "Проверьте номер телефона");
        id = run(
          "INSERT INTO persons(passport,name,phone,origin) VALUES(?,?,?,?)",
          passport,
          field(b.name),
          phone,
          shop,
        ).lastInsertRowid;
      } else check(b.found === true, "Повторите поиск по паспорту");
      run("INSERT OR IGNORE INTO clients(shop,person) VALUES(?,?)", shop, id);
      return one("SELECT id FROM clients WHERE shop=? AND person=?", shop, id);
    }
    const c = one(
      "SELECT c.person,a.name,a.phone,a.user,a.origin FROM clients c JOIN persons a ON a.id=c.person WHERE c.id=? AND c.shop=?",
      client,
      shop,
    );
    check(c);
    if (["terms", "correct", "promise", "note"].includes(op))
      return ops.change(b, uid, role, plans);
    if (op === "detail") {
      audit(c.person);
      return {
        notes: ops.notes(client),
        name: c.name,
        phone: c.phone,
        linked: !!c.user,
        canInvite: !!verified && c.origin === shop && !c.user,
        plans: plans("c.id", client, true),
        other: verified
          ? plans("c.person", c.person).filter((p) => p.shop !== shop)
          : [],
      };
    }
    if (op === "invite") {
      check(verified && c.origin === shop && !c.user);
      const code = token(6);
      run("DELETE FROM invites WHERE client=?", client);
      run(
        "INSERT INTO invites VALUES(?,?,?,'client',?)",
        digest(code),
        shop,
        client,
        Date.now() + 900000,
      );
      return { code };
    }
    if (op === "plan" || op === "checkPlan") {
      const { first, months, total, deposit = 0 } = b;
      const raw = field(b.request),
        request = "store:" + raw;
      const prior = one(
        "SELECT id,author,client,total,deposit,months,first FROM plans WHERE request IN (?,?)",
        request,
        uid + ":" + raw,
      );
      if (prior) {
        if (
          prior.author !== uid ||
          prior.client !== client ||
          prior.total !== total ||
          prior.deposit !== deposit ||
          prior.months !== months ||
          prior.first !== first
        )
          conflict();
        return op === "checkPlan"
          ? { recorded: true, id: prior.id }
          : { id: prior.id };
      }
      if (op === "checkPlan") return { recorded: false };
      check(
        Number.isInteger(months) &&
          months >= 1 &&
          months <= 120 &&
          Number.isSafeInteger(deposit) &&
          deposit >= 0 &&
          amount(total) - deposit >= months,
        "Проверьте сумму и срок до 120 месяцев",
      );
      check(
        /^20\d\d-\d\d-\d\d$/.test(first) &&
          Number.isFinite(Date.parse(first)) &&
          new Date(first).toISOString().startsWith(first),
        "Проверьте дату",
      );
      const created = run(
        "INSERT INTO plans(client,total,deposit,months,first,author,created,request) VALUES(?,?,?,?,?,?,?,?)",
        client,
        total,
        deposit,
        months,
        first,
        uid,
        day(),
        request,
      );
      notify(c.user, "Новая рассрочка на " + total + " ₽");
      return { id: created.lastInsertRowid };
    }
    if (op === "pay" || op === "checkPayment") {
      const paidOn = b.paidOn ?? null;
      check(
        paidOn === null ||
          (typeof paidOn === "string" &&
            /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(paidOn) &&
            paidOn <= day() &&
            Number.isFinite(Date.parse(paidOn)) &&
            new Date(paidOn).toISOString().startsWith(paidOn)),
        "Проверьте дату оплаты",
      );
      const value = amount(b.value),
        raw = field(b.request),
        request = "store:" + raw;
      const prior = one(
        `SELECT t.id,t.plan,t.author,t.value,t.paidOn,p.client FROM payments t JOIN plans p ON p.id=t.plan
          WHERE t.request IN (?,?)`,
        request,
        uid + ":" + raw,
      );
      if (prior) {
        if (
          prior.author !== uid ||
          prior.client !== client ||
          prior.plan !== b.plan ||
          prior.value !== value ||
          prior.paidOn !== paidOn
        )
          conflict();
        return op === "checkPayment"
          ? { recorded: true, id: prior.id }
          : { id: prior.id };
      }
      if (op === "checkPayment") return { recorded: false };
      const p = plans("c.id", client, true).find((p) => p.id === b.plan);
      if (p && b.expected !== undefined && b.expected !== p.remaining) {
        const last = p.payments[0];
        conflict(
          "Остаток изменился. Проверьте историю перед записью." +
            (last
              ? " Последняя запись " +
                last.value +
                " ₽ · " +
                last.employee +
                " · " +
                last.created.slice(0, 16).replace("T", " ")
              : ""),
        );
      }
      check(
        p && value <= p.remaining,
        "Сумма больше остатка. Обновите карточку",
      );
      const created = run(
        "INSERT INTO payments(plan,value,author,created,request,paidOn) VALUES(?,?,?,?,?,?)",
        p.id,
        value,
        uid,
        timestamp(),
        request,
        paidOn,
      );
      notify(
        c.user,
        p.store +
          " · Учтено " +
          value +
          " ₽. Остаток " +
          (p.remaining - value) +
          " ₽",
      );
      return { id: created.lastInsertRowid };
    }
    check(false);
  }
  const server = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    try {
      check(req.method === "POST" && req.url === "/api");
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        check(raw.length < 8192);
      }
      const result = await action(
        JSON.parse(raw),
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        req.socket.remoteAddress,
      );
      flush();
      res.end(JSON.stringify(result));
    } catch (e) {
      res.statusCode = e.status === 409 ? 409 : 400;
      res.end(
        JSON.stringify({
          error:
            e.constructor === Error && !e.code ? e.message : "Проверьте данные",
        }),
      );
    }
  });
  return { server, remind, db };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  const { server, remind, db } = app(process.env.DB || "rass.sqlite", true);
  if (process.argv[2] === "verify") {
    const result = db
      .prepare("UPDATE shops SET verified=1 WHERE id=?")
      .run(Number(process.argv[3]));
    check(result.changes, "Магазин не найден");
    db.close();
    process.exit(0);
  }
  server.listen(Number(process.env.PORT || 4187), "127.0.0.1");
  setInterval(() => {
    if (new Date().getUTCHours() === 7) remind();
  }, 600000);
}
