import axios from 'axios';
import { Router } from 'express';

const DISCORD_API_URL = 'https://discord.com/api/v10';

/**
 * Get Discord OAuth2 authorization URL
 * @param {string} state - Optional state parameter for security
 * @returns {string} Authorization URL
 */
export function getAuthUrl(state = '') {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify guilds',
  });

  if (state) {
    params.append('state', state);
  }

  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchange authorization code for access token
 * @param {string} code - Authorization code from Discord
 * @param {string} state - State parameter for verification (optional)
 * @returns {Promise<Object>} Token response with access_token, refresh_token, etc.
 */
export async function exchangeCode(code, state = '') {
  try {
    const response = await axios.post(`${DISCORD_API_URL}/oauth2/token`, {
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: process.env.DISCORD_REDIRECT_URI,
      scope: 'identify guilds',
    });

    return {
      success: true,
      data: response.data,
      state: state || null,
    };
  } catch (error) {
    console.error('Error exchanging code:', error.response?.data || error.message);
    return {
      success: false,
      error: error.response?.data?.error_description || 'Failed to exchange code',
      state: state || null,
    };
  }
}

/**
 * Get user information from Discord
 * @param {string} accessToken - Discord access token
 * @returns {Promise<Object>} User information
 */
export async function getUserInfo(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API_URL}/users/@me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Error fetching user info:', error.response?.data || error.message);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to fetch user info',
    };
  }
}

/**
 * Get user's guilds from Discord
 * @param {string} accessToken - Discord access token
 * @returns {Promise<Object>} User's guilds
 */
export async function getUserGuilds(accessToken) {
  try {
    const response = await axios.get(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Error fetching user guilds:', error.response?.data || error.message);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to fetch user guilds',
    };
  }
}

/**
 * Revoke user's Discord access token
 * @param {string} accessToken - Discord access token to revoke
 * @returns {Promise<Object>} Revocation result
 */
export async function revokeToken(accessToken) {
  try {
    await axios.post(`${DISCORD_API_URL}/oauth2/token/revoke`, {
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      token: accessToken,
    });

    return {
      success: true,
      message: 'Token revoked successfully',
    };
  } catch (error) {
    console.error('Error revoking token:', error.response?.data || error.message);
    return {
      success: false,
      error: error.response?.data?.error_description || 'Failed to revoke token',
    };
  }
}

/**
 * Middleware to require authentication
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export function requireAuth(req, res, next) {
  if (!req.session?.accessToken) {
    return res.redirect(`/auth/login${req.query.state ? `?state=${req.query.state}` : ''}`);
  }
  next();
}

/**
 * Middleware to require guild access for current guild
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export async function requireGuildAccess(req, res, next) {
  try {
    const { guildId } = req.params;

    if (!req.session?.accessToken) {
      return res.redirect(`/auth/login?state=${encodeURIComponent(`/guild/${guildId}`)}`);
    }

    const guildsResult = await getUserGuilds(req.session.accessToken);

    if (!guildsResult.success) {
      return res.status(401).json({
        error: 'Failed to fetch user guilds',
      });
    }

    const hasAccess = guildsResult.data.some(
      (guild) => guild.id === guildId && guild.permissions & (1 << 3) // MANAGE_GUILD permission
    );

    if (!hasAccess) {
      return res.status(403).json({
        error: 'You do not have permission to manage this guild',
      });
    }

    next();
  } catch (error) {
    console.error('Error in requireGuildAccess middleware:', error);
    res.status(500).json({
      error: 'Internal server error',
    });
  }
}

/**
 * Alternative export name for compatibility
 * @deprecated Use requireGuildAccess instead
 */
export const requireGuildAccessCurrent = requireGuildAccess;
