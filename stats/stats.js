const api = 'https://horse-game-stats.opal-rat-2323.chatgpt.site/cat';
const number = new Intl.NumberFormat();
const seconds = ms => ms === null ? '—' : (ms / 1000).toFixed(2) + 's';

function duration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return seconds(ms);
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return `${minutes}m ${totalSeconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m ${totalSeconds % 60}s`;
}

fetch(api + '/stats').then(response => {
  if (!response.ok) throw new Error('Stats request failed');
  return response.json();
}).then(stats => {
  const values = {
    games: number.format(stats.games),
    players: number.format(stats.players),
    average: seconds(stats.averageMs),
    total: duration(stats.totalMs),
    best: seconds(stats.bestMs)
  };
  for (const [id, value] of Object.entries(values)) {
    document.getElementById(id).textContent = value;
  }
  document.getElementById('status').textContent = '';
}).catch(() => {
  document.getElementById('status').textContent = 'Stats are temporarily unavailable. Try reloading.';
});
