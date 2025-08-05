# Security Guide

## Overview
This document outlines the security measures implemented in the Chrome DevTools MCP Server and provides guidelines for secure deployment.

## Security Features

### 1. Input Validation ✅
- **Script Length Limits**: Maximum 10,000 characters per script
- **Message Size Limits**: Maximum 100KB per WebSocket message
- **Port Validation**: Ensures port numbers are within valid range (1-65535)
- **Type Checking**: Strict TypeScript types prevent injection attacks
- **Dangerous Pattern Detection**: Blocks potentially harmful script patterns

### 2. Rate Limiting ✅
- **Request Limits**: Maximum 60 requests per minute per client IP
- **Connection Limits**: Maximum 10 concurrent connections
- **Automatic Cleanup**: Expired rate limit entries are cleaned up every 5 minutes

### 3. Memory Management ✅
- **Data Rotation**: Console logs, network requests, and errors are limited and rotated
- **Periodic Cleanup**: Automatic cleanup every 5 minutes
- **Resource Limits**: WebSocket payload size limited to 100KB
- **Connection Tracking**: Active connection monitoring and cleanup

### 4. Network Security ✅
- **Local Binding**: Server only binds to localhost by default
- **Security Headers**: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection
- **CORS Protection**: Origin verification in production mode
- **Timeout Protection**: Network requests have 5-second timeout

### 5. Error Handling ✅
- **Graceful Degradation**: Server continues operating despite individual failures
- **Resource Cleanup**: Proper cleanup on errors and shutdown
- **Logging**: Comprehensive error logging without sensitive data exposure
- **Exception Isolation**: Errors in one client don't affect others

## Security Considerations

### 🚨 **CRITICAL**: Script Execution
- Scripts are executed in the browser context via Chrome DevTools Protocol
- Direct `eval()` has been disabled for security
- Script patterns like `require()`, `import`, `fetch()` are blocked
- Always validate and sanitize script inputs

### 🔒 **Authentication**
- Currently no authentication is implemented
- For production use, consider adding:
  - API key authentication
  - JWT token validation
  - Client certificate validation

### 🌐 **Network Exposure**
- Server binds to localhost only
- Chrome DevTools must be on the same machine
- For remote access, use secure tunneling (SSH, VPN)

### 📊 **Monitoring**
- Monitor connection counts and patterns
- Watch for unusual script execution patterns
- Track rate limit violations
- Monitor memory usage trends

## Production Deployment

### Environment Variables
```bash
NODE_ENV=production
MCP_PORT=3001
TARGET_PORT=4200
MAX_CONNECTIONS=5
RATE_LIMIT_PER_MINUTE=30
ALLOWED_ORIGINS=http://localhost:3000
```

### Security Checklist
- [ ] Set NODE_ENV=production
- [ ] Configure ALLOWED_ORIGINS
- [ ] Reduce MAX_CONNECTIONS and RATE_LIMIT_PER_MINUTE
- [ ] Enable firewall rules
- [ ] Setup monitoring and alerting
- [ ] Regular security audits (`npm audit`)
- [ ] Keep dependencies updated
- [ ] Use HTTPS in production (if needed)

### Firewall Configuration
```bash
# Allow only local connections
iptables -A INPUT -p tcp --dport 3001 -s 127.0.0.1 -j ACCEPT
iptables -A INPUT -p tcp --dport 3001 -j DROP

# Allow Chrome DevTools port locally
iptables -A INPUT -p tcp --dport 9222 -s 127.0.0.1 -j ACCEPT
iptables -A INPUT -p tcp --dport 9222 -j DROP
```

## Vulnerability Assessment

### Mitigated Risks ✅
- **Code Injection**: Input validation and pattern detection
- **DoS Attacks**: Rate limiting and connection limits
- **Memory Leaks**: Automatic cleanup and data rotation
- **XSS**: Security headers and input sanitization
- **CSRF**: Same-origin policy enforcement

### Remaining Considerations ⚠️
- **Physical Access**: Chrome DevTools requires local access
- **Browser Security**: Depends on Chrome's sandbox security
- **Process Isolation**: Server runs with user privileges
- **Log Security**: Ensure logs don't contain sensitive data

## Incident Response

### Security Event Detection
1. **Rate Limit Violations**: Monitor rate limit triggers
2. **Connection Anomalies**: Unusual connection patterns
3. **Script Patterns**: Blocked dangerous script attempts
4. **Memory Usage**: Unusual memory consumption

### Response Actions
1. **Immediate**: Block offending IP addresses
2. **Investigation**: Review logs and connection patterns
3. **Mitigation**: Adjust rate limits and security parameters
4. **Recovery**: Restart service if necessary

## Security Updates

### Regular Maintenance
- Update dependencies monthly: `npm audit && npm update`
- Review security advisories: GitHub Security Advisories
- Monitor CVE databases for Node.js and dependencies
- Update Chrome to latest version

### Security Testing
```bash
# Run security audit
npm run security-audit

# Lint for security issues  
npm run lint

# Type checking
npm run type-check
```

---

**Last Updated**: December 2024  
**Security Review**: Required every 3 months  
**Next Review**: March 2025
