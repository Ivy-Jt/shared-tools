(() => {
  const list = document.getElementById('trips');
  const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  function card(trip) {
    const href = escapeHtml(trip.path);
    const memory = trip.status === 'memory';
    const shortcuts = memory
      ? [['tripJournal','完整游记'], ['photoAlbum','相册'], ['panel-budget','账本'], ['panel-packing','打包'], ['panel-todos','待办']]
      : [['panel-itinerary','行程'], ['panel-hotels','住宿'], ['panel-packing','打包'], ['panel-todos','待办'], ['panel-budget','预算']];
    const cover = trip.id === '2026-maldives-bangkok'
      ? `<img class="trip-photo" src="${href}assets/photos/photo_029.jpg" alt="" fetchpriority="high">`
      : '<div class="sun"></div><div class="water"></div><div class="island"></div><div class="city"></div><div class="route-line"></div><div class="plane">✈</div>';
    return `<article class="journey">
      <a class="trip" href="${href}${memory ? '#tripExperience' : ''}" aria-label="打开 ${escapeHtml(trip.number)} ${escapeHtml(trip.title)}">
        <div class="copy">
          <div class="number">${escapeHtml(trip.number)}　·　${escapeHtml(trip.subtitle)}</div>
          <h3>${escapeHtml(trip.title)}</h3>
          <div class="route">${escapeHtml(trip.dateDisplay)}　·　${escapeHtml(trip.durationLabel)}<br>${escapeHtml(trip.routeDisplay)}</div>
          <div class="open">${memory ? '回看旅程' : '打开旅程'} <span>→</span></div>
        </div>
        <div class="art" aria-hidden="true">${cover}</div>
      </a>
      <nav aria-label="${escapeHtml(trip.number)} 快捷入口">${shortcuts.map(([id,label])=>`<a href="${href}#${id}">${label}</a>`).join('')}</nav>
    </article>`;
  }
  async function load() {
    list.textContent = '正在打开旅程…';
    try {
      const response = await fetch('./data/trips.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(response.status);
      const data = await response.json();
      list.innerHTML = data.trips.map(card).join('') || '还没有旅程';
      document.documentElement.dataset.ready = 'true';
    } catch {
      list.innerHTML = '<div class="trip-error" role="alert">旅程暂时打不开。<button type="button">重新加载</button></div>';
      list.querySelector('button').onclick = load;
    }
  }
  load();
})();
