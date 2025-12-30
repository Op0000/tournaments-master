
import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { loadGuild } from "../storage/guildStore.js";

export const data=new SlashCommandBuilder().setName("leaderboard").setDescription("Leaderboard");

export async function execute(i){
 const g=loadGuild(i.guildId);
 const arr=Object.entries(g.points||{}).sort((a,b)=>b[1]-a[1]).slice(0,10);

 const embed=new EmbedBuilder().setTitle("Leaderboard").setDescription(
  arr.length?arr.map((u,i)=>`#${i+1} <@${u[0]}> — ${u[1]} pts`).join("\n"):"No data"
 );

 await i.reply({embeds:[embed]});
}
