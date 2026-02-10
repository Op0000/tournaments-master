import 'dotenv/config';
process.env.MOCK_DISCORD = 'true';

import { exchangeCode, getUserInfo, getUserGuilds } from '../src/dashboard/auth.js';

(async () => {
  console.log('Running mock OAuth flow (MOCK_DISCORD=true)');
  const token = await exchangeCode('whatever');
  console.log('exchangeCode =>', token);

  const user = await getUserInfo(token.data.access_token);
  console.log('getUserInfo =>', user);

  const guilds = await getUserGuilds(token.data.access_token);
  console.log('getUserGuilds =>', guilds);

  // Simulate server filtering logic
  const ADMINISTRATOR = 0x8n;
  const MANAGE_GUILD = 0x20n;

  const filtered = (guilds.data || []).filter(g => {
    if (g.owner === true) return true;
    try {
      const perms = BigInt(g.permissions || '0');
      return (perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD;
    } catch (e) {
      return false;
    }
  }).map(g => ({ ...g, permissions: g.permissions ? g.permissions.toString() : '0' }));

  console.log('Filtered manageable guilds:', filtered);
})();