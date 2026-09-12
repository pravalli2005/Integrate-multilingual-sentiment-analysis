/**
 * OmniSentiment AI - Express Server
 * Multilingual Sentiment Analysis & Intelligent Escalation Engine
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve Speed Insights module from node_modules
app.use('/speed-insights', express.static(path.join(__dirname, '..', 'node_modules', '@vercel', 'speed-insights', 'dist')));

// API Routes (placeholders for future implementation)
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'OmniSentiment AI Server is running' });
});

// Placeholder API endpoints for future implementation
app.post('/api/chat', (req, res) => {
    res.json({ 
        message: 'Chat endpoint - to be implemented',
        sentiment: 'neutral',
        confidence: 0.0
    });
});

app.post('/api/analyze', (req, res) => {
    res.json({ 
        message: 'Analyze endpoint - to be implemented',
        sentiment: 'neutral',
        confidence: 0.0
    });
});

app.get('/api/escalations', (req, res) => {
    res.json({ escalations: [] });
});

app.get('/api/clock', (req, res) => {
    res.json({ 
        currentTime: new Date().toISOString(),
        isBusinessHours: true
    });
});

// Serve index.html for all other routes (SPA support)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 OmniSentiment AI Server running on http://localhost:${PORT}`);
    console.log(`📊 Dashboard available at http://localhost:${PORT}`);
    console.log(`✅ Vercel Speed Insights configured`);
});

module.exports = app;
