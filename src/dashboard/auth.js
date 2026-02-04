import axios from 'axios';

const DISCORD_API = 'https://discord.com/api/v10';

/* ------------------------------------------------ */
/* ENV RESOLUTION — DO NOT CHANGE .env              */
/* ------------------------------------------------ */

function CLIENT_ID() {
  return process.env.CLIENT_ID;
}

function CLIENT_SECRET() {
  return process.env.CLIENT_SECRET;
}

function REDIRECT_URI() {
  return process.env.DASHBOARD_REDIRECT_URI || `${process.env.VERIFICATION_URL || 'http://bot.vgtournaments.games:9016'}/api/auth/callback`;
}

/* ------------------------------------------------ */
/* OAUTH URL                                        */
/* ------------------------------------------------ */

export function getAuthUrl(state = '') {
  const params = new URLSearchParams({
    client_id: CLIENT_ID(),
    redirect_uri: REDIRECT_URI(),
    response_type: 'code',
    scope: 'identify guilds'
  });

  if (state) params.append('state', state);

  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

/* ------------------------------------------------ */
/* TOKEN EXCHANGE                                   */
/* ------------------------------------------------ */

export async function exchangeCode(code) {
  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI()
    });

    // Discord requires client credentials in Authorization header as Basic Auth
    const credentials = Buffer.from(`${CLIENT_ID()}:${CLIENT_SECRET()}`).toString('base64');

    const res = await axios.post(
      `${DISCORD_API}/oauth2/token`,
      body.toString(),
      { 
        headers: { 
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${credentials}`
        } 
      }
    );

    return { success: true, data: res.data };
  } catch (err) {
    console.error('OAuth token error:', err.response?.data || err.message);
    return { success: false, error: err.response?.data };
  }
}

/* ------------------------------------------------ */
/* USER INFO                                        */
/* ------------------------------------------------ */

export async function getUserInfo(accessToken) {
  try {
    const res = await axios.get(`${DISCORD_API}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return { success: true, data: res.data };
  } catch {
    return { success: false };
  }
}

/* ------------------------------------------------ */
/* USER GUILDS                                      */
/* ------------------------------------------------ */

export async function getUserGuilds(accessToken) {
  try {
    const res = await axios.get(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return { success: true, data: res.data };
  } catch {
    return { success: false };
  }
}

/* ------------------------------------------------ */
/* TOKEN REVOKE                                     */
/* ------------------------------------------------ */

export async function revokeToken(token) {
  try {
    const body = new URLSearchParams({
      token
    });

    // Discord requires client credentials in Authorization header as Basic Auth
    const credentials = Buffer.from(`${CLIENT_ID()}:${CLIENT_SECRET()}`).toString('base64');

    await axios.post(
      `${DISCORD_API}/oauth2/token/revoke`,
      body.toString(),
      { 
        headers: { 
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${credentials}`
        } 
      }
    );

    return { success: true };
  } catch {
    return { success: false };
  }
}

/* ------------------------------------------------ */
/* MIDDLEWARES                                      */
/* ------------------------------------------------ */

export function requireAuth(req, res, next) {
  if (!req.session?.accessToken) {
    return res.redirect('/api/auth/login');
  }
  next();
}

export function requireGuildAccess(req, res, next) {
  const guildId = req.query.guild;
  if (!guildId) {
    return res.status(400).json({ error: 'Missing guild ID' });
  }

  const guilds = req.session.guilds || [];

  const hasAccess = guilds.some(g => {
    if (g.id !== guildId) return false;

    // Guild owner always allowed
    if (g.owner === true) return true;

    // Permissions may be missing or string
    if (!g.permissions) return false;

    const perms = BigInt(g.permissions || '0');

    const ADMINISTRATOR = 0x8n;
    const MANAGE_GUILD = 0x20n;

    return (perms & ADMINISTRATOR) === ADMINISTRATOR ||
           (perms & MANAGE_GUILD) === MANAGE_GUILD;
  });

  if (!hasAccess) {
    return res.status(403).json({
      error: 'Guild not found or no access'
    });
  }

  next();
}
