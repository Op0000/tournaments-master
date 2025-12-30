
import { SlashCommandBuilder, EmbedBuilder } from "discord.js";

export const data=new SlashCommandBuilder().setName("help").setDescription("Help");

export async function execute(i){
 await i.reply({embeds:[new EmbedBuilder().setTitle("Help").setDescription("/tournament /utility")]});
}
