/**
 * Dashboard Webhooks Handler
 * Manages webhook creation, updates, testing, and logs
 */

if (typeof window.window.currentWebhookId === "undefined") window.window.currentWebhookId = null;

// ===== WEBHOOKS SECTION =====
async function initWebhooks() {
  console.log('Initializing Webhooks section...');
  await loadWebhooks();
}

async function loadWebhooks() {
  if (!window.window.currentGuildId) return;
  try {
    const res = await fetch(`/api/webhooks?guild=${window.window.currentGuildId}`);
    if (!res.ok) throw new Error('Failed to load webhooks');
    
    const { webhooks, stats, hasFeature } = await res.json();

    const container = document.getElementById('webhookListContainer');
    const list = document.getElementById('webhooksList');
    const statsEl = document.getElementById('webhookStats');
    const featureNotice = document.getElementById('webhookFeatureNotice');
    const createBtn = document.getElementById('webhookCreateBtn');

    if (!hasFeature) {
      featureNotice.style.display = 'block';
      statsEl.style.display = 'none';
      if (list) list.style.display = 'none';
      container.style.display = 'block';
      container.innerHTML = `<div class="card" style="text-align: center; padding: 3rem;"><div style="font-size: 3rem; margin-bottom: 1rem;">🔒</div><div style="color: var(--text-secondary); margin-bottom: 1rem;">Webhooks require a Pro or Elite plan</div><button class="btn btn-primary" onclick="window.location.href='/dashboard/premium?guild=${window.window.currentGuildId}'">Upgrade Now</button></div>`;
      if (createBtn) createBtn.style.display = 'none';
      return;
    }

    featureNotice.style.display = 'none';
    if (createBtn) createBtn.style.display = 'block';

    // Update stats
    if (stats && stats.totalWebhooks > 0) {
      document.getElementById('webhookCount').textContent = stats.totalWebhooks;
      document.getElementById('activeWebhookCount').textContent = stats.activeWebhooks;
      document.getElementById('webhookEventCount').textContent = stats.totalAttempts || 0;
      const successRate = stats.totalAttempts > 0 ? Math.round((stats.totalSuccesses / stats.totalAttempts) * 100) : 100;
      document.getElementById('webhookSuccessRate').textContent = successRate + '%';
      statsEl.style.display = 'grid';
    } else {
      statsEl.style.display = 'none';
    }

    if (webhooks.length === 0) {
      container.style.display = 'block';
      container.innerHTML = '<div class="card" style="text-align: center; padding: 3rem;"><div style="font-size: 3rem; margin-bottom: 1rem;">📭</div><div style="color: var(--text-secondary);">No webhooks configured. Create one to get started!</div></div>';
      if (list) list.style.display = 'none';
      return;
    }

    container.style.display = 'none';
    if (list) list.style.display = 'block';
    
    list.innerHTML = webhooks.map(wh => `
      <div class="card" style="margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; padding: 1.5rem;">
        <div style="flex: 1;">
          <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem;">
            <span style="font-size: 1.25rem;">${wh.enabled ? '🟢' : '🔴'}</span>
            <span style="font-weight: 700; font-size: 1.1rem;">${wh.id.substring(0, 20)}...</span>
          </div>
          <div style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 0.5rem;">Events: ${wh.events.join(', ')}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);">Success: <span style="color: var(--success);">${wh.successCount || 0}</span> | Failed: <span style="color: var(--danger);">${wh.failureCount || 0}</span></div>
        </div>
        <button class="btn btn-primary" onclick="openWebhookDetails('${wh.id}')">View</button>
      </div>
    `).join('');
  } catch (err) {
    console.error('Failed to load webhooks:', err);
    showAlert('Failed to load webhooks', 'error');
  }
}

window.openWebhookCreateModal = function openWebhookCreateModal() {
  const modal = document.getElementById('webhookCreateModal');
  if (!modal || !modal.innerHTML) {
    createWebhookModalHTML();
  }
  document.getElementById('webhookCreateModal').classList.add('active');
  document.getElementById('webhookForm').reset();
  document.getElementById('eventAllEvents').checked = false;
  document.getElementById('eventCheckboxes').style.display = 'grid';
}

function createWebhookModalHTML() {
  const modal = document.getElementById('webhookCreateModal');
  modal.innerHTML = `
    <div class="modal-content">
      <h2 style="margin-bottom: 2rem;">Create Webhook</h2>
      <form id="webhookForm" onsubmit="saveWebhook(event)">
        <div style="margin-bottom: 1.5rem;">
          <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Webhook URL *</label>
          <input type="url" id="webhookUrl" placeholder="https://your-server.com/webhook" required style="width: 100%; padding: 0.875rem; background: var(--dark-bg); color: white; border: 1px solid var(--border); border-radius: 0.75rem;">
          <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.5rem;">Must be HTTPS and able to receive POST requests</div>
        </div>

        <div style="margin-bottom: 1.5rem;">
          <label style="display: block; margin-bottom: 0.5rem; font-weight: 700;">Events *</label>
          <div style="background: var(--dark-bg); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1rem;">
            <label style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; cursor: pointer;">
              <input type="checkbox" id="eventAllEvents" name="event-all" value="*" onchange="toggleAllEvents()"> All Events (*)
            </label>
            <div id="eventCheckboxes" style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;">
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="tournament.created"> Tournament Created
              </label>
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="tournament.updated"> Tournament Updated
              </label>
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="tournament.player_joined"> Player Joined
              </label>
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="tournament.started"> Tournament Started
              </label>
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="tournament.ended"> Tournament Ended
              </label>
              <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;">
                <input type="checkbox" name="event" value="verification.verified"> Verification
              </label>
            </div>
          </div>
        </div>

        <div style="display: flex; gap: 1rem;">
          <button type="submit" class="btn btn-primary" style="flex: 1;">Create Webhook</button>
          <button type="button" class="btn btn-secondary" onclick="closeModal('webhookCreateModal')">Cancel</button>
        </div>
      </form>
    </div>
  `;
}

async function saveWebhook(event) {
  event.preventDefault();
  if (!window.window.currentGuildId) return;

  const url = document.getElementById('webhookUrl').value;
  const allEventsCheckbox = document.getElementById('eventAllEvents');
  let events = Array.from(document.querySelectorAll('input[name="event"]:checked')).map(cb => cb.value);

  if (allEventsCheckbox?.checked) {
    const allEventBoxes = Array.from(document.querySelectorAll('input[name="event"]'));
    allEventBoxes.forEach(cb => { cb.checked = true; });
    events = allEventBoxes.map(cb => cb.value);
  }

  if (events.length === 0) {
    showAlert('Please select at least one event', 'error');
    return;
  }

  try {
    const res = await fetch(`/api/webhooks?guild=${window.window.currentGuildId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, events })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create webhook');
    }

    closeModal('webhookCreateModal');
    showAlert('Webhook created successfully', 'success');
    await loadWebhooks();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function openWebhookDetails(webhookId) {
  window.window.currentWebhookId = webhookId;
  if (!window.window.currentGuildId) return;

  try {
    const res = await fetch(`/api/webhooks/${webhookId}?guild=${window.window.currentGuildId}`);
    if (!res.ok) throw new Error('Webhook not found');
    const webhook = await res.json();

    const modal = document.getElementById('webhookDetailsModal');
    if (!modal || !modal.innerHTML) {
      createWebhookDetailsModalHTML();
    }

    document.getElementById('webhookUrlDisplay').textContent = webhook.url;
    document.getElementById('webhookStatus').textContent = webhook.enabled ? '🟢 Active' : '🔴 Inactive';
    document.getElementById('webhookSuccessCnt').textContent = webhook.successCount || 0;
    document.getElementById('webhookFailureCnt').textContent = webhook.failureCount || 0;

    const total = (webhook.successCount || 0) + (webhook.failureCount || 0);
    const rate = total > 0 ? Math.round(((webhook.successCount || 0) / total) * 100) : 100;
    document.getElementById('webhookSuccessRateSingle').textContent = rate + '%';

    const eventsHtml = webhook.events.map(e => `<span style="background: var(--primary); color: white; padding: 0.375rem 0.75rem; border-radius: 4px; font-size: 0.85rem;">${e}</span>`).join('');
    document.getElementById('webhookEventsList').innerHTML = eventsHtml;

    await loadWebhookLogs(webhookId);

    document.getElementById('webhookDetailsModal').classList.add('active');
  } catch (err) {
    showAlert('Failed to load webhook details', 'error');
  }
}

function createWebhookDetailsModalHTML() {
  const modal = document.getElementById('webhookDetailsModal');
  modal.innerHTML = `
    <div class="modal-content" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
        <h2>Webhook Details</h2>
        <button onclick="closeModal('webhookDetailsModal')" style="background: none; border: none; color: var(--text-secondary); font-size: 1.5rem; cursor: pointer;">✕</button>
      </div>

      <div style="display: flex; gap: 1rem; border-bottom: 1px solid var(--border); margin-bottom: 2rem;">
        <button class="tab-btn active" data-webhook-tab="webhook-info" onclick="switchWebhookTab(event, 'webhook-info')">Info</button>
        <button class="tab-btn" data-webhook-tab="webhook-logs" onclick="switchWebhookTab(event, 'webhook-logs')">Logs</button>
      </div>

      <div id="webhook-info" class="tab-content active">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 2rem;">
          <div class="card">
            <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Status</div>
            <div id="webhookStatus" style="font-size: 1.25rem; font-weight: 800;">🟢 Active</div>
          </div>
          <div class="card">
            <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Success Rate</div>
            <div id="webhookSuccessRateSingle" style="font-size: 1.25rem; font-weight: 800;">100%</div>
          </div>
          <div class="card">
            <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Total Sent</div>
            <div id="webhookSuccessCnt" style="font-size: 1.25rem; font-weight: 800;">0</div>
          </div>
          <div class="card">
            <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">Failed</div>
            <div id="webhookFailureCnt" style="font-size: 1.25rem; font-weight: 800;">0</div>
          </div>
        </div>

        <div class="card" style="margin-bottom: 2rem; padding: 1.5rem;">
          <div style="font-weight: 700; margin-bottom: 1rem;">Webhook URL</div>
          <div style="background: var(--dark-bg); padding: 0.75rem; border-radius: 0.5rem; word-break: break-all; font-family: monospace; font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1rem;" id="webhookUrlDisplay"></div>
          <button type="button" class="btn btn-secondary" onclick="copyToClipboard()">Copy URL</button>
        </div>

        <div class="card" style="margin-bottom: 2rem;">
          <div style="font-weight: 700; margin-bottom: 1rem;">Events</div>
          <div id="webhookEventsList" style="display: flex; flex-wrap: wrap; gap: 0.5rem;"></div>
        </div>

        <div class="card" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 2rem;">
          <div>
            <button type="button" class="btn btn-primary" onclick="testWebhookSingle(event)" style="width: 100%;">🧪 Test Webhook</button>
          </div>
          <div>
            <button type="button" class="btn btn-secondary" onclick="deleteWebhookSingle()" style="width: 100%;">🗑️ Delete</button>
          </div>
        </div>

        <div style="display: flex; gap: 1rem;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('webhookDetailsModal')" style="flex: 1;">Close</button>
        </div>
      </div>

      <div id="webhook-logs" class="tab-content">
        <div style="margin-bottom: 1.5rem;">
          <button type="button" class="btn btn-secondary" onclick="clearWebhookLogs()">Clear Logs</button>
        </div>
        <div id="webhookLogsList"></div>
      </div>
    </div>
  `;
}

async function loadWebhookLogs(webhookId) {
  if (!window.window.currentGuildId) return;
  try {
    const res = await fetch(`/api/webhooks/${webhookId}/logs?guild=${window.window.currentGuildId}&limit=30`);
    const { logs } = await res.json();

    const container = document.getElementById('webhookLogsList');
    if (logs.length === 0) {
      container.innerHTML = '<div class="card" style="text-align: center; padding: 2rem; color: var(--text-secondary);">No logs yet</div>';
      return;
    }

    container.innerHTML = logs.map(log => `
      <div class="card" style="margin-bottom: 1rem; border-left: 4px solid ${log.status === 'success' ? 'var(--success)' : 'var(--danger)'}; padding: 1rem;">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.5rem;">
          <div style="font-weight: 700;">${log.status === 'success' ? '✅ Success' : '❌ Failed'}</div>
          <div style="color: var(--text-secondary); font-size: 0.85rem;">${new Date(log.timestamp).toLocaleString()}</div>
        </div>
        <div style="color: var(--text-secondary); font-size: 0.9rem;">${log.details?.reason || log.details?.error || JSON.stringify(log.details)}</div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Failed to load logs:', err);
  }
}

async function testWebhookSingle(evt) {
  if (!window.window.currentWebhookId || !window.window.currentGuildId) return;
  try {
    const btn = evt?.target || window.event?.target || document.activeElement;
    if (btn) {
      btn.textContent = '⏳ Testing...';
      btn.disabled = true;
    }

    const res = await fetch(`/api/webhooks/${window.window.currentWebhookId}/test?guild=${window.window.currentGuildId}`, { method: 'POST' });
    const result = await res.json();

    if (result.success) {
      showAlert('Test webhook sent successfully!', 'success');
    } else {
      showAlert('Test webhook failed: ' + (result.error || 'Unknown error'), 'error');
    }

    setTimeout(() => {
      loadWebhookLogs(window.window.currentWebhookId);
      if (btn) {
        btn.textContent = '🧪 Test Webhook';
        btn.disabled = false;
      }
    }, 1000);
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function deleteWebhookSingle() {
  if (!window.window.currentWebhookId || !window.window.currentGuildId) return;
  if (!confirm('Are you sure you want to delete this webhook?')) return;

  try {
    const res = await fetch(`/api/webhooks/${window.window.currentWebhookId}?guild=${window.window.currentGuildId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete');

    closeModal('webhookDetailsModal');
    showAlert('Webhook deleted', 'success');
    await loadWebhooks();
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

async function clearWebhookLogs() {
  if (!window.window.currentWebhookId || !window.window.currentGuildId) return;
  if (!confirm('Clear all logs for this webhook?')) return;

  try {
    const res = await fetch(`/api/webhooks/${window.window.currentWebhookId}/logs/clear?guild=${window.window.currentGuildId}`, { method: 'POST' });
    const { cleared } = await res.json();

    showAlert(`Cleared ${cleared} log(s)`, 'success');
    await loadWebhookLogs(window.window.currentWebhookId);
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
}

function switchWebhookTab(evt, tabName) {
  document.querySelectorAll('.tab-content').forEach(el => {
    if (el.id.startsWith('webhook-')) el.classList.remove('active');
  });
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  document.getElementById(tabName).classList.add('active');
  const target = evt?.target || window.event?.target || document.querySelector(`[data-webhook-tab="${tabName}"]`);
  if (target) target.classList.add('active');
}

function copyToClipboard() {
  const url = document.getElementById('webhookUrlDisplay').textContent;
  navigator.clipboard.writeText(url).then(() => {
    showAlert('URL copied to clipboard!', 'success');
  });
}

function toggleAllEvents() {
  const allCheckbox = document.getElementById('eventAllEvents');
  const eventCheckboxes = document.querySelectorAll('input[name="event"]');
  const eventCheckboxContainer = document.getElementById('eventCheckboxes');

  if (allCheckbox.checked) {
    eventCheckboxes.forEach(cb => { cb.checked = true; });
    eventCheckboxContainer.style.display = 'none';
  } else {
    eventCheckboxes.forEach(cb => { cb.checked = false; });
    eventCheckboxContainer.style.display = 'grid';
  }
}

console.log('Dashboard webhooks script loaded');
