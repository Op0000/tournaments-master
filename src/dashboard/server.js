import express from 'express';
import axios from 'axios';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { getTokenData, validateAndConsumeToken } from '../storage/verificationTokens.js';
import { markUserVerified, isUserVerified } from '../storage/verifiedUsers.js';

const app = express();

// Fix __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, 'views')));
app.use(express.json());

// --------------------
// HOME ROUTE
// --------------------
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

// Temporary in-memory state store for OAuth
const stateMap = new Map();

const CLIENT_ID = process.env.CLIENT_ID || process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET || process.env.DISCORD_CLIENT_SECRET;
const BASE_URL = process.env.VERIFICATION_URL || 'http://bot.vgtournaments.games:9016';
const REDIRECT_URI = `${BASE_URL}/verify/callback`;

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
  const { token, userId } = req.query;

  // Validate token exists
  if (!token || !userId) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>❌ Invalid Verification Link</h1>
          <p>Missing token or user ID. Please request a new verification link from Discord.</p>
        </body>
      </html>
    `);
  }

  // Check token validity
  const tokenData = getTokenData(token);
  if (!tokenData) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>⏱️ Token Expired</h1>
          <p>This verification link has expired. Please request a new one from Discord.</p>
        </body>
      </html>
    `);
  }

  // Check if user ID matches token
  if (tokenData.userId !== userId) {
    return res.status(403).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>🚫 Unauthorized</h1>
          <p>This verification link is not valid for your account.</p>
        </body>
      </html>
    `);
  }

  // Generate OAuth state
  const state = crypto.randomUUID();
  stateMap.set(state, {
    token,
    userId,
    createdAt: Date.now()
  });

  // Redirect to Discord OAuth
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
  const { code, state, error } = req.query;

  // Handle OAuth errors
  if (error) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Cancelled</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>❌ Verification Cancelled</h1>
          <p>You cancelled the Discord authorization. Please try again if you want to verify.</p>
        </body>
      </html>
    `);
  }

  if (!code || !state) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>❌ Invalid Request</h1>
          <p>Missing authorization code or state.</p>
        </body>
      </html>
    `);
  }

  const stored = stateMap.get(state);
  if (!stored) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>⏱️ Session Expired</h1>
          <p>Your verification session has expired. Please request a new link from Discord.</p>
        </body>
      </html>
    `);
  }

  stateMap.delete(state);

  try {
    // Exchange code for access token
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

    // Get user info from Discord
    const userRes = await axios.get(
      'https://discord.com/api/v10/users/@me',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const user = userRes.data;

    // Verify the user ID matches the token
    if (user.id !== stored.userId) {
      return res.status(403).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Verification Error</title></head>
          <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>🚫 User Mismatch</h1>
            <p>The Discord account you authorized doesn't match the verification request.</p>
          </body>
        </html>
      `);
    }

    // Validate and consume the token
    const valid = validateAndConsumeToken(stored.token, user.id);
    if (!valid) {
      return res.status(400).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Verification Error</title></head>
          <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>⏱️ Token Invalid or Expired</h1>
            <p>This verification token is no longer valid. Please request a new one from Discord.</p>
          </body>
        </html>
      `);
    }

    // Mark user as verified
    const username = user.discriminator === '0' ? user.username : `${user.username}#${user.discriminator}`;
    markUserVerified(user.id, username);

    console.log(`✅ User verified: ${username} (${user.id})`);

    // Success page
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Verification Success</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              text-align: center;
              padding: 50px;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
            }
            .container {
              background: white;
              color: #333;
              padding: 40px;
              border-radius: 10px;
              max-width: 500px;
              margin: 0 auto;
              box-shadow: 0 10px 40px rgba(0,0,0,0.2);
            }
            h1 { color: #57f287; margin-bottom: 20px; }
            .user-info { margin: 20px 0; padding: 15px; background: #f0f0f0; border-radius: 5px; }
            .close-btn {
              margin-top: 30px;
              padding: 12px 30px;
              background: #5865f2;
              color: white;
              border: none;
              border-radius: 5px;
              cursor: pointer;
              font-size: 16px;
            }
            .close-btn:hover { background: #4752c4; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>✅ Verification Successful!</h1>
            <p>Your Discord account has been successfully verified.</p>
            <div class="user-info">
              <strong>Verified User:</strong><br>
              ${username}<br>
              <small>ID: ${user.id}</small>
            </div>
            <p>You can now close this page and return to Discord.</p>
            <button class="close-btn" onclick="window.close()">Close Window</button>
          </div>
        </body>
      </html>
    `);

  } catch (err) {
    console.error('OAuth error:', err.response?.data || err.message);
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Verification Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h1>❌ Discord OAuth Failed</h1>
          <p>An error occurred while communicating with Discord. Please try again later.</p>
          <pre style="text-align: left; background: #f0f0f0; padding: 10px; border-radius: 5px;">
            ${err.response?.data ? JSON.stringify(err.response.data, null, 2) : err.message}
          </pre>
        </body>
      </html>
    `);
  }
});
