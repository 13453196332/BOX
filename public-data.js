(() => {
  const base = 'https://zhirbox-admin-node-production.up.railway.app/api/public/';
  const freshness = 5 * 60_000;
  const inFlight = new Map();

  function refresh(route, key) {
    if (inFlight.has(route)) return inFlight.get(route);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const request = fetch(base + route, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Public API returned ${response.status}`);
        return response.json();
      })
      .then(data => {
        const valid = route === 'site-config'
          ? data !== null && typeof data === 'object' && !Array.isArray(data)
          : Array.isArray(data);
        if (!valid) throw new Error('Unexpected public API response');
        try {
          localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
        } catch { /* Storage may be unavailable. */ }
        return data;
      })
      .finally(() => {
        clearTimeout(timeout);
        inFlight.delete(route);
      });
    inFlight.set(route, request);
    return request;
  }

  window.loadPublicData = function (route) {
    const key = `box:public-data:v1:${route}`;
    let cached;
    try {
      cached = JSON.parse(localStorage.getItem(key));
    } catch { /* Fall back to the network. */ }
    if (Number.isFinite(cached?.savedAt) && cached.data != null) {
      const age = Date.now() - cached.savedAt;
      if (age < 0 || age >= freshness) void refresh(route, key).catch(() => {});
      return Promise.resolve(cached.data);
    }
    return refresh(route, key);
  };
})();
