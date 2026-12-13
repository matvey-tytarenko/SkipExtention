(async () => {
  const form = document.querySelector('form');
  const start = document.querySelector('#start');
  const end = document.querySelector('#end');
  const scope = document.querySelector('#scope');
  const status = document.querySelector('#status');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const key = tab?.url && seriesTimingKey(tab.url);
    if (!key) {
      status.textContent = 'Открой страницу сериала на HDrezka или Dream Cast.';
      return;
    }

    document.querySelector('#title').textContent = tab.title || new URL(tab.url).hostname;
    const readPlayer = () => chrome.tabs.sendMessage(tab.id, {
      type: 'series-buttons:timestamp',
      url: tab.url
    });
    const player = await readPlayer().catch(() => undefined);
    const episodeKey = seriesEpisodeTimingKey(key, player?.episode);
    const episodeOption = scope.querySelector('[value="episode"]');
    episodeOption.disabled = !episodeKey;
    if (!episodeKey) episodeOption.textContent = 'Серия пока не определена';

    function showTiming(timing) {
      start.value = timing ? seriesTimeLabel(timing.start) : '';
      end.value = timing ? seriesTimeLabel(timing.end) : '';
    }

    const saved = await chrome.storage.local.get(episodeKey ? [key, episodeKey] : [key]);
    const selectedKey = () => scope.value === 'episode' ? episodeKey : key;
    if (saved[episodeKey]) scope.value = 'episode';
    const showSelected = () => showTiming(saved[selectedKey()] ||
      (scope.value === 'episode' ? saved[key] : undefined));
    showSelected();
    scope.addEventListener('change', () => {
      status.textContent = '';
      showSelected();
    });
    form.hidden = false;

    for (const button of form.querySelectorAll('.capture')) {
      button.addEventListener('click', async () => {
        try {
          const result = await readPlayer();
          if (!Number.isFinite(result?.time)) throw new Error();
          const time = button.dataset.for === 'start' ? Math.floor(result.time) : Math.ceil(result.time);
          document.getElementById(button.dataset.for).value = seriesTimeLabel(time);
          status.textContent = '';
        } catch {
          status.textContent = 'Запусти видео или введи время вручную.';
        }
      });
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const startTime = seriesTime(start.value);
      const endTime = seriesTime(end.value);
      if (!Number.isSafeInteger(startTime) || !Number.isSafeInteger(endTime) || endTime <= startTime) {
        status.textContent = 'Укажи начало и конец. Конец должен быть позже начала.';
        return;
      }
      try {
        const target = selectedKey();
        const timing = { start: startTime, end: endTime };
        await chrome.storage.local.set({ [target]: timing });
        saved[target] = timing;
        status.textContent = target === episodeKey ? 'Сохранено для текущей серии.' : 'Сохранено для тайтла.';
      } catch {
        status.textContent = 'Не удалось сохранить отметки.';
      }
    });

    document.querySelector('#reset').addEventListener('click', async () => {
      try {
        const target = selectedKey();
        await chrome.storage.local.remove(target);
        delete saved[target];
        showSelected();
        status.textContent = 'Отметки удалены.';
      } catch {
        status.textContent = 'Не удалось удалить отметки.';
      }
    });
  } catch {
    status.textContent = 'Не удалось открыть настройки. Обнови страницу сериала.';
  }
})();
