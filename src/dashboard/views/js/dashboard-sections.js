/**
 * Dashboard Sections Handler - Comprehensive section initialization and functions
 * Handles all tournament, analytics, premium, webhooks, and other section-specific logic
 */

function getTournamentPlayerCount(tournament) {
  return (tournament.players || []).reduce((total, player) => (
    total + (Number(player?.slotCount) || Math.max(1, (player?.teammates || []).length + 1))
  ), 0);
}

// ===== TOURNAMENT SECTION =====
async function initTournaments() {
  console.log('Initializing Tournaments section...');
  await refreshTournaments();
}

async function refreshTournaments() {
  if (!currentGuildId) {
    console.warn('[Tournaments] No guild ID set');
    return;
  }
  
  const container = document.getElementById('tournamentsContainer');
  if (!container) {
    console.warn('[Tournaments] Container not found');
    return;
  }
  
  // Show loading state
  container.innerHTML = '<div style="text-align: center; padding: 2rem;"><div class="loader"></div></div>';
  console.log('[Tournaments] Loading for guild:', currentGuildId);
  
  try {
    const res = await fetch(`/api/tournaments?guild=${currentGuildId}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const tournaments = await res.json();
    
    console.log('[Tournaments] Loaded', tournaments.length, 'tournaments');
    
    if (tournaments.length === 0) {
      container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem;"><p style="color: var(--text-secondary);">No tournaments yet. Create one to get started!</p></div>';
      return;
    }
    
    container.innerHTML = tournaments.map(t => `
      <div class="card" style="margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div>
          <h4 style="font-weight: 700; margin-bottom: 0.5rem;">${escapeHtml(t.name || t.id)}</h4>
          <p style="color: var(--text-secondary); font-size: 0.9rem;">Status: <span style="font-weight: 600;">${t.status || 'Open'}</span></p>
          <p style="color: var(--text-secondary); font-size: 0.9rem;">Players: <span style="font-weight: 600;">${getTournamentPlayerCount(t)}${t.maxSlots ? '/' + t.maxSlots : ''}</span></p>
        </div>
        <button class="btn btn-primary" onclick="openManageModal('${t.id}')">Manage</button>
      </div>
    `).join('');
  } catch (err) {
    console.error('[Tournaments] Failed to load:', err);
    container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem; color: var(--danger);"><p>Failed to load tournaments. Please refresh the page.</p></div>';
    showAlert('Failed to load tournaments: ' + err.message, 'error');
  }
}

// ===== SCRIMS SECTION =====
async function initScrims() {
  console.log('Initializing Scrims section...');
  await refreshScrims();
}

async function refreshScrims() {
  if (!currentGuildId) {
    console.warn('[Scrims] No guild ID set');
    return;
  }

  const container = document.getElementById('scrimsContainer');
  if (!container) {
    console.warn('[Scrims] Container not found');
    return;
  }

  container.innerHTML = '<div style="text-align: center; padding: 2rem;"><div class="loader"></div></div>';

  try {
    const res = await fetch(`/api/scrims?guild=${currentGuildId}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const scrims = await res.json();

    if (!Array.isArray(scrims) || scrims.length === 0) {
      container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem;"><p style="color: var(--text-secondary);">No scrims yet. Create one to get started!</p></div>';
      return;
    }

    container.innerHTML = scrims.map(s => `
      <div class="card" style="margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div>
          <h4 style="font-weight: 700; margin-bottom: 0.5rem;">${escapeHtml(s.name || s.id)}</h4>
          <p style="color: var(--text-secondary); font-size: 0.9rem;">Status: <span style="font-weight: 600;">${s.lifecycle || 'open'}</span></p>
          <p style="color: var(--text-secondary); font-size: 0.9rem;">Teams: <span style="font-weight: 600;">${(s.teams || []).length}${s.maxTeams ? '/' + s.maxTeams : ''}</span></p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <button class="btn btn-secondary" onclick="startScrimFromDashboard('${s.id}')">Start</button>
          <button class="btn btn-primary" onclick="endScrimFromDashboard('${s.id}')">End</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('[Scrims] Failed to load:', err);
    container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem; color: var(--danger);"><p>Failed to load scrims. Please refresh the page.</p></div>';
    showAlert('Failed to load scrims: ' + err.message, 'error');
  }
}

async function startScrimFromDashboard(scrimId) {
  if (!currentGuildId) return;

  try {
    const res = await fetch(`/api/scrims/${scrimId}?guild=${currentGuildId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lifecycle: 'started' })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to start scrim' }));
      throw new Error(err.error || 'Failed to start scrim');
    }

    showAlert('Scrim started!', 'success');
    await refreshScrims();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function endScrimFromDashboard(scrimId) {
  if (!currentGuildId) return;

  try {
    const res = await fetch(`/api/scrims/${scrimId}?guild=${currentGuildId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lifecycle: 'ended' })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to end scrim' }));
      throw new Error(err.error || 'Failed to end scrim');
    }

    showAlert('Scrim ended!', 'success');
    await refreshScrims();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

function openCreateModal() {
  const modal = document.getElementById('tournamentModal');
  if (!modal) return;
  
  modal.classList.add('active');
  document.getElementById('modalTitle').textContent = 'Create Tournament';
  document.getElementById('tournamentForm').reset();
  document.getElementById('tournamentId').removeAttribute('readonly');
}

async function saveTournament(event) {
  event.preventDefault();
  if (!currentGuildId) return;
  
  const id = document.getElementById('tournamentId').value;
  const name = document.getElementById('tournamentName').value;
  const maxSlots = parseInt(document.getElementById('maxSlots').value) || 0;
  const groups = parseInt(document.getElementById('groupsCount').value) || 0;
  const prize = document.getElementById('prize').value;
  const description = document.getElementById('description').value;
  const isPaid = !!document.getElementById('isPaid').checked;
  const publicListing = !!document.getElementById('publicListing').checked;
  const bannerUrl = document.getElementById('bannerUrl').value || null;
  const pass = document.getElementById('tournamentPass').value || null;
  const rules = document.getElementById('rules').value.split('\n').filter(r => r.trim());
  
  // Automation settings
  const automation = {
    enabled: !!document.getElementById('automationEnabled').checked,
    startAt: document.getElementById('startAt').value || null,
    startWhenFull: !!document.getElementById('startWhenFull').checked,
    startWhenPlayers: parseInt(document.getElementById('startWhenPlayers').value) || null,
    endAt: document.getElementById('endAt').value || null,
    endAfterMinutes: parseInt(document.getElementById('endAfterMinutes').value) || null
  };
  
  try {
    const res = await fetch(`/api/tournaments?guild=${currentGuildId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, maxSlots, groups, prize, description, rules, isPaid, pass, publicListing, bannerUrl, automation })
    });
    
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create tournament');
    }
    
    closeModal('tournamentModal');
    await refreshTournaments();
    showAlert('Tournament created successfully!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function openManageModal(id) {
  try {
    const res = await fetch(`/api/tournaments/${id}?guild=${currentGuildId}`);
    if (!res.ok) throw new Error('Tournament not found');
    
    const t = await res.json();
    currentTournament = t;
    
    // Basic info
    document.getElementById('editName').value = t.name || '';
    document.getElementById('editPrize').value = t.prize || '';
    document.getElementById('editMaxSlots').value = t.maxSlots || 0;
    document.getElementById('editGroups').value = t.groups || 0;
    document.getElementById('editDescription').value = t.description || '';
    document.getElementById('editIsPaid').checked = !!t.isPaid;
    document.getElementById('editPublicListing').checked = !!t.publicListing;
    document.getElementById('editBannerUrl').value = t.bannerUrl || '';
    document.getElementById('editPass').value = t.pass || '';
    document.getElementById('editRules').value = (t.rules || []).join('\n');
    document.getElementById('editStatus').value = t.lifecycle || t.status || 'open';
    
    // Automation settings
    const auto = t.automation || {};
    document.getElementById('editAutomationEnabled').checked = !!auto.enabled;
    document.getElementById('editStartAt').value = auto.startAt || '';
    document.getElementById('editEndAt').value = auto.endAt || '';
    document.getElementById('editStartWhenFull').checked = !!auto.startWhenFull;
    document.getElementById('editStartWhenPlayers').value = auto.startWhenPlayers || '';
    document.getElementById('editEndAfterMinutes').value = auto.endAfterMinutes || '';
    
    renderPlayersList(t.players || []);
    
    openModal('manageModal');
  } catch (err) {
    showAlert('Failed to load tournament: ' + err.message, 'error');
  }
}

function renderPlayersList(players) {
  const container = document.getElementById('playersList');
  if (!container) return;
  
  if (players.length === 0) {
    container.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 2rem;">No players yet</div>';
    return;
  }
  
  container.innerHTML = players.map(p => `
    <div class="player-row">
      <span style="font-family: monospace; font-size: 0.9rem;">${p}</span>
      <button class="btn btn-secondary" style="padding: 0.5rem 1rem;" onclick="removePlayer('${p}')">Remove</button>
    </div>
  `).join('');
}



async function updateAutomationSettings(event) {
  event.preventDefault();
  if (!currentTournament || !currentGuildId) return;
  
  const automation = {
    enabled: !!document.getElementById('editAutomationEnabled').checked,
    startAt: document.getElementById('editStartAt').value || null,
    startWhenFull: !!document.getElementById('editStartWhenFull').checked,
    startWhenPlayers: parseInt(document.getElementById('editStartWhenPlayers').value) || null,
    endAt: document.getElementById('editEndAt').value || null,
    endAfterMinutes: parseInt(document.getElementById('editEndAfterMinutes').value) || null
  };
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}?guild=${currentGuildId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ automation })
    });
    
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update automation');
    }
    
    showAlert('Automation settings updated', 'success');
    await openManageModal(currentTournament.id);
  } catch (err) {
    const e = await err.json().catch(() => ({ error: err.message || String(err) }));
    showAlert('Error: ' + (e.error || err.message || String(err)), 'error');
  }
}

async function addPlayerManual() {
  const userId = document.getElementById('addPlayerId').value.trim();
  if (!userId) {
    showAlert('Please enter a user ID', 'error');
    return;
  }
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}/players?guild=${currentGuildId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    
    if (!res.ok) throw new Error('Failed to add player');
    
    document.getElementById('addPlayerId').value = '';
    await openManageModal(currentTournament.id);
    showAlert('Player added!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function removePlayer(userId) {
  if (!confirm('Remove this player?')) return;
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}/players/${userId}?guild=${currentGuildId}`, {
      method: 'DELETE'
    });
    
    if (!res.ok) throw new Error('Failed to remove player');
    
    await openManageModal(currentTournament.id);
    showAlert('Player removed!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function updateStatus() {
  const lifecycle = document.getElementById('editStatus').value;
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}?guild=${currentGuildId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lifecycle })
    });
    
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to update status');
    }
    
    showAlert('Status updated!', 'success');
    await refreshTournaments();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function confirmDelete() {
  if (!confirm('Delete this tournament? This cannot be undone.')) return;
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}?guild=${currentGuildId}`, {
      method: 'DELETE'
    });
    
    if (!res.ok) throw new Error('Failed to delete tournament');
    
    closeModal('manageModal');
    await refreshTournaments();
    showAlert('Tournament deleted!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function sharePassword() {
  if (!currentTournament || !currentTournament.pass) {
    showAlert('This tournament has no password set', 'error');
    return;
  }
  
  try {
    const res = await fetch(`/api/tournaments/${currentTournament.id}/share-password?guild=${currentGuildId}`, {
      method: 'POST'
    });
    
    if (!res.ok) throw new Error('Failed to share password');
    
    showAlert('Password shared with players!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

// ===== AUTOMATIONS SECTION =====
async function initAutomations() {
  console.log('Initializing Automations section...');
  await refreshAutomations();
}

async function refreshAutomations() {
  if (!currentGuildId) return;
  try {
    const res = await fetch(`/api/automations?guild=${currentGuildId}`);
    if (!res.ok) throw new Error('Failed to load automations');
    const automations = await res.json();
    
    const container = document.getElementById('automationsContainer');
    if (!container) return;
    
    if (automations.length === 0) {
      container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem;"><p style="color: var(--text-secondary);">No automations configured yet.</p></div>';
      return;
    }
    
    container.innerHTML = automations.map(a => `
      <div class="card" style="margin-bottom: 1rem; padding: 1.5rem;">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem;">
          <div>
            <h4 style="font-weight: 700; margin-bottom: 0.5rem;">${escapeHtml(a.name || 'Automation')}</h4>
            <p style="color: var(--text-secondary); font-size: 0.9rem;">Trigger: ${escapeHtml(a.trigger)}</p>
          </div>
          <span style="background: ${a.active ? 'var(--success)' : 'var(--danger)'}; color: white; padding: 0.25rem 0.75rem; border-radius: 0.5rem; font-size: 0.85rem;">${a.active ? 'Active' : 'Inactive'}</span>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <button class="btn btn-secondary" onclick="confirmTriggerAutomation('${a.id}', 'test')" style="flex: 1;">Test</button>
          <button class="btn btn-secondary" onclick="confirmCancelAutomation('${a.id}')" style="flex: 1;">Manage</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Failed to load automations:', err);
    showAlert('Failed to load automations', 'error');
  }
}

function confirmCancelAutomation(id) {
  if (!confirm('Remove this automation?')) return;
  cancelAutomation(id);
}

async function cancelAutomation(id) {
  try {
    const res = await fetch(`/api/automations/${id}?guild=${currentGuildId}`, {
      method: 'DELETE'
    });
    
    if (!res.ok) throw new Error('Failed to remove automation');
    
    showAlert('Automation removed!', 'success');
    await refreshAutomations();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

function confirmTriggerAutomation(id, action) {
  if (!confirm('Trigger this automation now?')) return;
  triggerAutomation(id, action);
}

async function triggerAutomation(id, action) {
  try {
    const res = await fetch(`/api/automations/${id}/trigger?guild=${currentGuildId}&action=${action}`, {
      method: 'POST'
    });
    
    if (!res.ok) throw new Error('Failed to trigger automation');
    
    showAlert('Automation triggered!', 'success');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

// ===== ANALYTICS SECTION =====
async function initAnalytics() {
  console.log('Initializing Analytics section...');
  await refreshAnalytics();
}

async function refreshAnalytics() {
  if (!currentGuildId) {
    console.warn('[Analytics] No guild ID set');
    return;
  }
  
  console.log('[Analytics] Loading for guild:', currentGuildId);
  
  try {
    // Fetch dashboard overview which includes real-time analytics
    const overviewRes = await fetch(`/api/dashboard/overview?guild=${currentGuildId}`);
    if (!overviewRes.ok) throw new Error(`HTTP error! status: ${overviewRes.status}`);
    const overview = await overviewRes.json();
    
    console.log('[Analytics] Overview loaded:', overview.metrics);
    
    // Update main stats from real data
    document.getElementById('stat-tournaments').textContent = overview.metrics?.totalTournaments || 0;
    document.getElementById('stat-players').textContent = overview.metrics?.totalPlayers || 0;
    document.getElementById('stat-verifications').textContent = overview.metrics?.verifiedUsers || 0;
    
    // Additional analytics stats if elements exist
    if (document.getElementById('stat-active-tournaments')) {
      document.getElementById('stat-active-tournaments').textContent = overview.metrics?.activeTournaments || 0;
    }
    if (document.getElementById('stat-completed-tournaments')) {
      document.getElementById('stat-completed-tournaments').textContent = overview.metrics?.completedTournaments || 0;
    }
    if (document.getElementById('stat-avg-players')) {
      document.getElementById('stat-avg-players').textContent = overview.analytics?.avgPlayersPerTournament || 0;
    }
    
    // Update lifecycle breakdown
    if (document.getElementById('lifecycle-open')) {
      document.getElementById('lifecycle-open').textContent = overview.analytics?.lifecycleBreakdown?.open || 0;
    }
    if (document.getElementById('lifecycle-started')) {
      document.getElementById('lifecycle-started').textContent = overview.analytics?.lifecycleBreakdown?.started || 0;
    }
    if (document.getElementById('lifecycle-ended')) {
      document.getElementById('lifecycle-ended').textContent = overview.analytics?.lifecycleBreakdown?.ended || 0;
    }
    
    // Try to fetch time-series analytics report if available
    try {
      const period = document.getElementById('analyticsPeriod')?.value || '7d';
      const res = await fetch(`/api/analytics/report?guild=${currentGuildId}&period=${period}`);
      if (res.ok) {
        const data = await res.json();
        
        // Update chart if we have series data
        const chart = document.getElementById('analyticsChart');
        if (chart && data.series && data.series.length > 0) {
          const activityFields = [
            'tournamentsCreated', 'playersJoined', 'playersLeft', 'tournamentStarts',
            'tournamentEnds', 'tournamentExports', 'scrimsCreated', 'scrimStarts', 'scrimEnds',
            'scrimTeamsJoined', 'scrimTeamsRemoved', 'verifications'
          ];
          const getActivityCount = day => activityFields.reduce((total, field) => total + (Number(day[field]) || 0), 0);
          const max = Math.max(...data.series.map(getActivityCount), 1);
          
          chart.innerHTML = data.series.map(s => {
            const val = getActivityCount(s);
            const height = (val / max) * 100;
            return `
              <div style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; height: 100%; position: relative;">
                <div style="background: linear-gradient(to top, var(--primary), var(--secondary)); height: ${Math.max(height, 2)}%; border-radius: 4px;"></div>
                <div style="font-size: 0.6rem; color: var(--text-secondary); text-align: center; margin-top: 5px;">${s.date.split('-').slice(1).join('/')}</div>
              </div>
            `;
          }).join('');
        } else if (chart) {
          const message = data.error
            ? 'Analytics history is not available on this plan.'
            : 'No time-series data available yet.';
          chart.innerHTML = `<div style="color: var(--text-secondary); text-align: center; width: 100%; padding: 4rem;">${message}</div>`;
        }
      }
    } catch (e) {
      console.log('Time-series analytics not available:', e.message);
      const chart = document.getElementById('analyticsChart');
      if (chart) {
        chart.innerHTML = '<div style="color: var(--text-secondary); text-align: center; width: 100%; padding: 4rem;">Analytics history not available on this plan.</div>';
      }
    }
  } catch (err) {
    console.error('[Analytics] Failed to load:', err);
    showAlert('Failed to load analytics: ' + err.message, 'error');
    // Set fallback values
    if (document.getElementById('stat-tournaments')) document.getElementById('stat-tournaments').textContent = '0';
    if (document.getElementById('stat-players')) document.getElementById('stat-players').textContent = '0';
    if (document.getElementById('stat-verifications')) document.getElementById('stat-verifications').textContent = '0';
  }
}

async function exportAnalytics(type) {
  if (!currentGuildId) return;
  const report = document.getElementById('exportReport')?.value || 'full';
  window.open(`/api/premium/export?guild=${currentGuildId}&type=${type}&report=${report}`, '_blank');
}

// ===== LEADERBOARD SECTION =====
async function initLeaderboard() {
  console.log('Initializing Leaderboard section...');
  await refreshLeaderboard();
}

async function refreshLeaderboard() {
  if (!currentGuildId) {
    console.warn('[Leaderboard] No guild ID set');
    return;
  }
  
  const container = document.getElementById('leaderboardContainer');
  if (!container) {
    console.warn('[Leaderboard] Container not found');
    return;
  }
  
  container.innerHTML = '<div style="text-align: center; padding: 2rem;"><div class="loader"></div></div>';
  console.log('[Leaderboard] Loading for guild:', currentGuildId);
  
  try {
    const res = await fetch(`/api/leaderboard?guild=${currentGuildId}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    
    const data = await res.json();
    console.log('[Leaderboard] Loaded', data.length, 'entries');
    
    if (!data || data.length === 0) {
      container.innerHTML = '<div style="text-align: center; padding: 3rem; color: var(--text-secondary);">No leaderboard data yet. Create tournaments to see player rankings!</div>';
      return;
    }
    
    container.innerHTML = `
      <div style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse;">
          <thead style="border-bottom: 2px solid var(--border);">
            <tr>
              <th style="padding: 1rem; text-align: left; font-weight: 800;">Rank</th>
              <th style="padding: 1rem; text-align: left; font-weight: 800;">User</th>
              <th style="padding: 1rem; text-align: right; font-weight: 800;">Points</th>
              <th style="padding: 1rem; text-align: right; font-weight: 800;">Tournaments</th>
            </tr>
          </thead>
          <tbody>
            ${data.map((entry, i) => `
              <tr style="border-bottom: 1px solid var(--border);">
                <td style="padding: 1rem;">#${i + 1}</td>
                <td style="padding: 1rem; font-family: monospace; font-size: 0.9rem;">${escapeHtml(entry.userId)}</td>
                <td style="padding: 1rem; text-align: right; font-weight: 600;">${entry.points || 0}</td>
                <td style="padding: 1rem; text-align: right;">${entry.tournamentsCount || 0}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    console.error('[Leaderboard] Failed to load:', err);
    container.innerHTML = '<div style="text-align: center; padding: 3rem; color: var(--danger);">Failed to load leaderboard. Please refresh the page.</div>';
    showAlert('Failed to load leaderboard: ' + err.message, 'error');
  }
}

// ===== BOT STATUS SECTION =====
async function initBotStatus() {
  console.log('Initializing Bot Status section...');
  await refreshBotStatus();
}

async function refreshBotStatus() {
  if (!currentGuildId) {
    console.warn('[Bot Status] No guild ID set');
    return;
  }
  
  const container = document.getElementById('botStatusContainer');
  if (!container) {
    console.warn('[Bot Status] Container not found');
    return;
  }
  
  container.innerHTML = '<div style="text-align: center; padding: 2rem;"><div class="loader"></div></div>';
  console.log('[Bot Status] Loading for guild:', currentGuildId);
  
  try {
    const res = await fetch(`/api/status?guild=${currentGuildId}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    
    const data = await res.json();
    console.log('[Bot Status] Loaded:', data);
    
    container.innerHTML = `
      <div class="card">
        <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Bot Status</div>
        <div style="font-size: 2rem; font-weight: 800; color: ${data.online ? 'var(--success)' : 'var(--danger)'};">${data.online ? '🟢 Online' : '🔴 Offline'}</div>
      </div>
      <div class="card">
        <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Uptime</div>
        <div style="font-size: 2rem; font-weight: 800;">${formatUptime(data.uptime)}</div>
      </div>
      <div class="card">
        <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Guilds</div>
        <div style="font-size: 2rem; font-weight: 800;">${data.guildCount || 0}</div>
      </div>
      <div class="card">
        <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">API Latency</div>
        <div style="font-size: 2rem; font-weight: 800;">${data.latency || 0}ms</div>
      </div>
    `;
  } catch (err) {
    console.error('[Bot Status] Failed to load:', err);
    container.innerHTML = '<div style="text-align: center; padding: 3rem; color: var(--danger);">Failed to load bot status. Please refresh the page.</div>';
    showAlert('Failed to load bot status: ' + err.message, 'error');
  }
}

function formatUptime(ms) {
  if (!ms) return '0s';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

// ===== PREMIUM SECTION =====
async function initPremium() {
  console.log('Initializing Premium section...');
  await refreshPremium();
}

async function refreshPremium() {
  if (!currentGuildId) {
    console.warn('[Premium] No guild ID set');
    return;
  }
  
  console.log('[Premium] Loading for guild:', currentGuildId);
  
  try {
    const res = await fetch(`/api/premium/status?guild=${currentGuildId}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    
    const data = await res.json();
    const status = data.status;
    const config = status.config;
    
    console.log('[Premium] Loaded plan:', status.plan);
    
    // Use effectivePlan which respects expiration status
    const currentPlan = status.effectivePlan || status.plan;
    
    // Update current plan badge
    const badge = document.getElementById('currentPlanBadge');
    if (badge) {
      badge.textContent = config.displayName;
      // Add expired indicator if plan is not active
      if (status.originalPlan !== 'free' && !status.isActive) {
        badge.textContent += ' (Expired)';
      }
    }
    
    // Update stats
    const statsContainer = document.getElementById('premiumStats');
    if (statsContainer) {
      statsContainer.innerHTML = `
        <div class="card">
          <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Max Tournaments</div>
          <div style="font-size: 2rem; font-weight: 800;">${config.limits.maxActiveTournaments === null ? '∞' : config.limits.maxActiveTournaments}</div>
        </div>
        <div class="card">
          <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Players/Tournament</div>
          <div style="font-size: 2rem; font-weight: 800;">${config.limits.maxPlayersPerTournament === null ? '∞' : config.limits.maxPlayersPerTournament}</div>
        </div>
        <div class="card">
          <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Analytics</div>
          <div style="font-size: 2rem; font-weight: 800;">${config.limits.analyticsHistoryDays ? config.limits.analyticsHistoryDays + 'd' : 'None'}</div>
        </div>
      `;
    }
    
    // Display plans
    const plans = [
      { id: 'free', name: 'Free Tier', price: 'Free', features: ['3 Active Tournaments', '50 Active Players/Tournament', 'Basic Analytics'] },
      { id: 'starter', name: 'Starter Plan', price: '₹100/mo', features: ['6 Active Tournaments', '100 Active Players/Tournament', '30 Days Analytics', 'Custom Embed Color'] },
      { id: 'pro', name: 'Pro Plan', price: '₹199/mo', features: ['15 Active Tournaments', '250 Active Players/Tournament', '90 Days Analytics', 'Custom Branding', 'Webhooks'] },
      { id: 'elite', name: 'Elite Plan', price: '₹299/mo', features: ['Unlimited Tournaments', 'Unlimited Active Players/Tournament', 'Unlimited Analytics', 'Public Listings', 'Early Access', 'Priority Support'] }
    ];
    
    const plansGrid = document.getElementById('plansGrid');
    if (plansGrid) {
      plansGrid.innerHTML = plans.map(p => `
        <div class="card" style="border-color: ${p.id === currentPlan ? 'var(--primary)' : 'var(--border)'};">
          <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1.5rem;">
            <h4 style="font-size: 1.25rem; font-weight: 800;">${p.name}</h4>
            <span style="font-weight: 800; color: var(--primary);">${p.price}</span>
          </div>
          <ul style="list-style: none; margin-bottom: 2rem;">
            ${p.features.map(f => `<li style="margin-bottom: 0.5rem; font-size: 0.9rem; color: var(--text-secondary);">✅ ${f}</li>`).join('')}
          </ul>
          ${p.id === currentPlan ? 
            `<button class="btn btn-secondary" style="width: 100%; cursor: default;">Current Plan</button>` : 
            `<div style="width: 100%; text-align: center; color: var(--text-secondary);">Join Support Server to purchase premium plans</div>`
          }
        </div>
      `).join('');
    }
  } catch (err) {
    console.error('[Premium] Failed to load:', err);
    showAlert('Failed to load premium information: ' + err.message, 'error');
    // Set fallback UI
    const statsContainer = document.getElementById('premiumStats');
    if (statsContainer) {
      statsContainer.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: var(--danger);">Unable to load plan details. Please refresh.</div>';
    }
  }
}

// ===== UTILITY FUNCTIONS =====
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

/**
 * Open modal to create new automation
 */
window.openCreateAutomationModal = function openCreateAutomationModal() {
  if (!currentGuildId) {
    showAlert('Please select a server first', 'error');
    return;
  }
  
  const modal = document.getElementById('createAutomationModal');
  if (!modal) {
    // Create modal if it doesn't exist
    const modalHTML = `
      <div id="createAutomationModal" class="modal">
        <div class="modal-content">
          <h2 style="margin-bottom: 2rem;">Create Automation</h2>
          <form id="createAutomationForm" onsubmit="saveNewAutomation(event)">
            <div style="margin-bottom: 1.5rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Name *</label>
              <input type="text" id="autoName" placeholder="My Automation" required style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
            </div>
            <div style="margin-bottom: 1.5rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Trigger</label>
              <select id="autoTrigger" style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
                <option value="manual">Manual</option>
                <option value="scheduled">Scheduled</option>
                <option value="event">On Event</option>
              </select>
            </div>
            <div style="margin-bottom: 1.5rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Action</label>
              <select id="autoAction" style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
                <option value="notify">Send Notification</option>
                <option value="start_tournament">Start Tournament</option>
                <option value="end_tournament">End Tournament</option>
                <option value="update_leaderboard">Update Leaderboard</option>
              </select>
            </div>
            <div style="display: flex; gap: 1rem; margin-top: 2rem;">
              <button type="button" class="btn btn-secondary" onclick="closeModal('createAutomationModal')" style="flex: 1;">Cancel</button>
              <button type="submit" class="btn btn-primary" style="flex: 1;">Create</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }
  
  openModal('createAutomationModal');
  document.getElementById('createAutomationForm')?.reset();
};

/**
 * Save new automation
 */
window.saveNewAutomation = async function saveNewAutomation(event) {
  event.preventDefault();
  
  const name = document.getElementById('autoName').value;
  const trigger = document.getElementById('autoTrigger').value;
  const action = document.getElementById('autoAction').value;
  
  try {
    const res = await fetch(`/api/automations?guild=${currentGuildId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, trigger, action, config: {} })
    });
    
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Failed to create automation');
    }
    
    showAlert('Automation created successfully!', 'success');
    closeModal('createAutomationModal');
    await refreshAutomations();
  } catch (err) {
    console.error('Create automation error:', err);
    showAlert(err.message, 'error');
  }
};

/**
 * Open modal to update player points
 */
window.openUpdatePointsModal = function openUpdatePointsModal() {
  if (!currentGuildId) {
    showAlert('Please select a server first', 'error');
    return;
  }
  
  const modal = document.getElementById('updatePointsModal');
  if (!modal) {
    // Create modal if it doesn't exist
    const modalHTML = `
      <div id="updatePointsModal" class="modal">
        <div class="modal-content">
          <h2 style="margin-bottom: 2rem;">Update Player Points</h2>
          <form id="updatePointsForm" onsubmit="savePlayerPoints(event)">
            <div style="margin-bottom: 1.5rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">User ID *</label>
              <input type="text" id="pointsUserId" placeholder="123456789012345678" required style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
              <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.5rem;">Discord User ID</div>
            </div>
            <div style="margin-bottom: 1.5rem;">
              <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Points *</label>
              <input type="number" id="pointsValue" placeholder="100" required style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
              <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.5rem;">Set total points for this user</div>
            </div>
            <div style="display: flex; gap: 1rem; margin-top: 2rem;">
              <button type="button" class="btn btn-secondary" onclick="closeModal('updatePointsModal')" style="flex: 1;">Cancel</button>
              <button type="submit" class="btn btn-primary" style="flex: 1;">Update</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }
  
  openModal('updatePointsModal');
  document.getElementById('updatePointsForm')?.reset();
};

/**
 * Save player points
 */
window.savePlayerPoints = async function savePlayerPoints(event) {
  event.preventDefault();
  
  const userId = document.getElementById('pointsUserId').value;
  const points = parseInt(document.getElementById('pointsValue').value);
  
  if (!userId || isNaN(points)) {
    showAlert('Please provide valid user ID and points', 'error');
    return;
  }
  
  try {
    const res = await fetch(`/api/points/${userId}?guild=${currentGuildId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ points })
    });
    
    if (!res.ok) {
      throw new Error('Failed to update points');
    }
    
    showAlert('Points updated successfully!', 'success');
    closeModal('updatePointsModal');
    await refreshLeaderboard();
  } catch (err) {
    console.error('Update points error:', err);
    showAlert('Failed to update points', 'error');
  }
};

console.log('Dashboard sections script loaded');
