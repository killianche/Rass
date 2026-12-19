import { notificationStore, expoPush } from "./notifications.mjs";
import { premium } from "../mobile/src/timeline.mjs";
import { ownerAccess } from "./owner.mjs";
import {
  normalizeLogin,
  validLogin,
  validPassword,
  busyLogin,
} from "../mobile/src/team.mjs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomInt,
  randomBytes,
  createHash,
  createHmac,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { execute } from "./validate.mjs";
import {
  validPhone,
  addShop,
  editShop,
  businessDate,
  SHOP_ZONE,
} from "../mobile/src/shops.mjs";
import { allowed, project, staffCorrection } from "./access.mjs";
import { summary, phoneKey, setBusinessDay } from "../mobile/src/store.mjs";

const digest = (x) => createHash("sha256").update(x).digest("hex");
const secret = () => randomBytes(32).toString("hex");
const derive = promisify(scrypt);
const kdf = (password, salt) =>
  derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 });

const invalid = "Проверьте номер и пароль или код восстановления.";
const expired = "Сессия истекла. Войдите заново.";
function requireThat(
  ok,
  status = 422,
  message = "Проверьте введённые данные.",
) {
  if (!ok) throw Object.assign(Error(message), { status });
}
async function body(req) {
  requireThat(
    req.headers["content-type"]?.split(";")[0] === "application/json",
    415,
  );
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    requireThat(size <= 7300000, 413, "Файл слишком большой.");
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    requireThat(false, 400);
  }
  requireThat(data && typeof data === "object" && !Array.isArray(data));
  return data;
}
async function sendSMS(phone, code) {
  const response = await fetch("https://sms.ru/sms/send", {
    method: "POST",
    redirect: "error",
    body: new URLSearchParams({
      api_id: process.env.RASS_SMS_API_ID,
      to: phone,
      msg: "Rass. Код входа " + code + ". Никому его не сообщайте.",
      json: "1",
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  if (
    !response.ok ||
    data.status !== "OK" ||
    data.sms?.[phone]?.status !== "OK"
  )
    throw Error("SMS");
}
export function makeServer({
  path,
  today = businessDate,
  sendCode,
  push,
  now,
}) {
  const codes = new Map();
  async function challenge(phone, account, input) {
    const now = Date.now(),
      entry = codes.get(phone);
    if (input) {
      requireThat(
        entry &&
          entry.salt === account.salt &&
          entry.until > now &&
          entry.tries < 5,
        401,
        "Код недействителен. Запросите новый.",
      );
      entry.tries++;
      requireThat(
        typeof input === "string" && digest(input) === entry.hash,
        401,
        "Неверный код.",
      );
      codes.delete(phone);
      return;
    }
    requireThat(
      !entry || now - entry.sent >= 60000,
      429,
      "Запросите код через минуту.",
    );
    for (const [k, c] of codes) if (c.until < now) codes.delete(k);
    const code = String(randomInt(1000000)).padStart(6, "0");
    codes.set(phone, {
      sent: now,
      until: now + 300000,
      tries: 0,
      salt: account.salt,
      hash: digest(code),
    });
    try {
      await sendCode(phone, code);
    } catch {
      requireThat(false, 503, "Не удалось отправить код. Попробуйте позже.");
    }
    return { smsRequired: true };
  }
  const sql = new DatabaseSync(path);
  sql.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS shops(id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier BLOB NOT NULL, recovery TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,shop INTEGER NOT NULL REFERENCES shops(id), expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS staff_logins(shop INTEGER NOT NULL REFERENCES shops(id),member INTEGER NOT NULL,login TEXT COLLATE NOCASE UNIQUE NOT NULL,salt TEXT NOT NULL,verifier BLOB NOT NULL,PRIMARY KEY(shop,member));
 CREATE TABLE IF NOT EXISTS staff_sessions(hash TEXT PRIMARY KEY REFERENCES sessions(hash) ON DELETE CASCADE,member INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS live_staff(hash TEXT PRIMARY KEY REFERENCES sessions(hash) ON DELETE CASCADE,blocked INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS requests(shop INTEGER NOT NULL REFERENCES shops(id), id TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(shop,id));
 CREATE TABLE IF NOT EXISTS request_actors(shop INTEGER NOT NULL,id TEXT NOT NULL,actor INTEGER NOT NULL,kind TEXT NOT NULL,PRIMARY KEY(shop,id),FOREIGN KEY(shop,id) REFERENCES requests(shop,id));
 CREATE TABLE IF NOT EXISTS payment_intents(shop INTEGER NOT NULL REFERENCES shops(id),intent TEXT NOT NULL,actor INTEGER NOT NULL,fingerprint TEXT NOT NULL,PRIMARY KEY(shop,intent));
 CREATE TABLE IF NOT EXISTS payment_attempts(shop INTEGER NOT NULL REFERENCES shops(id),id TEXT NOT NULL,actor INTEGER NOT NULL,applied INTEGER NOT NULL,PRIMARY KEY(shop,id));
 CREATE TABLE IF NOT EXISTS training_network(shop INTEGER NOT NULL REFERENCES shops(id),client INTEGER NOT NULL,tag TEXT NOT NULL,PRIMARY KEY(shop,client));
 CREATE INDEX IF NOT EXISTS training_tags ON training_network(tag);
 CREATE TABLE IF NOT EXISTS network_key(id INTEGER PRIMARY KEY,secret BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS passport_keys(shop INTEGER PRIMARY KEY REFERENCES shops(id),secret BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS passport_index(shop INTEGER NOT NULL REFERENCES shops(id),client INTEGER NOT NULL,tag TEXT NOT NULL,PRIMARY KEY(shop,client),UNIQUE(shop,tag));
 CREATE TABLE IF NOT EXISTS images(shop INTEGER NOT NULL REFERENCES shops(id), id TEXT NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY(shop,id));`);
  const get = (q, ...args) => sql.prepare(q).get(...args);
  const run = (q, ...args) => sql.prepare(q).run(...args);
  function transaction(f) {
    sql.exec("BEGIN IMMEDIATE");
    try {
      const result = f();
      sql.exec("COMMIT");
      return result;
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  }
  // Retire sessions from the invitation build. Existing profiles retain their history.
  run(
    "DELETE FROM sessions WHERE hash IN (SELECT s.hash FROM staff_sessions s LEFT JOIN staff_logins l ON l.shop=sessions.shop AND l.member=s.member WHERE l.login IS NULL)",
  );
  function snapshot(id) {
    const row = get("SELECT state,version FROM shops WHERE id=?", id);
    const db = JSON.parse(row.state);
    // Apply Moscow time to legacy stores without rewriting recorded dates.
    db.shop.timeZone = SHOP_ZONE;
    return {
      shopId: id,
      db,
      version: row.version,
      day: today(db.shop?.timeZone),
    };
  }
  const notifications = notificationStore(
    sql,
    snapshot,
    transaction,
    push,
    now,
  );
  function session(hash) {
    const row = get(
      "SELECT shop,blocked FROM sessions LEFT JOIN live_staff USING(hash) WHERE hash=? AND expires>?",
      hash,
      Date.now(),
    );
    requireThat(row, 401, expired);
    requireThat(!row.blocked, 401, "Доступ закрыт.");
    return row.shop;
  }
  const memberFor = (hash) =>
    get("SELECT member FROM staff_sessions WHERE hash=?", hash)?.member;
  function resolve(state, id) {
    if (id === undefined) return;
    const member = state.db.staff?.find((m) => m.id === id && !m.closed);
    requireThat(member, 401, expired);
    return member;
  }
  function updateAccess(shop, next, data, credentials) {
    const member = data.id ?? next.staff.at(-1).id;
    const { login } = next.staff.find((m) => m.id === member);
    // Older clients cannot replace their UI on a live permissions change.
    if (data.closed)
      run(
        "UPDATE live_staff SET blocked=1 WHERE hash IN (SELECT hash FROM sessions JOIN staff_sessions USING(hash) WHERE shop=? AND member=?)",
        shop,
        member,
      );
    run(
      "DELETE FROM sessions WHERE shop=? AND hash IN (SELECT hash FROM staff_sessions WHERE member=?) AND (? OR hash NOT IN (SELECT hash FROM live_staff))",
      shop,
      member,
      credentials ? 1 : 0,
    );
    if (!credentials) return;
    const existing = get(
      "SELECT shop,member FROM staff_logins WHERE login=?",
      login,
    );
    requireThat(
      !existing || (existing.shop === shop && existing.member === member),
      422,
      busyLogin,
    );
    run(
      "INSERT INTO staff_logins(shop,member,login,salt,verifier) VALUES(?,?,?,?,?) ON CONFLICT(shop,member) DO UPDATE SET salt=excluded.salt,verifier=excluded.verifier",
      shop,
      member,
      login,
      credentials.salt,
      credentials.verifier,
    );
  }
  function issue(id, recovery, member) {
    const token = secret();
    run("DELETE FROM sessions WHERE expires<=?", Date.now());
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      digest(token),
      id,
      Date.now() + 30 * 86400000,
    );
    if (member)
      run("INSERT INTO staff_sessions VALUES(?,?)", digest(token), member.id);
    notifications.security(
      id,
      "Новый вход",
      member ? "Сотрудник · " + member.name : "Аккаунт владельца",
      member?.id,
    );
    return { ...project(snapshot(id), member), token, recovery };
  }
  const owner = ownerAccess({
    sendCode,
    verified: (phone) =>
      transaction(() => {
        const shop = get("SELECT id FROM shops WHERE phone=?", phone);
        return shop ? issue(shop.id) : null;
      }),
    create: (phone, name) =>
      transaction(() => {
        requireThat(
          !get("SELECT id FROM shops WHERE phone=?", phone),
          409,
          "Магазин уже создан. Войдите заново.",
        );
        const db = addShop(
          { shops: [] },
          { login: phone, name, owner: "Владелец" },
        ).shops[0];
        // SMS-only accounts have no usable password or recovery code.
        db.shop.smsOnly = true;
        const id = run(
          "INSERT INTO shops(phone,salt,verifier,recovery,state) VALUES(?,?,?,?,?)",
          phone,
          secret(),
          randomBytes(64),
          secret(),
          JSON.stringify(db),
        ).lastInsertRowid;
        return issue(id);
      }),
  });
  const attempts = new Map();
  let hashing = 0;
  async function access(route, data, hash, ip) {
    const now = Date.now();
    for (const [key, bucket] of attempts)
      if (bucket.until < now) attempts.delete(key);
    const bucket = attempts.get(ip) ?? { until: now + 60000, count: 0 };
    attempts.set(ip, bucket);
    requireThat(
      ++bucket.count <= 30 && hashing < 4,
      429,
      "Слишком много попыток. Повторите через минуту.",
    );
    if (["owner-code", "owner-verify", "owner-create"].includes(route))
      return owner(route, data, ip);
    if (sendCode && (route === "register" || route === "phone"))
      requireThat(
        false,
        422,
        "Подтвердите номер по СМС в новой версии приложения.",
      );
    const password = data.password;
    requireThat(
      typeof password === "string" &&
        password.length >= 12 &&
        password.length <= 128,
      422,
      "Введите пароль длиной от 12 до 128 символов.",
    );
    if (route === "employee" || route === "employee-check") {
      const login = normalizeLogin(data.login);
      const wrong = "Проверьте логин и пароль или обратитесь к администратору.";
      requireThat(validLogin(login), 422, "Введите логин сотрудника.");
      const lookup = () =>
        get("SELECT * FROM staff_logins WHERE login=?", login);
      const initial = lookup();
      hashing++;
      let verifier;
      try {
        verifier = await kdf(password, initial?.salt ?? secret());
      } finally {
        hashing--;
      }
      return transaction(() => {
        const row = lookup();
        requireThat(
          row &&
            initial &&
            row.salt === initial.salt &&
            timingSafeEqual(row.verifier, verifier),
          401,
          wrong,
        );
        const state = snapshot(row.shop);
        const member = state.db.staff.find((m) => m.id === row.member);
        requireThat(
          member && !member.closed && member.login === login,
          401,
          wrong,
        );
        if (route === "employee-check") {
          requireThat(
            session(hash) === row.shop && !memberFor(hash),
            401,
            wrong,
          );
          return { member, shop: { name: state.db.shop.name } };
        }
        const result = issue(row.shop, undefined, member);
        if (data.liveRights === true)
          run("INSERT INTO live_staff(hash) VALUES(?)", digest(result.token));
        return result;
      });
    }
    requireThat(typeof data.phone === "string" && validPhone(data.phone));
    const phone = phoneKey(data.phone);
    const account =
      route === "phone"
        ? get("SELECT * FROM shops WHERE id=?", session(hash))
        : get("SELECT * FROM shops WHERE phone=?", phone);
    const fresh = route === "register" || route === "recover";
    const salt = fresh ? secret() : (account?.salt ?? secret());
    let verifier;
    hashing++;
    try {
      verifier = await kdf(password, salt);
    } finally {
      hashing--;
    }
    if (route === "login" && sendCode) {
      requireThat(
        account && timingSafeEqual(verifier, account.verifier),
        401,
        invalid,
      );
      const reply = await challenge(phone, account, data.smsCode);
      if (reply) return reply;
    }
    return transaction(() => {
      if (route === "register") {
        requireThat(
          !get("SELECT id FROM shops WHERE phone=?", phone),
          409,
          "Номер уже используется.",
        );
        requireThat(
          [data.name, data.owner].every(
            (x) => typeof x === "string" && x.trim() && x.length <= 150,
          ),
        );
        const db = addShop(
          { shops: [] },
          {
            login: phone,
            name: data.name,
            owner: data.owner,
          },
        ).shops[0];
        const recovery = secret();
        const id = run(
          "INSERT INTO shops(phone,salt,verifier,recovery,state) VALUES(?,?,?,?,?)",
          phone,
          salt,
          verifier,
          digest(recovery),
          JSON.stringify(db),
        ).lastInsertRowid;
        return issue(id, recovery);
      }
      requireThat(
        account &&
          get(
            "SELECT id FROM shops WHERE id=? AND phone=? AND salt=?",
            account.id,
            account.phone,
            account.salt,
          ),
        401,
        invalid,
      );
      if (route === "recover") {
        requireThat(
          typeof data.recovery === "string" &&
            timingSafeEqual(
              Buffer.from(digest(data.recovery)),
              Buffer.from(account.recovery),
            ),
          401,
          invalid,
        );
        const recovery = secret();
        run(
          "UPDATE shops SET salt=?,verifier=?,recovery=? WHERE id=?",
          salt,
          verifier,
          digest(recovery),
          account.id,
        );
        run("DELETE FROM sessions WHERE shop=?", account.id);
        return issue(account.id, recovery);
      }
      requireThat(timingSafeEqual(verifier, account.verifier), 401, invalid);
      if (route === "login") return issue(account.id);
      const id = session(hash);
      requireThat(
        !get("SELECT id FROM shops WHERE phone=?", phone),
        409,
        "Номер уже используется.",
      );
      const updated = editShop(snapshot(id).db, { login: phone });
      run(
        "UPDATE shops SET phone=?,state=?,version=version+1 WHERE id=?",
        phone,
        JSON.stringify(updated),
        id,
      );
      run("DELETE FROM sessions WHERE shop=? AND hash<>?", id, hash);
      return snapshot(id);
    });
  }
  function passportTag(shop, number) {
    requireThat(
      typeof number === "string" && /^\d{10}$/.test(number),
      422,
      "Проверьте серию и номер паспорта.",
    );
    let row = get("SELECT secret FROM passport_keys WHERE shop=?", shop);
    if (!row) {
      row = { secret: randomBytes(32) };
      run("INSERT INTO passport_keys VALUES(?,?)", shop, row.secret);
    }
    return createHmac("sha256", row.secret).update(number).digest("hex");
  }
  run("INSERT OR IGNORE INTO network_key VALUES(1,?)", randomBytes(32));
  const networkKey = get("SELECT secret FROM network_key WHERE id=1").secret;
  // The pilot network accepts only explicitly shared fictional series 0000.
  const trainingTag = (number) =>
    typeof number === "string" && /^0000[0-9]{6}$/.test(number)
      ? createHmac("sha256", networkKey).update(number).digest("hex")
      : null;
  const passportAttempts = new Map(),
    proofs = new Map();
  function verify(hash, client, version) {
    const until = Date.now() + 15 * 60 * 1000;
    for (const [k, p] of proofs) if (p.until <= Date.now()) proofs.delete(k);
    proofs.set(hash, { client, version, until });
  }
  function aggregate(state, client, tag) {
    const deals = client
      ? state.db.deals.filter((d) => d.clientId === client.id)
      : [];
    let shared = false;
    for (const row of sql
      .prepare(
        "SELECT shop,client FROM training_network WHERE tag=? AND shop<>?",
      )
      .all(tag, state.shopId)) {
      const { db } = snapshot(row.shop);
      if (
        !db.clients.some(
          (c) => c.id === row.client && !c.archivedAt && c.shareDemo,
        )
      )
        continue;
      shared = true;
      deals.push(...db.deals.filter((d) => d.clientId === row.client));
    }
    setBusinessDay(state.day);
    return shared || client ? { history: premium(deals), all: true } : {};
  }
  async function command(shop, c, memberId, hash) {
    requireThat(
      typeof c.id === "string" &&
        /^[a-f0-9-]{36}$/.test(c.id) &&
        Number.isSafeInteger(c.version),
    );
    if (c.type === "bulk")
      requireThat(c.data?.shopId === shop, 403, "Проверьте магазин.");
    let credentials;
    // Never store a fast password digest in the replay table.
    let replay = c;
    let passport, network;
    if (c.type === "client" && c.data?.shareDemo !== undefined)
      requireThat(!memberId, 403, "Только для владельца.");
    if (c.type === "client" && c.data && Object.hasOwn(c.data, "passport")) {
      passport = passportTag(shop, c.data.passport);
      network = trainingTag(c.data.passport);
      delete c.data.passport;
      replay = { ...c, data: { ...c.data, passport } };
    }
    if (c.type === "staff") {
      requireThat(!memberId, 403, "Только для администратора.");
      if (c.data?.password !== undefined) {
        requireThat(
          validPassword(c.data.password),
          422,
          "Введите пароль от 12 до 128 символов.",
        );
        requireThat(hashing < 4, 429, "Повторите через минуту.");
        const salt = digest("staff:" + shop + ":" + c.id);
        hashing++;
        try {
          credentials = { salt, verifier: await kdf(c.data.password, salt) };
        } finally {
          hashing--;
        }
        requireThat(session(hash) === shop && !memberFor(hash), 401, expired);
        replay = {
          ...c,
          data: { ...c.data, password: credentials.verifier.toString("hex") },
        };
      }
    }
    const fingerprint = digest(
      JSON.stringify(memberId ? [memberId, replay] : replay),
    );
    return transaction(() => {
      const old = get(
        "SELECT hash FROM requests WHERE shop=? AND id=?",
        shop,
        c.id,
      );
      const state = snapshot(shop);
      const member = resolve(state, memberId);
      if (member)
        requireThat(allowed(state.db, member, c), 403, "Недостаточно прав.");
      if (c.type === "payment")
        requireThat(
          !get(
            "SELECT 1 FROM payment_attempts WHERE shop=? AND id=? AND applied=0",
            shop,
            c.id,
          ),
          409,
          "Попытка уже закрыта. Проверьте запись.",
        );
      if (old) {
        requireThat(
          old.hash === fingerprint,
          409,
          "Запрос с этим номером уже выполнен с другими параметрами.",
        );
        return project(state, member);
      }
      const payment = c.type === "payment",
        intent = payment && c.data?.event?.key,
        actor = memberId ?? 0;
      function remember() {
        run("INSERT INTO requests VALUES(?,?,?)", shop, c.id, fingerprint);
        run(
          "INSERT INTO request_actors VALUES(?,?,?,?)",
          shop,
          c.id,
          actor,
          c.type,
        );
        if (payment)
          run(
            "INSERT INTO payment_attempts VALUES(?,?,?,1)",
            shop,
            c.id,
            actor,
          );
      }
      if (payment) {
        requireThat(
          typeof intent === "string" &&
            intent.length > 0 &&
            intent.length <= 2000,
          422,
          "Проверьте номер операции.",
        );
        const prior = get(
          "SELECT actor,fingerprint FROM payment_intents WHERE shop=? AND intent=?",
          shop,
          intent,
        );
        // Compare the business operation before the version. A new transport
        // request may carry an already accepted receipt after a timeout.
        const body = digest(JSON.stringify(c.data));
        if (prior) {
          requireThat(
            prior.actor === actor && prior.fingerprint === body,
            409,
            "Запись уже изменена.",
          );
          remember();
          return project(state, member);
        }
        run(
          "INSERT INTO payment_intents VALUES(?,?,?,?)",
          shop,
          intent,
          actor,
          body,
        );
      }
      requireThat(
        state.version === c.version && c.day === state.day,
        409,
        "Данные магазина изменились. Обновите их и проверьте условия.",
      );
      setBusinessDay(state.day);
      const correction = member && payment && c.data.event.replaces;
      const original = correction
        ? staffCorrection(state.db, member, c.data)
        : null;
      if (correction)
        requireThat(
          original,
          403,
          "Доступно только исправление своего платежа за первые 24 часа. Обратитесь к владельцу.",
        );
      if (c.type === "deal" && c.data?.key) {
        const prior = state.db.deals.find((d) => d.key === c.data.key);
        requireThat(
          !prior || prior.actorId === member?.id,
          409,
          "Запись уже изменена.",
        );
      }
      if (c.type === "deal" && state.db.shop.passportRequired) {
        const p = proofs.get(hash);
        requireThat(
          p &&
            p.client === c.data?.clientId &&
            p.version === state.version &&
            p.until > Date.now(),
          422,
          "Сверьте паспорт покупателя перед оформлением.",
        );
      }
      let next;
      try {
        next = execute({ ...state.db, actingAs: member?.name }, c, {
          verifiedPassport: !!passport,
          exists: (id) =>
            (!member ||
              project(state, member).db.items.some(
                (i) => i.photo === "media:" + id,
              )) &&
            get("SELECT id FROM images WHERE shop=? AND id=?", shop, id),
          put: (id, mime, bytes) =>
            run(
              "INSERT OR IGNORE INTO images VALUES(?,?,?,?)",
              shop,
              id,
              mime,
              bytes,
            ),
        });
      } catch (e) {
        requireThat(
          false,
          422,
          e.constructor === Error && !e.code
            ? e.message
            : "Проверьте параметры операции.",
        );
      }
      if (passport) {
        const id = c.data.id ?? next.clients[0].id;
        requireThat(
          !get(
            "SELECT client FROM passport_index WHERE shop=? AND tag=? AND client<>?",
            shop,
            passport,
            id,
          ),
          422,
          "Этот паспорт уже есть в магазине. Проверьте клиентов и архив.",
        );
        run(
          "INSERT INTO passport_index VALUES(?,?,?) ON CONFLICT(shop,client) DO UPDATE SET tag=excluded.tag",
          shop,
          id,
          passport,
        );
      }
      if (c.type === "client") {
        const id = c.data.id ?? next.clients[0].id;
        if (!c.data.shareDemo)
          run(
            "DELETE FROM training_network WHERE shop=? AND client=?",
            shop,
            id,
          );
        else if (passport) {
          requireThat(
            network,
            422,
            "Для учебной сети нужна вымышленная серия 0000.",
          );
          run(
            "INSERT INTO training_network VALUES(?,?,?) ON CONFLICT(shop,client) DO UPDATE SET tag=excluded.tag",
            shop,
            id,
            network,
          );
        } else
          requireThat(
            get(
              "SELECT tag FROM training_network WHERE shop=? AND client=?",
              shop,
              id,
            ),
            422,
            "Повторно введите учебный паспорт.",
          );
      }
      delete next.actingAs;
      if (member && payment) {
        const receipt = next.deals
          .find((d) => d.id === c.data.id)
          ?.events.find((e) => e.key === intent);
        requireThat(
          receipt &&
            receipt !==
              state.db.deals
                .find((d) => d.id === c.data.id)
                ?.events.find((e) => e.key === intent),
          409,
          "Проверьте исходную запись.",
        );
        receipt.actorId = member.id;
        if (original) {
          if (original.memo) receipt.memo = original.memo;
          if (original.photo) receipt.photo = original.photo;
        }
      }
      if (
        member &&
        c.type === "deal" &&
        next.deals.length > state.db.deals.length
      )
        next.deals[0].actorId = member.id;
      if (c.type === "staff") updateAccess(shop, next, c.data, credentials);
      run(
        "UPDATE shops SET state=?,version=version+1 WHERE id=?",
        JSON.stringify(next),
        shop,
      );
      if (c.type === "staff") {
        const member =
          next.staff.find((m) => m.id === c.data.id) ?? next.staff.at(-1);
        const before = state.db.staff?.find((m) => m.id === member.id);
        if (
          !member.closed &&
          member.rights.some((k) => !before?.rights.includes(k))
        )
          notifications.security(
            shop,
            "Расширен доступ",
            member.name,
            member.id,
          );
      }
      notifications.changed(shop);
      remember();
      if (passport)
        verify(hash, c.data.id ?? next.clients[0].id, state.version + 1);
      return project(snapshot(shop), member);
    });
  }
  const server = createServer(
    { requestTimeout: 30000, headersTimeout: 12000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      function send(value, status = 200) {
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
        });
        res.end(JSON.stringify(value));
      }
      try {
        requireThat(req.url.startsWith("/v1/"), 404);
        const route = req.url.slice(4),
          post = req.method === "POST";
        requireThat(post || req.method === "GET", 405);
        if (!post && route === "health")
          return send({
            ok: get("SELECT 1 AS healthy").healthy === 1,
            ownerSms: !!sendCode,
          });
        const hash = digest(
          /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization)?.[1] ?? "",
        );
        const auth =
          post &&
          [
            "owner-code",
            "owner-verify",
            "owner-create",
            "employee-check",
            "employee",
            "login",
            "recover",
            "register",
            "phone",
          ].includes(route);
        if (!auth || route === "phone" || route === "employee-check")
          session(hash);
        const data = post ? await body(req) : null;
        if (route === "phone" || route === "employee-check")
          requireThat(!memberFor(hash), 403, "Только для администратора.");
        if (auth)
          return send(
            await access(
              route,
              data,
              hash,
              req.headers["x-real-ip"] || req.socket.remoteAddress,
            ),
          );
        const shop = session(hash);
        if (!post && route === "session") {
          const id = memberFor(hash);
          return send({
            ok: true,
            rights: id ? resolve(snapshot(shop), id).rights : undefined,
          });
        }
        const memberId = memberFor(hash);
        function visible() {
          const state = snapshot(shop);
          return project(state, resolve(state, memberId));
        }
        if (post && route === "notifications")
          return send(
            transaction(() => {
              const state = snapshot(shop);
              return notifications.request(
                state,
                resolve(state, memberId),
                hash,
                data,
              );
            }),
          );
        if (!post && route === "state") return send(visible());
        if (post && route === "premium") {
          requireThat(!memberId, 403, "Только для владельца.");
          const state = snapshot(shop),
            client = state.db.clients.find(
              (c) => c.id === data.clientId && !c.archivedAt && c.shareDemo,
            );
          requireThat(client, 404, "Проверьте карточку клиента.");
          const row = get(
            "SELECT tag FROM training_network WHERE shop=? AND client=?",
            shop,
            client.id,
          );
          requireThat(row, 404, "Нет данных учебной сети.");
          return send(aggregate(state, client, row.tag));
        }
        if (post && route === "passport") {
          proofs.delete(hash);
          const state = snapshot(shop),
            member = resolve(state, memberId);
          requireThat(
            !member ||
              member.rights.includes("sales") ||
              member.rights.includes("clients"),
            403,
            "Недостаточно прав.",
          );
          const actor = shop + "/" + (memberId ?? 0);
          const attempts = (passportAttempts.get(actor) || []).filter(
            (t) => t > Date.now() - 60000,
          );
          requireThat(
            attempts.length < 20,
            429,
            "Слишком много попыток. Повторите через минуту.",
          );
          passportAttempts.set(actor, [...attempts, Date.now()]);
          const found = get(
            "SELECT client FROM passport_index WHERE shop=? AND tag=?",
            shop,
            passportTag(shop, data.passport),
          );
          const client = state.db.clients.find(
            (c) => c.id === found?.client && !c.archivedAt,
          );
          if (client) verify(hash, client.id, state.version);
          const tag = !member && trainingTag(data.passport);
          if (tag)
            return send({
              id: client?.id ?? null,
              ...aggregate(state, client, tag),
            });
          if (!client) return send({ id: null });
          setBusinessDay(state.day);
          return send({
            id: client.id,
            ...(member?.rights.includes("sales")
              ? {
                  history: premium(
                    state.db.deals.filter((d) => d.clientId === client.id),
                  ),
                }
              : {}),
          });
        }
        if (!post && /^lookup\/\d{1,12}$/.test(route)) {
          const state = snapshot(shop);
          const member = resolve(state, memberId);
          requireThat(
            !member || member.rights.includes("payments"),
            403,
            "Нет доступа.",
          );
          const deal = state.db.deals.find(
            (d) => d.id === Number(route.slice(7)),
          );
          requireThat(deal, 404, "Рассрочка не найдена.");
          setBusinessDay(state.day);
          const { id, name, client } = deal;
          return send({ id, name, client, rest: summary(deal).rest });
        }
        if (post && route === "logout") {
          run("DELETE FROM sessions WHERE hash=?", hash);
          return send({ ok: true });
        }
        if (post && route === "commands")
          return send(await command(shop, data, memberId, hash));
        // Fence a missing payment in the same transaction as the status read.
        // A delayed original packet cannot land after the operator returns to editing.
        if (post && /^status\/[a-f0-9-]{36}$/.test(route)) {
          requireThat(data?.type === "payment");
          return send(
            transaction(() => {
              const id = route.slice(7),
                actor = memberId ?? 0;
              const viewer = visible();
              if (
                viewer.db.member &&
                !viewer.db.member.rights.includes("payments")
              )
                return { ...viewer, applied: false, checked: id };
              const found = get(
                "SELECT actor,applied FROM payment_attempts WHERE shop=? AND id=?",
                shop,
                id,
              );
              if (found)
                requireThat(found.actor === actor, 403, "Запись недоступна.");
              else {
                requireThat(
                  !get(
                    "SELECT 1 FROM requests WHERE shop=? AND id=?",
                    shop,
                    id,
                  ),
                  409,
                  "Проверьте журнал операций.",
                );
                run(
                  "INSERT INTO payment_attempts VALUES(?,?,?,0)",
                  shop,
                  id,
                  actor,
                );
              }
              return { ...viewer, applied: !!found?.applied, checked: id };
            }),
          );
        }
        if (!post && /^status\/[a-f0-9-]{36}$/.test(route)) {
          const id = route.slice(7),
            view = visible();
          const saved =
            get(
              "SELECT actor,kind FROM request_actors WHERE shop=? AND id=?",
              shop,
              id,
            ) ??
            get(
              "SELECT actor,'payment' AS kind FROM payment_attempts WHERE shop=? AND id=? AND applied=1",
              shop,
              id,
            );
          if (saved) {
            requireThat(
              saved.actor === (memberId ?? 0),
              403,
              "Запись недоступна.",
            );
            if (view.db.member) {
              const right = {
                client: "clients",
                familyReview: "clients",
                item: "catalog",
                deal: "sales",
                payment: "payments",
              }[saved.kind];
              requireThat(
                right && view.db.member.rights.includes(right),
                403,
                "Недостаточно прав.",
              );
            }
          }
          const applied =
            !!saved ||
            (!memberId &&
              !!get("SELECT id FROM requests WHERE shop=? AND id=?", shop, id));
          return send({ ...view, applied });
        }
        if (!post && /^images\/[a-f0-9]{64}$/.test(route)) {
          if (memberId) {
            const view = visible().db;
            requireThat(
              [...view.items, ...(view.sales ?? [])].some(
                (i) => i.photo === "media:" + route.slice(7),
              ),
              403,
              "Нет доступа.",
            );
          }
          const image = get(
            "SELECT mime,bytes FROM images WHERE shop=? AND id=?",
            shop,
            route.slice(7),
          );
          requireThat(image, 404);
          res.writeHead(200, { "Content-Type": image.mime });
          return res.end(image.bytes);
        }
        requireThat(false, 404, "Страница не найдена.");
      } catch (e) {
        send(
          { error: e.status ? e.message : "Не удалось обработать запрос." },
          e.status || 500,
        );
      }
    },
  );
  const timer =
    push &&
    setInterval(
      () =>
        notifications
          .tick()
          .catch(() => console.error("Notification delivery deferred")),
      30000,
    ).unref();
  server.on("close", () => {
    clearInterval(timer);
    notifications.stop();
    sql.close();
  });
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.umask(0o077);
  const server = makeServer({
    push: process.env.RASS_PUSH_ENABLED === "1" ? expoPush : undefined,
    sendCode: process.env.RASS_SMS_API_ID ? sendSMS : undefined,
    path: process.env.RASS_DATABASE || "rass.sqlite",
  });
  server.listen(Number(process.env.PORT || 47821), "127.0.0.1");
  process.on("SIGTERM", () => server.close());
}
