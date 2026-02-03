/**
 * Premium UI Enforcement Layer
 * Dynamically hides/disables UI elements based on plan tier
 * This script should be loaded on the dashboard page
 */

// Global state for feature availability
let featureAvailability = null;
let currentPlan = 'free';

/**
 * Fetch feature availability from API
 */
async function loadFeatureAvailability(guildId) {
  try {
    const res = await fetch(`/api/features/availability?guild=${guildId}`);
    if (!res.ok) {
      console.error('Failed to load feature availability');
      return null;
    }
    const data = await res.json();
    featureAvailability = data;
    currentPlan = data._planInfo?.plan || 'free';
    return data;
  } catch (err) {
    console.error('Error loading feature availability:', err);
    return null;
  }
}

/**
 * Check if a feature is available
 */
function isFeatureAvailable(featureName) {
  if (!featureAvailability) return false;
  return featureAvailability[featureName]?.available === true;
}

/**
 * Get required plans for a feature
 */
function getRequiredPlans(featureName) {
  if (!featureAvailability || !featureAvailability[featureName]) return [];
  return featureAvailability[featureName].requiredPlans || [];
}

/**
 * Get upgrade message for a feature
 */
function getUpgradeMessage(featureName) {
  const plans = getRequiredPlans(featureName);
  if (plans.length === 0) return 'Upgrade required';
  
  const planNames = plans.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' or ');
  return `Requires ${planNames} plan`;
}

/**
 * Apply UI enforcement after loading feature availability
 */
function applyPremiumUIEnforcement() {
  if (!featureAvailability) {
    console.warn('Feature availability not loaded. Cannot apply UI enforcement.');
    return;
  }
  
  console.log(`[Premium UI] Applying enforcement for plan: ${currentPlan}`);
  
  // 1. CSV Export Button (Pro+ only)
  const csvExportBtn = document.querySelector('button[onclick*="exportAnalytics(\'csv\')"]');
  if (csvExportBtn) {
    if (!isFeatureAvailable('csvExport')) {
      csvExportBtn.disabled = true;
      csvExportBtn.style.opacity = '0.5';
      csvExportBtn.style.cursor = 'not-allowed';
      csvExportBtn.title = getUpgradeMessage('csvExport');
      csvExportBtn.innerHTML = '🔒 Export CSV (Pro+)';
    }
  }
  
  // 2. JSON Export Button (Elite only) - should not exist for non-Elite
  const jsonExportBtn = document.querySelector('button[onclick*="exportAnalytics(\'json\')"]');
  if (jsonExportBtn) {
    if (!isFeatureAvailable('jsonExport')) {
      jsonExportBtn.style.display = 'none'; // Hide completely for non-Elite
    }
  } else if (isFeatureAvailable('jsonExport')) {
    // Add JSON export button for Elite users if it doesn't exist
    const csvBtn = csvExportBtn;
    if (csvBtn && csvBtn.parentElement) {
      const jsonBtn = document.createElement('button');
      jsonBtn.className = 'btn btn-secondary';
      jsonBtn.onclick = () => exportAnalytics('json');
      jsonBtn.textContent = 'Export JSON';
      csvBtn.parentElement.appendChild(jsonBtn);
    }
  }
  
  // 3. Analytics Section (Starter+ only)
  const analyticsSection = document.getElementById('analytics');
  if (analyticsSection && !isFeatureAvailable('basicAnalytics')) {
    const originalContent = analyticsSection.innerHTML;
    analyticsSection.innerHTML = `
      <div class="card" style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); padding: 2rem; text-align: center;">
        <div style="font-size: 3rem; margin-bottom: 1rem;">🔒</div>
        <h3 style="font-weight: 800; margin-bottom: 0.5rem;">Analytics Locked</h3>
        <p style="color: var(--text-secondary); margin-bottom: 1.5rem;">${getUpgradeMessage('basicAnalytics')}</p>
        <a href="#" onclick="switchSection('premium'); return false;" class="btn btn-primary">
          Upgrade Now
        </a>
      </div>
    `;
  }
  
  // 4. Activity Log Section (Starter+ only)
  const activitySection = document.querySelector('[data-section="activity"]');
  if (activitySection && !isFeatureAvailable('activityLog')) {
    activitySection.style.opacity = '0.5';
    activitySection.style.pointerEvents = 'none';
    activitySection.title = getUpgradeMessage('activityLog');
  }
  
  // 5. Public Listing Toggle (Pro+ only)
  const publicListingToggles = document.querySelectorAll('input[type="checkbox"][name="publicListing"], input[type="checkbox"]#publicListing');
  publicListingToggles.forEach(toggle => {
    if (!isFeatureAvailable('publicListings')) {
      toggle.disabled = true;
      toggle.checked = false;
      const label = toggle.closest('label') || toggle.parentElement;
      if (label) {
        label.title = getUpgradeMessage('publicListings');
        label.style.opacity = '0.5';
        label.style.cursor = 'not-allowed';
      }
    }
  });
  
  // 6. Customization Fields (Pro+ only for branding, Starter+ for embed color)
  const embedColorInput = document.querySelector('input[name="embedColor"], input#embedColor');
  if (embedColorInput && !isFeatureAvailable('customEmbedColor')) {
    embedColorInput.disabled = true;
    embedColorInput.title = getUpgradeMessage('customEmbedColor');
    embedColorInput.style.opacity = '0.5';
  }
  
  const bannerUpload = document.querySelector('input[type="file"][name="banner"], button[onclick*="banner"]');
  if (bannerUpload && !isFeatureAvailable('customBranding')) {
    bannerUpload.disabled = true;
    bannerUpload.title = getUpgradeMessage('customBranding');
    bannerUpload.style.opacity = '0.5';
  }
  
  // 7. Automation Toggles (Pro+ only for auto-start/end, Starter+ for scheduled)
  const autoStartCheckbox = document.querySelector('input[name*="autoStart"], input[id*="autoStart"]');
  if (autoStartCheckbox && !isFeatureAvailable('autoStartTournaments')) {
    autoStartCheckbox.disabled = true;
    autoStartCheckbox.checked = false;
    autoStartCheckbox.title = getUpgradeMessage('autoStartTournaments');
    const label = autoStartCheckbox.closest('label') || autoStartCheckbox.parentElement;
    if (label) {
      label.style.opacity = '0.5';
      label.style.cursor = 'not-allowed';
    }
  }
  
  const scheduledInput = document.querySelector('input[type="datetime-local"][name*="startAt"]');
  if (scheduledInput && !isFeatureAvailable('scheduledTournaments')) {
    scheduledInput.disabled = true;
    scheduledInput.title = getUpgradeMessage('scheduledTournaments');
    scheduledInput.style.opacity = '0.5';
  }
  
  // 8. Webhooks Section (Pro+ only)
  const webhooksSection = document.getElementById('webhooks');
  if (webhooksSection && !isFeatureAvailable('webhookIntegrations')) {
    const webhookFeatureNotice = document.getElementById('webhookFeatureNotice');
    if (webhookFeatureNotice) {
      webhookFeatureNotice.style.display = 'block';
    }
    const webhookCreateBtn = document.getElementById('webhookCreateBtn');
    if (webhookCreateBtn) {
      webhookCreateBtn.style.display = 'none';
    }
  }
  
  // 9. Tournament History/Archives (Starter+ only)
  const archivesSection = document.querySelector('[data-section="archives"]');
  if (archivesSection && !isFeatureAvailable('tournamentHistory')) {
    archivesSection.style.opacity = '0.5';
    archivesSection.style.pointerEvents = 'none';
    archivesSection.title = getUpgradeMessage('tournamentHistory');
  }
  
  // 10. Add premium badges to restricted elements
  addPremiumBadges();
  
  console.log(`[Premium UI] Enforcement applied successfully`);
}

/**
 * Add premium badges to elements that require upgrades
 */
function addPremiumBadges() {
  // Find all disabled premium elements and add badges
  const disabledElements = document.querySelectorAll('[disabled][title*="Requires"]');
  disabledElements.forEach(el => {
    if (!el.dataset.badgeAdded) {
      const badge = document.createElement('span');
      badge.className = 'premium-badge';
      badge.textContent = '🔒';
      badge.style.cssText = 'position: absolute; top: -5px; right: -5px; font-size: 0.8rem; background: var(--warning); padding: 2px 6px; border-radius: 50%; pointer-events: none;';
      
      const parent = el.parentElement;
      if (parent && parent.style.position !== 'relative') {
        parent.style.position = 'relative';
      }
      
      parent.appendChild(badge);
      el.dataset.badgeAdded = 'true';
    }
  });
}

/**
 * Intercept form submissions and validate premium features
 */
function interceptPremiumForms() {
  // Tournament creation/edit forms
  const tournamentForms = document.querySelectorAll('form[data-tournament-form]');
  tournamentForms.forEach(form => {
    form.addEventListener('submit', async (e) => {
      const formData = new FormData(form);
      
      // Check public listing
      if (formData.get('publicListing') === 'true' && !isFeatureAvailable('publicListings')) {
        e.preventDefault();
        alert(getUpgradeMessage('publicListings'));
        return false;
      }
      
      // Check automation
      if (formData.get('automation.enabled') === 'true' && !isFeatureAvailable('autoStartTournaments')) {
        e.preventDefault();
        alert(getUpgradeMessage('autoStartTournaments'));
        return false;
      }
      
      // Check scheduled start
      if (formData.get('automation.startAt') && !isFeatureAvailable('scheduledTournaments')) {
        e.preventDefault();
        alert(getUpgradeMessage('scheduledTournaments'));
        return false;
      }
    });
  });
}

/**
 * Show upgrade modal when clicking locked features
 */
function showUpgradeModal(featureName) {
  const message = getUpgradeMessage(featureName);
  const requiredPlans = getRequiredPlans(featureName);
  
  // Simple alert for now - can be enhanced with a modal
  const planList = requiredPlans.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' or ');
  alert(`This feature requires ${planList} plan.\n\nCurrent plan: ${currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}\n\nVisit the Premium section to upgrade.`);
  
  // Navigate to premium section
  if (typeof switchSection === 'function') {
    switchSection('premium');
  }
}

/**
 * Initialize premium UI enforcement
 * Call this after the page loads and guild is selected
 */
async function initializePremiumUIEnforcement(guildId) {
  console.log(`[Premium UI] Initializing enforcement for guild: ${guildId}`);
  
  await loadFeatureAvailability(guildId);
  
  if (!featureAvailability) {
    console.error('[Premium UI] Failed to load feature availability');
    return;
  }
  
  applyPremiumUIEnforcement();
  interceptPremiumForms();
  
  // Re-apply enforcement when DOM changes (for dynamically loaded content)
  const observer = new MutationObserver(() => {
    applyPremiumUIEnforcement();
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Export functions for use in dashboard
window.premiumUI = {
  initialize: initializePremiumUIEnforcement,
  isFeatureAvailable,
  getUpgradeMessage,
  showUpgradeModal,
  reload: () => loadFeatureAvailability(currentGuildId).then(applyPremiumUIEnforcement)
};
