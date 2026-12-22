const referenceMonth = 2027 * 12 + 3;

export function sportMonths(monthsAtReference, date = new Date(), options = {}) {
  if (options.running === false) return Math.max(0, monthsAtReference);
  const reference = options.referenceMonth?.match(/^(\d{4})-(\d{2})$/);
  const month = reference ? Number(reference[1]) * 12 + Number(reference[2]) - 1 : referenceMonth;
  return Math.max(0, monthsAtReference + date.getFullYear() * 12 + date.getMonth() - month);
}

export function formatSportDuration(months, language = 'ja') {
  const years = Math.floor(months / 12), remainder = months % 12;
  if (language === 'en' || language === 'de') {
    const units = language === 'en' ? ['year', 'years', 'month', 'months'] : ['Jahr', 'Jahre', 'Monat', 'Monate'];
    const parts = [];
    if (years) parts.push(`${years} ${units[years === 1 ? 0 : 1]}`);
    if (remainder || !years) parts.push(`${remainder} ${units[remainder === 1 ? 2 : 3]}`);
    return parts.join(' ');
  }
  return `歴${years ? `${years}年` : ''}${remainder || !years ? `${remainder}か月` : ''}`;
}

if (typeof document !== 'undefined') {
  const durations = document.querySelectorAll('[data-sport-months]');
  if (durations.length) {
    let timer;
    function updateDurations() {
      const now = new Date();
      durations.forEach(node => {
        node.textContent = formatSportDuration(sportMonths(Number(node.dataset.sportMonths), now, {
          referenceMonth: node.dataset.sportReference,
          running: node.dataset.sportRunning !== 'false',
        }), document.documentElement.lang);
      });
      clearTimeout(timer);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      timer = setTimeout(updateDurations, Math.min(nextMonth - now + 50, 2_147_483_647));
    }
    document.addEventListener('portfolio:languagechange', updateDurations);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) updateDurations(); });
    window.addEventListener('pageshow', updateDurations);
    updateDurations();
  }
}
