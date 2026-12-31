/**
 * Unit & Integration Tests: Multilingual Sentiment, Confidence Scores & Sarcasm
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  scoreMessage,
  analyzeConversationSentiment,
  analyzeConversationSentimentAsync
} = require('../src/services/sentimentAnalyzer');
const { detectSarcasm } = require('../src/services/sarcasmDetector');

test('Sentiment Analyzer - Positive Classification', () => {
  const result = scoreMessage('Thank you so much, this is great and very helpful!');
  assert.equal(result.primarySentiment, 'positive');
  assert.ok(result.confidence > 0.5, 'Confidence should be significant');
  assert.ok(result.scores.positive > result.scores.negative, 'Positive score must exceed negative');
});

test('Sentiment Analyzer - Neutral Classification', () => {
  const result = scoreMessage('Can you tell me what the return policy is for electronics?');
  assert.equal(result.primarySentiment, 'neutral');
  assert.ok(result.scores.neutral > 0.3);
});

test('Sentiment Analyzer - Negative Classification', () => {
  const result = scoreMessage('The app is broken and showing an error message on checkout.');
  assert.equal(result.primarySentiment, 'negative');
  assert.ok(result.scores.negative > 0.4);
});

test('Sentiment Analyzer - Frustrated Classification', () => {
  const result = scoreMessage('I am sick and tired of this! How many times do I have to ask? Terrible service!!');
  assert.equal(result.primarySentiment, 'frustrated');
  assert.ok(result.scores.frustrated > 0.4);
});

test('Sentiment Analyzer - Urgent Classification', () => {
  const result = scoreMessage('This is an emergency, I need this resolved ASAP right now!');
  assert.equal(result.primarySentiment, 'urgent');
  assert.ok(result.scores.urgent > 0.5);
});

test('Sentiment Analyzer - Multilingual Support (Spanish, French, German, Hindi)', () => {
  // Spanish
  const esResult = scoreMessage('Muchas gracias, excelente servicio y muy contento');
  assert.equal(esResult.primarySentiment, 'positive');
  assert.equal(esResult.language.code, 'es');

  // French
  const frResult = scoreMessage('C\'est un problème terrible, rien ne fonctionne');
  assert.equal(frResult.primarySentiment, 'negative');
  assert.equal(frResult.language.code, 'fr');

  // German
  const deResult = scoreMessage('Das ist extrem dringend, brauche sofort Hilfe!');
  assert.equal(deResult.primarySentiment, 'urgent');
  assert.equal(deResult.language.code, 'de');

  // Hindi (Romanized)
  const hiResult = scoreMessage('Ye bohot kharab service hai, bilkul kaam nahi kar raha');
  assert.equal(hiResult.primarySentiment, 'negative');
});

test('Sarcasm Detector - Contrastive Polarity and Irony', () => {
  // Classic sarcasm: positive word + negative situation
  const s1 = detectSarcasm('Oh great, another error, just wonderful service as always.');
  assert.equal(s1.isSarcastic, true, 'Should detect contrastive sarcasm');
  assert.ok(s1.confidence >= 0.5);

  // Sarcasm with ironic emoji
  const s2 = detectSarcasm('Thanks for locking my account right before my flight 🙃');
  assert.equal(s2.isSarcastic, true, 'Should detect ironic emoji sarcasm');

  // Hyperbolic gratitude idiom
  const s3 = detectSarcasm('Thanks for ruining my weekend with this broken update.');
  assert.equal(s3.isSarcastic, true, 'Should detect sarcastic idiom');

  // Genuine positive message should NOT be flagged as sarcastic
  const genuine = detectSarcasm('Thank you so much for the quick help, you made my day!');
  assert.equal(genuine.isSarcastic, false, 'Genuine positive must not be sarcastic');
});

test('Sentiment Analyzer - Sarcastic Message Scoring', () => {
  const result = scoreMessage('Wow, genius customer support, charged me twice for one item 👏');
  assert.equal(result.primarySentiment, 'sarcastic');
  assert.ok(result.sarcasmDetails.isSarcastic);
});

test('Conversation History - Trajectory & Consecutive Negative Tracking', () => {
  const history = [
    { role: 'user', content: 'Where is my order?' },
    { role: 'assistant', content: 'It is in transit.' },
    { role: 'user', content: 'Still not here, this is bad service.' }
  ];

  const currentMsg = 'Still nothing! I am furious with this delay!';
  const analysis = analyzeConversationSentiment(currentMsg, history);

  assert.equal(analysis.primarySentiment, 'frustrated');
  assert.equal(analysis.historySummary.consecutiveNegativeCount, 2);
  assert.equal(analysis.historySummary.isRepeatedNegative, true);
});

test('Async ML Sentiment - Adds emotion and model provenance', async () => {
  const result = await analyzeConversationSentimentAsync(
    'I am furious because this has been broken for days!'
  );
  assert.equal(result.emotion.primary, 'anger');
  assert.ok(result.emotion.confidence > 0.5);
  assert.ok(result.ml.sentiment.positive >= 0);
  assert.ok(result.ml.models.sentiment.includes('multilingual'));
});
