import express from 'express';
import axios from 'axios';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const app = express();

// Fix __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Temporary in-memory state store
const stateMap = new Map();

const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const REDIRECT_URI = 'http://bot.vgtournaments.games:9016/verify/callback';

// --------------------
// START DASHBOARD
// --------------------
export function startDashboard(port = 9016) {
  app.listen(port, () => {
    console.log(`✅ Dashboard running on port ${port}`);
  });
}

// --------------------
// VERIFY ENTRY POINT
// --------------------
app.get('/verify', (req, res) => {
  const verificationToken = crypto.randomUUID();
  const state = crypto.randomUUID();

  stateMap.set(state, {
    token: verificationToken,
    createdAt: Date.now()
  });

  const discordAuthUrl =
    `https://discord.com/api/oauth2/authorize` +
    `?client_id=${CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=identify` +
    `&state=${state}`;

  res.redirect(discordAuthUrl);
});

// --------------------
// OAUTH CALLBACK
// --------------------
app.get('/verify/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state) {
    return res.status(400).send('Missing code or state');
  }

  const stored = stateMap.get(state);
  if (!stored) {
    return res.status(400).send('Invalid or expired state');
  }

  stateMap.delete(state);

  try {
    const tokenRes = await axios.post(
      'https://discord.com/api/v10/oauth2/token',
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      }
    );

    const accessToken = tokenRes.data.access_token;

    const userRes = await axios.get(
      'https://discord.com/api/v10/users/@me',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const user = userRes.data;

    // TODO: Save verified user to DB / file here

    res.json({
      success: true,
      discordId: user.id,
      username: `${user.username}#${user.discriminator}`,
      verificationToken: stored.token
    });

  } catch (err) {
    console.error('OAuth error:', err.response?.data || err.message);
    res.status(500).send('Discord OAuth failed');
  }
});
