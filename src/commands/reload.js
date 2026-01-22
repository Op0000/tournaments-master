import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits
} from 'discord.js';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

export const data = new SlashCommandBuilder()
  .setName('reload')
  .setDescription('Reload bot commands without restarting')
  .addStringOption(option =>
    option
      .setName('command')
      .setDescription('Specific command to reload (leave empty for all)')
      .setRequired(false)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const client = interaction.client;
  const commandName = interaction.options.getString('command');

  const commandsPath = path.resolve('./src/commands');
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter(file => file.endsWith('.js'));

  try {
    /* -------------------- */
    /* RELOAD SINGLE CMD    */
    /* -------------------- */
    if (commandName) {
      const fileName = `${commandName}.js`;
      const filePath = path.join(commandsPath, fileName);

      if (!fs.existsSync(filePath)) {
        return interaction.editReply({
          content: `❌ Command \`${commandName}\` not found.`,
          ephemeral: true
        });
      }

      client.commands.delete(commandName);

      const fileUrl = pathToFileURL(filePath).href + `?update=${Date.now()}`;
      const newCommand = await import(fileUrl);

      client.commands.set(newCommand.data.name, newCommand);

      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor('#57f287')
            .setTitle('🔄 Command Reloaded')
            .setDescription(`\`${commandName}\` reloaded successfully.`)
        ],
        ephemeral: true
      });
    }

    /* -------------------- */
    /* RELOAD ALL COMMANDS  */
    /* -------------------- */
    client.commands.clear();

    for (const file of commandFiles) {
      const filePath = path.join(commandsPath, file);
      const fileUrl = pathToFileURL(filePath).href + `?update=${Date.now()}`;

      const command = await import(fileUrl);
      client.commands.set(command.data.name, command);
    }

    return interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle('🔄 Commands Reloaded')
          .setDescription(`✅ Reloaded **${client.commands.size}** commands.`)
      ],
      ephemeral: true
    });

  } catch (error) {
    console.error('Reload error:', error);
    return interaction.editReply({
      content: '❌ Failed to reload commands. Check logs.',
      ephemeral: true
    });
  }
}
