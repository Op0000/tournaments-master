
import { SlashCommandBuilder } from "discord.js";

export const data=new SlashCommandBuilder().setName("utility").addSubcommand(s=>s.setName("ping"));
export async function execute(i){ if(i.options.getSubcommand()==="ping") await i.reply({content:`Ping ${i.client.ws.ping}ms`}); }
