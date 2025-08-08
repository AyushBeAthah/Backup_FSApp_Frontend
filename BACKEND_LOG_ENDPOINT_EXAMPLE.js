// Add this to your existing backend (Express/Node.js)

const express = require('express');
const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Frontend logging endpoint
app.post('/log', async (req, res) => {
  try {
    const { level, message, stack, extra } = req.body;
    
    // Validate required fields
    if (!level || !message) {
      return res.status(400).json({ error: 'Missing required fields: level, message' });
    }

    // Create log entry
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level: level.toUpperCase(),
      message,
      stack: stack || 'No stack trace',
      extra: extra || {},
      source: extra?.source || 'unknown',
      deviceInfo: extra?.deviceInfo || {},
      userContext: extra?.userContext || {},
      environment: extra?.environment || 'unknown'
    };

    // Format log for file
    const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}\n` +
                   `Stack: ${stack || 'No stack trace'}\n` +
                   `Source: ${extra?.source || 'unknown'}\n` +
                   `Device: ${JSON.stringify(extra?.deviceInfo || {})}\n` +
                   `User: ${JSON.stringify(extra?.userContext || {})}\n` +
                   `Extra: ${JSON.stringify(extra || {})}\n` +
                   `---\n`;

    // Write to daily log file
    const today = new Date().toISOString().slice(0, 10);
    const logFile = path.join(logsDir, `frontend-${today}.log`);
    
    fs.appendFileSync(logFile, logLine);

    // Also log to Winston if you have it configured
    if (logger) {
      logger.log({
        level: level.toLowerCase(),
        message: `[FRONTEND] ${message}`,
        stack,
        extra,
        source: 'frontend'
      });
    }

    // Send success response
    res.status(200).json({ 
      success: true, 
      message: 'Log recorded',
      timestamp 
    });

  } catch (error) {
    console.error('Error processing frontend log:', error);
    res.status(500).json({ 
      error: 'Failed to process log',
      details: error.message 
    });
  }
});

// Optional: Endpoint to get recent logs (for admin dashboard)
app.get('/logs/recent', (req, res) => {
  try {
    const { limit = 50, level, source } = req.query;
    
    // Read today's log file
    const today = new Date().toISOString().slice(0, 10);
    const logFile = path.join(logsDir, `frontend-${today}.log`);
    
    if (!fs.existsSync(logFile)) {
      return res.json({ logs: [], count: 0 });
    }

    const logContent = fs.readFileSync(logFile, 'utf8');
    const logEntries = logContent.split('---\n').filter(entry => entry.trim());
    
    // Parse and filter logs
    const logs = logEntries
      .map(entry => {
        try {
          const lines = entry.split('\n');
          const timestampMatch = lines[0].match(/\[(.*?)\]/);
          const levelMatch = lines[0].match(/\[(ERROR|WARN|INFO|DEBUG)\]/);
          const message = lines[0].replace(/\[.*?\]\s*\[.*?\]\s*/, '');
          
          return {
            timestamp: timestampMatch ? timestampMatch[1] : '',
            level: levelMatch ? levelMatch[1] : 'UNKNOWN',
            message: message.trim(),
            raw: entry
          };
        } catch (e) {
          return null;
        }
      })
      .filter(log => log !== null)
      .filter(log => !level || log.level === level.toUpperCase())
      .slice(-parseInt(limit));

    res.json({ 
      logs: logs.reverse(), 
      count: logs.length,
      total: logEntries.length
    });

  } catch (error) {
    console.error('Error reading logs:', error);
    res.status(500).json({ error: 'Failed to read logs' });
  }
});

// Optional: Endpoint to get log statistics
app.get('/logs/stats', (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const logFile = path.join(logsDir, `frontend-${today}.log`);
    
    if (!fs.existsSync(logFile)) {
      return res.json({
        total: 0,
        byLevel: {},
        bySource: {},
        errors: 0,
        warnings: 0
      });
    }

    const logContent = fs.readFileSync(logFile, 'utf8');
    const logEntries = logContent.split('---\n').filter(entry => entry.trim());
    
    const stats = {
      total: logEntries.length,
      byLevel: {},
      bySource: {},
      errors: 0,
      warnings: 0
    };

    logEntries.forEach(entry => {
      const levelMatch = entry.match(/\[(ERROR|WARN|INFO|DEBUG)\]/);
      const sourceMatch = entry.match(/Source: (\w+)/);
      
      if (levelMatch) {
        const level = levelMatch[1];
        stats.byLevel[level] = (stats.byLevel[level] || 0) + 1;
        
        if (level === 'ERROR') stats.errors++;
        if (level === 'WARN') stats.warnings++;
      }
      
      if (sourceMatch) {
        const source = sourceMatch[1];
        stats.bySource[source] = (stats.bySource[source] || 0) + 1;
      }
    });

    res.json(stats);

  } catch (error) {
    console.error('Error getting log stats:', error);
    res.status(500).json({ error: 'Failed to get log statistics' });
  }
});

console.log('✅ Frontend logging endpoints added');
console.log('📝 POST /log - Receive frontend logs');
console.log('📊 GET /logs/recent - Get recent logs');
console.log('📈 GET /logs/stats - Get log statistics'); 