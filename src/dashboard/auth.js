/**
 * Generates an OAuth authorization URL with optional state parameter
 * @param {string} clientId - The OAuth client ID
 * @param {string} redirectUri - The redirect URI for OAuth callback
 * @param {string|null} state - Optional state parameter for CSRF protection
 * @returns {string} The OAuth authorization URL
 */
function getAuthUrl(clientId, redirectUri, state = null) {
  const params = new URLSearchParams();
  params.append('client_id', clientId);
  params.append('redirect_uri', redirectUri);
  params.append('response_type', 'code');
  
  if (state) {
    params.append('state', state);
  }
  
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

module.exports = { getAuthUrl };
