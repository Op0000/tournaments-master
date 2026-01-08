import axios from "axios";

const DISCORD_API = "https://discord.com/api/v10";
const OAUTH_SCOPES = ["identify", "guilds"];

export async function getAuthUrl(clientId, redirectUri) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: OAUTH_SCOPES.join(" ")
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

export async function exchangeCode(code, clientId, clientSecret, redirectUri) {
  try {
    const response = await axios.post(
      `${DISCORD_API}/oauth2/token`,
      {
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri
      },
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      }
    );
    return response.data;
  } catch (err) {
    throw new Error(`Failed to exchange code: ${err.message}`);
  }
}

export async function getUserInfo(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return response.data;
  } catch (err) {
    throw new Error(`Failed to fetch user info: ${err.message}`);
  }
}

export async function getUserGuilds(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return response.data;
  } catch (err) {
    throw new Error(`Failed to fetch user guilds: ${err.message}`);
  }
}

export async function revokeToken(token, clientId, clientSecret) {
  try {
    await axios.post(
      `${DISCORD_API}/oauth2/token/revoke`,
      {
        client_id: clientId,
        client_secret: clientSecret,
        token
      },
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      }
    );
  } catch (err) {
    console.error(`Failed to revoke token: ${err.message}`);
  }
}

export function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

export function requireGuildAccess(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const guildId = req.query.guild || req.body.guildId;
  if (!guildId) {
    return res.status(400).json({ error: "Guild ID required" });
  }

  const hasAccess = req.session.guilds?.some(
    (g) => g.id === guildId && (g.permissions & 0x20) === 0x20
  );

  if (!hasAccess) {
    return res.status(403).json({ error: "No access to this guild" });
  }

  req.guildId = guildId;
  next();
}
