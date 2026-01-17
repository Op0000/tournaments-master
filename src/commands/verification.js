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
  getAllVerifiedUsers // ⚠️ must exist
} from '../storage/verifiedUsers.js';

import { generateToken } from '../storage/verificationTokens.js';

export const data = new SlashCommandBuilder()
  .setName('verify')
  .setDescription('Verification system commands')
  .addSubcommand(sub =>
    sub
      .setName('link')
      .setDescription('Get your verification link')
  )
  .addSubcommand(sub =>
    sub
      .setName('setup')
      .setDescription('Setup verification system for this server')
  )
  .addSubcommand(sub =>
    sub
      .setName('status')
      .setDescription('Check verification system status')
  )
  .addSubcommand(sub =>
    sub
      .setName('verified')
      .setDescription('List verified users in this server')
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  /* -------------------- */
  /* VERIFY LINK (USER)   */
  /* -------------------- */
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
            .setTimestamp()
        ],
        ephemeral: true
      });
    }

    const token = generateToken(userId, 10);
    const baseUrl =
      process.env.VERIFICATION_URL || 'http://bot.vgtournaments.games:9016';

    const verifyUrl = `${baseUrl}/verify?token=${token}&userId=${userId}`;

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle('🔐 Account Verification')
      .setDescription('Click the button below to verify your Discord account.')
      .addFields(
        { name: '👤 User', value: `${username}`, inline: true },
        { name: '⏱️ Expires', value: '10 minutes', inline: true }
      )
      .setFooter({ text: 'Link expires automatically' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Verify Account')
        .setStyle(ButtonStyle.Link)
        .setURL(verifyUrl)
        .setEmoji('🔐')
    );

    return interaction.editReply({
      embeds: [embed],
      components: [row],
      ephemeral: true
    });
  }

  /* -------------------- */
  /* VERIFY SETUP (ADMIN) */
  /* -------------------- */
  if (sub === 'setup') {
    if (
      !interaction.memberPermissions.has(
        PermissionFlagsBits.ManageGuild
      )
    ) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#faa61a')
          .setTitle('🛠 Verification Setup')
          .setDescription(
            'Verification system is **enabled by default**.\n\nUsers can verify using:\n`/verify link`'
          )
      ],
      ephemeral: true
    });
  }

  /* -------------------- */
  /* VERIFY STATUS (ADMIN)*/
  /* -------------------- */
  if (sub === 'status') {
    if (
      !interaction.memberPermissions.has(
        PermissionFlagsBits.ManageGuild
      )
    ) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    const users = getAllVerifiedUsers();

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle('📊 Verification Status')
          .addFields(
            {
              name: 'Verified Users',
              value: `${users.length}`,
              inline: true
            },
            {
              name: 'System',
              value: '🟢 Online',
              inline: true
            }
          )
      ],
      ephemeral: true
    });
  }

  /* -------------------- */
  /* VERIFY VERIFIED     */
  /* -------------------- */
  if (sub === 'verified') {
    if (
      !interaction.memberPermissions.has(
        PermissionFlagsBits.ManageGuild
      )
    ) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    const users = getAllVerifiedUsers();

    if (!users.length) {
      return interaction.reply({
        content: 'ℹ️ No verified users yet.',
        ephemeral: true
      });
    }

    const list = users
      .slice(0, 25)
      .map(u => `• <@${u.userId}>`)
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
