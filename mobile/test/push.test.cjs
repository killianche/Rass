// Native transport is simulated here. No phone permissions or outbound requests.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { act, create } = require("react-test-renderer");
const { buildSync } = require("esbuild");
global.IS_REACT_ACT_ENVIRONMENT = true;
const code = buildSync({
  entryPoints: [require("node:path").resolve(__dirname, "../src/useInbox.js")],
  bundle: true,
  write: false,
  format: "cjs",
  packages: "external",
  platform: "node",
}).outputFiles[0].text;
for (const os of ["ios", "android"])
  test(
    os +
      " • уведомления • разрешение только по запросу, открытый экран, отказ и смена прав",
    async (t) => {
      let current,
        tree,
        handler,
        asks = 0,
        response,
        granted = false;
      const channels = [],
        routes = [],
        registered = [];
      const listener = () => ({ remove() {} });
      const nav = {
        isReady: () => true,
        navigate: (...args) => routes.push(args),
      };
      const push = {
        setNotificationHandler: (x) => (handler = x),
        getLastNotificationResponse: () => null,
        clearLastNotificationResponse: () => {},
        getPermissionsAsync: async () => ({ status: "undetermined" }),
        requestPermissionsAsync: async () => {
          asks++;
          return { granted, status: granted ? "granted" : "denied" };
        },
        addNotificationResponseReceivedListener: (fn) => {
          response = fn;
          return listener();
        },
        addNotificationReceivedListener: listener,
        addPushTokenListener: listener,
        setNotificationChannelAsync: async (id) => channels.push(id),
        AndroidImportance: { DEFAULT: 3, LOW: 2 },
        AndroidNotificationVisibility: { PRIVATE: 0 },
        setBadgeCountAsync: async () => {},
        getPresentedNotificationsAsync: async () => [],
        dismissAllNotificationsAsync: async () => {},
        getExpoPushTokenAsync: async () => ({
          data: "ExpoPushToken[test_12345]",
        }),
      };
      const mocks = {
        react: React,
        "react-native": {
          Platform: { OS: os },
          AppState: { currentState: "active", addEventListener: listener },
        },
        "expo-notifications": push,
        "expo-constants": { easConfig: { projectId: "project" } },
        "expo-secure-store": {
          getItemAsync: async () => null,
          setItemAsync: async () => {},
        },
        "expo-crypto": {
          randomUUID: () => require("node:crypto").randomUUID(),
        },
        "@react-navigation/native": { useNavigationContainerRef: () => nav },
      };
      const out = {};
      new Function("module", "require", code)(out, (k) => mocks[k]);
      const request = async (input) => {
        if (input.device) registered.push(input.device);
        return {
          day: "2026-12-16",
          version: 1,
          configured: true,
          enabled: registered.length > 0,
          rows: [{ id: "real", kind: "morning", open: true }],
        };
      };
      function Sample({ rights }) {
        current = out.exports.useInbox({
          db: { member: { id: 1, rights } },
          remote: true,
          noticeRequest: request,
          noticeVersion: 1,
        });
        return null;
      }
      await act(async () => {
        tree = create(React.createElement(Sample, { rights: ["payments"] }));
      });
      t.after(() => act(() => tree.unmount()));
      assert.equal(asks, 0);
      assert.equal(current.count, 1);
      assert.equal(
        (await handler.handleNotification()).shouldShowBanner,
        false,
      );
      await act(async () => {
        await current.enable(true);
      });
      assert.equal(current.permission, "denied");
      assert.equal(current.count, 1);
      assert.equal(registered.length, 0);
      if (os === "android")
        assert.deepEqual(channels, [
          "tasks",
          "summary",
          "operations",
          "catalog",
        ]);
      granted = true;
      await act(async () => {
        await current.enable(true);
      });
      assert.equal(registered.length, 1);
      await act(async () => {
        await response({
          notification: {
            request: { content: { data: { notice: "foreign" } } },
          },
        });
      });
      assert.deepEqual(routes, [["NoticeDetail", { notice: undefined }]]);
      await act(async () => {
        tree.update(React.createElement(Sample, { rights: ["catalog"] }));
      });
      assert.equal(current.count, 0);
    },
  );
