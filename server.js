/**
 * Express Server for Multilingual Sentiment Analysis & Intelligent Escalation Engine
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const {
  getCurrentTime,
  setSimulatedTime,
  advanceSimulatedTime,
  resetSimulatedTime,
  isWithinBusinessHours
} = require('./config/businessHours');

const {
  analyzeConversationSentimentAsync
} = require('./services/sentimentAnalyzer');
const { detectRisk } = require('./services/riskDetector');
const { evaluateEscalation, getEscalationAuditLog, clearEscalationAuditLog } = require('./services/escalationEngine');
const { generateToneAdjustedResponse } = require('./services/toneAdjuster');
const {
  getOrCreateConversation,
  addMessage,
  resolveConversation,
  checkConversationSla,
  setConversationStartTime,
  clearConversations
} = require('./services/conversationStore');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * 1. POST /api/chat
 * Primary interactive endpoint for conversations
 */
app.post('/api/chat', async (req, res) => {
  try {
    const {
      message,
      conversationId = `conv-${Date.now()}`,
      simulatedTime = null,
      language = null
    } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Field "message" is required and must be a string.' });
    }

    const effectiveTime = getCurrentTime(simulatedTime);
    const conv = getOrCreateConversation(conversationId, effectiveTime);

    // 1. Multilingual Sentiment & Conversation History Analysis
    const sentimentAnalysis = await analyzeConversationSentimentAsync(message, conv.messages);

    // 2. High-Risk & Calm Risk Detection
    const riskInfo = detectRisk(message, sentimentAnalysis);

    // 3. Escalation Evaluation (SLA, High-Risk, Repeated Negative, Business Hours Routing)
    const escalation = evaluateEscalation({
      conversationId,
      currentMessage: message,
      history: conv.messages,
      sentimentAnalysis,
      riskInfo,
      conversationState: conv,
      simulatedTime: effectiveTime
    });

    if (escalation.isEscalated && escalation.record) {
      conv.escalationRecord = escalation.record;
    }

    // 4. Tone-Adjusted Response Generation (Policy-Compliant)
    const effectiveLang = language || sentimentAnalysis.language?.code || 'en';
    const botResponse = generateToneAdjustedResponse({
      sentiment: sentimentAnalysis.primarySentiment,
      language: effectiveLang,
      riskInfo,
      escalation
    });

    // 5. Update Conversation History
    addMessage(conversationId, {
      role: 'user',
      content: message,
      sentiment: sentimentAnalysis,
      timestamp: effectiveTime.toISOString()
    });

    addMessage(conversationId, {
      role: 'assistant',
      content: botResponse,
      timestamp: effectiveTime.toISOString()
    });

    return res.json({
      conversationId,
      response: botResponse,
      sentiment: {
        primary: sentimentAnalysis.primarySentiment,
        confidence: sentimentAnalysis.confidence,
        scores: sentimentAnalysis.scores,
        trajectory: sentimentAnalysis.historySummary?.sentimentTrajectory,
        consecutiveNegativeCount: sentimentAnalysis.historySummary?.consecutiveNegativeCount
      },
      sarcasm: sentimentAnalysis.sarcasmDetails,
      emotion: sentimentAnalysis.emotion,
      ml: sentimentAnalysis.ml,
      risk: riskInfo,
      escalation: {
        isEscalated: escalation.isEscalated,
        routing: escalation.routing,
        queueName: escalation.queueName,
        scheduledFor: escalation.scheduledFor,
        reason: escalation.reason,
        activatedCondition: escalation.activatedCondition,
        conversationSummary: escalation.conversationSummary,
        record: escalation.record
      },
      language: sentimentAnalysis.language,
      simulatedTime: effectiveTime.toISOString(),
      isWithinBusinessHours: isWithinBusinessHours(effectiveTime)
    });
  } catch (err) {
    console.error('Error in /api/chat:', err);
    return res.status(500).json({ error: err.message });
  }
});

/**
 * 2. POST /api/analyze
 * Direct stateless analysis of text + history for automated evaluators
 */
app.post('/api/analyze', async (req, res) => {
  try {
    const { text, history = [], simulatedTime = null } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Field "text" is required.' });
    }

    const effectiveTime = getCurrentTime(simulatedTime);
    const sentimentAnalysis = await analyzeConversationSentimentAsync(text, history);
    const riskInfo = detectRisk(text, sentimentAnalysis);

    const escalation = evaluateEscalation({
      conversationId: 'eval-session',
      currentMessage: text,
      history,
      sentimentAnalysis,
      riskInfo,
      simulatedTime: effectiveTime
    });

    return res.json({
      text,
      language: sentimentAnalysis.language,
      sentiment: {
        primary: sentimentAnalysis.primarySentiment,
        confidence: sentimentAnalysis.confidence,
        scores: sentimentAnalysis.scores
      },
      sarcasm: sentimentAnalysis.sarcasmDetails,
      emotion: sentimentAnalysis.emotion,
      ml: sentimentAnalysis.ml,
      risk: riskInfo,
      escalation,
      isWithinBusinessHours: isWithinBusinessHours(effectiveTime),
      effectiveTime: effectiveTime.toISOString()
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * 3. POST /api/simulate-clock
 * Manage simulated system clock
 */
app.post('/api/simulate-clock', (req, res) => {
  const { action, value } = req.body;
  let current;

  if (action === 'set') {
    current = setSimulatedTime(value);
  } else if (action === 'advance') {
    const minutes = Number(value) || 15;
    current = advanceSimulatedTime(minutes);
  } else if (action === 'reset') {
    current = resetSimulatedTime();
  } else {
    current = getCurrentTime();
  }

  return res.json({
    currentTime: current.toISOString(),
    isWithinBusinessHours: isWithinBusinessHours(current)
  });
});

/**
 * 4. GET /api/clock
 */
app.get('/api/clock', (req, res) => {
  const current = getCurrentTime();
  return res.json({
    currentTime: current.toISOString(),
    isWithinBusinessHours: isWithinBusinessHours(current)
  });
});

/**
 * 5. GET /api/escalations
 * Get all recorded escalation tickets
 */
app.get('/api/escalations', (req, res) => {
  return res.json({
    total: getEscalationAuditLog().length,
    escalations: getEscalationAuditLog()
  });
});

/**
 * 6. POST /api/check-sla
 * Check if a conversation has breached the 15-minute SLA
 */
app.post('/api/check-sla', (req, res) => {
  const { conversationId, simulatedTime } = req.body;
  if (!conversationId) {
    return res.status(400).json({ error: 'Field "conversationId" is required.' });
  }

  const result = checkConversationSla(conversationId, simulatedTime);
  return res.json(result);
});

/**
 * 7. POST /api/resolve/:id
 * Mark conversation as resolved
 */
app.post('/api/resolve/:id', (req, res) => {
  const conv = resolveConversation(req.params.id);
  return res.json({
    message: 'Conversation marked as resolved.',
    conversation: conv
  });
});

/**
 * 8. GET /api/conversations/:id
 */
app.get('/api/conversations/:id', (req, res) => {
  const conv = getOrCreateConversation(req.params.id);
  return res.json(conv);
});

/**
 * 9. POST /api/reset-state (for testing / demo reset)
 */
app.post('/api/reset-state', (req, res) => {
  clearEscalationAuditLog();
  clearConversations();
  resetSimulatedTime();
  return res.json({ message: 'State successfully reset.' });
});

if (process.env.NODE_ENV !== 'test') {
  function startServer(portToTry) {
    const server = app.listen(portToTry, () => {
      console.log(`\n=============================================================`);
      console.log(`⚡ OmniSentiment AI Server is active!`);
      console.log(`👉 Access Web Dashboard at: http://localhost:${portToTry}`);
      console.log(`=============================================================\n`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`⚠️ Port ${portToTry} is already in use. Trying port ${Number(portToTry) + 1}...`);
        startServer(Number(portToTry) + 1);
      } else {
        console.error('Server error:', err);
      }
    });
  }

  startServer(PORT);
}

module.exports = app;
