const axios = require('axios');
const db = require('../db');

/**
 * THREAT INTELLIGENCE SERVICE
 * Integrates Google Safe Browsing and VirusTotal to check domain reputation.
 * Uses caching to respect API limits.
 */

class ThreatIntelService {
  constructor() {
    this.cache = new Map(); // In-memory cache for demo (should be Redis in prod)
    this.CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
  }

  async checkDomain(domain) {
    // 1. Check Cache
    if (this.cache.has(domain)) {
      const cached = this.cache.get(domain);
      if (Date.now() - cached.timestamp < this.CACHE_TTL) {
        return cached.data;
      }
    }

    // 2. Check Database Cache
    const dbCache = db.prepare('SELECT * FROM domains WHERE domain = ?').get(domain);
    if (dbCache && dbCache.last_checked && (Date.now() - dbCache.last_checked < this.CACHE_TTL)) {
      return {
        malware: dbCache.reputation === 'danger',
        phishing: dbCache.reputation === 'danger',
        source: 'local_db'
      };
    }

    // 3. Query External APIs (Parallel)
    try {
      const [googleResult, virustotalResult] = await Promise.allSettled([
        this.checkGoogleSafeBrowsing(domain),
        this.checkVirusTotal(domain)
      ]);

      const result = {
        malware: (googleResult.status === 'fulfilled' && googleResult.value.malware) || 
                 (virustotalResult.status === 'fulfilled' && virustotalResult.value.malware),
        phishing: (googleResult.status === 'fulfilled' && googleResult.value.phishing) || 
                  (virustotalResult.status === 'fulfilled' && virustotalResult.value.phishing),
        source: 'external_api'
      };

      // 4. Update Cache
      this.cache.set(domain, { timestamp: Date.now(), data: result });
      
      // Update DB if dangerous
      if (result.malware || result.phishing) {
         db.prepare(`
          UPDATE domains SET reputation = 'danger', risk_score = 100, last_checked = ? 
          WHERE domain = ?
        `).run(Date.now(), domain);
      }

      return result;

    } catch (error) {
      console.error('Threat Intel Check Failed:', error);
      // Fail open (safe) if APIs block us
      return { malware: false, phishing: false, source: 'error_fallback' };
    }
  }

  async checkGoogleSafeBrowsing(domain) {
    const key = process.env.GOOGLE_SAFE_BROWSING_KEY;
    if (!key) return { malware: false, phishing: false };

    try {
      const url = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`;
      const response = await axios.post(url, {
        client: { clientId: "browser-ai-safety", clientVersion: "1.0.0" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url: `http://${domain}/` }]
        }
      });

      const matches = response.data.matches || [];
      return {
        malware: matches.some(m => m.threatType === 'MALWARE'),
        phishing: matches.some(m => m.threatType === 'SOCIAL_ENGINEERING')
      };
    } catch (e) {
      console.error('Google Safe Browsing Error:', e.message);
      return { malware: false, phishing: false };
    }
  }

  async checkVirusTotal(domain) {
    const key = process.env.VIRUSTOTAL_API_KEY;
    if (!key) return { malware: false, phishing: false };

    try {
      // VirusTotal V3 API
      const url = `https://www.virustotal.com/api/v3/domains/${domain}`;
      const response = await axios.get(url, {
        headers: { 'x-apikey': key }
      });

      const stats = response.data.data.attributes.last_analysis_stats;
      return {
        malware: stats.malicious > 0,
        phishing: stats.malicious > 0 // VT lumps them together mostly
      };
    } catch (e) {
      console.error('VirusTotal Error:', e.message);
      return { malware: false, phishing: false };
    }
  }
}

module.exports = new ThreatIntelService();
