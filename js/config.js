/* Global runtime configuration. Loaded first. */
window.CONFIG = {
  API_BASE: `http://${window.location.hostname}:5065/api`,

  // --- Client-side load-protection knobs ---
  REQUEST_TIMEOUT: 12000,   // abort a single request after this many ms
  MAX_RETRIES: 3,           // retries for transient (5xx / 429 / network) failures
  MAX_CONCURRENT: 6,        // cap simultaneous in-flight requests (avoids flooding backend)
  CACHE_TTL: 15000,         // GET response cache lifetime (ms)
  CB_THRESHOLD: 5,          // consecutive failures before the circuit breaker opens
  CB_COOLDOWN: 10000,       // how long the breaker stays open (ms) before retrying
};
