/**
 * Unit & Integration Tests: Risk Detection, Calm High-Risk, and Escalation Engine
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { detectRisk } = require('../src/services/riskDetector');
const { evaluateEscalation } = require('../src/services/escalationEngine');
const { analyzeConversationSentiment } = require('../src/services/sentimentAnalyzer');

test('Risk Detector - Calm Account Compromise', () => {
  const text = 'Good morning, I noticed someone logged into my account from another location without my permission.';
  const risk = detectRisk(text);

  assert.equal(risk.isHighRisk, true);
  assert.ok(risk.categories.includes('ACCOUNT_COMPROMISE'));
  assert.equal(risk.isCalmHighRisk, true, 'Should detect calm high-risk nature');
});

test('Risk Detector - Calm Duplicate Payment', () => {
  const text = 'Hello support team, I see two identical charges of $89 on my bank statement for the same order.';
  const risk = detectRisk(text);

  assert.equal(risk.isHighRisk, true);
  assert.ok(risk.categories.includes('DUPLICATE_PAYMENT'));
  assert.equal(risk.isCalmHighRisk, true);
});

test('Risk Detector - Calm Legal Threat', () => {
  const text = 'Kindly note that my attorney has been briefed and will file a lawsuit if this is not addressed.';
  const risk = detectRisk(text);

  assert.equal(risk.isHighRisk, true);
  assert.ok(risk.categories.includes('LEGAL_THREAT'));
  assert.equal(risk.isCalmHighRisk, true);
});

test('Escalation Engine - High Risk Triggers Immediate Escalation', () => {
  const message = 'Someone accessed my account without authorization.';
  const sentiment = analyzeConversationSentiment(message, []);
  const risk = detectRisk(message, sentiment);

  const escalation = evaluateEscalation({
    conversationId: 'test-high-risk-1',
    currentMessage: message,
    history: [],
    sentimentAnalysis: sentiment,
    riskInfo: risk
  });

  assert.equal(escalation.isEscalated, true);
  assert.ok(escalation.reason.includes('High-risk'));
  assert.ok(escalation.activatedCondition.includes('HIGH_RISK_TRIGGER'));
  assert.ok(escalation.conversationSummary.length > 10);
  assert.ok(escalation.record.escalation_id.startsWith('ESC-'));
});

test('Escalation Engine - Repeated Negative Messages Escalation', () => {
  // First negative message: should NOT escalate if no high risk
  const msg1 = 'The application keeps glitching and closing.';
  const sentiment1 = analyzeConversationSentiment(msg1, []);
  const risk1 = detectRisk(msg1, sentiment1);

  const esc1 = evaluateEscalation({
    conversationId: 'test-repeated-neg',
    currentMessage: msg1,
    history: [],
    sentimentAnalysis: sentiment1,
    riskInfo: risk1
  });

  assert.equal(esc1.isEscalated, false, 'First negative message should not trigger escalation');

  // Second consecutive negative message: MUST escalate!
  const historyWithTurn1 = [
    { role: 'user', content: msg1, sentiment: sentiment1 },
    { role: 'assistant', content: 'We apologize for the trouble. Have you restarted the app?' }
  ];

  const msg2 = 'Yes I tried that and it is still broken and useless!';
  const sentiment2 = analyzeConversationSentiment(msg2, historyWithTurn1);
  const risk2 = detectRisk(msg2, sentiment2);

  const esc2 = evaluateEscalation({
    conversationId: 'test-repeated-neg',
    currentMessage: msg2,
    history: historyWithTurn1,
    sentimentAnalysis: sentiment2,
    riskInfo: risk2
  });

  assert.equal(esc2.isEscalated, true, 'Second negative message must trigger escalation');
  assert.ok(esc2.reason.includes('Repeated negative sentiment'));
  assert.ok(esc2.activatedCondition.includes('REPEATED_NEGATIVE_TRIGGER'));
  assert.ok(esc2.conversationSummary.includes('User initiated support interaction'));
});
