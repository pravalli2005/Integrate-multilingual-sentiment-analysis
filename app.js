/**
 * OmniSentiment AI - Interactive Dashboard Logic
 */

let currentConversationId = `conv-${Date.now()}`;
let simulatedClockTime = null;
let isAfterHoursMode = false;

const EMOJI_MAP = {
  positive: '😊',
  neutral: '⚖️',
  negative: '😟',
  frustrated: '😡',
  urgent: '🚨',
  sarcastic: '🎭'
};

const PRESETS = {
  'sarcasm': 'Oh great, another error, just wonderful service as always 🙃',
  'calm-legal': 'Good afternoon. I have briefed my attorney regarding this dispute and we will file a formal complaint if this is not resolved.',
  'calm-double': 'Hello support team, I noticed two identical charges of $149 on my bank statement for order #8821.',
  'calm-compromise': 'Good morning, someone accessed my account without authorization and my credentials appear compromised.',
  'repeated-neg': 'I have already complained twice about this broken software and nobody is helping me!',
  'urgent-afterhours': 'CRITICAL EMERGENCY: Our live server is completely locked and users cannot pay, need assistance immediately ASAP!',
  'multilingual': '¡Muchas gracias por su maravillosa ayuda! Me resolvieron el problema muy rápido.'
};

document.addEventListener('DOMContentLoaded', () => {
  initSession();
  setupEventListeners();
  syncClock();
  fetchEscalations();
});

function initSession() {
  document.getElementById('display-conversation-id').textContent = currentConversationId;
}

function setupEventListeners() {
  // Chat form submit
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    await sendMessage(text);
  });

  // Scenario chips
  document.querySelectorAll('.scenario-chips .chip').forEach(chip => {
    chip.addEventListener('click', async () => {
      const scenarioKey = chip.dataset.scenario;
      if (scenarioKey === 'urgent-afterhours') {
        // Automatically switch clock to after-hours first
        await setAfterHoursClock();
      }
      const text = PRESETS[scenarioKey];
      if (text) {
        input.value = text;
        await sendMessage(text);
      }
    });
  });

  // Advance +15 Mins
  document.getElementById('btn-advance-15').addEventListener('click', async () => {
    const res = await fetch('/api/simulate-clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'advance', value: 15 })
    });
    const data = await res.json();
    updateClockDisplay(data.currentTime, data.isWithinBusinessHours);

    // Trigger SLA check for current conversation
    const slaRes = await fetch('/api/check-sla', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: currentConversationId })
    });
    const slaData = await slaRes.json();
    
    if (slaData.escalationTriggered) {
      appendBotBubble(`⚠️ SLA BREACH DETECTED: This conversation has been unresolved for >15 minutes (${slaData.elapsedMinutes} mins). Auto-escalation triggered.`, 'urgent');
      fetchEscalations();
    } else if (slaData.isBreached) {
      appendBotBubble(`⏱️ Simulated clock advanced by 15 mins. (Elapsed: ${slaData.elapsedMinutes} mins)`, 'neutral');
    } else {
      appendBotBubble(`⏱️ Simulated clock advanced by 15 mins. Conversation SLA is currently within limits.`, 'neutral');
    }
  });

  // Toggle After-Hours
  document.getElementById('btn-toggle-after-hours').addEventListener('click', async () => {
    isAfterHoursMode = !isAfterHoursMode;
    if (isAfterHoursMode) {
      await setAfterHoursClock();
    } else {
      await setBusinessHoursClock();
    }
  });

  // Reset Clock
  document.getElementById('btn-reset-clock').addEventListener('click', async () => {
    isAfterHoursMode = false;
    const res = await fetch('/api/simulate-clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' })
    });
    const data = await res.json();
    updateClockDisplay(data.currentTime, data.isWithinBusinessHours);
  });

  // Resolve Conversation
  document.getElementById('btn-resolve').addEventListener('click', async () => {
    const res = await fetch(`/api/resolve/${currentConversationId}`, { method: 'POST' });
    const data = await res.json();
    appendBotBubble('✅ Conversation has been marked as RESOLVED. 15-minute SLA timer stopped.', 'positive');
  });

  // New Chat Session
  document.getElementById('btn-new-chat').addEventListener('click', () => {
    currentConversationId = `conv-${Date.now()}`;
    initSession();
    const stream = document.getElementById('chat-stream');
    stream.innerHTML = `
      <div class="message-bubble bot welcome-bubble">
        <div class="msg-meta">OmniSentiment Assistant &middot; Session Reset</div>
        <div class="msg-content">New support session started (${currentConversationId}). Send a message to begin.</div>
      </div>
    `;
    resetTelemetry();
  });
}

async function setAfterHoursClock() {
  // Set to Sunday night 23:00 UTC
  const sundayNight = '2026-09-13T23:00:00Z';
  const res = await fetch('/api/simulate-clock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'set', value: sundayNight })
  });
  const data = await res.json();
  updateClockDisplay(data.currentTime, data.isWithinBusinessHours);
}

async function setBusinessHoursClock() {
  // Set to Tuesday 14:00 UTC
  const tuesdayAfternoon = '2026-09-15T14:00:00Z';
  const res = await fetch('/api/simulate-clock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'set', value: tuesdayAfternoon })
  });
  const data = await res.json();
  updateClockDisplay(data.currentTime, data.isWithinBusinessHours);
}

async function syncClock() {
  try {
    const res = await fetch('/api/clock');
    const data = await res.json();
    updateClockDisplay(data.currentTime, data.isWithinBusinessHours);
  } catch (err) {
    console.error('Failed to sync clock', err);
  }
}

function updateClockDisplay(isoString, isWithinHours) {
  const d = new Date(isoString);
  const timeStr = d.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  document.getElementById('current-clock-display').textContent = timeStr;

  const dot = document.getElementById('hours-indicator-dot');
  const label = document.getElementById('hours-status-text');

  if (isWithinHours) {
    dot.className = 'pulse-dot';
    label.textContent = 'Business Hours (09:00 - 18:00)';
    label.style.color = '#34d399';
  } else {
    dot.className = 'pulse-dot after-hours';
    label.textContent = 'After-Hours / Closed';
    label.style.color = '#f59e0b';
  }
}

async function sendMessage(text) {
  appendUserBubble(text);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        conversationId: currentConversationId
      })
    });

    const data = await res.json();
    appendBotBubble(data.response, data.sentiment.primary, data.escalation);
    updateTelemetry(data);
    fetchEscalations();
  } catch (err) {
    appendBotBubble('Error connecting to sentiment server: ' + err.message, 'negative');
  }
}

function appendUserBubble(text) {
  const stream = document.getElementById('chat-stream');
  const bubble = document.createElement('div');
  bubble.className = 'message-bubble user';
  bubble.innerHTML = `
    <div class="msg-meta">Customer &middot; Just now</div>
    <div class="msg-content">${escapeHtml(text)}</div>
  `;
  stream.appendChild(bubble);
  stream.scrollTop = stream.scrollHeight;
}

function appendBotBubble(text, sentiment = 'neutral', escalation = null) {
  const stream = document.getElementById('chat-stream');
  const bubble = document.createElement('div');
  bubble.className = 'message-bubble bot';

  let escalationTag = '';
  if (escalation && escalation.isEscalated) {
    const badgeClass = escalation.routing === 'ON_CALL_QUEUE' ? 'urgent' : 'sarcastic';
    escalationTag = `<span class="message-tag ${badgeClass}">🚨 ${escalation.routing}</span>`;
  }

  bubble.innerHTML = `
    <div class="msg-meta">
      OmniSentiment Assistant
      <span class="message-tag ${sentiment}">${sentiment}</span>
      ${escalationTag}
    </div>
    <div class="msg-content">${escapeHtml(text)}</div>
  `;
  stream.appendChild(bubble);
  stream.scrollTop = stream.scrollHeight;
}

function updateTelemetry(data) {
  const s = data.sentiment;
  const primary = s.primary;
  const confidence = Math.round((s.confidence || 0) * 100);

  // Update Primary Banner
  document.getElementById('primary-sentiment-emoji').textContent = EMOJI_MAP[primary] || '⚖️';
  document.getElementById('primary-sentiment-name').textContent = primary;
  document.getElementById('primary-sentiment-confidence').textContent = `Confidence: ${confidence}%`;
  document.getElementById('sentiment-trajectory').textContent = `History Trend: ${s.trajectory || 'stable'} (${s.consecutiveNegativeCount || 0} consecutive negative)`;

  // Update Score Bars
  const scores = s.scores || {};
  for (const [key, val] of Object.entries(scores)) {
    const pct = Math.round(val * 100);
    const valEl = document.getElementById(`val-${key}`);
    const barEl = document.getElementById(`bar-${key}`);
    if (valEl) valEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;
  }

  // Update Sarcasm Box
  const sarcasm = data.sarcasm || {};
  const sarcasmBox = document.getElementById('sarcasm-telemetry-box');
  const sarcasmBadge = document.getElementById('sarcasm-badge');
  const sarcasmText = document.getElementById('sarcasm-details-text');

  if (sarcasm.isSarcastic) {
    sarcasmBadge.textContent = `DETECTED (${Math.round(sarcasm.confidence * 100)}%)`;
    sarcasmBadge.className = 'badge active';
    sarcasmText.innerHTML = `<strong>Sarcasm Signals:</strong><br>${(sarcasm.reasons || []).map(r => `• ${escapeHtml(r)}`).join('<br>')}`;
  } else {
    sarcasmBadge.textContent = 'CLEAR';
    sarcasmBadge.className = 'badge';
    sarcasmText.textContent = 'No sarcasm or irony markers detected.';
  }

  // Update Risk Box
  const risk = data.risk || {};
  const riskBadge = document.getElementById('risk-badge');
  const riskText = document.getElementById('risk-details-text');

  if (risk.isHighRisk) {
    const calmNote = risk.isCalmHighRisk ? ' [Calm High-Risk Complaint]' : '';
    riskBadge.textContent = `HIGH RISK${calmNote}`;
    riskBadge.className = 'badge danger';
    riskText.innerHTML = `
      <strong>Flagged Categories:</strong> ${risk.categories.join(', ')}<br>
      <strong>Matched Patterns:</strong> ${(risk.matchedSnippets || []).map(m => `"${escapeHtml(m)}"`).join(', ')}<br>
      <em>Policy Invariant: Escalated without altering core refund, security or liability policies.</em>
    `;
  } else {
    riskBadge.textContent = 'CLEAR';
    riskBadge.className = 'badge';
    riskText.textContent = 'No legal threats, duplicate billing, or account compromise issues detected.';
  }

  // Update Active Escalation Banner
  const esc = data.escalation || {};
  const escDot = document.getElementById('escalation-status-dot');
  const escTitle = document.getElementById('escalation-status-title');
  const escDesc = document.getElementById('escalation-status-desc');

  if (esc.isEscalated) {
    if (esc.routing === 'ON_CALL_QUEUE') {
      escDot.className = 'status-dot red';
      escTitle.textContent = `🚨 Dispatched to 24/7 On-Call Queue`;
      escDesc.textContent = `Reason: ${esc.reason} | Urgent complaint outside business hours.`;
    } else if (esc.routing === 'SCHEDULED_NEXT_WORKING_DAY') {
      escDot.className = 'status-dot amber';
      escTitle.textContent = `📅 Scheduled for Next Working Day`;
      escDesc.textContent = `Scheduled for: ${new Date(esc.scheduledFor).toLocaleString()} | Reason: ${esc.reason}`;
    } else {
      escDot.className = 'status-dot amber';
      escTitle.textContent = `⚡ Standard Escalation (Tier 2)`;
      escDesc.textContent = `Reason: ${esc.reason}`;
    }
  } else {
    escDot.className = 'status-dot green';
    escTitle.textContent = 'Standard Automated Tier';
    escDesc.textContent = 'Conversation is within normal parameters. No escalation triggered.';
  }

  // Detected Language Pill
  if (data.language) {
    document.getElementById('input-lang-badge').textContent = `🌐 ${data.language.name} (${Math.round(data.language.confidence * 100)}%)`;
  }
}

async function fetchEscalations() {
  try {
    const res = await fetch('/api/escalations');
    const data = await res.json();
    const list = document.getElementById('escalation-list');
    document.getElementById('escalation-count-badge').textContent = `${data.total} Escalation${data.total === 1 ? '' : 's'}`;

    if (!data.escalations || data.escalations.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">📋</span>
          <p>No escalations recorded yet.<br>Trigger high-risk issues, repeated negative messages, or SLA breaches to view audit records.</p>
        </div>
      `;
      return;
    }

    list.innerHTML = data.escalations.map(esc => {
      let badgeClass = 'standard';
      let badgeLabel = esc.routing;
      if (esc.routing === 'ON_CALL_QUEUE') {
        badgeClass = 'on-call';
        badgeLabel = '⚡ ON-CALL DISPATCH';
      } else if (esc.routing === 'SCHEDULED_NEXT_WORKING_DAY') {
        badgeClass = 'next-day';
        badgeLabel = '📅 NEXT WORKING DAY';
      }

      const scheduledNote = esc.scheduled_for
        ? `<div style="font-size:0.72rem; color:#fde68a;">Target Start: ${new Date(esc.scheduled_for).toLocaleString()}</div>`
        : '';

      return `
        <div class="escalation-ticket ${esc.routing === 'ON_CALL_QUEUE' ? 'on-call' : (esc.routing === 'SCHEDULED_NEXT_WORKING_DAY' ? 'next-day' : '')}">
          <div class="ticket-header">
            <span class="ticket-id">${esc.escalation_id}</span>
            <span class="routing-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="ticket-reason">${escapeHtml(esc.reason)}</div>
          <div class="ticket-condition">${escapeHtml(esc.activated_condition)}</div>
          <div class="ticket-summary">${escapeHtml(esc.conversation_summary)}</div>
          ${scheduledNote}
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('Error fetching escalations', err);
  }
}

function resetTelemetry() {
  document.getElementById('primary-sentiment-emoji').textContent = '⚖️';
  document.getElementById('primary-sentiment-name').textContent = 'Neutral';
  document.getElementById('primary-sentiment-confidence').textContent = 'Confidence: --';
  document.getElementById('sentiment-trajectory').textContent = 'History Trend: Stable (0 turns)';

  ['positive', 'neutral', 'negative', 'frustrated', 'urgent', 'sarcastic'].forEach(k => {
    const valEl = document.getElementById(`val-${k}`);
    const barEl = document.getElementById(`bar-${k}`);
    if (valEl) valEl.textContent = '0%';
    if (barEl) barEl.style.width = '0%';
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
