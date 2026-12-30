import {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import { getTournamentTeamSize } from "../utils/tournamentRoster.js";

export function createTournamentJoinModal(tournament, tournamentId) {
  const teamSize = getTournamentTeamSize(tournament);
  const modal = new ModalBuilder()
    .setCustomId(`tournament_join_modal_${tournamentId}`)
    .setTitle(`Join: ${(tournament.name || tournamentId).slice(0, 35)}`);

  const addInput = (customId, label, { required = false, maxLength = 100, style = TextInputStyle.Short, placeholder } = {}) => {
    const input = new TextInputBuilder()
      .setCustomId(customId)
      .setLabel(label)
      .setStyle(style)
      .setMaxLength(maxLength)
      .setRequired(required);
    if (placeholder) input.setPlaceholder(placeholder);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  };

  addInput("ingame_id", "Your in-game name / ID", { required: true, maxLength: 60 });
  addInput("uid", "Your game UID (optional)", { maxLength: 60 });
  addInput("rank", "Your rank (optional)", { maxLength: 40 });
  if (teamSize > 1) {
    addInput("teammates", "Teammates (one name per line)", {
      required: true,
      maxLength: 240,
      style: TextInputStyle.Paragraph,
      placeholder: `${teamSize - 1} teammate name${teamSize === 2 ? "" : "s"}`,
    });
  }
  if (tournament.pass) {
    addInput("pass", "Tournament password", { required: true, maxLength: 100 });
  }
  return modal;
}

export async function showTournamentJoinModal(interaction, tournament, tournamentId) {
  return interaction.showModal(createTournamentJoinModal(tournament, tournamentId));
}
