import { Readable } from 'stream';

/**
 * Tournament Export Utility
 * 
 * Provides CSV and Excel export functionality for tournament registrations.
 * Available to all users with no plan restrictions.
 * Exports are guild-scoped and include complete participant and tournament metadata.
 */

/**
 * Escape CSV field to handle commas, quotes, and newlines
 * @param {*} field - Field value to escape
 * @returns {string} Escaped CSV field
 */
function escapeCsvField(field) {
  if (field === null || field === undefined) {
    return '';
  }
  
  const str = String(field);
  
  // If field contains comma, quote, or newline, wrap in quotes and escape internal quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  
  return str;
}

/**
 * Format timestamp to readable date string
 * @param {number|string|null} timestamp - Timestamp to format
 * @returns {string} Formatted date or empty string
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  
  try {
    const date = new Date(typeof timestamp === 'number' ? timestamp : timestamp);
    if (isNaN(date.getTime())) return '';
    return date.toISOString();
  } catch (err) {
    return '';
  }
}

/**
 * Generate CSV content from tournament data
 * @param {object} tournament - Tournament object
 * @param {string} guildId - Guild ID for context
 * @returns {string} CSV content
 */
export function generateTournamentCSV(tournament, guildId) {
  if (!tournament) {
    throw new Error('Tournament data is required');
  }
  
  const players = tournament.players || [];
  
  // CSV Headers
  const headers = [
    'Tournament ID',
    'Tournament Name',
    'Guild ID',
    'Status',
    'Tournament Created',
    'Tournament Start Time',
    'Tournament End Time',
    'Discord User ID',
    'Discord Username',
    'Discord Discriminator',
    'In-Game ID',
    'Rank/Level',
    'Game Mode',
    'Team Name',
    'Teammates',
    'Registration Timestamp',
    'Verification Status',
    'Assigned Roles',
    'Custom Fields'
  ];
  
  const rows = [];
  
  // Add header row
  rows.push(headers.map(escapeCsvField).join(','));
  
  // Tournament metadata (shared across all rows)
  const tournamentId = escapeCsvField(tournament.id || '');
  const tournamentName = escapeCsvField(tournament.name || tournament.id || '');
  const tournamentGuildId = escapeCsvField(guildId);
  const status = escapeCsvField(tournament.lifecycle || 'unknown');
  const createdAt = escapeCsvField(formatTimestamp(tournament.createdAt));
  const startTime = escapeCsvField(formatTimestamp(tournament.startTime));
  const endTime = escapeCsvField(formatTimestamp(tournament.endTime));
  
  // If no players, add one row with tournament metadata only
  if (players.length === 0) {
    const row = [
      tournamentId,
      tournamentName,
      tournamentGuildId,
      status,
      createdAt,
      startTime,
      endTime,
      '', '', '', '', '', '', '', '', '', '', '', ''
    ];
    rows.push(row.join(','));
  } else {
    // Add a row for each player
    for (const player of players) {
      const userId = escapeCsvField(player.userId || '');
      const username = escapeCsvField(player.username || '');
      const discriminator = escapeCsvField(player.discriminator || '');
      const ingameId = escapeCsvField(player.ingameId || '');
      const rank = escapeCsvField(player.rank || '');
      const mode = escapeCsvField(player.mode || '');
      const teamName = escapeCsvField(player.teamName || '');
      const teammates = escapeCsvField(
        Array.isArray(player.teammates) ? player.teammates.join('; ') : (player.teammates || '')
      );
      const joinedAt = escapeCsvField(formatTimestamp(player.joinedAt));
      const verified = escapeCsvField(player.verified ? 'Yes' : 'No');
      const roles = escapeCsvField(
        Array.isArray(player.roles) ? player.roles.join('; ') : (player.roles || '')
      );
      const customFields = escapeCsvField(
        player.customFields ? JSON.stringify(player.customFields) : ''
      );
      
      const row = [
        tournamentId,
        tournamentName,
        tournamentGuildId,
        status,
        createdAt,
        startTime,
        endTime,
        userId,
        username,
        discriminator,
        ingameId,
        rank,
        mode,
        teamName,
        teammates,
        joinedAt,
        verified,
        roles,
        customFields
      ];
      
      rows.push(row.join(','));
    }
  }
  
  return rows.join('\n');
}

/**
 * Generate simplified Excel-compatible CSV (tab-delimited with headers)
 * Excel files require external libraries; this provides a universally compatible format
 * that Excel can open directly
 * 
 * @param {object} tournament - Tournament object
 * @param {string} guildId - Guild ID for context
 * @returns {string} Excel-compatible CSV content
 */
export function generateTournamentExcel(tournament, guildId) {
  if (!tournament) {
    throw new Error('Tournament data is required');
  }
  
  const players = tournament.players || [];
  
  // Excel headers - simplified and formatted for better readability
  const headers = [
    'Tournament ID',
    'Tournament Name',
    'Guild ID',
    'Status',
    'Created Date',
    'Start Time',
    'End Time',
    'Discord User ID',
    'Discord Username',
    'In-Game ID',
    'Rank/Level',
    'Mode',
    'Team Name',
    'Teammates',
    'Registered At',
    'Verified',
    'Roles',
    'Custom Data'
  ];
  
  const rows = [];
  
  // Add UTF-8 BOM for Excel compatibility
  const BOM = '\uFEFF';
  
  // Add header row
  rows.push(headers.map(escapeCsvField).join(','));
  
  // Tournament metadata
  const tournamentId = escapeCsvField(tournament.id || '');
  const tournamentName = escapeCsvField(tournament.name || tournament.id || '');
  const tournamentGuildId = escapeCsvField(guildId);
  const status = escapeCsvField(tournament.lifecycle || 'unknown');
  const createdAt = escapeCsvField(formatTimestamp(tournament.createdAt));
  const startTime = escapeCsvField(formatTimestamp(tournament.startTime));
  const endTime = escapeCsvField(formatTimestamp(tournament.endTime));
  
  // If no players, add one row with tournament metadata only
  if (players.length === 0) {
    const row = [
      tournamentId,
      tournamentName,
      tournamentGuildId,
      status,
      createdAt,
      startTime,
      endTime,
      '', '', '', '', '', '', '', '', '', '', ''
    ];
    rows.push(row.join(','));
  } else {
    // Add a row for each player
    for (const player of players) {
      const userId = escapeCsvField(player.userId || '');
      const username = escapeCsvField(player.username || '');
      const ingameId = escapeCsvField(player.ingameId || '');
      const rank = escapeCsvField(player.rank || '');
      const mode = escapeCsvField(player.mode || '');
      const teamName = escapeCsvField(player.teamName || '');
      const teammates = escapeCsvField(
        Array.isArray(player.teammates) ? player.teammates.join('; ') : (player.teammates || '')
      );
      const joinedAt = escapeCsvField(formatTimestamp(player.joinedAt));
      const verified = escapeCsvField(player.verified ? 'Yes' : 'No');
      const roles = escapeCsvField(
        Array.isArray(player.roles) ? player.roles.join('; ') : (player.roles || '')
      );
      const customFields = escapeCsvField(
        player.customFields ? JSON.stringify(player.customFields) : ''
      );
      
      const row = [
        tournamentId,
        tournamentName,
        tournamentGuildId,
        status,
        createdAt,
        startTime,
        endTime,
        userId,
        username,
        ingameId,
        rank,
        mode,
        teamName,
        teammates,
        joinedAt,
        verified,
        roles,
        customFields
      ];
      
      rows.push(row.join(','));
    }
  }
  
  // Add BOM for Excel to detect UTF-8
  return BOM + rows.join('\n');
}

/**
 * Generate filename for export
 * @param {object} tournament - Tournament object
 * @param {string} format - 'csv' or 'excel'
 * @returns {string} Safe filename
 */
export function generateExportFilename(tournament, format = 'csv') {
  const tournamentId = (tournament.id || 'tournament').replace(/[^a-zA-Z0-9-_]/g, '_');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  const extension = format === 'excel' ? 'xlsx.csv' : 'csv';
  
  return `tournament_${tournamentId}_${timestamp}.${extension}`;
}

/**
 * Create a readable stream from CSV content (for memory-efficient handling)
 * @param {string} csvContent - CSV content string
 * @returns {Readable} Readable stream
 */
export function createExportStream(csvContent) {
  return Readable.from([csvContent]);
}

/**
 * Validate tournament data before export
 * @param {object} tournament - Tournament object
 * @param {string} guildId - Guild ID
 * @returns {{valid: boolean, error?: string}} Validation result
 */
export function validateExportRequest(tournament, guildId) {
  if (!tournament) {
    return { valid: false, error: 'Tournament not found' };
  }
  
  if (!guildId) {
    return { valid: false, error: 'Guild ID is required' };
  }
  
  // Ensure tournament belongs to the requesting guild (security check)
  if (tournament.guildId && tournament.guildId !== guildId) {
    return { valid: false, error: 'Access denied: tournament belongs to a different guild' };
  }
  
  return { valid: true };
}

/**
 * Get export statistics
 * @param {object} tournament - Tournament object
 * @returns {object} Export statistics
 */
export function getExportStats(tournament) {
  const players = tournament.players || [];
  
  return {
    tournamentId: tournament.id,
    tournamentName: tournament.name || tournament.id,
    playerCount: players.length,
    status: tournament.lifecycle || 'unknown',
    hasStartTime: !!tournament.startTime,
    hasEndTime: !!tournament.endTime,
    exportedAt: new Date().toISOString()
  };
}

export default {
  generateTournamentCSV,
  generateTournamentExcel,
  generateExportFilename,
  createExportStream,
  validateExportRequest,
  getExportStats
};
