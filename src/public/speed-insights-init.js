/**
 * Vercel Speed Insights Initialization
 * This file initializes Speed Insights for performance monitoring
 */

import { injectSpeedInsights } from '/speed-insights/index.mjs';

// Initialize Speed Insights
injectSpeedInsights({
    // Enable debug logging in development
    debug: true,
    // Sample rate - 1 means 100% of events are tracked
    sampleRate: 1,
});

console.log('Vercel Speed Insights initialized');
