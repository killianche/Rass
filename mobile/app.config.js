module.exports = ({ config }) => {
  const build = Number(process.env.RASS_BUILD_NUMBER || 1);
  if (!Number.isSafeInteger(build) || build <= 0 || build > 2100000000)
    throw Error("Bad RASS_BUILD_NUMBER");
  return {
    ...config,
    ...(process.env.GOOGLE_SERVICES_JSON
      ? {
          android: {
            ...config.android,
            googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
          },
        }
      : {}),
    ios: {
      ...config.ios,
      buildNumber: String(build),
      ...(process.env.RASS_DISTRIBUTION === "1"
        ? { entitlements: { "aps-environment": "production" } }
        : {}),
    },
  };
};
