function seriesTimingKey(url) {
  const { hostname, pathname } = new URL(url);
  const host = hostname.match(/(?:^|\.)(rezka\.ag|dreamerscast\.com)$/)?.[1];
  if (!host) return undefined;
  const path = pathname.replace(/\/+$/, '');
  const title = host === 'rezka.ag'
    ? path.match(/\/(\d+)-[^/]+\.html(?:\/|$)/)?.[1]
    : path.match(/\/release\/(\d+)(?:[-/]|$)/)?.[1];
  return path ? `intro:${host}:${title || path}` : undefined;
}

function seriesEpisodeTimingKey(titleKey, episode) {
  return titleKey && episode ? `episode:${titleKey}:${encodeURIComponent(episode)}` : undefined;
}

function seriesTime(value) {
  const input = value.trim();
  if (/^\d+$/.test(input)) return Number(input);
  if (!/^\d+:[0-5]\d(?::[0-5]\d)?$/.test(input)) return NaN;
  return input.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
}

function seriesTimeLabel(value) {
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function seriesButtonVisibility(time, duration, intro, nativeIntro) {
  const ready = Number.isFinite(duration) && duration > 0;
  return {
    skip: Boolean(nativeIntro || (ready && intro && time >= intro.start && time < Math.min(intro.end, duration))),
    next: ready && time >= Math.max(0, duration - 90)
  };
}
