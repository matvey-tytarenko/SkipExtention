(async () => {
  const form = document.querySelector('form');
  const start = document.querySelector('#start');
  const end = document.querySelector('#end');
  const status = document.querySelector('#status');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const key = tab?.url && seriesTimingKey(tab.url);
    if (!key) {
      status.textContent = 'Открой страницу сериала на HDrezka или Dream Cast.';
      return;
    }

    document.querySelector('#title').textContent = tab.title || new URL(tab.url).hostname;
    function showTiming(timing) {
      start.value = seriesTimeLabel(timing.start);
      end.value = seriesTimeLabel(timing.end);
    }
    showTiming((await chrome.storage.local.get(key))[key] || defaultSeriesIntro);
    form.hidden = false;

    for (const button of form.querySelectorAll('.capture')) {
      button.addEventListener('click', async () => {
        try {
          const result = await chrome.tabs.sendMessage(tab.id, {
            type: 'series-buttons:timestamp',
            url: tab.url
          });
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
        await chrome.storage.local.set({ [key]: { start: startTime, end: endTime } });
        status.textContent = 'Сохранено для этого тайтла.';
      } catch {
        status.textContent = 'Не удалось сохранить отметки.';
      }
    });

    document.querySelector('#reset').addEventListener('click', async () => {
      try {
        await chrome.storage.local.remove(key);
        showTiming(defaultSeriesIntro);
        status.textContent = 'Восстановлены отметки по умолчанию.';
      } catch {
        status.textContent = 'Не удалось удалить отметки.';
      }
    });
  } catch {
    status.textContent = 'Не удалось открыть настройки. Обнови страницу сериала.';
  }
})();
