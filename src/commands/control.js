
import { SlashCommandBuilder, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from "discord.js";

export const ownerOnly = true;
export const data=new SlashCommandBuilder().setName("control").setDescription("Owner control");

export async function execute(i){
 if(i.user.id!==process.env.OWNER_ID) return i.reply({content:"Owner only"});

 const embed=new EmbedBuilder().setTitle("Control Panel");
 const row=new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId("ctrl_restart").setLabel("Restart").setStyle(ButtonStyle.Danger),
  new ButtonBuilder().setCustomId("ctrl_status").setLabel("Status").setStyle(ButtonStyle.Secondary)
 );

 await i.reply({embeds:[embed],components:[row]});
}
