import { validateTournamentData } from './src/dashboard/premiumEnforcement.js';
import { loadGuild, saveGuild } from './src/storage/guildStore.js';

const guildId = 'test_pro_guild';

const tournamentData = {
  name: 'Test Tournament',
  publicListing: true,
  bannerUrl: 'https://example.com/banner.png',
  automation: {
    enabled: true,
    startAt: new Date().toISOString(),
    startWhenFull: true
  }
};

console.log('Guild before:', loadGuild(guildId).premium);
const result = validateTournamentData(guildId, tournamentData);
console.log('Result:', result);
console.log('Guild after:', loadGuild(guildId).premium);
