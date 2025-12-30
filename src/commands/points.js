
import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { loadGuild, saveGuild } from "../storage/guildStore.js";

export const data = new SlashCommandBuilder()
.setName("points")
.setDescription("Points system")
.addSubcommand(s=>s.setName("add").addUserOption(o=>o.setName("user").setRequired(true)).addIntegerOption(o=>o.setName("points").setRequired(true)))
.addSubcommand(s=>s.setName("remove").addUserOption(o=>o.setName("user").setRequired(true)).addIntegerOption(o=>o.setName("points").setRequired(true)))
.addSubcommand(s=>s.setName("view").addUserOption(o=>o.setName("user").setRequired(true)));

export async function execute(i){
 const g=loadGuild(i.guildId);
 const sub=i.options.getSubcommand();
 const user=i.options.getUser("user");
 g.points ??= {};
 g.points[user.id] ??= 0;

 if(["add","remove"].includes(sub) && !i.member.permissions.has(PermissionFlagsBits.ManageGuild))
  return i.reply({content:"Admin only"});

 if(sub==="add") g.points[user.id]+=i.options.getInteger("points");
 if(sub==="remove") g.points[user.id]=Math.max(0,g.points[user.id]-i.options.getInteger("points"));

 saveGuild(i.guildId,g);

 const embed=new EmbedBuilder().setTitle("Points").setDescription(`${user.tag}: ${g.points[user.id]} pts`);
 await i.reply({embeds:[embed]});
}
