const defaultSeriesIntro = { start: 0, end: 90 };
const nextSeriesTime = 20 * 60;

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
  const timing = intro || defaultSeriesIntro;
  const nextAt = duration > nextSeriesTime
    ? nextSeriesTime
    : duration - Math.min(90, duration * 0.1);
  return {
    skip: (Number.isFinite(time) && time >= timing.start &&
      time < (ready ? Math.min(timing.end, duration) : timing.end)) || (!intro && nativeIntro),
    next: ready && time >= nextAt
  };
}
