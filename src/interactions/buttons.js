import { markRestart } from "../utils/restartFlag.js";

export async function handleButtons(i){
 if(i.customId==="ctrl_restart"){
  await i.reply({content:"Restarting..."});
  markRestart();
  process.exit(0);
 }
 if(i.customId==="ctrl_status"){
  await i.reply({content:`Ping ${i.client.ws.ping}ms`});
 }
}
