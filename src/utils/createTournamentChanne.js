import {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} from "discord.js";

/**
 * Creates a private tournament channel
 * @param {Client} client
 * @param {Guild} guild
 * @param {Object} tournament
 * @returns {Promise<string>} channelId
 */
export async function createTournamentChannel(client, guild, tournament) {
  const botMember = guild.members.me;

  if (!botMember) {
    throw new Error("Bot is not a member of this guild");
  }

  // Create channel
  const channel = await guild.channels.create({
    name: `tournament-${tournament.name.toLowerCase().replace(/\s+/g, "-")}`,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: botMember.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages
        ]
      }
    ]
  });

  // Tournament info embed
  const embed = new EmbedBuilder()
    .setTitle(`🏆 ${tournament.name}`)
    .setColor(0x5865f2)
    .addFields(
      { name: "📅 Date", value: tournament.date || "TBA", inline: true },
      { name: "⏰ Time", value: tournament.time || "TBA", inline: true },
      { name: "💰 Prize Pool", value: tournament.prizePool || "TBA", inline: true },
      {
        name: "📜 Description",
        value: tournament.description || "No description provided"
      }
    )
    .setFooter({ text: "Tournament created automatically" })
    .setTimestamp();

  const message = await channel.send({ embeds: [embed] });
  await message.pin();

  return channel.id;
}
