import assert from "node:assert/strict";
import { test } from "node:test";
import { getPublicBaseUrl } from "../src/utils/publicUrl.js";

test("public URL uses a local fallback and trims configured origins", t => {
  const keys = ["PUBLIC_BASE_URL", "DASHBOARD_URL", "VERIFICATION_URL", "PORT", "DASHBOARD_PORT"];
  const originalValues = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const key of keys) {
      if (originalValues[key] === undefined) delete process.env[key];
      else process.env[key] = originalValues[key];
    }
  });

  for (const key of keys) delete process.env[key];
  assert.equal(getPublicBaseUrl(), "http://localhost:9016");

  process.env.DASHBOARD_PORT = "4321";
  assert.equal(getPublicBaseUrl(), "http://localhost:4321");

  process.env.PUBLIC_BASE_URL = "https://tournaments.example/";
  assert.equal(getPublicBaseUrl(), "https://tournaments.example");
});
