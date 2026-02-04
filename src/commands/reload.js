import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ownerOnly = true;
export const data = new SlashCommandBuilder()
  .setName('reload')
  .setDescription('Reload bot commands (developer only)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const commandsPath = path.join(__dirname);
  const files = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));

  try {
    interaction.client.commands.clear();

    for (const file of files) {
      const filePath = path.join(commandsPath, file);

      // 🔥 Clear ESM cache
      const modulePath = pathToFileURL(filePath).href + `?update=${Date.now()}`;
      const command = await import(modulePath);

      interaction.client.commands.set(command.data.name, command);
    }

    return interaction.editReply({
      content: '✅ Commands reloaded successfully.'
    });
  } catch (err) {
    console.error(err);
    return interaction.editReply({
      content: '❌ Failed to reload commands.'
    });
  }
}
