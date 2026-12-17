import { sign } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

const { ios } = JSON.parse(
  readFileSync(new URL("../mobile/app.json", import.meta.url)),
).expo;
const env = process.env;
function token() {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const message =
    enc({ alg: "ES256", kid: env.ASC_KEY_ID, typ: "JWT" }) +
    "." +
    enc({
      iss: env.ASC_ISSUER_ID,
      iat: now - 5,
      exp: now + 300,
      aud: "appstoreconnect-v1",
    });
  const signature = sign("sha256", Buffer.from(message), {
    key: Buffer.from(env.ASC_KEY_P8, "base64"),
    dsaEncoding: "ieee-p1363",
  });
  return message + "." + signature.toString("base64url");
}
async function apple(path, method = "GET", body) {
  if (method !== "GET" && env.CHECK_ONLY === "1")
    throw Error("Read-only verification");
  const res = await fetch("https://api.appstoreconnect.apple.com/v1/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  if (res.status === 404 && path.endsWith("/betaAppReviewSubmission"))
    return null;
  if (!res.ok)
    throw Object.assign(
      Error(
        "Apple " + method + " " + path.split("/")[0] + " HTTP " + res.status,
      ),
      { status: res.status },
    );
  if (res.status === 204) return;
  const result = await res.json();
  if (result.links?.next) throw Error("Ambiguous paginated response");
  return result.data;
}
export async function distribute(api, number, group, notes) {
  if (!/^\d+$/.test(number) || !group)
    throw Error("Missing build number or group");
  const apps = await api("apps?filter[bundleId]=" + ios.bundleIdentifier);
  if (apps.length !== 1) throw Error("Expected exactly one Rass app");
  const app = apps[0].id;
  const groups = await api("betaGroups?filter[app]=" + app);
  if (
    !groups.some(
      (g) => g.id === group && g.attributes.isInternalGroup === false,
    )
  )
    throw Error("External group not found for Rass");
  const builds = await api(
    "builds?filter[app]=" + app + "&filter[version]=" + number,
  );
  if (!builds.length) return "NOT_VISIBLE";
  const [build] = builds;
  if (
    builds.length !== 1 ||
    build.attributes.version !== number ||
    build.attributes.expired
  )
    throw Error("Ambiguous or expired build");
  const { processingState } = build.attributes;
  if (processingState === "PROCESSING") return processingState;
  if (processingState !== "VALID")
    throw Error("Processing failed " + processingState);
  const prefix = "builds/" + build.id + "/";
  const relation = "betaGroups/" + group + "/relationships/builds";
  const target = { type: "builds", id: build.id };
  const attached = async () =>
    (await api(relation + "?limit=200")).some((b) => b.id === build.id);
  const detail = await api(prefix + "buildBetaDetail");
  const state = detail.attributes.externalBuildState;
  if (
    ![
      "READY_FOR_BETA_SUBMISSION",
      "WAITING_FOR_REVIEW",
      "IN_BETA_REVIEW",
      "IN_BETA_TESTING",
      "READY_FOR_BETA_TESTING",
    ].includes(state)
  )
    throw Error("Check external release in App Store Connect " + state);
  if (state === "READY_FOR_BETA_SUBMISSION") {
    const ru = (await api(prefix + "betaBuildLocalizations")).find(
      (t) => t.attributes.locale === "ru",
    );
    if (!ru) throw Error("Missing Russian localization");
    if (!ru.attributes.whatsNew)
      await api("betaBuildLocalizations/" + ru.id, "PATCH", {
        data: {
          type: "betaBuildLocalizations",
          id: ru.id,
          attributes: { whatsNew: notes },
        },
      });
  }
  if (!detail.attributes.autoNotifyEnabled)
    await api("buildBetaDetails/" + detail.id, "PATCH", {
      data: {
        type: "buildBetaDetails",
        id: detail.id,
        attributes: { autoNotifyEnabled: true },
      },
    });
  if (!(await attached())) await api(relation, "POST", { data: [target] });
  if (!(await attached())) return "PENDING_GROUP";
  const latest = (await api(prefix + "buildBetaDetail")).attributes;
  if (
    latest.externalBuildState === "READY_FOR_BETA_SUBMISSION" &&
    !(await api(prefix + "betaAppReviewSubmission"))
  ) {
    await api("betaAppReviewSubmissions", "POST", {
      data: {
        type: "betaAppReviewSubmissions",
        relationships: { build: { data: target } },
      },
    });
    return "WAITING_FOR_REVIEW";
  }
  return latest.autoNotifyEnabled
    ? latest.externalBuildState
    : "PENDING_NOTIFICATIONS";
}
if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  const number = env.RASS_BUILD_NUMBER;
  for (let i = 0; ; i++) {
    let status;
    try {
      status = await distribute(
        apple,
        number,
        env.RASS_EXTERNAL_GROUP_ID,
        env.RASS_NOTES?.trim() ||
          "Проверьте оформление, запись платежа и отчёты в локальной демоверсии Rass.",
      );
    } catch (error) {
      if (
        error.status !== 429 &&
        !(error.status >= 500) &&
        !["TimeoutError", "TypeError"].includes(error.name)
      )
        throw error;
      status = "RETRY";
    }
    console.log("Rass", number, "external TestFlight", status);
    if (status === "IN_BETA_TESTING") break;
    if (i >= 54 || env.CHECK_ONLY === "1")
      throw Error("External availability not confirmed");
    await wait(60000);
  }
}
