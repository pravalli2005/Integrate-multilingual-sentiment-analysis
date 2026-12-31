/**
 * Unit & Integration Tests: Business Hours Routing & On-Call Queue
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { isWithinBusinessHours, getNextWorkingDayStart } = require('../src/config/businessHours');
const { evaluateEscalation } = require('../src/services/escalationEngine');
const { analyzeConversationSentiment } = require('../src/services/sentimentAnalyzer');
const { detectRisk } = require('../src/services/riskDetector');

test('Business Hours Helper - Detects Weekend & Weeknight Hours', () => {
  // Tuesday at 14:00 UTC (Business hours: 9-18)
  const tuesdayAfternoon = new Date('2026-09-15T14:00:00Z');
  assert.equal(isWithinBusinessHours(tuesdayAfternoon, true), true);

  // Tuesday at 22:30 UTC (After hours night)
  const tuesdayNight = new Date('2026-09-15T22:30:00Z');
  assert.equal(isWithinBusinessHours(tuesdayNight, true), false);

  // Sunday at 11:00 UTC (Weekend)
  const sunday = new Date('2026-09-13T11:00:00Z');
  assert.equal(isWithinBusinessHours(sunday, true), false);
});

test('Next Working Day Calculation - Weekend to Monday 09:00 AM', () => {
  // Saturday night UTC
  const saturday = new Date('2026-09-12T21:00:00Z');
  const nextDay = getNextWorkingDayStart(saturday, true);

  assert.equal(nextDay.getUTCDay(), 1, 'Next working day from Saturday must be Monday (day 1)');
  assert.equal(nextDay.getUTCHours(), 9, 'Must be scheduled at 09:00 AM UTC');
});

test('Escalation Routing - Urgent Complaint Outside Hours Enters ON_CALL_QUEUE', () => {
  // Sunday night (outside business hours)
  const sundayNight = '2026-09-13T23:15:00Z';
  const urgentMsg = 'EMERGENCY: Our production server is down and locked, need assistance ASAP immediately!';
  
  const sentiment = analyzeConversationSentiment(urgentMsg, []);
  const risk = detectRisk(urgentMsg, sentiment);

  const escalation = evaluateEscalation({
    conversationId: 'after-hours-urgent-test',
    currentMessage: urgentMsg,
    history: [],
    sentimentAnalysis: sentiment,
    riskInfo: risk,
    simulatedTime: sundayNight
  });

  assert.equal(escalation.isEscalated, true);
  assert.equal(escalation.routing, 'ON_CALL_QUEUE', 'Urgent after-hours complaint must enter ON_CALL_QUEUE');
  assert.ok(escalation.queueName.includes('On-Call'));
  assert.equal(escalation.record.is_urgent, true);
});

test('Escalation Routing - Normal Escalated Complaint Outside Hours Scheduled for Next Working Day', () => {
  // Sunday afternoon (outside business hours)
  const sundayAfternoon = '2026-09-13T14:00:00Z';
  
  // Two consecutive negative messages (not urgent, e.g. persistent bug)
  const history = [
    {
      role: 'user',
      content: 'The software update broke my export feature, it keeps throwing an error.',
      sentiment: { primarySentiment: 'negative', scores: { negative: 0.8, positive: 0 } }
    },
    { role: 'assistant', content: 'Please try clearing your browser cookies.' }
  ];
  const normalNegativeMsg = 'I already did that and it is still completely broken, this issue is unacceptable.';

  const sentiment = analyzeConversationSentiment(normalNegativeMsg, history);
  const risk = detectRisk(normalNegativeMsg, sentiment);

  const escalation = evaluateEscalation({
    conversationId: 'after-hours-normal-test',
    currentMessage: normalNegativeMsg,
    history,
    sentimentAnalysis: sentiment,
    riskInfo: risk,
    simulatedTime: sundayAfternoon
  });

  assert.equal(escalation.isEscalated, true);
  assert.equal(escalation.routing, 'SCHEDULED_NEXT_WORKING_DAY', 'Normal complaint outside hours must be scheduled for next working day');
  assert.ok(escalation.scheduledFor, 'Must include scheduledFor timestamp');
});

test('Escalation Routing - During Business Hours Goes to STANDARD_ESCALATION_QUEUE', () => {
  // Wednesday at 11:00 AM UTC (during business hours)
  const wednesdayMorning = '2026-09-16T11:00:00Z';
  const urgentMsg = 'My account was hacked!';
  const sentiment = analyzeConversationSentiment(urgentMsg, []);
  const risk = detectRisk(urgentMsg, sentiment);

  const escalation = evaluateEscalation({
    conversationId: 'business-hours-test',
    currentMessage: urgentMsg,
    history: [],
    sentimentAnalysis: sentiment,
    riskInfo: risk,
    simulatedTime: wednesdayMorning
  });

  assert.equal(escalation.isEscalated, true);
  assert.equal(escalation.routing, 'STANDARD_ESCALATION_QUEUE');
});
