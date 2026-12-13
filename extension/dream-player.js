(() => {
  document.addEventListener('series-buttons:next', event => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(window))) {
      const instance = descriptor.value;
      if (!instance || typeof instance !== 'object') continue;
      try {
        if (typeof instance.api !== 'function') continue;
        const id = instance.api('id');
        const container = typeof id === 'string' && document.getElementById(id);
        if (!container || !container.contains(target)) continue;
        instance.api('next');
        event.preventDefault();
        return;
      } catch {
        // Ignore globals that expose an unrelated API.
      }
    }
  });
})();
