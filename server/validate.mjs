import { createHash } from "node:crypto";
import { applyCommand } from "../mobile/src/commands.mjs";
function check(ok) {
  if (!ok) throw Error("Проверьте параметры операции.");
}
function fields(obj, names) {
  check(obj && typeof obj === "object" && !Array.isArray(obj));
  const list = names.split(" ");
  for (const [k, v] of Object.entries(obj)) {
    check(list.includes(k));
    if (
      k === "enabled" ||
      k === "photo" ||
      k === "rows" ||
      k === "lines" ||
      k === "market" ||
      k === "variants" ||
      k === "plan" ||
      k === "input" ||
      k === "event"
    )
      continue;
    if (
      [
        "months",
        "deposit",
        "pct",
        "qty",
        "unitRate",
        "revision",
        "price",
        "expectedPrice",
        "fixed",
        "variant",
        "item",
        "clientId",
        "index",
        "target",
        "amount",
        "retained",
        "value",
      ].includes(k)
    )
      check(typeof v === "number" && Number.isFinite(v));
    else if (
      [
        "service",
        "manual",
        "main",
        "confirmed",
        "passportRequired",
        "shareDemo",
      ].includes(k)
    )
      check(typeof v === "boolean");
    else if (k === "id")
      check(
        (Number.isSafeInteger(v) && v > 0) ||
          (typeof v === "string" && v.length > 0 && v.length < 100),
      );
    else check(typeof v === "string" && v.length <= 2000);
  }
}
function image(x, media) {
  if (x.photo == null) return;
  check(typeof x.photo === "string");
  if (/^media:[a-f0-9]{64}$/.test(x.photo)) {
    check(media.exists(x.photo.slice(6)));
    return;
  }
  const matched = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(
    x.photo,
  );
  check(matched);
  const bytes = Buffer.from(matched[2], "base64");
  check(bytes.length <= 5 * 1024 * 1024 && bytes.length > 8);
  check(
    matched[1] === "jpeg"
      ? bytes.subarray(0, 3).toString("hex") === "ffd8ff"
      : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
  );
  const id = createHash("sha256").update(bytes).digest("hex");
  media.put(id, "image/" + matched[1], bytes);
  x.photo = "media:" + id;
}
export function execute(db, cmd, media) {
  const x = cmd.data;
  switch (cmd.type) {
    case "archive":
    case "restore":
      fields(x, "kind id");
      break;
    case "staff":
      check(x && typeof x === "object" && !Array.isArray(x));
      break;
    case "client":
      fields(
        x,
        "id name phone other note address documentType documentDigits guarantor guarantorPhone relation shareDemo",
      );
      check(!x.id || Number.isInteger(x.id));
      if (media?.verifiedPassport) x.hasPassport = true;
      break;
    case "bulk":
      check(
        x &&
          typeof x.operation === "string" &&
          Array.isArray(x.rows) &&
          x.rows.every(
            (r) =>
              r &&
              typeof r === "object" &&
              Number.isSafeInteger(r.id) &&
              Number.isSafeInteger(r.version) &&
              Number.isSafeInteger(r.revision) &&
              Object.keys(r).every((k) =>
                [
                  "id",
                  "version",
                  "revision",
                  ...(x.operation === "prices" ? ["prices"] : []),
                ].includes(k),
              ),
          ),
      );
      break;
    case "item":
      fields(
        x,
        "id name desc unit service variants photo icon market revision",
      );
      check(x.id === undefined || db.items.some((i) => i.id === x.id));
      check(
        x.market === undefined ||
          (x.market &&
            typeof x.market === "object" &&
            !Array.isArray(x.market)),
      );
      check(["шт.", "услуга", "м²", "м", "час", "точку"].includes(x.unit));
      check(
        Array.isArray(x.variants) &&
          x.variants.length <= (x.market ? 1000 : 100) &&
          x.variants.every(
            (v) =>
              Array.isArray(v) &&
              v.length === 2 &&
              typeof v[0] === "string" &&
              v[0].length < 300 &&
              ["string", "number"].includes(typeof v[1]),
          ),
      );
      image(x, media);
      break;
    case "dropDraft":
      fields(x, "key");
      check(x.key);
      break;
    case "draft":
    case "deal":
      fields(
        x,
        "key lines item variantId sku revision variant qty clientId price expectedPrice deposit depositMethod months pct pricing fixed rows manual draftKey",
      );
      check(
        x.key &&
          x.clientId &&
          (x.lines === undefined
            ? Number.isInteger(x.variant)
            : Array.isArray(x.lines)) &&
          Array.isArray(x.rows ?? []) &&
          (x.rows?.length ?? 0) <= 120,
      );
      x.lines?.forEach((l) =>
        fields(
          l,
          "item variantId sku revision variant qty expectedPrice price product option unit unitRate",
        ),
      );
      x.rows?.forEach((r) => fields(r, "date value"));
      break;
    case "settle":
      fields(x, "id value confirmed reason");
      check(x.confirmed === true);
      break;
    case "postpone":
      fields(x, "id key from date");
      break;
    case "cashCheck":
      fields(x, "date value");
      break;
    case "pricing":
      fields(x, "enabled");
      check(Array.isArray(x.enabled));
      break;
    case "shop":
      fields(x, "owner name phone whatsapp city address timeZone passportRequired");
      break;
    case "stop":
      fields(x, "id action reason confirmed");
      break;
    case "plan":
      fields(x, "main plan");
      fields(x.plan, "id name months deposit pct pricing");
      break;
    case "familyReview":
    case "resolveFamily":
    case "finish":
    case "primary":
      fields(x, "id");
      break;
    case "payment":
      fields(x, "id event confirmed");
      fields(x.event, "key value date method memo reason replaces photo");
      check(Number.isSafeInteger(x.event.value));
      image(x.event, media);
      break;
    case "conversation":
    case "transfer":
    case "cancelRefund":
    case "refundRequest":
    case "close":
    case "revise":
      fields(x, "id input");
      fields(
        x.input,
        {
          conversation: "key kind note date time amount",
          transfer: "key target reason confirmed",
          cancelRefund: "",
          refundRequest: "kind reason value method retained",
          close: "kind reason confirmed value method retained",
          revise: "mode index date reason value confirmed",
        }[cmd.type],
      );
      break;
    default:
      check(false);
  }
  return applyCommand(db, cmd);
}
