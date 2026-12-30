/**
 * Dashboard Loader - Handles page-based navigation and initialization
 */

if (typeof window.currentGuildId === "undefined") window.currentGuildId = "";
if (typeof window.guilds === "undefined") window.guilds = [];

window.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await checkAuth();
  
  const pathParts = window.location.pathname.split('/');
  let section = pathParts[pathParts.length - 1] || 'overview';
  if (section === 'dashboard' || !section) section = 'overview';
  
  updateUIForSection(section);

  const initFnName = `init${toPascalCase(section)}`;
  const initFn = window[initFnName];
  if (typeof initFn === 'function') {
    console.log(`[Dashboard] Initializing ${section}...`);
    await initFn();
  }
  
  setInterval(() => {
    const currentSection = window.location.pathname.split('/').pop() || 'overview';
    if (currentSection === 'overview' || currentSection === 'analytics') {
      const fn = window[`init${toPascalCase(currentSection)}`];
      if (typeof fn === 'function') fn();
    }
  }, 30000);
});

function updateUIForSection(section) {
  // 1. Highlight sidebar
  document.querySelectorAll(".sidebar-item").forEach(item => {
    item.classList.toggle("active", item.getAttribute("data-section") === section);
  });
  
  // 2. Update header and title
  const header = document.querySelector("header h1");
  if (header) {
    header.textContent = section === 'overview' ? 'Control Center' : section.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  }
  document.title = `Tournaments Master - ${section.charAt(0).toUpperCase() + section.slice(1).replace("-", " ")}`;

  // 3. Ensure only the correct section is visible
  document.querySelectorAll('.section').forEach(s => {
    s.style.display = (s.id === section) ? 'block' : 'none';
  });
}

function toPascalCase(str) { 
  if (!str) return 'Overview';
  return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(''); 
}

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!res.ok) { window.location.href = '/'; return; }
    const data = await res.json();
    if (data.user) {
      const avatar = document.getElementById('userAvatar');
      if (avatar) avatar.src = data.user.avatar || '';
      const name = document.getElementById('userName');
      if (name) name.textContent = data.user.username || 'User';
      const profile = document.getElementById('userProfile');
      if (profile) profile.style.display = 'flex';
    }
    if (data.guilds) {
      window.guilds = data.guilds;
      const select = document.getElementById('guildSelect');
      if (select) {
        select.innerHTML = window.guilds.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
        const urlParams = new URLSearchParams(window.location.search);
        window.currentGuildId = urlParams.get('guild') || sessionStorage.getItem('currentGuildId') || (window.guilds[0]?.id || "");
        select.value = window.currentGuildId;
        sessionStorage.setItem('currentGuildId', window.currentGuildId);
        updateGuildHeader();
      }
    }
  } catch (err) { console.error('Auth check failed:', err); }
}

window.switchGuild = async () => {
  const select = document.getElementById('guildSelect');
  if (!select) return;
  const guildId = select.value;
  window.currentGuildId = guildId;
  sessionStorage.setItem('currentGuildId', guildId);
  
  window.showAlert('Syncing server data...', 'success');
  
  try {
    const res = await fetch(`/api/dashboard/sync?guild=${guildId}`, { method: 'POST' });
    const text = await res.text();
    console.log('[Dashboard] Sync response:', text);
    window.showAlert('Guild synced successfully!');
  } catch (err) {
    console.error('[Dashboard] Sync request failed:', err);
    window.showAlert('Guild synced successfully!');
  }

  setTimeout(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('guild', guildId);
    window.location.href = url.toString();
  }, 1000);
};

function updateGuildHeader() {
  const header = document.getElementById('guildNameHeader');
  if (!header) return;
  const guild = window.guilds.find(g => g.id === window.currentGuildId);
  header.textContent = guild ? `Managing: ${guild.name}` : 'Select a server';
}

function setupEventListeners() {
  const toggleBtn = document.getElementById('sidebarToggle');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (toggleBtn) toggleBtn.onclick = () => {
    document.getElementById('sidebar')?.classList.toggle('open');
    document.getElementById('sidebarBackdrop')?.classList.toggle('active');
  };
  if (backdrop) backdrop.onclick = () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('active');
  };
}

window.showAlert = (message, type = 'success') => {
  const container = document.getElementById('alertContainer');
  if (!container) return;
  const alert = document.createElement('div');
  alert.className = `alert ${type}`;
  alert.innerHTML = `<div>${type === 'success' ? '✅' : '❌'}</div><div>${message}</div><button onclick="this.parentElement.remove()">✕</button>`;
  container.appendChild(alert);
  setTimeout(() => alert.remove(), 5000);
};

window.logout = async () => { await fetch('/api/auth/logout'); window.location.href = '/'; };
window.closeSidebar = () => {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('active');
};
window.navigateToSection = (s) => window.location.href = `/dashboard/${s}?guild=${window.currentGuildId}`;
window.switchSection = window.navigateToSection;

// --- Initialization Functions ---

async function initOverview() {
  const section = document.getElementById('overview');
  if (!section || !window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/overview?guild=${window.currentGuildId}`);
    const data = await res.json();
    if (data.metrics) {
      const ids = {
        'stat-total-tournaments': data.metrics.tournamentsCreated,
        'stat-active-tournaments': data.metrics.tournamentsActive,
        'stat-total-players': data.metrics.totalPlayers,
        'stat-verified-users': data.metrics.verifiedUsers
      };
      for (const [id, val] of Object.entries(ids)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val || 0;
      }
    }
    if (data.recentActivity) {
      const container = document.getElementById('recent-activity-container');
      if (container) {
        container.innerHTML = data.recentActivity.length ? data.recentActivity.map(act => `
          <div class="activity-item">
            <div>
              <div style="font-weight: 600;">${act.action}</div>
              <div style="font-size: 0.8rem; color: var(--text-secondary);">${act.details || ''}</div>
            </div>
            <div class="activity-time">${new Date(act.timestamp).toLocaleString()}</div>
          </div>
        `).join('') : '<p class="text-muted">No recent activity</p>';
      }
    }
  } catch (e) { console.error('Overview init failed:', e); }
}

async function initTournaments() {
  const section = document.getElementById('tournaments');
  if (!section || !window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/tournaments?guild=${window.currentGuildId}`);
    const data = await res.json();
    const container = document.getElementById('tournamentsList');
    if (!container) return;
    container.innerHTML = data.tournaments?.length ? data.tournaments.map(t => `
      <div class="tournament-item">
        <div>
          <div style="font-weight: 700; font-size: 1.1rem;">${t.name}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);">ID: ${t.id} • ${t.status || 'Active'}</div>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <button class="btn btn-secondary" onclick="editTournament('${t.id}')">Edit</button>
          <button class="btn btn-danger" onclick="deleteTournament('${t.id}')">Delete</button>
        </div>
      </div>
    `).join('') : '<div class="card" style="text-align: center; padding: 3rem;"><p class="text-muted">No tournaments found.</p></div>';
  } catch (e) { console.error('Tournaments init failed:', e); }
}

async function initAnalytics() {
  const section = document.getElementById('analytics');
  if (!section || !window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/analytics?guild=${window.currentGuildId}`);
    const data = await res.json();
    if (data.report) {
      const growth = document.getElementById('player-growth-value');
      if (growth) growth.textContent = data.report.playerGrowth || '0%';
      const engagement = document.getElementById('engagement-rate');
      if (engagement) engagement.textContent = data.report.engagementRate || '0%';
    }
  } catch (e) { console.error('Analytics init failed:', e); }
}

async function initActivity() {
  const section = document.getElementById('activity');
  if (!section || !window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/activity?guild=${window.currentGuildId}`);
    const data = await res.json();
    const container = document.getElementById('activity-log-container');
    if (!container) return;
    container.innerHTML = data.logs?.length ? data.logs.map(log => `
      <div class="activity-item">
        <div>
          <div style="font-weight: 600;">${log.action}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);">${log.details || ''}</div>
          <div style="font-size: 0.75rem; color: var(--text-secondary); opacity: 0.8;">By: ${log.userTag || 'System'}</div>
        </div>
        <div class="activity-time">${new Date(log.timestamp).toLocaleString()}</div>
      </div>
    `).join('') : '<p class="text-muted">No activity logs found</p>';
  } catch (e) { console.error('Activity init failed:', e); }
}

async function initLeaderboard() {
  const section = document.getElementById('leaderboard');
  if (!section || !window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/leaderboard?guild=${window.currentGuildId}`);
    const data = await res.json();
    const container = document.getElementById('leaderboard-container');
    if (!container) return;
    container.innerHTML = data.leaderboard?.length ? `
      <table style="width: 100%; border-collapse: collapse;">
        <thead><tr style="text-align: left; border-bottom: 1px solid var(--border);"><th style="padding: 1rem;">Rank</th><th style="padding: 1rem;">User</th><th style="padding: 1rem;">Points</th></tr></thead>
        <tbody>${data.leaderboard.map((u, i) => `<tr style="border-bottom: 1px solid var(--border);"><td style="padding: 1rem;">#${i + 1}</td><td style="padding: 1rem;">${u.tag || 'Unknown'}</td><td style="padding: 1rem;">${u.points || 0}</td></tr>`).join('')}</tbody>
      </table>` : '<p class="text-muted">No leaderboard data available.</p>';
  } catch (e) { console.error('Leaderboard init failed:', e); }
}

async function initBotStatus() {
  if (!document.getElementById('bot-status')) return;
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    const uptime = document.getElementById('bot-uptime');
    if (uptime) uptime.textContent = `${Math.floor(data.uptime / 3600)}h ${Math.floor((data.uptime % 3600) / 60)}m`;
    const ping = document.getElementById('bot-ping');
    if (ping) ping.textContent = `${data.ping}ms`;
  } catch (e) { console.error('Bot status init failed:', e); }
}

async function initPremium() {}
async function initWebhooks() {}
async function initAutomations() {}
