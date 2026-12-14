// Source records stay intact. A revision is a new event, never an UPDATE of the original.
export function operations(
  db,
  { all, one, run, field, check, conflict, timestamp, day },
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_events(
      id INTEGER PRIMARY KEY, shop INTEGER NOT NULL, client INTEGER,
      plan INTEGER, payment INTEGER, author INTEGER NOT NULL, created TEXT NOT NULL,
      kind TEXT NOT NULL, payload TEXT NOT NULL, request TEXT UNIQUE, params TEXT
    );
    CREATE INDEX IF NOT EXISTS events_by_shop ON store_events(shop,id);
    CREATE INDEX IF NOT EXISTS events_by_plan ON store_events(plan,kind,id);
    CREATE INDEX IF NOT EXISTS events_by_payment ON store_events(payment,kind,id);
    CREATE INDEX IF NOT EXISTS events_by_client ON store_events(client,kind,id);
    CREATE VIEW IF NOT EXISTS current_payments AS
      SELECT t.id,t.plan,t.created,t.paidOn,t.author,coalesce(json_extract(e.payload,'$.value'),t.value) AS value,
             e.payload AS correction, e.author AS editor, e.created AS edited
      FROM payments t LEFT JOIN store_events e ON e.id=(
        SELECT max(id) FROM store_events WHERE payment=t.id AND kind='correct');
    CREATE VIEW IF NOT EXISTS current_plans AS
      SELECT p.id,p.client,p.created,p.author,
             coalesce(json_extract(e.payload,'$.total'),p.total) AS total,
             coalesce(json_extract(e.payload,'$.deposit'),p.deposit) AS deposit,
             coalesce(json_extract(e.payload,'$.months'),p.months) AS months,
             coalesce(json_extract(e.payload,'$.first'),p.first) AS first,
             (SELECT coalesce(max(id),0) FROM store_events WHERE plan=p.id) AS version,
             json_extract(f.payload,'$.date') AS promised,substr(f.created,1,10) AS agreed
      FROM plans p LEFT JOIN store_events e ON e.id=(
        SELECT max(id) FROM store_events WHERE plan=p.id AND kind='terms')
      LEFT JOIN store_events f ON f.id=(
        SELECT max(id) FROM store_events WHERE plan=p.id AND kind='promise');
    CREATE TRIGGER IF NOT EXISTS log_plan AFTER INSERT ON plans BEGIN
      INSERT INTO store_events(shop,client,plan,author,created,kind,payload)
      SELECT shop,new.client,new.id,new.author,strftime('%Y-%m-%dT%H:%M:%S', 'now','+3 hours')||'+03:00','plan',
        json_object('value',new.total,'deposit',new.deposit) FROM clients WHERE id=new.client;
    END;
    CREATE TRIGGER IF NOT EXISTS log_pay AFTER INSERT ON payments BEGIN
      INSERT INTO store_events(shop,client,plan,payment,author,created,kind,payload)
      SELECT c.shop,c.id,p.id,new.id,new.author,new.created,'pay',json_object('value',new.value,'paidOn',new.paidOn)
      FROM plans p JOIN clients c ON c.id=p.client WHERE p.id=new.plan;
    END;
  `);
  function access(shop, uid, kind, member, role = null) {
    const target = one("SELECT name FROM users WHERE id=?", member);
    check(target);
    run(
      "INSERT INTO store_events(shop,author,created,kind,payload) VALUES(?,?,?,?,?)",
      shop,
      uid,
      timestamp(),
      kind,
      JSON.stringify({ name: target.name, member, role }),
    );
  }
  function list(shop, before = Number.MAX_SAFE_INTEGER, employee = null) {
    check(employee === null || Number.isSafeInteger(employee));
    check(Number.isSafeInteger(before) && before > 0);
    const rows = all(
      `SELECT e.id,e.created,e.kind,e.plan,e.payload,u.name AS employee,coalesce(a.name,json_extract(e.payload,'$.name')) AS name
      FROM store_events e JOIN users u ON u.id=e.author LEFT JOIN clients c ON c.id=e.client AND c.shop=e.shop
      LEFT JOIN persons a ON a.id=c.person WHERE e.shop=? AND e.id<? AND (? IS NULL OR e.author=?) ORDER BY e.id DESC LIMIT 31`,
      shop,
      before,
      employee,
      employee,
    );
    const items = rows
      .slice(0, 30)
      .map(({ payload, ...row }) => ({ ...row, data: JSON.parse(payload) }));
    return { items, next: rows.length > 30 ? items.at(-1).id : null };
  }
  function notes(client) {
    return all(
      `SELECT e.id,e.created,u.name AS employee,json_extract(e.payload,'$.text') AS text
      FROM store_events e JOIN users u ON u.id=e.author WHERE e.client=? AND e.kind='note'
      ORDER BY e.id DESC LIMIT 30`,
      client,
    );
  }
  function change(b, uid, role, plans) {
    const {
      shop,
      client,
      op,
      plan,
      payment,
      version,
      value,
      total,
      months,
      first,
      deposit,
      date,
    } = b;
    if (op === "terms" || op === "correct") check(role === "owner");
    const request = field(b.request);
    const params = JSON.stringify([
      uid,
      shop,
      client,
      op,
      plan,
      payment,
      version,
      value,
      total,
      months,
      first,
      deposit,
      date,
      b.text,
      b.reason,
    ]);
    const old = one(
      "SELECT id,params FROM store_events WHERE request=?",
      request,
    );
    if (old) {
      if (old.params !== params) conflict();
      return { id: old.id };
    }
    let data;
    if (op === "note") data = { text: field(b.text, 500) };
    else {
      const p = plans("c.id", client, true).find((x) => x.id === plan);
      check(p);
      if (p.version !== version)
        conflict("Запись изменилась. Обновите карточку.");
      const validDay = (x) =>
        typeof x === "string" &&
        /^20\d\d-\d\d-\d\d$/.test(x) &&
        Number.isFinite(Date.parse(x)) &&
        new Date(x).toISOString().startsWith(x);
      if (op === "promise") {
        check(p.late > 0, "Нет просроченного взноса");
        check(
          date === null ? p.promise : validDay(date) && date >= day(),
          "Укажите сегодняшнюю или будущую дату",
        );
        data = { date, previous: p.promise };
      } else if (op === "correct") {
        const item = p.payments.find((x) => !x.initial && x.id === payment);
        check(item);
        check(
          Number.isSafeInteger(value) &&
            value >= 0 &&
            value !== item.value &&
            value <= p.remaining + item.value,
          "Укажите другую сумму в пределах остатка",
        );
        data = { previous: item.value, value, reason: field(b.reason, 250) };
      } else {
        const paid = p.total - p.deposit - p.remaining;
        check(
          Number.isSafeInteger(total) &&
            total <= 1e9 &&
            Number.isSafeInteger(deposit) &&
            deposit >= 0 &&
            Number.isInteger(months) &&
            months >= 1 &&
            months <= 120 &&
            total - deposit >= Math.max(months, paid) &&
            validDay(first),
          "Проверьте условия и уже внесённую сумму",
        );
        const previous = {
          total: p.total,
          deposit: p.deposit,
          months: p.months,
          first: p.first,
        };
        check(
          total !== p.total ||
            months !== p.months ||
            deposit !== p.deposit ||
            first !== p.first,
          "Условия не изменились",
        );
        data = {
          previous,
          total,
          deposit,
          months,
          first,
          reason: field(b.reason, 250),
        };
      }
    }
    return {
      id: run(
        "INSERT INTO store_events(shop,client,plan,payment,author,created,kind,payload,request,params) VALUES(?,?,?,?,?,?,?,?,?,?)",
        shop,
        client,
        op === "note" ? null : plan,
        op === "correct" ? payment : null,
        uid,
        timestamp(),
        op,
        JSON.stringify(data),
        request,
        params,
      ).lastInsertRowid,
    };
  }
  return { list, notes, change, access };
}
