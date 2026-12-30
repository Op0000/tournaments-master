import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const includeOwnerOnly = process.argv.includes("--include-owner");
const commandsDir = path.join(__dirname, "..", "src", "commands");
const outputPath = path.join(__dirname, "..", "topgg-commands.json");

const exportedCommands = [];

async function loadCommands() {
  const files = fs.readdirSync(commandsDir).filter((file) => file.endsWith(".js"));

  for (const file of files) {
    const fullPath = path.join(commandsDir, file);
    const mod = await import(`file://${fullPath}`);

    if (!mod?.data) continue;
    if (!includeOwnerOnly && mod.ownerOnly) continue;

    exportedCommands.push(mod.data.toJSON());
  }
}

try {
  await loadCommands();

  fs.writeFileSync(outputPath, JSON.stringify(exportedCommands, null, 2) + "\n", "utf8");

  console.log(`✅ Exported ${exportedCommands.length} command(s) to ${outputPath}`);
  if (!includeOwnerOnly) {
    console.log("ℹ️ Owner-only commands were excluded. Use --include-owner to include them.");
  }
} catch (error) {
  console.error("❌ Failed to export commands:", error);
  process.exit(1);
}
