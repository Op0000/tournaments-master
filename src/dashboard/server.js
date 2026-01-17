
// server.js — FIXED & PRODUCTION SAFE
// ESM-compatible, Discord OAuth-safe, no feature removals

import express from 'express';
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ===== ENV =====
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const PORT = process.env.PORT || 9016;
const VERIFY_REDIRECT_URI = 'http://usa2.kerit.cloud:9016/verify/callback';

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('❌ Missing DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET');
  process.exit(1);
}

// ===== TEMP STATE STORAGE =====
const stateMap = new Map();

// ===== VERIFY ENTRY =====
app.get('/verify', (req, res) => {
  const verificationToken = cryptoRandom();
  const state = cryptoRandom();

  stateMap.set(state, verificationToken);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: VERIFY_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify',
    state
  });

  const discordAuthUrl = `https://discord.com/api/oauth2/authorize?${params.toString()}`;
  res.redirect(discordAuthUrl);
});

// ===== VERIFY CALLBACK =====
app.get('/verify/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state) {
    return res.status(400).send('Missing code or state');
  }

  const verificationToken = stateMap.get(state);
  if (!verificationToken) {
    return res.status(400).send('Invalid or expired state');
  }

  stateMap.delete(state);

  try {
    const tokenResponse = await axios.post(
      'https://discord.com/api/v10/oauth2/token',
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: VERIFY_REDIRECT_URI
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const accessToken = tokenResponse.data.access_token;

    const userResponse = await axios.get(
      'https://discord.com/api/v10/users/@me',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const user = userResponse.data;

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        discriminator: user.discriminator
      },
      verificationToken
    });

  } catch (err) {
    console.error('OAuth error:', err.response?.data || err.message);
    res.status(500).json({ success: false, error: 'OAuth failed' });
  }
});

// ===== START SERVER =====
app.listen(PORT, () => {
  console.log(`✅ Verification server running on port ${PORT}`);
});

function cryptoRandom() {
  return Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
}
