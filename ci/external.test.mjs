import test from "node:test";
import assert from "node:assert/strict";
import { distribute } from "./external.mjs";

function fixture(state = "READY_FOR_BETA_SUBMISSION", internal = false) {
  const requests = [];
  let attached = false;
  async function api(path, method = "GET", body) {
    if (method !== "GET") requests.push([method, path, body]);
    if (path.startsWith("apps?")) return [{ id: "app" }];
    if (path.startsWith("betaGroups?"))
      return [{ id: "target", attributes: { isInternalGroup: internal } }];
    if (path.startsWith("builds?"))
      return [
        { id: "b", attributes: { version: "26", processingState: "VALID" } },
      ];
    if (path === "builds/b/buildBetaDetail")
      return {
        id: "d",
        attributes: { externalBuildState: state, autoNotifyEnabled: true },
      };
    if (path === "builds/b/betaBuildLocalizations")
      return [{ id: "ru", attributes: { locale: "ru" } }];
    if (path === "betaBuildLocalizations/ru") return {};
    if (path.startsWith("betaGroups/target/relationships/builds")) {
      if (method === "POST") attached = true;
      return attached ? [{ id: "b" }] : [];
    }
    if (path === "builds/b/betaAppReviewSubmission") return null;
    if (path === "betaAppReviewSubmissions") {
      state = "IN_BETA_TESTING";
      return {};
    }
    throw Error(path);
  }
  return { requests, run: () => distribute(api, "26", "target", "Тест") };
}
test("attach the exact build, submit once, verify external availability", async () => {
  const f = fixture();
  assert.equal(await f.run(), "WAITING_FOR_REVIEW");
  assert.equal(await f.run(), "IN_BETA_TESTING");
  assert.deepEqual(
    f.requests.map((r) => r[1]),
    [
      "betaBuildLocalizations/ru",
      "betaGroups/target/relationships/builds",
      "betaAppReviewSubmissions",
    ],
  );
  assert.equal(f.requests[1][2].data[0].id, "b");
});
test("internal groups never count as distribution", async () => {
  const f = fixture("IN_BETA_TESTING", true);
  await assert.rejects(f.run, /group/i);
  assert.equal(f.requests.length, 0);
});
test("waiting for Apple does not resubmit or count as ready", async () => {
  const f = fixture("IN_BETA_REVIEW");
  assert.equal(await f.run(), "IN_BETA_REVIEW");
  assert.equal(
    f.requests.filter((r) => r[1] === "betaAppReviewSubmissions").length,
    0,
  );
});
