import { pathToFileURL } from "node:url";
export function checkEndpoint(value) {
  let url;
  try {
    url = new URL(value);
  } catch {}
  if (!url || url.protocol !== "https:" || url.origin + "/api" !== value)
    throw Error(
      "Укажите публичный адрес тестового API RASS_TEST_API_URL в формате https://host/api без параметров и паролей.",
    );
  return value;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.env.EXPO_PUBLIC_DEMO === "0"
)
  checkEndpoint(process.env.EXPO_PUBLIC_API_URL);
