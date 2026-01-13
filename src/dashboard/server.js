const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Temporary state map for token mapping (instead of session storage)
const stateMap = new Map();

const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const REDIRECT_URI = 'http://bot.vgtournaments.games:9016/verify/callback';

// OAuth authorization endpoint
app.get('/verify', (req, res) => {
  // Generate a verification token
  const verificationToken = Math.random().toString(36).substring(2, 15) + 
                           Math.random().toString(36).substring(2, 15);
  
  // Generate a state parameter
  const state = Math.random().toString(36).substring(2, 15) + 
               Math.random().toString(36).substring(2, 15);
  
  // Store the verification token in the state map
  stateMap.set(state, verificationToken);
  
  // Construct Discord OAuth URL with verification token in state parameter
  const discordAuthUrl = `https://discord.com/api/oauth2/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=identify&state=${state}`;
  
  res.redirect(discordAuthUrl);
});

// OAuth callback endpoint
app.get('/verify/callback', async (req, res) => {
  const { code, state } = req.query;
  
  if (!code || !state) {
    return res.status(400).send('Missing code or state parameter');
  }
  
  // Retrieve the verification token from the state map
  const verificationToken = stateMap.get(state);
  
  if (!verificationToken) {
    return res.status(400).send('Invalid state parameter');
  }
  
  // Clean up the state map
  stateMap.delete(state);
  
  try {
    // Exchange authorization code for access token using application/x-www-form-urlencoded
    const tokenResponse = await axios.post(
      'https://discord.com/api/v10/oauth2/token',
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: REDIRECT_URI
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );
    
    const accessToken = tokenResponse.data.access_token;
    
    // Get user information from Discord API
    const userResponse = await axios.get(
      'https://discord.com/api/v10/users/@me',
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );
    
    const user = userResponse.data;
    
    // Return success response with user info and verification token
    res.json({
      success: true,
      user: user,
      verificationToken: verificationToken
    });
    
  } catch (error) {
    console.error('OAuth error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to authenticate with Discord'
    });
  }
});

const PORT = process.env.PORT || 9016;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
export startDashboard();
