import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  AttachmentBuilder
} from "discord.js";
import {
  createScrim,
  getScrims,
  getScrim,
  updateScrim,
  deleteScrim,
  addTeamToScrim,
  removeTeamFromScrim,
  replaceScrimMatches,
  createManualScrimMatch,
  submitScrimMatchResult,
  reviewScrimMatchResult,
  getScrimTeamSize
} from "../storage/guildStore.js";
import { checkLimitGate, checkFeatureGate } from "../premium/featureGates.js";
import { generateScrimFixtures } from "../utils/scrimFixtures.js";

function parseTeammates(raw) {
  return String(raw || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean)
    .map(value => value.replace(/[<@!>]/g, ""));
}

function isAdmin(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) === true;
}

function isAdminOrOrganizer(interaction, scrim) {
  if (isAdmin(interaction)) return true;
  return scrim?.organizerId === interaction.user.id;
}

function buildScrimOverviewEmbed(scrim) {
  const pendingResults = (scrim.matches || []).filter(match => match.status === "submitted").length;
  const confirmedResults = (scrim.matches || []).filter(match => match.status === "confirmed").length;

  return new EmbedBuilder()
    .setTitle(`🎯 Scrim: ${scrim.name}`)
    .setColor(0x5865f2)
    .addFields(
      { name: "ID", value: `\`${scrim.id}\``, inline: true },
      { name: "Mode", value: String(scrim.mode || "solo").toUpperCase(), inline: true },
      { name: "Status", value: String(scrim.lifecycle || "open").toUpperCase(), inline: true },
      { name: "Fixture Format", value: String(scrim.fixtureFormat || "manual").replace(/_/g, " "), inline: true },
      { name: "Teams", value: `${(scrim.teams || []).length}${scrim.maxTeams ? `/${scrim.maxTeams}` : ""}`, inline: true },
      { name: "Matches", value: `${(scrim.matches || []).length}`, inline: true },
      { name: "Pending Result Reviews", value: `${pendingResults}`, inline: true },
      { name: "Confirmed Results", value: `${confirmedResults}`, inline: true }
    )
    .setDescription(scrim.description || "No description provided.")
    .setTimestamp();
}

function getTeamForLeader(scrim, leaderId) {
  return (scrim.teams || []).find(team => team.leaderId === leaderId) || null;
}

function formatMatch(match) {
  return `\`${match.id}\` • ${match.teamAId} vs ${match.teamBId} • ${match.status}`;
}

function createScrimCsv(scrim) {
  const headers = [
    "Scrim ID",
    "Scrim Name",
    "Mode",
    "Lifecycle",
    "Fixture Format",
    "Team ID",
    "Team Name",
    "Leader ID",
    "Members",
    "Match ID",
    "Match Team A",
    "Match Team B",
    "Match Status",
    "Winner Team ID"
  ];

  const rows = [];
  const teams = scrim.teams || [];
  const matches = scrim.matches || [];

  if (teams.length === 0 && matches.length === 0) {
    rows.push([
      scrim.id,
      scrim.name,
      scrim.mode,
      scrim.lifecycle,
      scrim.fixtureFormat,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      ""
    ]);
  }

  for (const team of teams) {
    rows.push([
      scrim.id,
      scrim.name,
      scrim.mode,
      scrim.lifecycle,
      scrim.fixtureFormat,
      team.id,
      team.name,
      team.leaderId,
      (team.members || []).join(";"),
      "",
      "",
      "",
      "",
      ""
    ]);
  }

  for (const match of matches) {
    rows.push([
      scrim.id,
      scrim.name,
      scrim.mode,
      scrim.lifecycle,
      scrim.fixtureFormat,
      "",
      "",
      "",
      "",
      match.id,
      match.teamAId,
      match.teamBId,
      match.status,
      match.result?.winnerTeamId || ""
    ]);
  }

  const escape = value => {
    const text = String(value ?? "");
    if (/[",\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  return [headers, ...rows].map(row => row.map(escape).join(",")).join("\n");
}

export const data = new SlashCommandBuilder()
  .setName("scrim")
  .setDescription("🎯 Scrims management system")

  .addSubcommand(sub =>
    sub
      .setName("create")
      .setDescription("Create a new scrim")
      .addStringOption(option => option.setName("id").setDescription("Unique scrim ID").setRequired(true))
      .addStringOption(option =>
        option
          .setName("mode")
          .setDescription("Team mode")
          .setRequired(true)
          .addChoices(
            { name: "Solo", value: "solo" },
            { name: "Duo", value: "duo" },
            { name: "Squad", value: "squad" }
          )
      )
      .addStringOption(option =>
        option
          .setName("fixture_format")
          .setDescription("Fixture type")
          .setRequired(true)
          .addChoices(
            { name: "Round Robin", value: "round_robin" },
            { name: "Single Elimination", value: "single_elimination" },
            { name: "Manual", value: "manual" }
          )
      )
      .addStringOption(option => option.setName("name").setDescription("Scrim name").setRequired(false))
      .addIntegerOption(option => option.setName("max_teams").setDescription("Maximum teams (0 = unlimited)").setMinValue(0))
      .addStringOption(option => option.setName("description").setDescription("Scrim description"))
      .addBooleanOption(option => option.setName("automation_enabled").setDescription("Enable automation for this scrim"))
      .addStringOption(option => option.setName("start_at").setDescription("ISO start timestamp"))
      .addStringOption(option => option.setName("end_at").setDescription("ISO end timestamp"))
  )

  .addSubcommand(sub =>
    sub
      .setName("list")
      .setDescription("List all scrims")
      .addStringOption(option =>
        option
          .setName("filter")
          .setDescription("Filter by lifecycle")
          .addChoices(
            { name: "Open", value: "open" },
            { name: "Started", value: "started" },
            { name: "Ended", value: "ended" }
          )
      )
  )

  .addSubcommand(sub =>
    sub
      .setName("view")
      .setDescription("View scrim details")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
  )

  .addSubcommand(sub =>
    sub
      .setName("join")
      .setDescription("Register your team in a scrim")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option => option.setName("team_id").setDescription("Team ID").setRequired(true))
      .addStringOption(option => option.setName("team_name").setDescription("Team display name").setRequired(false))
      .addStringOption(option =>
        option
          .setName("teammates")
          .setDescription("Comma separated teammate user IDs/mentions (exclude yourself)")
          .setRequired(false)
      )
  )

  .addSubcommand(sub =>
    sub
      .setName("leave")
      .setDescription("Leave a scrim with your team")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option => option.setName("team_id").setDescription("Team ID (optional if you are team leader)").setRequired(false))
  )

  .addSubcommand(sub =>
    sub
      .setName("fixtures")
      .setDescription("Manage fixtures for a scrim")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option =>
        option
          .setName("action")
          .setDescription("Fixture action")
          .setRequired(true)
          .addChoices(
            { name: "Generate", value: "generate" },
            { name: "List", value: "list" },
            { name: "Create Manual Match", value: "manual" }
          )
      )
      .addStringOption(option => option.setName("team_a").setDescription("Team A ID for manual match").setRequired(false))
      .addStringOption(option => option.setName("team_b").setDescription("Team B ID for manual match").setRequired(false))
      .addIntegerOption(option => option.setName("round").setDescription("Round number for manual match").setMinValue(1))
  )

  .addSubcommand(sub =>
    sub
      .setName("report")
      .setDescription("Submit a match result")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option => option.setName("match_id").setDescription("Match ID").setRequired(true))
      .addStringOption(option => option.setName("winner_team_id").setDescription("Winner team ID").setRequired(true))
      .addStringOption(option => option.setName("notes").setDescription("Optional result notes"))
  )

  .addSubcommand(sub =>
    sub
      .setName("confirm")
      .setDescription("Confirm or reject a submitted result")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option => option.setName("match_id").setDescription("Match ID").setRequired(true))
      .addStringOption(option =>
        option
          .setName("decision")
          .setDescription("Review decision")
          .setRequired(true)
          .addChoices(
            { name: "Confirm", value: "confirm" },
            { name: "Reject", value: "reject" }
          )
      )
      .addStringOption(option => option.setName("reason").setDescription("Reason when rejecting").setRequired(false))
  )

  .addSubcommand(sub =>
    sub
      .setName("manage")
      .setDescription("Admin scrim management")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
      .addStringOption(option =>
        option
          .setName("action")
          .setDescription("Management action")
          .setRequired(true)
          .addChoices(
            { name: "View Teams", value: "view_teams" },
            { name: "Remove Team", value: "remove_team" },
            { name: "Set Max Teams", value: "set_max_teams" },
            { name: "Set Fixture Format", value: "set_fixture_format" },
            { name: "Delete Scrim", value: "delete" }
          )
      )
      .addStringOption(option => option.setName("team_id").setDescription("Team ID (for remove team)").setRequired(false))
      .addIntegerOption(option => option.setName("number").setDescription("Number value (for max teams)").setMinValue(0))
      .addStringOption(option =>
        option
          .setName("fixture_format")
          .setDescription("New fixture format")
          .addChoices(
            { name: "Round Robin", value: "round_robin" },
            { name: "Single Elimination", value: "single_elimination" },
            { name: "Manual", value: "manual" }
          )
      )
  )

  .addSubcommand(sub =>
    sub
      .setName("start")
      .setDescription("Start a scrim")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
  )

  .addSubcommand(sub =>
    sub
      .setName("end")
      .setDescription("End a scrim")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
  )

  .addSubcommand(sub =>
    sub
      .setName("export")
      .setDescription("Export scrim teams and matches as CSV")
      .addStringOption(option => option.setName("id").setDescription("Scrim ID").setRequired(true))
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  if (!guildId) {
    return interaction.reply({ content: "❌ This command must be used in a server.", ephemeral: true });
  }

  if (sub === "create") {
    if (!isAdmin(interaction)) {
      return interaction.reply({ content: "❌ You need Manage Server permission to create scrims.", ephemeral: true });
    }

    const limitCheck = checkLimitGate(guildId, "maxActiveScrims");
    if (!limitCheck.allowed) {
      return interaction.reply({ content: limitCheck.message || "❌ Scrim limit reached.", ephemeral: true });
    }

    const mode = interaction.options.getString("mode", true);
    const fixtureFormat = interaction.options.getString("fixture_format", true);
    const automationEnabled = interaction.options.getBoolean("automation_enabled") || false;
    const startAt = interaction.options.getString("start_at");
    const endAt = interaction.options.getString("end_at");

    if (automationEnabled) {
      const gate = checkFeatureGate(guildId, "scrimAutomation");
      if (!gate.allowed) {
        return interaction.reply({ content: gate.message, ephemeral: true });
      }
    }

    const scrim = createScrim(guildId, {
      id: interaction.options.getString("id", true),
      name: interaction.options.getString("name") || undefined,
      mode,
      fixtureFormat,
      maxTeams: interaction.options.getInteger("max_teams") || 0,
      description: interaction.options.getString("description") || "",
      organizerId: interaction.user.id,
      automation: {
        enabled: automationEnabled,
        startAt: startAt || null,
        endAt: endAt || null
      }
    });

    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim already exists or data is invalid.", ephemeral: true });
    }

    return interaction.reply({ embeds: [buildScrimOverviewEmbed(scrim)] });
  }

  if (sub === "list") {
    const filter = interaction.options.getString("filter");
    const scrims = getScrims(guildId).filter(scrim => {
      if (!scrim || scrim.archived) return false;
      if (!filter) return true;
      return scrim.lifecycle === filter;
    });

    if (scrims.length === 0) {
      return interaction.reply({ content: "ℹ️ No scrims found for the selected filter.", ephemeral: true });
    }

    const lines = scrims.slice(0, 20).map(scrim => {
      const teamsCount = (scrim.teams || []).length;
      const matchesCount = (scrim.matches || []).length;
      return `• **${scrim.name}** (\`${scrim.id}\`) • ${scrim.lifecycle.toUpperCase()} • Teams: ${teamsCount}${scrim.maxTeams ? `/${scrim.maxTeams}` : ""} • Matches: ${matchesCount}`;
    });

    const embed = new EmbedBuilder()
      .setTitle("🎯 Scrims")
      .setColor(0x5865f2)
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Showing ${Math.min(scrims.length, 20)} of ${scrims.length} scrims` });

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  if (sub === "view") {
    const scrim = getScrim(guildId, interaction.options.getString("id", true));
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    return interaction.reply({ embeds: [buildScrimOverviewEmbed(scrim)], ephemeral: true });
  }

  if (sub === "join") {
    const scrimId = interaction.options.getString("id", true);
    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    const teamLimitCheck = checkLimitGate(guildId, "maxTeamsPerScrim", (scrim.teams || []).length);
    if (!teamLimitCheck.allowed) {
      return interaction.reply({ content: teamLimitCheck.message || "❌ Team limit reached for this scrim.", ephemeral: true });
    }

    const teammates = parseTeammates(interaction.options.getString("teammates"));
    const requiredSize = getScrimTeamSize(scrim.mode);

    if (requiredSize > 1 && teammates.length !== requiredSize - 1) {
      return interaction.reply({
        content: `❌ ${scrim.mode.toUpperCase()} mode requires exactly ${requiredSize - 1} teammate(s) (excluding you).`,
        ephemeral: true
      });
    }

    if (requiredSize === 1 && teammates.length > 0) {
      return interaction.reply({ content: "❌ SOLO mode does not allow teammates.", ephemeral: true });
    }

    const result = addTeamToScrim(guildId, scrimId, {
      teamId: interaction.options.getString("team_id", true),
      name: interaction.options.getString("team_name") || interaction.options.getString("team_id", true),
      leaderId: interaction.user.id,
      members: teammates
    });

    if (!result.ok) {
      return interaction.reply({ content: `❌ ${result.error}`, ephemeral: true });
    }

    return interaction.reply({
      content: `✅ Team **${result.team.name}** joined **${result.scrim.name}** successfully.`,
      ephemeral: true
    });
  }

  if (sub === "leave") {
    const scrimId = interaction.options.getString("id", true);
    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    const explicitTeamId = interaction.options.getString("team_id");
    const teamId = explicitTeamId || getTeamForLeader(scrim, interaction.user.id)?.id;

    if (!teamId) {
      return interaction.reply({ content: "❌ Team not found. Provide team_id or run this as the team leader.", ephemeral: true });
    }

    const team = (scrim.teams || []).find(entry => entry.id === teamId);
    if (!team) {
      return interaction.reply({ content: "❌ Team not found in this scrim.", ephemeral: true });
    }

    if (!isAdminOrOrganizer(interaction, scrim) && team.leaderId !== interaction.user.id) {
      return interaction.reply({ content: "❌ Only the team leader, organizer, or admin can remove this team.", ephemeral: true });
    }

    const removed = removeTeamFromScrim(guildId, scrimId, teamId);
    if (!removed) {
      return interaction.reply({ content: "❌ Failed to remove team.", ephemeral: true });
    }

    return interaction.reply({ content: `✅ Team \`${teamId}\` removed from **${scrim.name}**.`, ephemeral: true });
  }

  if (sub === "fixtures") {
    const scrimId = interaction.options.getString("id", true);
    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    const action = interaction.options.getString("action", true);

    if (action === "list") {
      const matches = scrim.matches || [];
      if (!matches.length) {
        return interaction.reply({ content: "ℹ️ No fixtures found for this scrim.", ephemeral: true });
      }

      const summary = matches.slice(0, 20).map(formatMatch).join("\n");
      const embed = new EmbedBuilder()
        .setTitle(`📋 Fixtures: ${scrim.name}`)
        .setColor(0x5865f2)
        .setDescription(summary)
        .setFooter({ text: `Showing ${Math.min(matches.length, 20)} of ${matches.length} matches` });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (!isAdminOrOrganizer(interaction, scrim)) {
      return interaction.reply({ content: "❌ Only organizer/admin can modify fixtures.", ephemeral: true });
    }

    if (action === "generate") {
      if (scrim.lifecycle !== "open") {
        return interaction.reply({ content: "❌ Fixtures can only be generated while scrim is open.", ephemeral: true });
      }

      const teamIds = (scrim.teams || []).map(team => team.id);
      if (teamIds.length < 2) {
        return interaction.reply({ content: "❌ At least 2 teams are required to generate fixtures.", ephemeral: true });
      }

      const generated = generateScrimFixtures(scrim.fixtureFormat, teamIds);
      if (!generated.length) {
        return interaction.reply({ content: "❌ This scrim uses manual fixtures. Use action `manual` to add matches.", ephemeral: true });
      }

      const updated = replaceScrimMatches(guildId, scrimId, generated);
      return interaction.reply({
        content: `✅ Generated ${generated.length} match(es) for **${updated.name}** using ${updated.fixtureFormat.replace(/_/g, " ")}.`,
        ephemeral: true
      });
    }

    if (action === "manual") {
      const teamAId = interaction.options.getString("team_a");
      const teamBId = interaction.options.getString("team_b");
      const round = interaction.options.getInteger("round") || 1;
      const created = createManualScrimMatch(guildId, scrimId, { teamAId, teamBId, round });

      if (!created.ok) {
        return interaction.reply({ content: `❌ ${created.error}`, ephemeral: true });
      }

      return interaction.reply({
        content: `✅ Manual match created: \`${created.match.id}\` (${created.match.teamAId} vs ${created.match.teamBId}).`,
        ephemeral: true
      });
    }
  }

  if (sub === "report") {
    const scrimId = interaction.options.getString("id", true);
    const matchId = interaction.options.getString("match_id", true);
    const winnerTeamId = interaction.options.getString("winner_team_id", true);
    const notes = interaction.options.getString("notes") || null;

    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    if (scrim.lifecycle !== "started") {
      return interaction.reply({ content: "❌ Results can only be submitted after scrim is started.", ephemeral: true });
    }

    const match = (scrim.matches || []).find(entry => entry.id === matchId);
    if (!match) {
      return interaction.reply({ content: "❌ Match not found.", ephemeral: true });
    }

    const teamA = (scrim.teams || []).find(team => team.id === match.teamAId);
    const teamB = (scrim.teams || []).find(team => team.id === match.teamBId);
    const isEligibleLeader = [teamA?.leaderId, teamB?.leaderId].includes(interaction.user.id);

    if (!isEligibleLeader && !isAdminOrOrganizer(interaction, scrim)) {
      return interaction.reply({ content: "❌ Only participating team leaders or admin/organizer can submit this result.", ephemeral: true });
    }

    const result = submitScrimMatchResult(guildId, scrimId, matchId, {
      winnerTeamId,
      notes,
      reportedBy: interaction.user.id
    });

    if (!result.ok) {
      return interaction.reply({ content: `❌ ${result.error}`, ephemeral: true });
    }

    return interaction.reply({ content: `✅ Result submitted for match \`${matchId}\`. Awaiting admin confirmation.`, ephemeral: true });
  }

  if (sub === "confirm") {
    const scrimId = interaction.options.getString("id", true);
    const matchId = interaction.options.getString("match_id", true);
    const decision = interaction.options.getString("decision", true);
    const reason = interaction.options.getString("reason") || null;

    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    if (!isAdminOrOrganizer(interaction, scrim)) {
      return interaction.reply({ content: "❌ Only organizer/admin can review submitted results.", ephemeral: true });
    }

    const reviewed = reviewScrimMatchResult(guildId, scrimId, matchId, {
      approved: decision === "confirm",
      reason,
      reviewedBy: interaction.user.id
    });

    if (!reviewed.ok) {
      return interaction.reply({ content: `❌ ${reviewed.error}`, ephemeral: true });
    }

    if (decision === "confirm") {
      return interaction.reply({ content: `✅ Match \`${matchId}\` result confirmed.`, ephemeral: true });
    }

    return interaction.reply({ content: `✅ Match \`${matchId}\` result rejected.`, ephemeral: true });
  }

  if (sub === "manage") {
    const scrimId = interaction.options.getString("id", true);
    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    if (!isAdminOrOrganizer(interaction, scrim)) {
      return interaction.reply({ content: "❌ Only organizer/admin can manage this scrim.", ephemeral: true });
    }

    const action = interaction.options.getString("action", true);

    if (action === "view_teams") {
      const teams = scrim.teams || [];
      if (!teams.length) {
        return interaction.reply({ content: "ℹ️ No teams have joined this scrim yet.", ephemeral: true });
      }

      const lines = teams.map(team => {
        const members = (team.members || []).join(", ");
        return `• **${team.name}** (\`${team.id}\`) • Leader: <@${team.leaderId}> • Members: ${members}`;
      });

      const embed = new EmbedBuilder()
        .setTitle(`👥 Teams: ${scrim.name}`)
        .setColor(0x5865f2)
        .setDescription(lines.join("\n"));

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (action === "remove_team") {
      const teamId = interaction.options.getString("team_id");
      if (!teamId) {
        return interaction.reply({ content: "❌ team_id is required for remove_team.", ephemeral: true });
      }

      const removed = removeTeamFromScrim(guildId, scrimId, teamId);
      if (!removed) {
        return interaction.reply({ content: "❌ Failed to remove team.", ephemeral: true });
      }

      return interaction.reply({ content: `✅ Team \`${teamId}\` removed from scrim.`, ephemeral: true });
    }

    if (action === "set_max_teams") {
      const number = interaction.options.getInteger("number");
      if (number === null) {
        return interaction.reply({ content: "❌ number is required for set_max_teams.", ephemeral: true });
      }

      const updated = updateScrim(guildId, scrimId, { maxTeams: number });
      return interaction.reply({ content: `✅ Max teams updated to ${updated.maxTeams || "unlimited"}.`, ephemeral: true });
    }

    if (action === "set_fixture_format") {
      const fixtureFormat = interaction.options.getString("fixture_format");
      if (!fixtureFormat) {
        return interaction.reply({ content: "❌ fixture_format is required for set_fixture_format.", ephemeral: true });
      }

      const updated = updateScrim(guildId, scrimId, { fixtureFormat });
      return interaction.reply({ content: `✅ Fixture format updated to ${updated.fixtureFormat.replace(/_/g, " ")}.`, ephemeral: true });
    }

    if (action === "delete") {
      const removed = deleteScrim(guildId, scrimId);
      if (!removed) {
        return interaction.reply({ content: "❌ Failed to delete scrim.", ephemeral: true });
      }
      return interaction.reply({ content: `✅ Scrim \`${scrimId}\` deleted.`, ephemeral: true });
    }
  }

  if (sub === "start" || sub === "end") {
    const scrimId = interaction.options.getString("id", true);
    const scrim = getScrim(guildId, scrimId);
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    if (!isAdminOrOrganizer(interaction, scrim)) {
      return interaction.reply({ content: "❌ Only organizer/admin can change lifecycle.", ephemeral: true });
    }

    if (sub === "start") {
      if (scrim.lifecycle !== "open") {
        return interaction.reply({ content: "❌ Scrim is not in open state.", ephemeral: true });
      }

      const updated = updateScrim(guildId, scrimId, {
        lifecycle: "started",
        lastTriggeredBy: {
          type: "admin",
          id: interaction.user.id,
          reason: "manual",
          at: new Date().toISOString()
        }
      });

      return interaction.reply({ content: `✅ Scrim **${updated.name}** started.`, ephemeral: true });
    }

    if (scrim.lifecycle !== "started") {
      return interaction.reply({ content: "❌ Scrim must be started before ending.", ephemeral: true });
    }

    const updated = updateScrim(guildId, scrimId, {
      lifecycle: "ended",
      lastTriggeredBy: {
        type: "admin",
        id: interaction.user.id,
        reason: "manual",
        at: new Date().toISOString()
      }
    });

    return interaction.reply({ content: `✅ Scrim **${updated.name}** ended.`, ephemeral: true });
  }

  if (sub === "export") {
    const gate = checkFeatureGate(guildId, "scrimExport");
    if (!gate.allowed) {
      return interaction.reply({ content: gate.message, ephemeral: true });
    }

    const scrim = getScrim(guildId, interaction.options.getString("id", true));
    if (!scrim) {
      return interaction.reply({ content: "❌ Scrim not found.", ephemeral: true });
    }

    const csv = createScrimCsv(scrim);
    const attachment = new AttachmentBuilder(Buffer.from(csv, "utf8"), {
      name: `scrim_${scrim.id}_${Date.now()}.csv`
    });

    return interaction.reply({
      content: `📦 Export for **${scrim.name}**`,
      files: [attachment],
      ephemeral: true
    });
  }

  return interaction.reply({ content: "❌ Unknown subcommand.", ephemeral: true });
}
