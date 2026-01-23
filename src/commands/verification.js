import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} from 'discord.js';

import {
  isUserVerified,
  getAllVerifiedUsers
} from '../storage/verifiedUsers.js';

import { generateToken } from '../storage/verificationTokens.js';
import {
  setVerifiedRole,
  getVerifiedRole
} from '../storage/guildStore.js';

export const data = new SlashCommandBuilder()
  .setName('verify')
  .setDescription('Verification system commands')
  .addSubcommand(sub =>
    sub.setName('link').setDescription('Get your verification link')
  )
  .addSubcommand(sub =>
    sub
      .setName('setup')
      .setDescription('Setup verification system for this server')
      .addRoleOption(opt =>
        opt
          .setName('role')
          .setDescription('Role to give verified users')
          .setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub.setName('status').setDescription('Check verification system status')
  )
  .addSubcommand(sub =>
    sub.setName('verified').setDescription('List verified users')
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  /* ========================= */
  /* VERIFY LINK (USER)        */
  /* ========================= */
  if (sub === 'link') {
    await interaction.deferReply({ ephemeral: true });

    const userId = interaction.user.id;
    const username = interaction.user.username;

    if (isUserVerified(userId)) {
      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor('#57f287')
            .setTitle('✅ Already Verified')
            .setDescription('Your account is already verified.')
        ]
      });
    }

    const token = generateToken(userId, 10);
    const baseUrl = process.env.VERIFICATION_URL;
    const url = `${baseUrl}/verify?token=${token}&userId=${userId}`;

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Verify Account')
        .setStyle(ButtonStyle.Link)
        .setURL(url)
        .setEmoji('🔐')
    );

    return interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle('🔐 Account Verification')
          .setDescription('Click the button hint below to verify your account.')
          .addFields(
            { name: 'User', value: username, inline: true },
            { name: 'Expires', value: '10 minutes', inline: true }
          )
      ],
      components: [row]
    });
  }

  /* ========================= */
  /* VERIFY SETUP (ADMIN)      */
  /* ========================= */
  if (sub === 'setup') {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    const role = interaction.options.getRole('role');
    setVerifiedRole(interaction.guildId, role.id);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#57f287')
          .setTitle('✅ Verification Setup Complete')
          .setDescription(
            `Verified users will now receive:\n\n• ${role}\n\nExisting verified users will be auto-synced.`
          )
      ],
      ephemeral: true
    });
  }

  /* ========================= */
  /* VERIFY STATUS             */
  /* ========================= */
  if (sub === 'status') {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    const users = getAllVerifiedUsers();
    const roleId = getVerifiedRole(interaction.guildId);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle('📊 Verification Status')
          .addFields(
            { name: 'Verified Users', value: `${Object.keys(users).length}`, inline: true },
            { name: 'Role', value: roleId ? `<@&${roleId}>` : 'Not set', inline: true },
            { name: 'System', value: '🟢 Online', inline: true }
          )
      ],
      ephemeral: true
    });
  }

  /* ========================= */
/* VERIFY VERIFIED LIST      */
/* ========================= */
if (sub === 'verified') {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({
      content: '❌ You need **Manage Server** permission.',
      ephemeral: true
    });
  }

  const verifiedUsers = getAllVerifiedUsers();
  const entries = Object.entries(verifiedUsers);

  if (!entries.length) {
    return interaction.reply({
      content: 'ℹ️ No verified users yet.',
      ephemeral: true
    });
  }

  const list = entries
    .slice(0, 25)
    .map(([userId, data]) => `• <@${userId}>`)
    .join('\n');

  return interaction.reply({
    embeds: [
      new EmbedBuilder()
        .setColor('#57f287')
        .setTitle('✅ Verified Members')
        .setDescription(list)
    ],
    ephemeral: true
  });
}
    }
