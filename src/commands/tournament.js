import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

/* =======================
   COMMAND DEFINITION
======================= */
export const data = new SlashCommandBuilder()
  .setName("tournament")
  .setDescription("🏆 Tournament management system")

  // CREATE
  .addSubcommand(s =>
    s.setName("create")
      .setDescription("Create a new tournament")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID (unique identifier)")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("name")
          .setDescription("Tournament name (optional)")
          .setRequired(false)
      )
      .addIntegerOption(o =>
        o.setName("maxslots")
          .setDescription("Maximum players (0 = unlimited)")
          .setMinValue(0)
      )
      .addIntegerOption(o =>
        o.setName("groups")
          .setDescription("Number of groups")
      )
  )

  // LIST
  .addSubcommand(s =>
    s.setName("list")
      .setDescription("List all tournaments")
      .addStringOption(o =>
        o.setName("filter")
          .setDescription("Filter by status")
          .addChoices(
            { name: "Open", value: "open" },
            { name: "Started", value: "started" },
            { name: "Ended", value: "ended" }
          )
      )
  )

  // VIEW
  .addSubcommand(s =>
    s.setName("view")
      .setDescription("View tournament details")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
  )

  // JOIN / LEAVE
  .addSubcommand(s =>
    s.setName("join")
      .setDescription("Join a tournament")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
  )
  .addSubcommand(s =>
    s.setName("leave")
      .setDescription("Leave a tournament")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
  )

  // MANAGE PANEL
  .addSubcommand(s =>
    s.setName("manage")
      .setDescription("Admin tournament management")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("action")
          .setDescription("Action to perform")
          .setRequired(true)
          .addChoices(
            { name: "View Players", value: "players" },
            { name: "Kick Player", value: "kick" },
            { name: "Set Max Slots", value: "slots" },
            { name: "Set Groups", value: "groups" },
            { name: "Start Tournament", value: "start" },
            { name: "End Tournament", value: "end" }
          )
      )
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Player to kick (required for kick action)")
      )
      .addIntegerOption(o =>
        o.setName("number")
          .setDescription("Value for slots/groups")
          .setMinValue(0)
      )
  )

  // ANNOUNCE
  .addSubcommand(s =>
    s.setName("announce")
      .setDescription("Announce tournament to channel")
      .addStringOption(o =>
        o.setName("id")
          .setDescription("Tournament ID")
          .setRequired(true)
      )
      .addChannelOption(o =>
        o.setName("channel")
          .setDescription("Channel to announce in")
          .setRequired(true)
      )
      .addStringOption(o =>
        o.setName("message")
          .setDescription("Custom announcement message")
      )
  );

/* =======================
   EXECUTION
======================= */
export async function execute(interaction) {
  try {
    const guildData = loadGuild(interaction.guildId);
    
    // Ensure required properties exist
    if (!guildData.tournaments) guildData.tournaments = {};
    if (!guildData.points) guildData.points = {};

    const sub = interaction.options.getSubcommand();

    const createEmbed = () =>
      new EmbedBuilder()
        .setAuthor({ name: "🏆 Tournament System" });

    /* ---------- CREATE ---------- */
    if (sub === "create") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      const id = interaction.options.getString("id").trim();
      const name = interaction.options.getString("name")?.trim() || id;
      const maxSlots = interaction.options.getInteger("maxslots") ?? 0;
      const groups = interaction.options.getInteger("groups") ?? 0;
      const channel = await createTournamentChannel(
       interaction.guild,
       tournamentName,
       interaction.user.id
       );

// SAVE channel.id
      tournament.channelId = channel.id;

      if (!id) {
        return interaction.reply({
          content: "❌ Tournament ID cannot be empty.",
          ephemeral: true,
        });
      }

      if (guildData.tournaments[id]) {
        return interaction.reply({
          content: `❌ Tournament **${id}** already exists.`,
          ephemeral: true,
        });
      }

      guildData.tournaments[id] = {
        id,
        name,
        lifecycle: "open",
        maxSlots,
        groups,
        players: [],
        createdAt: new Date().toISOString(),
      };

      saveGuild(interaction.guildId, guildData);

      const embed = createEmbed()
        .setTitle("✅ Tournament Created")
        .setColor(0x57f287)
        .addFields(
          { name: "Tournament ID", value: `\`${id}\``, inline: true },
          { name: "Tournament Name", value: name, inline: true },
          { name: "Status", value: "🟢 Open", inline: true },
          { name: "Max Players", value: maxSlots === 0 ? "Unlimited" : maxSlots.toString(), inline: true },
          { name: "Groups", value: groups.toString(), inline: true },
          { name: "Players", value: "0", inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- LIST ---------- */
    if (sub === "list") {
      const filter = interaction.options.getString("filter");
      const tournaments = Object.values(guildData.tournaments || {});
      const filtered = filter
        ? tournaments.filter(t => t?.lifecycle === filter)
        : tournaments;

      if (!filtered.length) {
        return interaction.reply({
          content: filter
            ? `❌ No tournaments found with status: **${filter}**`
            : "❌ No tournaments found in this server.",
          ephemeral: true,
        });
      }

      const embed = createEmbed()
        .setTitle("🏆 Tournaments")
        .setColor(0x5865f2)
        .setDescription(
          filtered
            .map(
              t =>
                `**${t?.name || t?.id}** \`${t?.id}\`\n` +
                `Status: ${t?.lifecycle === "open" ? "🟢 Open" : t?.lifecycle === "started" ? "🟡 Started" : "🔴 Ended"} | Players: ${(t?.players?.length || 0)}/${t?.maxSlots === 0 ? "∞" : t?.maxSlots || 0}`
            )
            .join("\n\n")
        )
        .setFooter({ text: `Total: ${filtered.length} tournament(s)` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- VIEW ---------- */
    if (sub === "view") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const statusEmoji =
        t.lifecycle === "open"
          ? "🟢"
          : t.lifecycle === "started"
            ? "🟡"
            : "🔴";

      const embed = createEmbed()
        .setTitle(`🏆 ${t.name || t.id}`)
        .setColor(0x5865f2)
        .addFields(
          { name: "ID", value: `\`${t.id}\``, inline: true },
          { name: "Status", value: `${statusEmoji} ${(t.lifecycle || "unknown").toUpperCase()}`, inline: true },
          { name: "Players", value: `${t.players?.length || 0}/${t.maxSlots === 0 ? "Unlimited" : t.maxSlots || 0}`, inline: true },
          { name: "Groups", value: (t.groups || 0).toString(), inline: true },
          { name: "Created", value: t.createdAt ? `<t:${Math.floor(new Date(t.createdAt).getTime() / 1000)}:R>` : "Unknown", inline: true }
        );

      if (t.players && t.players.length > 0) {
        const playerList = t.players
          .slice(0, 10)
          .map((id, i) => `${i + 1}. <@${id}>`)
          .join("\n");

        embed.addFields({
          name: `Players (${t.players.length})`,
          value: playerList + (t.players.length > 10 ? `\n... and ${t.players.length - 10} more` : ""),
        });
      }

      embed.setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- JOIN ---------- */
    if (sub === "join") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      if (t.lifecycle !== "open") {
        return interaction.reply({
          content: `❌ This tournament is no longer open (Status: ${t.lifecycle}).`,
          ephemeral: true,
        });
      }

      if (t.players && t.players.includes(interaction.user.id)) {
        return interaction.reply({
          content: `❌ You are already registered for **${t.name}**.`,
          ephemeral: true,
        });
      }

      if (t.maxSlots > 0 && (t.players?.length || 0) >= t.maxSlots) {
        return interaction.reply({
          content: `❌ Tournament **${t.name}** is full (${t.players?.length || 0}/${t.maxSlots} players).`,
          ephemeral: true,
        });
      }

      if (!t.players) t.players = [];
      t.players.push(interaction.user.id);
      saveGuild(interaction.guildId, guildData);

      const embed = createEmbed()
        .setTitle("✅ Joined Tournament")
        .setColor(0x57f287)
        .addFields(
          { name: "Tournament", value: t.name, inline: true },
          { name: "Total Players", value: `${t.players.length}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`, inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- LEAVE ---------- */
    if (sub === "leave") {
      const id = interaction.options.getString("id").trim();
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      if (!t.players || !t.players.includes(interaction.user.id)) {
        return interaction.reply({
          content: `❌ You are not registered for **${t.name}**.`,
          ephemeral: true,
        });
      }

      t.players = t.players.filter(p => p !== interaction.user.id);
      saveGuild(interaction.guildId, guildData);

      const embed = createEmbed()
        .setTitle("✅ Left Tournament")
        .setColor(0x57f287)
        .addFields(
          { name: "Tournament", value: t.name, inline: true },
          { name: "Remaining Players", value: `${t.players.length}/${t.maxSlots === 0 ? "∞" : t.maxSlots}`, inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    /* ---------- MANAGE ---------- */
    if (sub === "manage") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      const id = interaction.options.getString("id").trim();
      const action = interaction.options.getString("action");
      const t = guildData.tournaments[id];

      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const embed = createEmbed().setTitle(`🏆 ${t.name} - Manage`);

      /* ---- View Players ---- */
      if (action === "players") {
        if (!t.players || t.players.length === 0) {
          return interaction.reply({
            content: `ℹ️ No players registered for **${t.name}**.`,
            ephemeral: true,
          });
        }

        const playerList = t.players
          .slice(0, 25)
          .map((id, i) => `${i + 1}. <@${id}>`)
          .join("\n");

        embed
          .setColor(0x5865f2)
          .setDescription(playerList)
          .setFooter({
            text: `Total: ${t.players.length} player(s)${t.players.length > 25 ? ` | Showing first 25` : ""}`,
          })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Kick Player ---- */
      if (action === "kick") {
        const user = interaction.options.getUser("user");
        if (!user) {
          return interaction.reply({
            content: "❌ Please specify a user to kick.",
            ephemeral: true,
          });
        }

        if (!t.players || !t.players.includes(user.id)) {
          return interaction.reply({
            content: `❌ **${user.tag}** is not registered for this tournament.`,
            ephemeral: true,
          });
        }

        t.players = t.players.filter(p => p !== user.id);
        saveGuild(interaction.guildId, guildData);

        embed
          .setColor(0xed4245)
          .setDescription(`**${user.tag}** has been removed from the tournament.`)
          .addFields({ name: "Action", value: "Player Kicked", inline: true })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Set Slots ---- */
      if (action === "slots") {
        const slots = interaction.options.getInteger("number");
        if (slots === null || slots === undefined) {
          return interaction.reply({
            content: "❌ Please specify the number of slots.",
            ephemeral: true,
          });
        }

        t.maxSlots = slots;
        saveGuild(interaction.guildId, guildData);

        embed
          .setColor(0x57f287)
          .setDescription(`Max slots updated for **${t.name}**.`)
          .addFields(
            { name: "Max Slots", value: slots === 0 ? "Unlimited" : slots.toString(), inline: true },
            { name: "Current Players", value: `${t.players?.length || 0}`, inline: true }
          )
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Set Groups ---- */
      if (action === "groups") {
        const groups = interaction.options.getInteger("number");
        if (groups === null || groups === undefined) {
          return interaction.reply({
            content: "❌ Please specify the number of groups.",
            ephemeral: true,
          });
        }

        t.groups = groups;
        saveGuild(interaction.guildId, guildData);

        embed
          .setColor(0x57f287)
          .setDescription(`Groups updated for **${t.name}**.`)
          .addFields({ name: "Groups", value: groups.toString(), inline: true })
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- Start ---- */
      if (action === "start") {
        if (t.lifecycle !== "open") {
          return interaction.reply({
            content: `❌ Cannot start tournament with status: **${t.lifecycle}**.`,
            ephemeral: true,
          });
        }

        t.lifecycle = "started";
        saveGuild(interaction.guildId, guildData);

        embed
          .setColor(0xfee75c)
          .setTitle(`🏆 ${t.name} - Started`)
          .setDescription("Tournament has been started!")
          .addFields(
            { name: "Status", value: "🟡 Started", inline: true },
            { name: "Players", value: (t.players?.length || 0).toString(), inline: true }
          )
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }

      /* ---- End ---- */
      if (action === "end") {
        if (t.lifecycle !== "started") {
          return interaction.reply({
            content: `❌ Cannot end tournament that hasn't started yet.`,
            ephemeral: true,
          });
        }

        t.lifecycle = "ended";
        saveGuild(interaction.guildId, guildData);

        embed
          .setColor(0x57f287)
          .setTitle(`🏆 ${t.name} - Ended`)
          .setDescription("Tournament has been concluded!")
          .addFields(
            { name: "Status", value: "🔴 Ended", inline: true },
            { name: "Final Players", value: (t.players?.length || 0).toString(), inline: true }
          )
          .setTimestamp();

        return interaction.reply({ embeds: [embed] });
      }
    }

    /* ---------- ANNOUNCE ---------- */
    if (sub === "announce") {
      if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          content: "❌ Admin only. You need `Manage Guild` permission.",
          ephemeral: true,
        });
      }

      const id = interaction.options.getString("id").trim();
      const channel = interaction.options.getChannel("channel");
      const customMsg = interaction.options.getString("message");

      const t = guildData.tournaments[id];
      if (!t) {
        return interaction.reply({
          content: `❌ Tournament **${id}** not found.`,
          ephemeral: true,
        });
      }

      const statusEmoji =
        t.lifecycle === "open"
          ? "🟢"
          : t.lifecycle === "started"
            ? "🟡"
            : "🔴";

      const announceEmbed = new EmbedBuilder()
        .setTitle(`🏆 ${t.name}`)
        .setColor(0x5865f2)
        .setDescription(customMsg || `Tournament **${t.name}** is now available!`)
        .addFields(
          { name: "Status", value: `${statusEmoji} ${(t.lifecycle || "unknown").toUpperCase()}`, inline: true },
          { name: "Players", value: `${t.players?.length || 0}/${t.maxSlots === 0 ? "∞" : t.maxSlots || 0}`, inline: true }
        )
        .setFooter({ text: "React to join or use /tournament join" })
        .setTimestamp();

      try {
        await channel.send({ embeds: [announceEmbed] });

        const confirmEmbed = createEmbed()
          .setTitle("✅ Announcement Sent")
          .setColor(0x57f287)
          .setDescription(`Announcement posted to <#${channel.id}>`)
          .addFields({ name: "Tournament", value: t.name, inline: true })
          .setTimestamp();

        return interaction.reply({ embeds: [confirmEmbed] });
      } catch (error) {
        console.error("Announce error:", error);
        return interaction.reply({
          content: `❌ Failed to post announcement. Check my permissions in <#${channel.id}>.`,
          ephemeral: true,
        });
      }
    }
  } catch (error) {
    console.error("Tournament command error:", error);
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ An error occurred.", ephemeral: true });
      }
    } catch (e) {
      console.error("Failed to reply:", e);
    }
  }
}
async function createTournamentChannel(guild, tournamentName, organizerId) {
  const channel = await guild.channels.create({
    name: `tournament-${tournamentName.toLowerCase().replace(/\s+/g, '-')}`,
    type: 0, // GUILD_TEXT
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: ['ViewChannel'],
      },
      {
        id: organizerId,
        allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'],
      }
    ],
  });

  return channel;
}
