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
  // Dev mock mode: bypass external Discord calls
  if (process.env.MOCK_DISCORD === 'true') {
    return { success: true, data: { access_token: 'mock_access_token', token_type: 'Bearer' } };
  }

  try {
    const body = new URLSearchParams({
      client_id: CLIENT_ID(),
      client_secret: CLIENT_SECRET(),
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI()
    });

    const res = await axios.post(
      `${DISCORD_API}/oauth2/token`,
      body,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    return { success: true, data: res.data };
  } catch (err) {
    console.error('OAuth token error:', {
      message: err.message,
      response: err.response?.data,
      config: {
        client_id: CLIENT_ID(),
        redirect_uri: REDIRECT_URI()
      }
    });
    return { success: false, error: err.response?.data };
  }
}

/* ------------------------------------------------ */
/* USER INFO                                        */
/* ------------------------------------------------ */

export async function getUserInfo(accessToken) {
  // Dev mock mode
  if (process.env.MOCK_DISCORD === 'true') {
    return { success: true, data: { id: 'mock_user', username: 'MockUser', avatar: null } };
  }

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
  // Dev mock mode
  if (process.env.MOCK_DISCORD === 'true') {
    return {
      success: true,
      data: [
        { id: 'g_owner', name: 'Owner Guild', owner: true, permissions: '0' },
        { id: 'g_manage', name: 'Managed Guild', owner: false, permissions: '32' },
        { id: 'g_other', name: 'Other Guild', owner: false, permissions: '0' }
      ]
    };
  }

  try {
    const res = await axios.get(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return { success: true, data: res.data || [] };
  } catch (err) {
    console.error('Fetch guilds error:', err.response?.data || err.message);
    return { success: false, data: [] };
  }
}

/* ------------------------------------------------ */
/* TOKEN REVOKE                                     */
/* ------------------------------------------------ */

export async function revokeToken(token) {
  try {
    const body = new URLSearchParams({
      client_id: CLIENT_ID(),
      client_secret: CLIENT_SECRET(),
      token
    });

    await axios.post(
      `${DISCORD_API}/oauth2/token/revoke`,
      body,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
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
    // Treat any /api/* request as an API call (return 401 JSON) so frontend fetches can handle
    if (req.path && req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Fallback: check Accept header for JSON
    const acceptsJson = req.headers?.accept && req.headers.accept.includes('application/json');
    if (acceptsJson) return res.status(401).json({ error: 'Not authenticated' });

    // For non-API normal requests, redirect to login URL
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
