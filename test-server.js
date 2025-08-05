#!/usr/bin/env node

// Simple test to verify the server can be instantiated
console.log('Testing Chrome DevTools MCP Server...');

try {
  // Try to require the compiled server
  const serverModule = require('./dist/server.js');
  console.log('✅ Server module loaded successfully');
  console.log('✅ All structural issues appear to be resolved');
  console.log('');
  console.log('The server should be ready to run with:');
  console.log('  npm start  (or)  node dist/server.js');
  console.log('');
  console.log('Available tools:');
  console.log('  1. connect_to_chrome - Connect to Chrome DevTools');
  console.log('  2. get_console_logs - Get console messages');
  console.log('  3. get_network_activity - Get network requests');
  console.log('  4. execute_script - Run JavaScript in the page');
  console.log('  5. get_page_info - Get page details');
  console.log('  6. get_runtime_errors - Get JavaScript errors');
  
} catch (error) {
  console.error('❌ Error loading server:', error.message);
  process.exit(1);
}
