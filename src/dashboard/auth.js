import axios from 'axios';

const DISCORD_API_URL = 'https://discord.com/api/v10';

/* -------------------------------------------------- */
/* DISCORD OAUTH URL                                  */
/* -------------------------------------------------- */
export function getAuthUrl(state = '') {
  const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
  const REDIRECT_URI = process.env.DISCORD_REDIRECT_URI;

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: 'identify guilds'
  });

  if (state) params.append('state', state);

  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

/* -------------------------------------------------- */
/* EXCHANGE CODE FOR TOKEN                            */
/* -------------------------------------------------- */
export async function exchangeCode(code) {
  try {
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: process.env.DISCORD_REDIRECT_URI
    });

    const response = await axios.post(
      `${DISCORD_API_URL}/oauth2/token`,
      params,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    return { success: true, data: response.data };
  } catch (err) {
    console.error('OAuth token error:', err.response?.data || err.message);
    return {
      success: false,
      error: err.response?.data?.error_description || 'OAuth failed'
    };
  }
}

/* -------------------------------------------------- */
/* USER INFO                                         */
/* -------------------------------------------------- */
export async function getUserInfo(accessToken) {
  try {
    const res = await axios.get(`${DISCORD_API_URL}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return { success: true, data: res.data };
  } catch {
    return { success: false };
  }
}

/* -------------------------------------------------- */
/* USER GUILDS                                       */
/* -------------------------------------------------- */
export async function getUserGuilds(accessToken) {
  try {
    const res = await axios.get(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return { success: true, data: res.data };
  } catch {
    return { success: false };
  }
}

/* -------------------------------------------------- */
/* REVOKE TOKEN                                      */
/* -------------------------------------------------- */
export async function revokeToken(accessToken) {
  try {
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      token: accessToken
    });

    await axios.post(
      `${DISCORD_API_URL}/oauth2/token/revoke`,
      params,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    return { success: true };
  } catch {
    return { success: false };
  }
}

/* -------------------------------------------------- */
/* AUTH MIDDLEWARE                                   */
/* -------------------------------------------------- */
export function requireAuth(req, res, next) {
  if (!req.session?.accessToken) {
    return res.redirect('/api/auth/login');
  }
  next();
}

/* -------------------------------------------------- */
/* GUILD ACCESS MIDDLEWARE                            */
/* -------------------------------------------------- */
export async function requireGuildAccess(req, res, next) {
  const guildId = req.query.guild;
  if (!guildId) return res.status(400).json({ error: 'Missing guild' });

  if (!req.session?.accessToken) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const result = await getUserGuilds(req.session.accessToken);
  if (!result.success) {
    return res.status(401).json({ error: 'Failed to fetch guilds' });
  }

  const hasPerm = result.data.some(
    g => g.id === guildId && (g.permissions & 0x20) // MANAGE_GUILD
  );

  if (!hasPerm) {
    return res.status(403).json({ error: 'No permission' });
  }

  next();
       }
