export function getPublicBaseUrl() {
  const port = process.env.PORT || process.env.DASHBOARD_PORT || "9016";
  const configuredUrl =
    process.env.PUBLIC_BASE_URL ||
    process.env.DASHBOARD_URL ||
    process.env.VERIFICATION_URL ||
    `http://localhost:${port}`;

  return configuredUrl.trim().replace(/\/+$/, "");
}
