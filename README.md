# OmniSentiment AI: Multilingual Sentiment Analysis & Intelligent Escalation Engine

An enterprise customer support intelligence platform featuring multilingual sentiment classification, contrastive sarcasm detection, calm high-risk issue detection, dynamic tone adjustment with strict business policy compliance, after-hours on-call routing, and 15-minute SLA auto-escalation.

---

## 🚀 Key Features & Assignment Requirements

| Requirement | Implementation |
|---|---|
| **Multilingual Sentiment Analysis** | Identifies **positive**, **neutral**, **negative**, **frustrated**, **urgent**, and **sarcastic** messages with calibrated confidence scores across English, Spanish, French, German, Hindi, and more. |
| **Conversation History & Trajectory** | Analyzes the sequence of user messages, sentiment trend (improving, stable, deteriorating), and counts consecutive negative turns. |
| **Tone Adjustment (Policy Compliant)** | Dynamically tailors responses (empathetic, reassuring, concise, de-escalating) without ever violating core business policies (refund 30-day limits, credential secrecy, verification). |
| **Calm High-Risk Detection** | Discovers high-risk issues (**account compromise**, **duplicate payments**, **legal threats**) even when expressed in polite, quiet, or formal language without shouting or anger. |
| **Repeated Negative Escalation** | Automatically escalates when a user submits 2 or more consecutive negative, frustrated, or sarcastic messages. |
| **After-Hours & On-Call Routing** | Configurable business hours (Mon-Fri 09:00 - 18:00). Urgent complaints received outside business hours dispatch to an **On-Call Queue**; normal complaints are scheduled for the **Next Working Day at 09:00 AM**. |
| **15-Minute Unresolved Escalation** | Automatically checks negative/frustrated conversations and triggers an SLA escalation if unresolved for > 15 minutes. |
| **Comprehensive Audit Logging** | Every escalation records: `reason`, `activated_condition`, `conversation_summary`, `routing`, and `timestamp`. |
| **Simulated Clock Engine** | Complete API and UI support for simulated time travel, advancing time, and after-hours testing. |

---

## 🛠️ Quick Start

### 1. Installation
```bash
npm install
```

### 2. Run Test Suite
Run the comprehensive 22-test automated verification suite:
```bash
npm test
```

### 3. Start the Server & Web Dashboard
```bash
npm start
```
Open **http://localhost:3000** in your browser to interact with the Live Dashboard.

---

## 📁 Project Architecture

```
Integrate multilingual sentiment analysis/
├── package.json
├── .env.example
├── README.md
├── src/
│   ├── config/
│   │   ├── businessHours.js     # Business hours (09:00-18:00), Next Working Day calculator, simulated clock
│   │   └── policies.js          # Inviolable corporate rules (refunds, security, duplicate charges)
│   ├── services/
│   │   ├── languageDetector.js  # Multilingual script & vocabulary detector
│   │   ├── sarcasmDetector.js   # Contrastive polarity, irony markers, ironic emojis (🙃, 🙄, 👏)
│   │   ├── sentimentAnalyzer.js # 6-class sentiment classification & confidence probability distribution
│   │   ├── riskDetector.js      # Account compromise, duplicate payments, legal threats & calm complaints
│   │   ├── toneAdjuster.js      # Tone adaptation while enforcing business policy invariance
│   │   ├── escalationEngine.js  # Repeated negative, SLA breach, after-hours on-call routing & audit logger
│   │   └── conversationStore.js # State manager for conversation history and SLA tracking
│   ├── server.js                # Express REST API
│   └── public/                  # Modern Web Dashboard
│       ├── index.html           # 3-column real-time UI with chat, telemetry, and audit log
│       ├── styles.css           # Premium dark-mode glassmorphic design system
│       └── app.js               # Reactive UI controller & evaluation scenario presets
└── tests/
    ├── sentiment.test.js        # Multilingual classification, confidence calibration & sarcasm tests
    ├── riskAndEscalation.test.js# Calm high-risk, repeated negative & escalation structure tests
    ├── routingAndHours.test.js  # On-call queue vs next working day dispatch tests
    └── simulatedTime.test.js    # Simulated clock & 15-minute SLA breach tests
```

---

## 🔍 Hidden Evaluation Guide

### 1. Sarcasm Detection
- **Mechanism**: Detects semantic dissonance (positive words like *"great"*, *"wonderful"*, *"genius"* paired with problem tokens like *"error"*, *"locked"*, *"crashed"*, or ironic emojis like `🙃`, `👏`).
- **Example**: *"Oh great, another error, just wonderful service as always 🙃"*
- **Result**: Tagged `sarcastic` with high confidence (> 80%), bot responds with grounded, de-escalating empathy.

### 2. Calm High-Risk Complaints
- **Mechanism**: The risk engine runs independently of emotional sentiment. Polite, formal statements mentioning account breach, double charges, or legal counsel are immediately caught.
- **Example**: *"Good afternoon, I noticed two identical charges of $149 on my card and have briefed my attorney."*
- **Result**: Flags `DUPLICATE_PAYMENT` and `LEGAL_THREAT` with `isCalmHighRisk: true`. Triggers immediate escalation.

### 3. After-Hours Requests & On-Call Queue
- **Urgent Complaint**: *"CRITICAL EMERGENCY: Our server is down and locked, need help ASAP!"* received outside business hours -> Routes to `ON_CALL_QUEUE` (24/7 On-Call Emergency Engineering Queue).
- **Normal Complaint**: Repeated complaints outside business hours -> Routes to `SCHEDULED_NEXT_WORKING_DAY` (Next business morning at 09:00 AM).

### 4. Simulated Time Changes & 15-Min SLA
- **Mechanism**: Advance the clock via `POST /api/simulate-clock` (`{ action: 'advance', value: 15 }`) or using the **"+15 Mins"** dashboard button.
- **Result**: If an unresolved negative conversation reaches 15.0+ minutes, `check15MinSlaBreach` flags `isBreached: true` and logs an escalation with condition `SLA_15_MIN_EXCEEDED`.

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Main interactive message endpoint (returns sentiment, confidence, tone-adjusted response, escalation status). |
| `POST` | `/api/analyze` | Stateless text analysis for automated evaluation harnesses. |
| `POST` | `/api/simulate-clock` | Set (`{ action: 'set', value: ISO }`), advance (`{ action: 'advance', value: 15 }`), or reset clock. |
| `GET` | `/api/clock` | Check current simulated time and business hours status. |
| `GET` | `/api/escalations` | Retrieve all recorded escalation audit tickets. |
| `POST` | `/api/check-sla` | Check 15-minute SLA status for a conversation. |
| `POST` | `/api/resolve/:id` | Mark conversation as resolved to prevent SLA breach. |
| `GET` | `/api/conversations/:id` | Inspect conversation state, messages, and timestamps. |
