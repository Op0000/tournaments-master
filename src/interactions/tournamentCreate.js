import { randomBytes } from "node:crypto";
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
} from "discord.js";

const COMPONENT_PREFIX = "tcreate:";
const DRAFT_TTL = 30 * 60 * 1000;
const drafts = new Map();

function isAuthorized(interaction, draft) {
  return interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild)
    && interaction.user.id === draft.userId
    && interaction.guildId === draft.guildId;
}

function createDraft(interaction, initialValues = {}) {
  const now = Date.now();
  for (const [token, draft] of drafts) {
    if (draft.expiresAt <= now) drafts.delete(token);
  }
  while (drafts.size >= 500) drafts.delete(drafts.keys().next().value);

  const token = randomBytes(9).toString("hex");
  const draft = {
    guildId: interaction.guildId,
    userId: interaction.user.id,
    expiresAt: now + DRAFT_TTL,
    values: {
      id: "",
      name: "",
      maxslots: 0,
      groups: 0,
      public_listing: false,
      banner_url: "",
      description: "",
      prize: "",
      mode: "solo",
      automation_enabled: false,
      start_at: "",
      start_when_full: false,
      start_when_players: null,
      end_at: "",
      end_after_minutes: null,
    },
  };
  Object.assign(draft.values, initialValues);
  drafts.set(token, draft);
  return { token, draft };
}

function getDraft(token) {
  const draft = drafts.get(token);
  if (!draft || draft.expiresAt <= Date.now()) {
    drafts.delete(token);
    return null;
  }
  return draft;
}

function input(customId, label, options = {}) {
  const builder = new TextInputBuilder()
    .setCustomId(customId)
    .setStyle(options.multiline ? TextInputStyle.Paragraph : TextInputStyle.Short)
    .setRequired(Boolean(options.required))
    .setMaxLength(options.maxLength || 100);
  if (options.placeholder) builder.setPlaceholder(options.placeholder);
  if (options.value !== undefined && options.value !== null && String(options.value).length) {
    builder.setValue(String(options.value).slice(0, options.maxLength || 100));
  }
  const labelBuilder = new LabelBuilder().setLabel(label).setTextInputComponent(builder);
  if (options.description) labelBuilder.setDescription(options.description);
  return labelBuilder;
}

function createModal(token, page, values) {
  const modal = new ModalBuilder()
    .setCustomId(`${COMPONENT_PREFIX}${token}:modal:${page}`)
    .setTitle(page === "details" ? "Tournament Details"
      : page === "capacity" ? "Capacity and Groups"
        : page === "automation" ? "Automation Settings"
          : "End Schedule");

  if (page === "details") {
    modal.addLabelComponents(
      input("name", "Tournament name", { maxLength: 100, value: values.name }),
      input("description", "Description", { maxLength: 1000, value: values.description, multiline: true }),
      input("prize", "Prize or rewards", { maxLength: 500, value: values.prize }),
      input("banner_url", "Banner image URL (Pro+)", { maxLength: 500, value: values.banner_url, placeholder: "https://…" })
    );
  } else if (page === "capacity") {
    modal.addLabelComponents(
      input("maxslots", "Maximum players (0 = unlimited)", { required: true, maxLength: 16, value: values.maxslots }),
      input("groups", "Number of groups (0 = none)", { required: true, maxLength: 16, value: values.groups })
    );
  } else if (page === "automation") {
    modal.addLabelComponents(
      input("public_listing", "Public listing? (yes/no)", { maxLength: 3, value: values.public_listing ? "yes" : "no" }),
      input("automation_enabled", "Enable automation? (yes/no)", { maxLength: 3, value: values.automation_enabled ? "yes" : "no" }),
      input("start_at", "Start at ISO datetime", { maxLength: 40, value: values.start_at }),
      input("start_when_full", "Start when full? (yes/no)", { maxLength: 3, value: values.start_when_full ? "yes" : "no" }),
      input("start_when_players", "Start when player count reaches", { maxLength: 16, value: values.start_when_players })
    );
  } else if (page === "end") {
    modal.addLabelComponents(
      input("end_at", "End at ISO datetime", { maxLength: 40, value: values.end_at }),
      input("end_after_minutes", "End after minutes", { maxLength: 16, value: values.end_after_minutes })
    );
  }
  return modal;
}

function createPanel(token, draft) {
  const values = draft.values;
  const modeMenu = new StringSelectMenuBuilder()
    .setCustomId(`${COMPONENT_PREFIX}${token}:mode`)
    .setPlaceholder("Choose tournament mode")
    .addOptions(
      { label: "Solo", value: "solo", default: values.mode === "solo" },
      { label: "Duo", value: "duo", default: values.mode === "duo" },
      { label: "Squad", value: "squad", default: values.mode === "squad" }
    );
  const setupButtons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:details`).setLabel("Details").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:capacity`).setLabel("Capacity").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:automation`).setLabel("Automation").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:end`).setLabel("End Schedule").setStyle(ButtonStyle.Secondary)
  );
  const actionButtons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:create`).setLabel("Create Tournament").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${COMPONENT_PREFIX}${token}:cancel`).setLabel("Cancel").setStyle(ButtonStyle.Danger)
  );

  const displayName = values.name.trim() || "Not set";
  const displayId = values.id.trim() || "Not set";
  const automation = values.automation_enabled || values.start_at || values.start_when_full
    || values.start_when_players > 0 || values.end_at || values.end_after_minutes > 0;
  return new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `## 🏆 Create Tournament\n` +
      `**ID:** ${displayId === "Not set" ? displayId : `\`${displayId}\``} · **Name:** ${displayName}\n` +
      `**Mode:** ${values.mode.toUpperCase()} · **Players:** ${values.maxslots || "Unlimited"} · **Groups:** ${values.groups}\n` +
      `**Description:** ${values.description ? "Added" : "Not set"} · **Prize:** ${values.prize ? "Added" : "Not set"} · **Banner:** ${values.banner_url ? "Added" : "Not set"}\n` +
      `**Public listing:** ${values.public_listing ? "Yes" : "No"} · **Automation:** ${automation ? "Configured" : "Off"}\n\n` +
      "Complete the sections below, review the summary, then create. You can leave optional settings blank."
    ))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder().addComponents(modeMenu))
    .addActionRowComponents(setupButtons)
    .addActionRowComponents(actionButtons);
}

function panelPayload(token, draft) {
  return {
    components: [createPanel(token, draft)],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
}

function getText(interaction, field) {
  try {
    return interaction.fields.getTextInputValue(field).trim();
  } catch {
    return "";
  }
}

function parseYesNo(value, label) {
  const normalized = value.toLowerCase();
  if (normalized !== "yes" && normalized !== "no") {
    throw new Error(`${label} must be yes or no.`);
  }
  return normalized === "yes";
}

function parseOptionalInteger(value, label, { minimum = 0 } = {}) {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum) {
    throw new Error(`${label} must be a whole number greater than or equal to ${minimum}.`);
  }
  return parsed;
}

function validateDate(value, label) {
  if (value && Number.isNaN(new Date(value).getTime())) {
    throw new Error(`${label} must be a valid ISO datetime.`);
  }
}

function createInteractionWithOptions(interaction, values) {
  const options = {
    getSubcommand: () => "create",
    getString: key => {
      if (key === "tournament_id") return values.id;
      return typeof values[key] === "string" ? values[key] : null;
    },
    getInteger: key => Number.isInteger(values[key]) ? values[key] : null,
    getBoolean: key => typeof values[key] === "boolean" ? values[key] : null,
  };
  return new Proxy(interaction, {
    get(target, property) {
      if (property === "isTournamentCreateWizardSubmit") return true;
      if (property === "options") return options;
      if (property === "reply" || property === "deferReply") {
        return payload => target[property]({ ...payload, ephemeral: true });
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function showTournamentCreateWizard(interaction, initialValues) {
  const { token, draft } = createDraft(interaction, initialValues);
  return interaction.reply({
    ...panelPayload(token, draft),
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
}

export async function handleTournamentCreateComponent(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(COMPONENT_PREFIX)) return false;
  const payload = customId.slice(COMPONENT_PREFIX.length);
  const separator = payload.indexOf(":");
  const token = payload.slice(0, separator);
  const action = payload.slice(separator + 1);
  const draft = getDraft(token);

  if (!draft || !isAuthorized(interaction, draft)) {
    await interaction.reply({
      content: "❌ This creation session is unavailable or belongs to another administrator. Run `/tournament create` again.",
      ephemeral: true,
    });
    return true;
  }
  draft.expiresAt = Date.now() + DRAFT_TTL;

  if (action === "cancel") {
    drafts.delete(token);
    const closed = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent("Tournament creation cancelled.")
    );
    await interaction.update({ components: [closed], flags: MessageFlags.IsComponentsV2 });
  } else if (["details", "capacity", "automation", "end"].includes(action)) {
    await interaction.showModal(createModal(token, action, draft.values));
  } else if (action === "mode" && interaction.isStringSelectMenu()) {
    const mode = interaction.values?.[0];
    if (!["solo", "duo", "squad"].includes(mode)) {
      await interaction.reply({ content: "❌ Choose Solo, Duo, or Squad.", ephemeral: true });
      return true;
    }
    draft.values.mode = mode;
    await interaction.update(panelPayload(token, draft));
  } else if (action === "create") {
    if (!draft.values.id.trim()) {
      await interaction.reply({ content: "❌ A tournament ID is required. Start `/tournament create` and supply `tournament_id`.", ephemeral: true });
      return true;
    }
    const hasSchedule = draft.values.start_at
      || draft.values.start_when_full
      || draft.values.start_when_players > 0
      || draft.values.end_at
      || draft.values.end_after_minutes > 0;
    if (draft.values.start_when_full && draft.values.maxslots <= 0) {
      await interaction.reply({
        content: "❌ Set a positive maximum-player limit before using Start when full.",
        ephemeral: true,
      });
      return true;
    }
    if (draft.values.start_when_players > 0 && draft.values.maxslots > 0
      && draft.values.start_when_players > draft.values.maxslots) {
      await interaction.reply({
        content: "❌ The start player count cannot exceed the tournament's maximum player limit.",
        ephemeral: true,
      });
      return true;
    }
    if (hasSchedule && !draft.values.automation_enabled) {
      await interaction.reply({
        content: "❌ Enable automation in Automation Settings before adding start or end schedules.",
        ephemeral: true,
      });
      return true;
    }
    try {
      validateDate(draft.values.start_at, "Start time");
      validateDate(draft.values.end_at, "End time");
    } catch (error) {
      await interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
      return true;
    }

    const { execute } = await import("../commands/tournament.js");
    await execute(createInteractionWithOptions(interaction, draft.values));
    if (interaction.deferred) drafts.delete(token);
  } else {
    await interaction.reply({ content: "❌ This creation action is no longer available.", ephemeral: true });
  }
  return true;
}

export async function handleTournamentCreateModal(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith(`${COMPONENT_PREFIX}`) || !customId.includes(":modal:")) return false;
  const modalIndex = customId.indexOf(":modal:");
  const token = customId.slice(COMPONENT_PREFIX.length, modalIndex);
  const page = customId.slice(modalIndex + ":modal:".length);
  const draft = getDraft(token);

  if (!draft || !isAuthorized(interaction, draft)) {
    await interaction.reply({
      content: "❌ This creation session is unavailable or belongs to another administrator. Run `/tournament create` again.",
      ephemeral: true,
    });
    return true;
  }
  draft.expiresAt = Date.now() + DRAFT_TTL;

  try {
    if (page === "details") {
      draft.values.name = getText(interaction, "name");
      draft.values.description = getText(interaction, "description");
      draft.values.prize = getText(interaction, "prize");
      draft.values.banner_url = getText(interaction, "banner_url");
    } else if (page === "capacity") {
      const maxslots = parseOptionalInteger(getText(interaction, "maxslots"), "Maximum players") ?? 0;
      const groups = parseOptionalInteger(getText(interaction, "groups"), "Groups") ?? 0;
      draft.values.maxslots = maxslots;
      draft.values.groups = groups;
    } else if (page === "automation") {
      const publicListing = parseYesNo(getText(interaction, "public_listing") || "no", "Public listing");
      const automationEnabled = parseYesNo(getText(interaction, "automation_enabled") || "no", "Automation");
      const startAt = getText(interaction, "start_at");
      const startWhenFull = parseYesNo(getText(interaction, "start_when_full") || "no", "Start when full");
      const startWhenPlayers = parseOptionalInteger(getText(interaction, "start_when_players"), "Start player count") || null;
      validateDate(startAt, "Start time");
      draft.values.public_listing = publicListing;
      draft.values.automation_enabled = automationEnabled;
      draft.values.start_at = startAt;
      draft.values.start_when_full = startWhenFull;
      draft.values.start_when_players = startWhenPlayers;
    } else if (page === "end") {
      const endAt = getText(interaction, "end_at");
      const endAfterMinutes = parseOptionalInteger(getText(interaction, "end_after_minutes"), "End-after minutes") || null;
      validateDate(endAt, "End time");
      draft.values.end_at = endAt;
      draft.values.end_after_minutes = endAfterMinutes;
    } else {
      await interaction.reply({ content: "❌ This creation form is no longer available.", ephemeral: true });
      return true;
    }
  } catch (error) {
    await interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
    return true;
  }

  await interaction.update(panelPayload(token, draft));
  return true;
}
