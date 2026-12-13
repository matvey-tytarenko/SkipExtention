(() => {
  const rezka = /(^|\.)rezka\.ag$/.test(location.hostname);
  const playerSelector = '#cdnplayer, #player, [id^="playerjs"], .video-js, .plyr, .jwplayer';
  const nextLabel = /^(?:следующ(?:ая серия|ий эпизод)|next episode)[.!→» ]*$/i;
  const introLabel = /^(?:пропустить (?:опенинг|вступление|заставку)|skip (?:intro|opening))[.!→» ]*$/i;
  const command = 'series-buttons:next';
  const overlay = document.createElement('div');
  overlay.id = 'series-buttons';
  overlay.hidden = true;

  const skip = document.createElement('button');
  skip.type = 'button';
  skip.textContent = 'Пропустить опенинг';

  const next = document.createElement('button');
  next.type = 'button';
  next.textContent = 'Следующая серия';

  const message = document.createElement('span');
  const status = document.createElement('output');
  message.hidden = true;
  status.setAttribute('role', 'status');
  message.append(status);
  overlay.append(skip, next, message);

  let media;
  let player;
  let messageTimer;
  let timingKey;
  let intro;
  let timingRevision = 0;

  function loadTiming(url = location.href) {
    const key = seriesTimingKey(url);
    if (key === timingKey) return;
    timingKey = key;
    intro = undefined;
    const revision = ++timingRevision;
    if (key) chrome.storage.local.get(key).then(values => {
      if (revision !== timingRevision) return;
      intro = values[key];
      refresh();
    });
  }

  function visible(element) {
    if (!element?.getClientRects().length) return false;
    const style = getComputedStyle(element);
    return style.visibility === 'visible' && style.opacity !== '0';
  }

  function showMessage(text) {
    status.textContent = text;
    message.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => {
      message.hidden = true;
      status.textContent = '';
    }, 3500);
  }

  function findControl(root, pattern) {
    return Array.from(root.querySelectorAll('button, a, [role="button"], [title], [aria-label]'))
      .find(element => !overlay.contains(element) && visible(element) &&
        !element.matches(':disabled, [aria-disabled="true"]') &&
        [element.getAttribute('aria-label'), element.title, element.textContent]
          .some(label => label && pattern.test(label.trim())));
  }

  function followingItem(active, selector) {
    if (!active) return undefined;
    const items = Array.from(active.parentElement.children).filter(item => item.matches(selector));
    return items[items.indexOf(active) + 1];
  }

  function nextRezkaEpisode() {
    const active = document.querySelector('.b-simple_episode__item.active');
    const episode = followingItem(active, '.b-simple_episode__item');
    if (episode) return episode;
    const season = document.querySelector('.b-simple_season__item.active');
    return active ? followingItem(season, '.b-simple_season__item') : undefined;
  }

  function nextListedEpisode() {
    for (const selector of [
      '[data-episode]',
      '[data-episode-id]',
      '.episode-item',
      '[role="tab"]'
    ]) {
      const active = document.querySelector(
        `${selector}:is(.active, .selected, [aria-current="true"], [aria-selected="true"])`
      );
      const candidate = followingItem(active, selector);
      if (visible(candidate) &&
          (selector !== '[role="tab"]' ||
            [active, candidate].every(item => /^(?:серия\s*)?\d+(?:\s*серия)?$/i.test(item.textContent.trim())))) {
        return candidate;
      }
    }
    const explicit = document.querySelector('a[rel="next"]');
    return visible(explicit) ? explicit : undefined;
  }

  skip.addEventListener('click', () => {
    const nativeSkip = !intro && player && findControl(player, introLabel);
    if (nativeSkip) {
      nativeSkip.click();
      return;
    }
    if (!media || !Number.isFinite(media.duration) || media.duration <= 0) {
      showMessage('Сначала запусти видео');
      return;
    }
    const timing = intro || defaultSeriesIntro;
    if (media.currentTime >= timing.start && media.currentTime < timing.end) {
      media.currentTime = Math.min(timing.end, media.duration);
      refresh();
    }
  });

  next.addEventListener('click', () => {
    const target = rezka ? nextRezkaEpisode() : nextListedEpisode();
    const nativeNext = target || (player && findControl(player, nextLabel)) ||
      findControl(document, nextLabel);
    if (nativeNext) {
      nativeNext.click();
      return;
    }
    if (!rezka && player && !player.dispatchEvent(new Event(command, { bubbles: true, cancelable: true }))) {
      return;
    }
    showMessage('Следующая серия не найдена');
  });

  for (const type of ['pointerdown', 'mousedown', 'dblclick', 'click']) {
    overlay.addEventListener(type, event => event.stopPropagation());
  }

  function placeOverlay() {
    if (window === window.top) loadTiming();
    const fullscreen = document.fullscreenElement;
    const scope = fullscreen || document;
    const candidates = Array.from(scope.querySelectorAll('video'))
      .filter(video => visible(video) && video.getBoundingClientRect().width >= 180);
    if (!media?.isConnected || !candidates.includes(media) || media.paused) {
      media = candidates.find(video => !video.paused) ||
        candidates.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    }
    player = media?.closest(playerSelector) || media?.parentElement ||
      Array.from(scope.querySelectorAll('#cdnplayer, #player')).find(element =>
        visible(element) && element.querySelector('iframe'));
    const rect = (media || player)?.getBoundingClientRect();
    const buttons = seriesButtonVisibility(media?.currentTime, media?.duration, intro,
      Boolean(!intro && player && findControl(player, introLabel)));
    skip.hidden = !buttons.skip;
    next.hidden = !buttons.next;

    if ((!buttons.skip && !buttons.next && message.hidden) ||
        !rect || rect.width < 180 || rect.height < 95 ||
        rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth ||
        fullscreen?.matches('video, iframe')) {
      overlay.hidden = true;
      return;
    }

    const parent = fullscreen || document.body;
    if (overlay.parentElement !== parent) parent.append(overlay);
    overlay.style.top = `${Math.max(rect.top + 10, 4)}px`;
    overlay.style.right = `${Math.max(innerWidth - rect.right + 10, 4)}px`;
    overlay.style.maxWidth = `${Math.min(rect.right, innerWidth) - Math.max(rect.left, 0) - 20}px`;
    overlay.hidden = false;
  }

  let pending = false;
  function refresh() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      placeOverlay();
    });
  }

  const observer = new MutationObserver(refresh);
  observer.observe(document.body, { childList: true, subtree: true });
  for (const type of ['scroll', 'resize', 'fullscreenchange', 'loadedmetadata', 'durationchange',
    'play', 'timeupdate', 'seeking', 'emptied', 'popstate']) {
    window.addEventListener(type, refresh, { capture: true, passive: true });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !timingKey || !changes[timingKey]) return;
    timingRevision++;
    intro = changes[timingKey].newValue;
    refresh();
  });
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (request.type !== 'series-buttons:timestamp') return;
    if (request.url) loadTiming(request.url);
    if (media && Number.isFinite(media.duration)) reply({ time: media.currentTime });
  });
  if (window !== window.top && document.referrer) loadTiming(document.referrer);
  refresh();
})();
