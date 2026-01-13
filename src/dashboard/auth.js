const axios = require('axios');
const config = require('../config');

const DISCORD_API_BASE = 'https://discord.com/api/v10';

/**
 * Get the Discord OAuth2 authorization URL
 * @returns {string} The authorization URL
 */
function getAuthUrl() {
  const params = new URLSearchParams({
    client_id: config.discord.clientId,
    redirect_uri: config.discord.redirectUri,
    response_type: 'code',
    scope: 'identify email guilds'
  });
  return `${DISCORD_API_BASE}/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchange authorization code for access token
 * @param {string} code - The authorization code from Discord
 * @returns {Promise<Object>} The token response
 */
async function exchangeCode(code) {
  try {
    const response = await axios.post(`${DISCORD_API_BASE}/oauth2/token`, {
      client_id: config.discord.clientId,
      client_secret: config.discord.clientSecret,
      code: code,
      grant_type: 'authorization_code',
      redirect_uri: config.discord.redirectUri
    });
    return response.data;
  } catch (error) {
    console.error('Error exchanging code:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Get user information from Discord
 * @param {string} accessToken - The user's access token
 * @returns {Promise<Object>} The user information
 */
async function getUserInfo(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API_BASE}/users/@me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error getting user info:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Get user's Discord guilds
 * @param {string} accessToken - The user's access token
 * @returns {Promise<Array>} Array of guild objects
 */
async function getUserGuilds(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API_BASE}/users/@me/guilds`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error getting user guilds:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Revoke user's access token
 * @param {string} accessToken - The user's access token
 * @returns {Promise<void>}
 */
async function revokeToken(accessToken) {
  try {
    await axios.post(`${DISCORD_API_BASE}/oauth2/token/revoke`, {
      client_id: config.discord.clientId,
      client_secret: config.discord.clientSecret,
      token: accessToken
    });
  } catch (error) {
    console.error('Error revoking token:', error.response?.data || error.message);
    throw error;
  }
}

module.exports = {
  exchangeCode,
  getAuthUrl,
  getUserInfo,
  getUserGuilds,
  revokeToken
};
