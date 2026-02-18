/**
 * Dashboard Loader - Handles dynamic section loading and navigation
 * This script loads individual section HTML files into the main dashboard
 * and manages section navigation, routing, and state management
 */

const API_BASE = '';
let currentGuildId = '';
let guilds = [];
let currentTournament = null;
let currentPremiumStatus = null;
let currentPlan = null;
let currentWebhookId = null;

// Section registry - map of sections to their file paths
const SECTIONS = {
  tournaments: '/dashboard/sections/tournaments.html',
  automations: '/dashboard/sections/automations.html',
  leaderboard: '/dashboard/sections/leaderboard.html',
  analytics: '/dashboard/sections/analytics.html',
  'bot-status': '/dashboard/sections/bot-status.html',
  premium: '/dashboard/sections/premium.html',
  webhooks: '/dashboard/sections/webhooks.html'
};

/**
 * Initialize dashboard on page load
 */
window.addEventListener('DOMContentLoaded', async () => {
  console.log('🚀 Dashboard initializing...');
  
  try {
    setupEventListeners();
    console.log('✓ Event listeners setup');
    
    await checkAuth();
    console.log('✓ Authentication checked');
    
    await loadGuilds();
    console.log('✓ Guilds loaded');
    
    await loadInitialSection();
    console.log('✓ Initial section loaded');
    
    // Periodically update overview if active
    setInterval(() => {
      const activeSection = document.querySelector('.sidebar-item.active')?.dataset.section;
      if (activeSection === 'overview' || activeSection === 'analytics') {
        const initFn = window[`init${toPascalCase(activeSection)}`];
        if (typeof initFn === 'function') initFn();
      }
    }, 30000);
    
    console.log('✅ Dashboard initialized successfully');
  } catch (err) {
    console.error('❌ Dashboard initialization failed:', err);
    showAlert('Failed to initialize dashboard: ' + err.message, 'error');
  }
});

/**
 * Setup global event listeners
 */
function setupEventListeners() {
  document.getElementById('sidebarToggle').addEventListener('click', toggleSidebar);
  document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebar);
  
  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSidebar();
  });
}

/**
 * Check authentication status and load user data
 */
async function checkAuth() {
  try {
    console.log('Checking authentication...');
    
    // Update header to show we're checking
    const header = document.getElementById('guildNameHeader');
    if (header) header.textContent = 'Connecting to server...';
    
    // Add timeout to prevent infinite loading
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    // Force no-cache to prevent mobile browser caching issues
    const res = await fetch('/api/auth/me', { 
      signal: controller.signal,
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    clearTimeout(timeoutId);
    
    console.log('✅ /api/auth/me responded with status:', res.status);
    
    if (!res.ok) {
      console.error('❌ Auth check failed, status:', res.status);
      const errorData = await res.json().catch(() => ({ error: 'Unknown error' }));
      console.error('Error data:', errorData);
      
      // Check session diagnostic before redirecting
      if (header) header.textContent = 'Checking session...';
      try {
        const debugRes = await fetch('/api/debug/session', { cache: 'no-store' });
        if (debugRes.ok) {
          const debugData = await debugRes.json();
          console.log('🔍 Session debug:', debugData);
          
          if (debugData.hasUser && debugData.guildsCount > 0) {
            // Session exists but /api/auth/me failed - show helpful error
            if (header) {
              header.textContent = `⚠️ ${debugData.guildsCount} servers found but can't load`;
            }
            showAlert(`Session found (${debugData.guildsCount} servers, user: ${debugData.username}) but auth endpoint returned ${res.status}. Error: ${errorData.error}`, 'warning');
            
            // Add visible debug info to page
            const debugInfo = document.createElement('div');
            debugInfo.style.cssText = 'position:fixed;bottom:10px;left:10px;background:#1f2937;color:#f87171;padding:12px;border-radius:8px;font-size:12px;max-width:90%;z-index:9999;';
            debugInfo.innerHTML = `<strong>Debug Info:</strong><br>Status: ${res.status}<br>Session: ${debugData.sessionID}<br>Guilds: ${debugData.guildsCount}<br>Error: ${errorData.error}`;
            document.body.appendChild(debugInfo);
            return;
          }
        }
      } catch (e) {
        console.error('Failed to get debug info:', e);
      }
      
      if (header) header.textContent = 'Redirecting to login...';
      try {
        const loginRes = await fetch('/api/auth/login');
        if (loginRes.ok) {
          const body = await loginRes.json();
          if (body.url) {
            window.location.href = body.url;
            return;
          }
        }
      } catch (e) {
        console.error('Failed to get login URL:', e);
      }

      // Fallback: go to root where user can click login
      window.location.href = '/';
      return;
    }
    
    if (header) header.textContent = 'Loading server data...';
    const data = await res.json();
    console.log('✅ Auth response received:', { 
      hasUser: !!data.user, 
      userId: data.user?.id,
      username: data.user?.username,
      hasGuilds: !!data.guilds,
      guildCount: data.guilds?.length || 0
    });
    
    // Display user profile
    displayUserProfile(data.user);
    
    // Load guilds from the same response
    if (data.guilds && Array.isArray(data.guilds) && data.guilds.length > 0) {
      guilds = data.guilds;
      console.log('✅ Setting guilds:', guilds.length, 'servers');
      populateGuildSelect();
      
      // Try to get guild from URL or session storage first
      const urlParams = new URLSearchParams(window.location.search);
      const urlGuildId = urlParams.get('guild');
      const storedGuildId = sessionStorage.getItem('currentGuildId');
      
      if (urlGuildId && guilds.some(g => g.id === urlGuildId)) {
        currentGuildId = urlGuildId;
      } else if (storedGuildId && guilds.some(g => g.id === storedGuildId)) {
        currentGuildId = storedGuildId;
      } else {
        currentGuildId = guilds[0].id;
      }
      
      const select = document.getElementById('guildSelect');
      if (select) {
        select.value = currentGuildId;
      }
      sessionStorage.setItem('currentGuildId', currentGuildId);
      updateGuildHeader();
      console.log(`✅ Loaded ${guilds.length} guilds, selected: ${currentGuildId}`);
    } else {
      console.warn('⚠️ No guilds found in auth response. Data:', data);
      
      // Check if user actually has no permissions or if data is missing
      if (data.user && (!data.guilds || data.guilds.length === 0)) {
        if (header) header.textContent = 'No servers with manage permissions';
        showAlert('No servers found where you have Administrator or Manage Server permissions. Please check your Discord permissions.', 'info');
      } else {
        showAlert('No manageable servers found. Please invite the bot to your server first.', 'error');
        if (header) header.textContent = 'No servers available';
      }
    }
  } catch (err) {
    console.error('❌ Auth check failed:', err);
    
    // Better error message for timeouts
    if (err.name === 'AbortError') {
      const header = document.getElementById('guildNameHeader');
      if (header) header.textContent = 'Connection timed out';
      showAlert('Connection timed out. Please check your internet connection and try again.', 'error');
      
      // Add retry button
      setTimeout(() => {
        if (confirm('Connection timed out. Would you like to retry?')) {
          window.location.reload();
        }
      }, 2000);
      return;
    }
    
    showAlert('Failed to authenticate: ' + err.message, 'error');
    setTimeout(() => {
      window.location.href = '/';
    }, 3000);
  }
}

/**
 * Display user profile in sidebar
 */
function displayUserProfile(user) {
  const profile = document.getElementById('userProfile');
  if (!user) return;
  
  document.getElementById('userAvatar').src = user.avatar || '';
  document.getElementById('userName').textContent = user.username || 'User';
  profile.style.display = 'flex';
}

/**
 * Load user's Discord guilds (handled in checkAuth now)
 */
async function loadGuilds() {
  // Guilds are now loaded from /api/auth/me in checkAuth
  // This function is kept for compatibility but is no longer needed
  return Promise.resolve();
}

/**
 * Populate guild selector dropdown
 */
function populateGuildSelect() {
  const select = document.getElementById('guildSelect');
  select.innerHTML = '';
  
  if (guilds.length === 0) {
    select.innerHTML = '<option value="">No servers available</option>';
    return;
  }
  
  guilds.forEach(guild => {
    const option = document.createElement('option');
    option.value = guild.id;
    option.textContent = guild.name;
    select.appendChild(option);
  });
}

/**
 * Switch to a different guild
 */
window.switchGuild = async function switchGuild() {
  const select = document.getElementById('guildSelect');
  const guildId = select?.value;
  
  if (!guildId || guildId === '') {
    showAlert('Please select a valid server', 'error');
    return;
  }
  
  console.log('[SwitchGuild] Switching to:', guildId);
  currentGuildId = guildId;
  sessionStorage.setItem('currentGuildId', guildId);
  updateGuildHeader();
  
  // Reload current section with new guild
  const activeSection = document.querySelector('.sidebar-item.active')?.dataset.section || 'overview';
  
  // Update URL to include guild ID
  const url = new URL(window.location.href);
  url.searchParams.set('guild', guildId);
  window.history.replaceState({}, '', url.toString());
  
  // Re-fetch guild info to ensure it's loaded in memory if it was a new sync
  try {
    const res = await fetch(`/api/guild?guild=${guildId}`);
    if (!res.ok) throw new Error('Failed to load guild info');
    const data = await res.json();
    console.log('[SwitchGuild] Guild info verified:', data.guildName);
  } catch (err) {
    console.error('[SwitchGuild] Sync warning:', err);
    // Don't block navigation, but log it
  }
  
  await navigateToSection(activeSection);
}

/**
 * Update guild name in header
 */
function updateGuildHeader() {
  const guild = guilds.find(g => g.id === currentGuildId);
  const header = document.getElementById('guildNameHeader');
  header.textContent = guild ? `Managing: ${guild.name}` : 'Loading server data...';
}

/**
 * Load initial section on page load
 */
async function loadInitialSection() {
  // Try to get section from URL or default to tournaments
  const urlParams = new URLSearchParams(window.location.search);
  const section = urlParams.get('section') || 'tournaments';
  const guildId = urlParams.get('guild');
  
  if (guildId && guilds.some(g => g.id === guildId)) {
    currentGuildId = guildId;
    const select = document.getElementById('guildSelect');
    if (select) select.value = guildId;
    updateGuildHeader();
  }
  
  await navigateToSection(section);
}

/**
 * Navigate to a specific section
 * @param {string} sectionName - The name of the section to load
 */
window.navigateToSection = async function navigateToSection(sectionName) {
  // Validate section exists
  if (!SECTIONS[sectionName]) {
    console.warn(`Section not found: ${sectionName}`);
    return;
  }
  
  try {
    // Update sidebar active state
    document.querySelectorAll('.sidebar-item').forEach(item => {
      item.classList.toggle('active', item.dataset.section === sectionName);
    });
    
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
      section.classList.remove('active');
    });
    
    // Check if section already exists in DOM
    let sectionElement = document.getElementById(sectionName);
    
    if (!sectionElement) {
      // Load section HTML if not already loaded
      await loadSectionHTML(sectionName);
      sectionElement = document.getElementById(sectionName);
    }
    
    // Show the section
    if (sectionElement) {
      sectionElement.classList.add('active');
      
      // Update heading if necessary
      const header = document.querySelector('header h1');
      if (header) {
        const sectionTitle = sectionName.charAt(0).toUpperCase() + sectionName.slice(1).replace('-', ' ');
        header.textContent = sectionName === 'overview' ? 'Control Center' : sectionTitle;
      }
      
      // Call section-specific init function if it exists
      const initFunction = window[`init${toPascalCase(sectionName)}`];
      if (typeof initFunction === 'function') {
        await initFunction();
      }
    }
    
    // Update URL
    const url = new URL(window.location.href);
    url.searchParams.set('section', sectionName);
    if (currentGuildId) url.searchParams.set('guild', currentGuildId);
    window.history.replaceState({}, '', url.toString());
    
    // Close sidebar on mobile
    closeSidebar();
  } catch (err) {
    console.error(`Failed to navigate to section: ${sectionName}`, err);
    showAlert(`Failed to load ${sectionName}`, 'error');
  }
}

/**
 * Load section HTML from file
 * @param {string} sectionName - The name of the section
 */
async function loadSectionHTML(sectionName) {
  const filePath = SECTIONS[sectionName];
  if (!filePath) {
    console.error(`Section ${sectionName} not found in SECTIONS registry`);
    return;
  }
  
  try {
    console.log(`Loading section HTML: ${sectionName} from ${filePath}`);
    const res = await fetch(filePath);
    
    if (!res.ok) {
      console.error(`Failed to load ${sectionName}, status: ${res.status}`);
      throw new Error(`Failed to load ${sectionName}`);
    }
    
    const html = await res.text();
    const container = document.getElementById('sectionsContainer');
    
    // Create a temporary div to parse HTML
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    // Extract the section element
    const sectionElement = tempDiv.querySelector('section');
    if (sectionElement) {
      container.appendChild(sectionElement);
      console.log(`✓ Loaded section: ${sectionName}`);
    } else {
      console.warn(`No <section> element found in ${sectionName}`);
    }
  } catch (err) {
    console.error(`Error loading section ${sectionName}:`, err);
    throw err;
  }
}

/**
 * Toggle sidebar visibility
 */
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  
  if (!sidebar) return;
  
  sidebar.classList.toggle('open');
  backdrop.classList.toggle('active');
}

/**
 * Close sidebar
 */
function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  
  if (sidebar) sidebar.classList.remove('open');
  if (backdrop) backdrop.classList.remove('active');
}

/**
 * Show alert notification
 * @param {string} message - The alert message
 * @param {string} type - 'success' or 'error'
 */
window.showAlert = function showAlert(message, type = 'success') {
  const container = document.getElementById('alertContainer');
  if (!container) {
    console.error('Alert container not found');
    return;
  }
  
  const alert = document.createElement('div');
  alert.className = `alert ${type}`;
  alert.innerHTML = `
    <div>${type === 'success' ? '✅' : '❌'}</div>
    <div>${message}</div>
    <button onclick="this.parentElement.remove()" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; font-size: 1.25rem;">✕</button>
  `;
  
  container.appendChild(alert);
  
  // Auto-remove after 5 seconds
  setTimeout(() => alert.remove(), 5000);
}

/**
 * Logout user
 */
window.logout = async function logout() {
  try {
    await fetch('/api/auth/logout');
    window.location.href = '/';
  } catch (err) {
    console.error('Logout failed:', err);
  }
}

/**
 * Convert kebab-case to PascalCase
 * @param {string} str - Input string
 * @returns {string} PascalCase string
 */
function toPascalCase(str) {
  return str
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

/**
 * Switch between tabs in modals
 * @param {string} tabName - The tab name
 */
window.switchTab = function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  
  const tab = document.getElementById(tabName);
  if (tab) {
    tab.classList.add('active');
    event.target.classList.add('active');
  }
}

/**
 * Open/close modals
 */
window.openModal = function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

window.closeModal = function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

/**
 * Navigate to section using switchSection (for compatibility)
 */
window.switchSection = function switchSection(sectionName) {
  navigateToSection(sectionName);
}

async function initOverview() {
  console.log('Initializing Overview section...');
  if (!currentGuildId) return;
  
  try {
    const res = await fetch(`/api/dashboard/overview?guild=${currentGuildId}`);
    if (!res.ok) throw new Error('Failed to load overview');
    const data = await res.json();
    
    // Update plan badge
    const planName = document.getElementById('planName');
    const planBadge = document.getElementById('planBadge');
    if (planName && planBadge && data.premium) {
      planName.textContent = data.premium.plan.charAt(0).toUpperCase() + data.premium.plan.slice(1) + ' Plan';
      planBadge.style.display = 'block';
      
      // Update color based on plan
      if (data.premium.plan === 'elite') planName.style.color = '#f59e0b';
      else if (data.premium.plan === 'pro') planName.style.color = '#6366f1';
      else planName.style.color = 'var(--primary)';
    }

    // Update stats
    if (data.metrics) {
      document.getElementById('stat-total-tournaments').textContent = data.metrics.tournamentsCreated || 0;
      document.getElementById('stat-active-tournaments').textContent = data.metrics.tournamentsActive || 0;
      document.getElementById('stat-total-players').textContent = data.metrics.totalPlayers || 0;
    }
    
    // Fetch verifications separately
    const vRes = await fetch(`/api/verification/stats?guild=${currentGuildId}`);
    if (vRes.ok) {
      const vData = await vRes.json();
      document.getElementById('stat-verified-users').textContent = vData.count || 0;
    }

    // Fetch activity log
    const aRes = await fetch(`/api/activity/log?guild=${currentGuildId}&limit=5`);
    if (aRes.ok) {
      const activities = await aRes.json();
      const container = document.getElementById('recent-activity-container');
      if (activities.length > 0) {
        container.innerHTML = activities.map(a => `
          <div class="activity-item">
            <div>
              <div style="font-weight: 600;">${escapeHtml(a.message || a.type)}</div>
              <div class="activity-time">${new Date(a.timestamp).toLocaleString()}</div>
            </div>
          </div>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Overview init failed:', err);
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

console.log('Dashboard loader script loaded');
