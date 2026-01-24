import { REST, Routes } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PREFIX = '!';
const OWNER_IDS = [
  'YOUR_DISCORD_USER_ID' // <-- put your ID here
];

export async function handlePrefixSync(message, client) {
  if (!message.content.startsWith(`${PREFIX}sync`)) return;
  if (message.author.bot) return;

  if (!OWNER_IDS.includes(message.author.id)) {
    return message.reply('❌ You are not authorized to use this command.');
  }

  try {
    await message.reply('🔄 Syncing slash commands with Discord...');

    const commands = [];
    const commandsPath = path.join(__dirname, '../commands');
    const commandFiles = fs
      .readdirSync(commandsPath)
      .filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
      const filePath = path.join(commandsPath, file);
      const moduleUrl = pathToFileURL(filePath).href + `?v=${Date.now()}`;
      const command = await import(moduleUrl);

      if (!command?.data) continue;
      commands.push(command.data.toJSON());
    }

    const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);

    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: commands }
    );

    client.commands.clear();
    for (const file of commandFiles) {
      const filePath = path.join(commandsPath, file);
      const moduleUrl = pathToFileURL(filePath).href + `?v=${Date.now()}`;
      const command = await import(moduleUrl);
      client.commands.set(command.data.name, command);
    }

    return message.reply(`✅ Successfully synced **${commands.length}** commands.`);
  } catch (err) {
    console.error('SYNC ERROR:', err);
    return message.reply('❌ Failed to sync commands. Check logs.');
  }
      }
