import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { REST, Routes } from "discord.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const globalCommands = [];
const guildCommands = [];
const commandsDir = path.join(__dirname, "src/commands");

async function loadCommands() {
  for (const file of fs.readdirSync(commandsDir)) {
    if (!file.endsWith(".js")) continue;
    try {
      console.log(`Loading command file: ${file}`);
      const mod = await import(`file://${path.join(commandsDir, file)}`);
      if (mod.data) {
        try {
          const json = mod.data.toJSON();
          if (mod.ownerOnly) {
            guildCommands.push(json);
          } else {
            globalCommands.push(json);
          }
        } catch (e) {
          console.error(`Failed to convert command to JSON for file ${file}:`, e?.validator ? `${e.validator} (given: ${e.given})` : e);
          throw e;
        }
      }
    } catch (e) {
      console.error(`Failed to load command file ${file}:`, e);
      throw e;
    }
  }
}

await loadCommands();

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

try {
  if (globalCommands.length > 0) {
    console.log(`📝 Registering ${globalCommands.length} global commands...`);
    // Diagnostic: print command names and option names to detect duplicates
    console.log('Global commands summary:');
    console.log(JSON.stringify(globalCommands.map(c => ({ name: c.name, options: (c.options || []).map(o => o.name) })), null, 2));

    const data = await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: globalCommands }
    );
    console.log(`✅ Successfully registered ${data.length} global commands`);
  } else {
    console.log("ℹ️ No global commands to register");
  }

  // Register owner-only commands only in a single guild
  if (guildCommands.length > 0) {
    const ownerGuildId = process.env.OWNER_GUILD_ID;
    if (!ownerGuildId) {
      console.warn("⚠️ OWNER_GUILD_ID is not set; skipping owner-only commands.");
    } else {
      console.log(`🛡️ Registering ${guildCommands.length} owner-only commands to guild ${ownerGuildId}...`);
      const gdata = await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, ownerGuildId),
        { body: guildCommands }
      );
      console.log(`✅ Successfully registered ${gdata.length} guild commands`);
    }
  } else {
    console.log("ℹ️ No owner-only commands to register in guild");
  }
} catch (err) {
  console.error("❌ Failed to register commands:", err);
  process.exit(1);
}
