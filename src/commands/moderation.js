import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("mod")
  .setDescription("Moderation tools")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

  // WARN
  .addSubcommand(s =>
    s.setName("warn")
      .setDescription("Warn a member")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Member to warn")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for warning")
          .setRequired(false)
      )
  )

  // KICK
  .addSubcommand(s =>
    s.setName("kick")
      .setDescription("Kick a member")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Member to kick")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for kick")
          .setRequired(false)
      )
  )

  // BAN
  .addSubcommand(s =>
    s.setName("ban")
      .setDescription("Ban a member")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Member to ban")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for ban")
          .setRequired(false)
      )
      .addIntegerOption(o =>
        o.setName("deletedays")
          .setDescription("Delete messages from (0-7 days)")
          .setMinValue(0)
          .setMaxValue(7)
      )
  )

  // UNBAN
  .addSubcommand(s =>
    s.setName("unban")
      .setDescription("Unban a user")
      .addStringOption(o =>
        o.setName("userid")
          .setDescription("User ID to unban")
          .setRequired(true)
      )
  )

  // MUTE
  .addSubcommand(s =>
    s.setName("mute")
      .setDescription("Mute a member")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Member to mute")
          .setRequired(true)
      )
      .addIntegerOption(o =>
        o.setName("duration")
          .setDescription("Duration in minutes")
          .setRequired(true)
          .setMinValue(1)
      )
      .addStringOption(o =>
        o.setName("reason")
          .setDescription("Reason for mute")
          .setRequired(false)
      )
  )

  // UNMUTE
  .addSubcommand(s =>
    s.setName("unmute")
      .setDescription("Unmute a member")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Member to unmute")
          .setRequired(true)
      )
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const user = interaction.options.getUser("user");
  const reason = interaction.options.getString("reason") || "No reason provided";

  const embed = new EmbedBuilder()
    .setAuthor({ name: "Moderation", iconURL: "⚔️" });

  try {
    /* ---------- WARN ---------- */
    if (sub === "warn") {
      embed
        .setTitle("⚠️ Member Warned")
        .setColor(0xfee75c)
        .addFields(
          { name: "User", value: `${user.tag} (${user.id})`, inline: true },
          { name: "Moderator", value: `${interaction.user.tag}`, inline: true },
          { name: "Reason", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }

    /* ---------- KICK ---------- */
    if (sub === "kick") {
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.KickMembers)) {
        return interaction.reply({
          content: "❌ I don't have permission to kick members.",
          ephemeral: true,
        });
      }

      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (!member) {
        return interaction.reply({
          content: "❌ Member not found in this guild.",
          ephemeral: true,
        });
      }

      await member.kick(reason);

      embed
        .setTitle("👢 Member Kicked")
        .setColor(0xff7700)
        .addFields(
          { name: "User", value: `${user.tag} (${user.id})`, inline: true },
          { name: "Moderator", value: `${interaction.user.tag}`, inline: true },
          { name: "Reason", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }

    /* ---------- BAN ---------- */
    if (sub === "ban") {
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
        return interaction.reply({
          content: "❌ I don't have permission to ban members.",
          ephemeral: true,
        });
      }

      const deleteMessageDays = interaction.options.getInteger("deletedays") || 0;

      try {
        await interaction.guild.bans.create(user.id, {
          reason,
          deleteMessageSeconds: deleteMessageDays * 86400,
        });

        embed
          .setTitle("🔨 Member Banned")
          .setColor(0xed4245)
          .addFields(
            { name: "User", value: `${user.tag} (${user.id})`, inline: true },
            { name: "Moderator", value: `${interaction.user.tag}`, inline: true },
            { name: "Delete Messages", value: `${deleteMessageDays} day(s)`, inline: true },
            { name: "Reason", value: reason }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed] });
      } catch (err) {
        await interaction.reply({
          content: "❌ Failed to ban member. They may already be banned.",
          ephemeral: true,
        });
      }
    }

    /* ---------- UNBAN ---------- */
    if (sub === "unban") {
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
        return interaction.reply({
          content: "❌ I don't have permission to ban members.",
          ephemeral: true,
        });
      }

      const userId = interaction.options.getString("userid");

      try {
        await interaction.guild.bans.remove(userId);

        embed
          .setTitle("✅ Member Unbanned")
          .setColor(0x57f287)
          .addFields(
            { name: "User ID", value: userId, inline: true },
            { name: "Moderator", value: `${interaction.user.tag}`, inline: true }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed] });
      } catch (err) {
        await interaction.reply({
          content: "❌ Failed to unban user. Check if the ID is correct.",
          ephemeral: true,
        });
      }
    }

    /* ---------- MUTE ---------- */
    if (sub === "mute") {
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        return interaction.reply({
          content: "❌ I don't have permission to timeout members.",
          ephemeral: true,
        });
      }

      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (!member) {
        return interaction.reply({
          content: "❌ Member not found in this guild.",
          ephemeral: true,
        });
      }

      const duration = interaction.options.getInteger("duration");
      const timeoutDuration = duration * 60 * 1000;

      await member.timeout(timeoutDuration, reason);

      embed
        .setTitle("🔇 Member Muted")
        .setColor(0x5865f2)
        .addFields(
          { name: "User", value: `${user.tag} (${user.id})`, inline: true },
          { name: "Moderator", value: `${interaction.user.tag}`, inline: true },
          { name: "Duration", value: `${duration} minute(s)`, inline: true },
          { name: "Reason", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }

    /* ---------- UNMUTE ---------- */
    if (sub === "unmute") {
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (!member) {
        return interaction.reply({
          content: "❌ Member not found in this guild.",
          ephemeral: true,
        });
      }

      await member.timeout(null);

      embed
        .setTitle("🔊 Member Unmuted")
        .setColor(0x57f287)
        .addFields(
          { name: "User", value: `${user.tag} (${user.id})`, inline: true },
          { name: "Moderator", value: `${interaction.user.tag}`, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }
  } catch (error) {
    console.error(error);
    await interaction.reply({
      content: "❌ An error occurred during moderation action.",
      ephemeral: true,
    });
  }
}
