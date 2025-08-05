#!/usr/bin/env node

// Test dependencies
console.log('Checking dependencies...');

try {
  const http = require('http');
  console.log('✅ http module available');
  
  const WebSocket = require('ws');
  console.log('✅ ws module available');
  
  const fetch = require('node-fetch');
  console.log('✅ node-fetch module available');
  
  console.log('\n✅ All dependencies are available');
  console.log('\nServer structure test:');
  
  // Test the compiled server
  console.log('Loading compiled server...');
  require('./dist/server.js');
  console.log('✅ Server loaded without errors');
  
} catch (error) {
  console.error('❌ Dependency error:', error.message);
  console.error('\nTry running: npm install');
}
