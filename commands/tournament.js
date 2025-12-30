import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

/* =======================
   COMMAND DEFINITION
======================= */
export const data = new SlashCommandBuilder()
  .setName("tournament")
  .setDescription("Tournament system")

  // CREATE
  .addSubcommand(s =>
    s.setName("create")
      .setDescription("Create a tournament")
      .addStringOption(o => o.setName("id").setRequired(true))
  )

  // LIST
  .addSubcommand(s =>
    s.setName("list")
      .setDescription("List tournaments")
  )

  // JOIN / LEAVE
  .addSubcommand(s =>
    s.setName("join")
      .setDescription("Join a tournament")
      .addStringOption(o => o.setName("id").setRequired(true))
  )
  .addSubcommand(s =>
    s.setName("leave")
      .setDescription("Leave a tournament")
      .addStringOption(o => o.setName("id").setRequired(true))
  )

  // MANAGE PANEL
  .addSubcommand(s =>
    s.setName("manage")
      .setDescription("Admin tournament panel")
      .addStringOption(o => o.setName("id").setRequired(true))
      .addStringOption(o =>
        o.setName("action")
          .setRequired(true)
          .addChoices(
            { name: "View Players", value: "players" },
            { name: "Kick Player", value: "kick" },
            { name: "Set Slots", value: "slots" },
            { name: "Set Groups", value: "groups" },
            { name: "Start", value: "start" },
            { name: "End", value: "end" }
          )
      )
      .addUserOption(o =>
        o.setName("user")
          .setDescription("Required for kick")
      )
      .addIntegerOption(o =>
        o.setName("number")
          .setDescription("Slots / Groups value")
      )
  )

  // ANNOUNCE
  .addSubcommand(s =>
    s.setName("announce")
      .setDescription("Announce tournament")
      .addStringOption(o => o.setName("id").setRequired(true))
      .addChannelOption(o => o.setName("channel").setRequired(true))
      .addStringOption(o => o.setName("message"))
  );

/* =======================
   EXECUTION
======================= */
export async function execute(interaction) {
  const guildData = loadGuild(interaction.guildId);
  guildData.tournaments ??= {};

  const sub = interaction.options.getSubcommand();

  /* ---------- CREATE ---------- */
  if (sub === "create") {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild))
      return interaction.reply({ content: "Admin only." });

    const id = interaction.options.getString("id");
    if (guildData.tournaments[id])
      return interaction.reply({ content: "Tournament already exists." });

    guildData.tournaments[id] = {
      id,
      lifecycle: "open",
      maxSlots: 0,
      groups: 0,
      players: [],
    };

    saveGuild(interaction.guildId, guildData);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("🏆 Tournament Created")
          .setDescription(`ID: **${id}**`)
      ]
    });
  }

  /* ---------- LIST ---------- */
  if (sub === "list") {
    const list = Object.values(guildData.tournaments);
    if (!list.length)
      return interaction.reply({ content: "No tournaments found." });

    return interaction.reply({
      embeds: list.map(t =>
        new EmbedBuilder()
          .setTitle(`🏆 ${t.id}`)
          .addFields(
            { name: "Status", value: t.lifecycle, inline: true },
            { name: "Players", value: `${t.players.length}`, inline: true }
          )
      )
    });
  }

  /* ---------- JOIN ---------- */
  if (sub === "join") {
    const id = interaction.options.getString("id");
    const t = guildData.tournaments[id];
    if (!t) return interaction.reply({ content: "Invalid tournament." });

    if (t.players.includes(interaction.user.id))
      return interaction.reply({ content: "Already joined." });

    if (t.maxSlots && t.players.length >= t.maxSlots)
      return interaction.reply({ content: "Tournament full." });

    t.players.push(interaction.user.id);
    saveGuild(interaction.guildId, guildData);

    return interaction.reply({ content: "✅ Joined tournament." });
  }

  /* ---------- LEAVE ---------- */
  if (sub === "leave") {
    const id = interaction.options.getString("id");
    const t = guildData.tournaments[id];
    if (!t) return interaction.reply({ content: "Invalid tournament." });

    t.players = t.players.filter(p => p !== interaction.user.id);
    saveGuild(interaction.guildId, guildData);

    return interaction.reply({ content: "❌ Left tournament." });
  }

  /* ---------- MANAGE ---------- */
  if (sub === "manage") {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild))
      return interaction.reply({ content: "Admin only." });

    const id = interaction.options.getString("id");
    const action = interaction.options.getString("action");
    const t = guildData.tournaments[id];
    if (!t) return interaction.reply({ content: "Invalid tournament." });

    if (action === "players") {
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle(`Players | ${id}`)
            .setDescription(
              t.players.length
                ? t.players.map(p => `<@${p}>`).join("\n")
                : "No players"
            )
        ]
      });
    }

    if (action === "kick") {
      const user = interaction.options.getUser("user");
      if (!user) return interaction.reply({ content: "User required." });

      t.players = t.players.filter(p => p !== user.id);
      saveGuild(interaction.guildId, guildData);
      return interaction.reply({ content: `🚫 Kicked ${user.tag}` });
    }

    if (action === "slots") {
      t.maxSlots = interaction.options.getInteger("number") ?? 0;
      saveGuild(interaction.guildId, guildData);
      return interaction.reply({ content: "Slots updated." });
    }

    if (action === "groups") {
      t.groups = interaction.options.getInteger("number") ?? 0;
      saveGuild(interaction.guildId, guildData);
      return interaction.reply({ content: "Groups updated." });
    }

    if (action === "start") {
      t.lifecycle = "started";
      saveGuild(interaction.guildId, guildData);
      return interaction.reply({ content: "🚀 Tournament started." });
    }

    if (action === "end") {
      t.lifecycle = "ended";
      saveGuild(interaction.guildId, guildData);
      return interaction.reply({ content: "🏁 Tournament ended." });
    }
  }

  /* ---------- ANNOUNCE ---------- */
  if (sub === "announce") {
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild))
      return interaction.reply({ content: "Admin only." });

    const id = interaction.options.getString("id");
    const channel = interaction.options.getChannel("channel");
    const msg = interaction.options.getString("message") ?? `Tournament **${id}** update`;

    await channel.send({
      embeds: [new EmbedBuilder().setTitle("📢 Tournament Announcement").setDescription(msg)]
    });

    return interaction.reply({ content: "Announcement sent." });
  }
}