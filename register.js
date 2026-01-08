import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { REST, Routes } from "discord.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const commands = [];
const commandsDir = path.join(__dirname, "src/commands");

async function loadCommands() {
  for (const file of fs.readdirSync(commandsDir)) {
    if (!file.endsWith(".js")) continue;
    const mod = await import(`file://${path.join(commandsDir, file)}`);
    if (mod.data) commands.push(mod.data.toJSON());
  }
}

await loadCommands();

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

try {
  console.log(`📝 Registering ${commands.length} commands...`);

  const data = await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    { body: commands }
  );

  console.log(`✅ Successfully registered ${data.length} commands`);
} catch (err) {
  console.error("❌ Failed to register commands:", err);
  process.exit(1);
}
