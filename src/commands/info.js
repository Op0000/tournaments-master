import { SlashCommandBuilder, EmbedBuilder } from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("info")
  .setDescription("Information & status")

  // SERVER
  .addSubcommand(s =>
    s.setName("server")
      .setDescription("Server information")
  )

  // USER
  .addSubcommand(s =>
    s.setName("user")
      .setDescription("User information")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to get info about")
      )
  )

  // BOT
  .addSubcommand(s =>
    s.setName("bot")
      .setDescription("Bot information & status")
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  const embed = new EmbedBuilder()
    .setAuthor({ name: "Information", iconURL: "ℹ️" });

  /* ---------- SERVER ---------- */
  if (sub === "server") {
    const guild = await interaction.guild.fetch();

    embed
      .setTitle(`📍 ${guild.name}`)
      .setThumbnail(guild.iconURL({ size: 512 }))
      .setColor(0x5865f2)
      .addFields(
        { name: "Server ID", value: guild.id, inline: true },
        { name: "Owner", value: `<@${guild.ownerId}>`, inline: true },
        { name: "Members", value: `${guild.memberCount}`, inline: true },
        { name: "Channels", value: `${guild.channels.cache.size}`, inline: true },
        { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
        { name: "Boost Level", value: `${guild.premiumTier}`, inline: true },
        { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F>`, inline: false },
        { name: "Verification Level", value: guild.verificationLevel.toString(), inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /* ---------- USER ---------- */
  if (sub === "user") {
    let user = interaction.options.getUser("user") || interaction.user;
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    embed
      .setTitle(`👤 ${user.tag}`)
      .setThumbnail(user.displayAvatarURL({ size: 512 }))
      .setColor(0x5865f2)
      .addFields(
        { name: "User ID", value: user.id, inline: true },
        { name: "Bot", value: user.bot ? "✅ Yes" : "❌ No", inline: true },
        { name: "Account Created", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: false }
      );

    if (member) {
      embed.addFields(
        { name: "Joined Server", value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`, inline: true },
        { name: "Roles", value: member.roles.cache.size > 1 ? member.roles.cache.map(r => `<@&${r.id}>`).slice(0, 5).join(", ") : "None", inline: true },
        { name: "Nickname", value: member.nickname || "None", inline: true }
      );
    }

    embed.setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }

  /* ---------- BOT ---------- */
  if (sub === "bot") {
    const uptime = interaction.client.uptime;
    const hours = Math.floor(uptime / 3600000);
    const minutes = Math.floor((uptime % 3600000) / 60000);

    embed
      .setTitle("🤖 Bot Information")
      .setThumbnail(interaction.client.user.displayAvatarURL({ size: 512 }))
      .setColor(0x5865f2)
      .addFields(
        { name: "Bot Name", value: interaction.client.user.tag, inline: true },
        { name: "Bot ID", value: interaction.client.user.id, inline: true },
        { name: "Ping", value: `${interaction.client.ws.ping}ms`, inline: true },
        { name: "Guilds", value: `${interaction.client.guilds.cache.size}`, inline: true },
        { name: "Uptime", value: `${hours}h ${minutes}m`, inline: true },
        { name: "Memory Usage", value: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`, inline: true },
        { name: "Discord.js", value: "v14", inline: true },
        { name: "Node.js", value: process.version, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
}
