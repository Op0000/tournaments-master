import {
  SlashCommandBuilder,
} from "discord.js";
import { execute as setupExecute } from "./setup.js";

export const data = new SlashCommandBuilder()
  .setName("getting-started")
  .setDescription("🚀 Learn how to use the bot");

export async function execute(interaction) {
  await setupExecute(interaction);
}
