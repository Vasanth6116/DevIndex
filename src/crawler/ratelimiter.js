export class RateLimiter {
    constructor(requestsPerSecond) {
      this.delay = 1000 / requestsPerSecond;
      this.lastRequestTimes = new Map();
    }
  
    async wait(url) {
      const hostname = new URL(url).hostname;
  
      const now = Date.now();
      const lastRequest = this.lastRequestTimes.get(hostname) ?? 0;
  
      const elapsed = now - lastRequest;
  
      if (elapsed < this.delay) {
        const waitTime = this.delay - elapsed;
  
        await new Promise(resolve =>
          setTimeout(resolve, waitTime)
        );
      }
  
      this.lastRequestTimes.set(hostname, Date.now());
    }
  }