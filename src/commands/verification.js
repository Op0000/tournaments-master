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
  getVerificationRoles,
  addVerificationRole,
  removeVerificationRole
} from '../storage/guildStore.js';

import { hasFeature, getPremiumStatus } from '../premium/premiumUtils.js';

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
    sub.setName('add-role').setDescription('Add another verification role (Pro+)')
      .addRoleOption(opt =>
        opt
          .setName('role')
          .setDescription('Additional verification role')
          .setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub.setName('remove-role').setDescription('Remove a verification role')
      .addRoleOption(opt =>
        opt
          .setName('role')
          .setDescription('Verification role to remove')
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

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  /* ========================= */
  /* VERIFY LINK (USER)        */
  /* ========================= */
  if (sub === 'link') {
    await interaction.deferReply({ flags: 1 << 6 });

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

    const token = generateToken(userId, 10, interaction.guildId);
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
          .setDescription('Click the button below to verify your account.')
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
  /* ADD VERIFICATION ROLE     */
  /* ========================= */
  if (sub === 'add-role') {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    // Check if advanced verification is available
    if (!hasFeature(interaction.guildId, 'advancedVerification')) {
      return interaction.reply({
        content: '❌ Multiple verification roles require a Pro or Elite plan.',
        ephemeral: true
      });
    }

    const role = interaction.options.getRole('role');
    const status = getPremiumStatus(interaction.guildId);
    const roles = getVerificationRoles(interaction.guildId);
    const maxRoles = status.config.limits.maxVerificationRoles;
    
    // Check limit
    if (maxRoles !== null && roles.length >= maxRoles) {
      return interaction.reply({
        content: `❌ You've reached the maximum verification roles limit (${maxRoles}).`,
        ephemeral: true
      });
    }
    
    const success = addVerificationRole(interaction.guildId, role.id);
    if (!success) {
      return interaction.reply({
        content: '❌ This role is already a verification role.',
        ephemeral: true
      });
    }

    const updatedRoles = getVerificationRoles(interaction.guildId);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#57f287')
          .setTitle('✅ Verification Role Added')
          .addFields(
            { name: 'Role Added', value: `${role}`, inline: true },
            { name: 'Total Roles', value: `${updatedRoles.length}/${maxRoles || '∞'}`, inline: true }
          )
      ],
      ephemeral: true
    });
  }

  /* ========================= */
  /* REMOVE VERIFICATION ROLE  */
  /* ========================= */
  if (sub === 'remove-role') {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: '❌ You need **Manage Server** permission.',
        ephemeral: true
      });
    }

    const role = interaction.options.getRole('role');
    
    const success = removeVerificationRole(interaction.guildId, role.id);
    if (!success) {
      return interaction.reply({
        content: '❌ This role is not a verification role.',
        ephemeral: true
      });
    }

    const roles = getVerificationRoles(interaction.guildId);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#ed4245')
          .setTitle('✅ Verification Role Removed')
          .addFields(
            { name: 'Role Removed', value: `${role}`, inline: true },
            { name: 'Remaining Roles', value: `${roles.length}`, inline: true }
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
    const roles = getVerificationRoles(interaction.guildId);
    const status = getPremiumStatus(interaction.guildId);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle('📊 Verification Status')
          .addFields(
            { name: 'Verified Users', value: `${users.length}`, inline: true },
            { name: 'Verification Roles', value: `${roles.length}/${status.config.limits.maxVerificationRoles || '∞'}`, inline: true },
            { name: 'System', value: '🟢 Online', inline: true },
            { name: 'Roles', value: roles.map(r => `<@&${r}>`).join('\n') || 'None set', inline: false }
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

    if (!verifiedUsers.length) {
      return interaction.reply({
        content: 'ℹ️ No verified users yet.',
        ephemeral: true
      });
    }

    const list = verifiedUsers
      .slice(0, 25)
      .map((user) => `• <@${user.userId}>`)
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
