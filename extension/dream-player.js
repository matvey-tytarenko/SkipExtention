(() => {
  const cachedPlayers = new WeakMap();

  function findPlayer(target) {
    const cached = cachedPlayers.get(target);
    if (cached?.instance || cached?.retryAfter > performance.now()) return cached.instance;
    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(window))) {
      const instance = descriptor.value;
      if (!instance || typeof instance !== 'object') continue;
      try {
        if (typeof instance.api !== 'function') continue;
        const id = instance.api('id');
        const container = typeof id === 'string' && document.getElementById(id);
        if (!container || !container.contains(target)) continue;
        cachedPlayers.set(target, { instance });
        return instance;
      } catch {
        // Ignore globals that expose an unrelated API.
      }
    }
    cachedPlayers.set(target, { retryAfter: performance.now() + 1000 });
  }

  document.addEventListener('series-buttons:next', event => {
    if (!(event.target instanceof HTMLElement)) return;
    const instance = findPlayer(event.target);
    if (!instance) return;
    instance.api('next');
    event.preventDefault();
  });

  document.addEventListener('series-buttons:episode', event => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const instance = findPlayer(target);
    if (!instance) return;
    const title = instance.api('playlist_title');
    const id = instance.api('playlist_id');
    const number = typeof title === 'string' &&
      title.trim().match(/^(?:серия\s*)?(\d+)(?:\s*серия)?$/i)?.[1];
    if (number || id) {
      target.setAttribute('data-series-buttons-episode', String(number || id));
    } else {
      target.removeAttribute('data-series-buttons-episode');
    }
  });
})();
