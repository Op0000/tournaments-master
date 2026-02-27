/**
 * Dashboard Loader - Handles dynamic section loading and navigation
 */

if (typeof window.currentGuildId === "undefined") window.currentGuildId = "";
if (typeof window.guilds === "undefined") window.guilds = [];
if (typeof window.currentTournament === "undefined") window.currentTournament = null;
if (typeof window.currentPremiumStatus === "undefined") window.currentPremiumStatus = null;
if (typeof window.currentPlan === "undefined") window.currentPlan = null;
if (typeof window.currentWebhookId === "undefined") window.currentWebhookId = null;

const SECTIONS = {
  tournaments: '/dashboard/sections/tournaments.html',
  automations: '/dashboard/sections/automations.html',
  leaderboard: '/dashboard/sections/leaderboard.html',
  analytics: '/dashboard/sections/analytics.html',
  'bot-status': '/dashboard/sections/bot-status.html',
  premium: '/dashboard/sections/premium.html',
  webhooks: '/dashboard/sections/webhooks.html'
};

window.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await checkAuth();
  await loadInitialSection();
  
  setInterval(() => {
    const pathParts = window.location.pathname.split('/');
    const activeSection = pathParts[pathParts.length - 1] || 'overview';
    if (activeSection === 'overview' || activeSection === 'analytics') {
      const initFn = window[`init${toPascalCase(activeSection)}`];
      if (typeof initFn === 'function') initFn();
    }
  }, 30000);
});

function setupEventListeners() {
  const toggleBtn = document.getElementById('sidebarToggle');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (toggleBtn) toggleBtn.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('open');
    document.getElementById('sidebarBackdrop')?.classList.toggle('active');
  });
  if (backdrop) backdrop.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('active');
  });
}

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!res.ok) { window.location.href = '/'; return; }
    const data = await res.json();
    if (data.user) {
      document.getElementById('userAvatar').src = data.user.avatar || '';
      document.getElementById('userName').textContent = data.user.username || 'User';
      document.getElementById('userProfile').style.display = 'flex';
    }
    if (data.guilds) {
      window.guilds = data.guilds;
      const select = document.getElementById('guildSelect');
      select.innerHTML = window.guilds.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
      
      const urlParams = new URLSearchParams(window.location.search);
      window.currentGuildId = urlParams.get('guild') || sessionStorage.getItem('currentGuildId') || (window.guilds[0]?.id || "");
      select.value = window.currentGuildId;
      sessionStorage.setItem('currentGuildId', window.currentGuildId);
      updateGuildHeader();
    }
  } catch (err) { console.error('Auth check failed:', err); }
}

window.switchGuild = () => {
  window.currentGuildId = document.getElementById('guildSelect').value;
  sessionStorage.setItem('currentGuildId', window.currentGuildId);
  const url = new URL(window.location.href);
  url.searchParams.set('guild', window.currentGuildId);
  window.location.href = url.toString();
};

function updateGuildHeader() {
  const guild = window.guilds.find(g => g.id === window.currentGuildId);
  document.getElementById('guildNameHeader').textContent = guild ? `Managing: ${guild.name}` : 'Select a server';
}

async function loadInitialSection() {
  const pathParts = window.location.pathname.split('/');
  const section = pathParts[pathParts.length - 1] || 'overview';
  
  document.querySelectorAll(".sidebar-item").forEach(item => {
    item.classList.toggle("active", item.getAttribute("data-section") === section);
  });

  if (section !== "overview") await loadSectionHTML(section);

  const sectionElement = document.getElementById(section);
  if (sectionElement) {
    sectionElement.classList.add("active");
    const header = document.querySelector("header h1");
    if (header) header.textContent = section === "overview" ? "Control Center" : (section.charAt(0).toUpperCase() + section.slice(1).replace("-", " "));
    const initFn = window[`init${toPascalCase(section)}`];
    if (typeof initFn === "function") await initFn();
  }
}

async function loadSectionHTML(sectionName) {
  if (document.getElementById(sectionName)) return;
  const filePath = SECTIONS[sectionName];
  if (!filePath) return;
  try {
    const res = await fetch(filePath);
    const html = await res.text();
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    const sectionElement = tempDiv.querySelector('section');
    if (sectionElement) document.getElementById('sectionsContainer').appendChild(sectionElement);
  } catch (err) { console.error(err); }
}

window.navigateToSection = (s) => window.location.href = `/dashboard/${s}?guild=${window.currentGuildId}`;
window.switchSection = window.navigateToSection;

window.showAlert = (message, type = 'success') => {
  const alert = document.createElement('div');
  alert.className = `alert ${type}`;
  alert.innerHTML = `<div>${type === 'success' ? '✅' : '❌'}</div><div>${message}</div><button onclick="this.parentElement.remove()">✕</button>`;
  document.getElementById('alertContainer').appendChild(alert);
  setTimeout(() => alert.remove(), 5000);
};

window.logout = async () => { await fetch('/api/auth/logout'); window.location.href = '/'; };
function toPascalCase(str) { return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(''); }

async function initOverview() {
  if (!window.currentGuildId) return;
  try {
    const res = await fetch(`/api/dashboard/overview?guild=${window.currentGuildId}`);
    const data = await res.json();
    if (data.metrics) {
      document.getElementById('stat-total-tournaments').textContent = data.metrics.tournamentsCreated || 0;
      document.getElementById('stat-active-tournaments').textContent = data.metrics.tournamentsActive || 0;
      document.getElementById('stat-total-players').textContent = data.metrics.totalPlayers || 0;
    }
  } catch (e) {}
}
