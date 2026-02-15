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
  const base = process.env.VERIFICATION_URL || 'http://bot.vgtournaments.games:9016';
  // Strip trailing slash if present to prevent // in URI
  return `${base.replace(/\/$/, '')}/api/auth/callback`;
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
    console.log('[Auth.exchangeCode] Starting token exchange...');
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

    console.log('[Auth.exchangeCode] ✅ Token exchange successful');
    return { success: true, data: res.data };
  } catch (err) {
    console.error('[Auth.exchangeCode] ❌ OAuth token error:', {
      message: err.message,
      status: err.response?.status,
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
  try {
    console.log('[Auth.getUserInfo] Fetching user info from Discord...');
    const res = await axios.get(`${DISCORD_API}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('[Auth.getUserInfo] ✅ User info fetched:', { id: res.data?.id, username: res.data?.username });
    return { success: true, data: res.data };
  } catch (err) {
    console.error('[Auth.getUserInfo] ❌ Failed to fetch user info:', err.response?.status, err.response?.data);
    return { success: false };
  }
}

/* ------------------------------------------------ */
/* USER GUILDS                                      */
/* ------------------------------------------------ */

export async function getUserGuilds(accessToken) {
  try {
    console.log('[Auth.getUserGuilds] Fetching user guilds from Discord...');
    const res = await axios.get(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('[Auth.getUserGuilds] ✅ Guilds fetched:', { count: res.data?.length || 0 });
    if (res.data && res.data.length > 0) {
      console.log('[Auth.getUserGuilds] Guild names:', res.data.map(g => g.name).join(', '));
    }
    return { success: true, data: res.data || [] };
  } catch (err) {
    console.error('[Auth.getUserGuilds] ❌ Fetch guilds error:', {
      status: err.response?.status,
      statusText: err.response?.statusText,
      data: err.response?.data,
      message: err.message
    });
    return { success: false, data: [], error: err.response?.data || err.message };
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
    if (g.owner === true || g.owner === 'true' || g.owner === 1 || g.owner === '1') return true;

    // Permissions may be present as permissions or permissions_new
    const rawPerms = g.permissions_new ?? g.permissions ?? '0';

    let perms;
    try {
      perms = BigInt(rawPerms);
    } catch {
      perms = 0n;
    }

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
