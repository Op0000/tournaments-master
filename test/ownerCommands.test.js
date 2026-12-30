import assert from "node:assert/strict";
import { test } from "node:test";
import { canViewOwnerCommands } from "../src/commands/help.js";

test("owner commands require configured owner identity or guild", t => {
  const keys = ["OWNER_ID", "OWNER_GUILD_ID"];
  const originalValues = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const key of keys) {
      if (originalValues[key] === undefined) delete process.env[key];
      else process.env[key] = originalValues[key];
    }
  });

  delete process.env.OWNER_ID;
  delete process.env.OWNER_GUILD_ID;
  const interaction = { guildId: "some-guild", user: { id: "some-user" } };
  assert.equal(canViewOwnerCommands(interaction), false);

  process.env.OWNER_GUILD_ID = "some-guild";
  assert.equal(canViewOwnerCommands(interaction), true);

  delete process.env.OWNER_GUILD_ID;
  process.env.OWNER_ID = "some-user";
  assert.equal(canViewOwnerCommands(interaction), true);
});
