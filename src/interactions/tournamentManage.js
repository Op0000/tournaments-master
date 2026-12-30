import { createHash } from "node:crypto";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} from "discord.js";
import { loadGuild } from "../storage/guildStore.js";
import { showTournamentSlots } from "./tournamentSlots.js";
import { getTournamentRegisteredPlayerCount } from "../utils/tournamentRoster.js";

const COMPONENT_PREFIX = "tmanage:";

const MANAGE_ACTIONS = [
  { label: "View Players", value: "players", description: "Review tournament registrations" },
  { label: "Kick Player", value: "kick", description: "Remove a registered player" },
  { label: "Set Max Slots", value: "slots", description: "Change the player limit" },
  { label: "Set Groups", value: "groups", description: "Change the number of groups" },
  { label: "Start Tournament", value: "start", description: "Start or share room details" },
  { label: "End Tournament", value: "end", description: "End the tournament and configure cleanup" },
  { label: "Show Triggerer", value: "triggerer", description: "View who last triggered an action" },
  { label: "Share Password", value: "sharepass", description: "Send the tournament password to players" },
];

function getTournamentToken(id) {
  return createHash("sha256").update(id).digest("hex").slice(0, 24);
}

function resolveTournament(interaction, token) {
  const tournaments = loadGuild(interaction.guildId).tournaments || {};
  const matches = Object.entries(tournaments).filter(([id]) => getTournamentToken(id) === token);
  if (matches.length !== 1) return null;
  return { id: matches[0][0], tournament: matches[0][1] };
}

function hasManagePermission(interaction) {
  return Boolean(interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild));
}

function createPanel(tournament, id) {
  const playerCount = getTournamentRegisteredPlayerCount(tournament);
  const slotLimit = tournament.maxSlots === 0 ? "Unlimited" : tournament.maxSlots || 0;
  const status = tournament.lifecycle === "open" ? "🟢 Open"
    : tournament.lifecycle === "started" ? "🟡 Started"
      : "🔴 Ended";
  const token = getTournamentToken(id);
  const select = new StringSelectMenuBuilder()
    .setCustomId(`${COMPONENT_PREFIX}${token}:select`)
    .setPlaceholder("Choose a management action")
    .addOptions(MANAGE_ACTIONS);

  const controls = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:refresh`)
      .setLabel("Refresh")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:close`)
      .setLabel("Close")
      .setStyle(ButtonStyle.Secondary)
  );

  return new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## 🏆 ${tournament.name || id} — Manage\n` +
        `**ID:** \`${id}\` · **Status:** ${status}\n` +
        `**Players:** ${playerCount}/${slotLimit} · **Groups:** ${Number(tournament.groups) || 0}\n` +
        `**Channel:** ${tournament.channelId ? `<#${tournament.channelId}>` : "Not configured"}\n` +
        `**Password:** ${tournament.pass ? "Set" : "Not set"}\n\n` +
        "Choose an action below. Tournament changes are saved immediately."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder().addComponents(select))
    .addActionRowComponents(controls);
}

function componentMessage(tournament, id) {
  return {
    components: [createPanel(tournament, id)],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
}

function modalInput(customId, label, { required = false, maxLength = 100, placeholder } = {}) {
  const input = new TextInputBuilder()
    .setCustomId(customId)
    .setStyle(TextInputStyle.Short)
    .setRequired(required)
    .setMaxLength(maxLength);
  if (placeholder) input.setPlaceholder(placeholder);
  return new LabelBuilder().setLabel(label).setTextInputComponent(input);
}

function createActionModal(token, action) {
  const modal = new ModalBuilder()
    .setCustomId(`${COMPONENT_PREFIX}${token}:modal:${action}`)
    .setTitle(action === "end" ? "End Tournament" : action === "start" ? "Start Tournament" : `Set ${action === "slots" ? "Max Slots" : "Groups"}`);

  if (action === "slots" || action === "groups") {
    modal.addLabelComponents(
      modalInput("number", action === "slots" ? "Maximum players (0 = unlimited)" : "Number of groups (0 = no groups)", {
        required: true,
        maxLength: 16,
        placeholder: "0",
      })
    );
  } else if (action === "start") {
    modal.addLabelComponents(
      modalInput("room_id", "Room ID", { maxLength: 100 }),
      modalInput("room_pass", "Room password", { maxLength: 100 }),
      modalInput("group", "Group (optional)", { maxLength: 20, placeholder: "A, B, 1, 2…" })
    );
  } else {
    modal.addLabelComponents(
      modalInput("remove_players", "Remove players from channel? (yes/no)", { maxLength: 3, placeholder: "no" }),
      modalInput("hide", "Hide from listings after 2 hours? (yes/no)", { maxLength: 3, placeholder: "no" }),
      modalInput("hide_after_minutes", "Hide after minutes (Basic+)", { maxLength: 16 }),
      modalInput("hide_at", "Hide at ISO datetime (Basic+)", { maxLength: 30, placeholder: "2026-03-05T18:30:00Z" })
    );
  }
  return modal;
}

function getModalValue(interaction, id) {
  try {
    return interaction.fields.getTextInputValue(id).trim();
  } catch {
    return "";
  }
}

async function runManageAction(interaction, id, action, values = {}) {
  const supplied = {
    id,
    action,
    number: values.number ?? null,
    user: values.user ?? null,
    room_id: values.room_id ?? null,
    room_pass: values.room_pass ?? null,
    group: values.group ?? null,
    remove_players: values.remove_players ?? null,
    hide: values.hide ?? null,
    hide_after_minutes: values.hide_after_minutes ?? null,
    hide_at: values.hide_at ?? null,
  };
  const options = {
    getSubcommand: () => "manage",
    getString: key => key === "tournament_id" ? supplied.id : supplied[key] ?? null,
    getInteger: key => supplied[key] ?? null,
    getBoolean: key => supplied[key] ?? null,
    getUser: key => key === "user" ? supplied.user : null,
  };
  const forwardedInteraction = new Proxy(interaction, {
    get(target, property) {
      if (property === "isTournamentManageAction") return true;
      if (property === "options") return options;
      if (property === "reply" || property === "deferReply") {
        return payload => target[property]({ ...payload, ephemeral: true });
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  const { execute } = await import("../commands/tournament.js");
  return execute(forwardedInteraction);
}

async function displayKickPrompt(interaction, token) {
  const row = new ActionRowBuilder().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:kickselect`)
      .setPlaceholder("Select the tournament player to remove")
      .setMinValues(1)
      .setMaxValues(1)
  );
  const back = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${COMPONENT_PREFIX}${token}:back`)
      .setLabel("Back to Manage Panel")
      .setStyle(ButtonStyle.Secondary)
  );
  const container = new ContainerBuilder()
    .setAccentColor(0xed4245)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent("## Remove a Player\nSelect a member, then confirm the removal."))
    .addActionRowComponents(row)
    .addActionRowComponents(back);
  return interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
}

export async function showTournamentManagePanel(interaction, tournament, id) {
  return interaction.reply({
    ...componentMessage(tournament, id),
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
}

export async function handleTournamentManageComponent(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(COMPONENT_PREFIX)) return false;
  if (!hasManagePermission(interaction)) {
    await interaction.reply({ content: "❌ Admin only. You need `Manage Guild` permission.", ephemeral: true });
    return true;
  }

  const payload = customId.slice(COMPONENT_PREFIX.length);
  const token = payload.slice(0, payload.indexOf(":"));
  const command = payload.slice(payload.indexOf(":") + 1);
  const resolved = resolveTournament(interaction, token);
  if (!resolved) {
    await interaction.reply({ content: "❌ This tournament panel is no longer available. Run `/tournament manage` again.", ephemeral: true });
    return true;
  }
  const { id, tournament } = resolved;

  if (command === "refresh" || command === "back") {
    await interaction.update(componentMessage(tournament, id));
    return true;
  }
  if (command.startsWith("slots:")) {
    const page = Number(command.slice("slots:".length));
    await showTournamentSlots(interaction, tournament, id, Number.isInteger(page) ? page : 0);
    return true;
  }
  if (command === "close") {
    const closed = new ContainerBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent("Tournament management panel closed."));
    await interaction.update({ components: [closed], flags: MessageFlags.IsComponentsV2 });
    return true;
  }
  if (command === "select") {
    const action = interaction.values?.[0];
    if (!MANAGE_ACTIONS.some(item => item.value === action)) {
      await interaction.reply({ content: "❌ Unknown tournament action.", ephemeral: true });
      return true;
    }
    if (action === "kick") {
      await displayKickPrompt(interaction, token);
    } else if (action === "players") {
      await showTournamentSlots(interaction, tournament, id);
    } else if (["slots", "groups", "start", "end"].includes(action)) {
      await interaction.showModal(createActionModal(token, action));
    } else {
      await runManageAction(interaction, id, action);
    }
    return true;
  }
  if (command === "kickselect" && interaction.isUserSelectMenu()) {
    const userId = interaction.values?.[0];
    if (!userId || !(tournament.players || []).some(player =>
      typeof player === "string" ? player === userId : player?.userId === userId
    )) {
      await interaction.reply({ content: "❌ That member is not registered for this tournament.", ephemeral: true });
      return true;
    }
    const confirmation = new ContainerBuilder()
      .setAccentColor(0xed4245)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## Confirm Player Removal\nRemove <@${userId}> from **${tournament.name}**? This also revokes tournament-channel access.`))
      .addActionRowComponents(new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${COMPONENT_PREFIX}${token}:kickconfirm:${userId}`)
          .setLabel("Confirm Removal")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`${COMPONENT_PREFIX}${token}:back`)
          .setLabel("Cancel")
          .setStyle(ButtonStyle.Secondary)
      ));
    await interaction.update({
      components: [confirmation],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    return true;
  }
  if (command.startsWith("kickconfirm:")) {
    const userId = command.slice("kickconfirm:".length);
    const user = interaction.client.users.cache.get(userId) || { id: userId, tag: `<@${userId}>` };
    await runManageAction(interaction, id, "kick", { user });
    return true;
  }

  await interaction.reply({ content: "❌ This panel action is no longer available.", ephemeral: true });
  return true;
}

export async function handleTournamentManageModal(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(`${COMPONENT_PREFIX}`) || !customId.includes(":modal:")) return false;
  if (!hasManagePermission(interaction)) {
    await interaction.reply({ content: "❌ Admin only. You need `Manage Guild` permission.", ephemeral: true });
    return true;
  }

  const modalIndex = customId.indexOf(":modal:");
  const token = customId.slice(COMPONENT_PREFIX.length, modalIndex);
  const action = customId.slice(modalIndex + ":modal:".length);
  const resolved = resolveTournament(interaction, token);
  if (!resolved) {
    await interaction.reply({ content: "❌ This tournament panel is no longer available. Run `/tournament manage` again.", ephemeral: true });
    return true;
  }

  const { id } = resolved;
  if (action === "slots" || action === "groups") {
    const rawNumber = getModalValue(interaction, "number");
    const number = Number(rawNumber);
    if (!rawNumber || !Number.isSafeInteger(number) || number < 0) {
      await interaction.reply({ content: "❌ Enter a non-negative whole number within the safe integer range.", ephemeral: true });
      return true;
    }
    await runManageAction(interaction, id, action, { number });
  } else if (action === "start") {
    await runManageAction(interaction, id, action, {
      room_id: getModalValue(interaction, "room_id"),
      room_pass: getModalValue(interaction, "room_pass"),
      group: getModalValue(interaction, "group"),
    });
  } else if (action === "end") {
    const rawMinutes = getModalValue(interaction, "hide_after_minutes");
    const hideAfterMinutes = rawMinutes ? Number(rawMinutes) : null;
    if (rawMinutes && (!Number.isInteger(hideAfterMinutes) || hideAfterMinutes < 1)) {
      await interaction.reply({ content: "❌ Hide-after minutes must be a positive whole number.", ephemeral: true });
      return true;
    }
    const hideAt = getModalValue(interaction, "hide_at");
    if (hideAt && Number.isNaN(new Date(hideAt).getTime())) {
      await interaction.reply({ content: "❌ Enter a valid ISO datetime for the hide time.", ephemeral: true });
      return true;
    }
    const removePlayersValue = getModalValue(interaction, "remove_players").toLowerCase();
    const hideValue = getModalValue(interaction, "hide").toLowerCase();
    if (![ "", "yes", "no" ].includes(removePlayersValue) || ![ "", "yes", "no" ].includes(hideValue)) {
      await interaction.reply({ content: "❌ Enter yes or no for the player-removal and hide options.", ephemeral: true });
      return true;
    }
    const isYes = value => value === "yes";
    await runManageAction(interaction, id, action, {
      remove_players: isYes(removePlayersValue),
      hide: isYes(hideValue),
      hide_after_minutes: hideAfterMinutes,
      hide_at: hideAt || null,
    });
  } else {
    await interaction.reply({ content: "❌ This tournament form is no longer available.", ephemeral: true });
  }
  return true;
}
