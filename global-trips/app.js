(() => {
  const STORE = 'jtqx-global-trips-v01';
  const body = document.body;
  const source = body.dataset.tripSource || './trip.json';
  let trip;
  let state;
  let cloud;
  let defaultBudgets;
  let legacyPatch;
  let preparationRows;
  let packingEntries;
  let packingCards;
  let packingFilter;
  let todoFilter;
  let editingEnabled = false;

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const escapeHtml = value => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
  const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`;
  const packingLabels = { owned: '已有', bought: '已买', to_buy: '待买', optional: '可选', not_needed: '不需要' };

  function readState(defaultBudgets) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
      const budgets = { ...defaultBudgets, ...(saved.budgets || {}) };
      const oldHotelAutoPrice = Number(saved.hotelPrice || 0) * 3;
      const wasAutoHotelDraft = trip.hotels.bangkok.status === 'confirmed' && saved.hotel && oldHotelAutoPrice > 0 && Number(budgets.bkkhotel) === oldHotelAutoPrice;
      if (wasAutoHotelDraft) budgets.bkkhotel = '';
      return {
        mode: saved.mode || null,
        hotel: saved.hotel || '',
        hotelPrice: Number(saved.hotelPrice || 0),
        checks: saved.checks || {},
        packingStates: saved.packingStates || {},
        notes: saved.notes || {},
        budgets,
        legacyHotelDraft: saved.legacyHotelDraft || (wasAutoHotelDraft ? { name: saved.hotel, estimatedCny: oldHotelAutoPrice } : null)
      };
    } catch {
      return { mode: null, hotel: '', hotelPrice: 0, checks: {}, packingStates: {}, notes: {}, budgets: { ...defaultBudgets }, legacyHotelDraft: null };
    }
  }

  function saveState(group, key) {
    if (group) cloud?.edit(group, key, state[group][key]);
    else {
      try { localStorage.setItem('jtqx-global-trips-mode', state.mode); } catch { /* View mode is optional. */ }
    }
  }

  function statusClass(status) {
    return status === 'confirmed' ? 'ok' : status === 'deciding' ? 'warn' : '';
  }

  function renderHeader() {
    document.title = `JT & QX's Global Trips · ${trip.title}`;
    $('#tripEyebrow').textContent = `${trip.number} · ${trip.subtitle}`;
    $('#tripTitle').textContent = trip.title;
    $('#tripDescription').textContent = `${trip.dates.display} · ${trip.route.map(item => item.city).join(' → ')}。${trip.summary}`;
    if ($('.trip-cover')) {
      $('#tripEyebrow').textContent = trip.number;
      $('#tripTitle').innerHTML = trip.title.split(' × ').map(escapeHtml).map(part => `<span>${part}</span>`).join('<em>×</em>');
      $('#tripDescription').textContent = trip.summary;
      $('#coverDates').textContent = trip.dates.display;
      $('#coverStage').textContent = trip.status === 'live' ? 'Live · 旅途中' : trip.status === 'memory' ? 'Memory · 纪念册' : 'Plan · 准备期';
      $('#coverRoute').innerHTML = trip.route.map(item => `<span>${escapeHtml(item.city)}</span>`).join('<i aria-hidden="true">↗</i>');
    }
    $('#mobileNumber').textContent = trip.number;
    $('#mobileTitle').textContent = trip.title;
    $('#mobileDates').textContent = trip.dates.display;
    $('#overviewDates').textContent = `${trip.dates.display} · ${trip.dates.days} 天`;
    $('#overviewRoute').textContent = trip.route.map(item => item.city).join(' → ');

    const confirmed = trip.statusItems.filter(item => item.status === 'confirmed');
    $('#heroMeta').innerHTML = [
      ...confirmed.map(item => `<span class="pill ok">✓ ${escapeHtml(item.label)}已确认</span>`),
      ...(trip.hotels.bangkok.status === 'confirmed' ? [] : ['<span class="pill warn" id="bangkokHotelPill">○ 曼谷酒店待定</span>']),
      '<span class="pill warn">○ 新护照信息待更新</span>'
    ].join('');

    const positions = [{ left: '15%', top: '44%' }, { left: '48%', top: '70%' }, { left: '82%', top: '48%' }];
    $('#routeStops').innerHTML = trip.route.map((item, index) => `<div class="stop" style="left:${positions[index]?.left || '50%'};top:${positions[index]?.top || '50%'}"><div class="dot"></div><strong>${escapeHtml(item.city)}</strong><span>${escapeHtml(item.note || item.code)}</span></div>`).join('');
    $('#mobileRoute').innerHTML = trip.route.map(item => `<div class="mobile-stop"><b>${escapeHtml(item.code)}</b>${escapeHtml(item.city)}</div>`).join('');
    renderCountdown();
  }

  function renderCountdown() {
    const now = new Date();
    const start = new Date(`${trip.dates.start}T00:00:00+08:00`);
    const end = new Date(`${trip.dates.end}T23:59:59+08:00`);
    let text;
    if (now < start) text = `距出发 ${Math.max(1, Math.ceil((start - now) / 86400000))} 天`;
    else if (now <= end) text = '旅途中';
    else text = trip.status === 'live' ? '返程待确认' : '已完成';
    $('#mobileCountdown').textContent = text;
  }

  function renderStatus() {
    $('#statusList').innerHTML = trip.statusItems.map(item => `<div class="status-row" data-status-key="${escapeHtml(item.key)}"><div class="status-icon">${escapeHtml(item.icon)}</div><div><b>${escapeHtml(item.label)}</b><span class="status-summary">${escapeHtml(item.summary)}</span></div><div class="badge ${statusClass(item.status)}">${escapeHtml(item.statusLabel)}</div></div>`).join('');
    $('#mobileStatus').innerHTML = trip.statusItems.map(item => `<div class="mobile-status-item" data-mobile-status-key="${escapeHtml(item.key)}"><b>${escapeHtml(item.label)}</b><span>${escapeHtml(item.statusLabel)}</span></div>`).join('');
  }

  function renderTimeline() {
    $('#timeline').innerHTML = trip.timeline.map(item => `<div class="t-node"><div class="t-date">${escapeHtml(item.date)}</div><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.detail)}</span></div>`).join('');
  }

  function renderItinerary() {
    if ($('#roomJourney')) {
      $('#roomJourney').innerHTML = trip.hotels.maldives.rooms.map(room => `<div><small>${escapeHtml(room.dates)}</small><b>${escapeHtml(room.name)}</b></div>`).join('');
    }
    $('#dayList').innerHTML = trip.itinerary.map(item => {
      const detail = item.detail.split('\n').filter(Boolean).map(line => {
        const divider = line.indexOf('｜');
        const text = divider < 0 ? escapeHtml(line) : `<b>${escapeHtml(line.slice(0, divider))}</b><br>${escapeHtml(line.slice(divider + 1))}`;
        return `<p style="margin-top:8px">${text}</p>`;
      }).join('');
      return `<div class="day"><div class="date">${escapeHtml(item.date)}<small>${escapeHtml(item.weekday)}</small></div><div><h4>${escapeHtml(item.title)}</h4>${detail}</div></div>`;
    }).join('');
    $('#principles').innerHTML = `<h4>想记住的小事</h4><ul>${trip.principles.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  }

  function renderPreparation() {
    const prep = trip.preparation;
    if (!prep || !$('#preparation')) return;
    $('#prepTimeline').innerHTML = prep.timeline.map(item => `<div class="prep-row"><b>${escapeHtml(item.date)}</b><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.detail)}</p></div></div>`).join('');
    $('#prepNotes').innerHTML = prep.notes.map(item => `<h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.detail)}</p>`).join('');
    $('#prepSources').innerHTML = `<small>官方来源核对：${escapeHtml(prep.checkedAt)}；代理建议和本次订单待确认项已分开标注。</small>` + prep.sources.filter(item => { try { return new URL(item.url).protocol === 'https:'; } catch { return false; } }).map(item => `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a>`).join('');
  }

  function renderHotels() {
    const maldives = trip.hotels.maldives;
    $('#maldivesBooking').innerHTML = `<h4>✓ Maldives · ${escapeHtml(maldives.name)} <span class="pill ok" style="float:right">${escapeHtml(maldives.statusLabel)}</span></h4><div>${escapeHtml(maldives.dateDisplay)} · ${escapeHtml(maldives.summary)} · 合同价 ${money(maldives.priceCny)}</div><div class="room-seq">${maldives.rooms.map(room => `<div class="room"><b>${escapeHtml(room.dates)}</b><br>${escapeHtml(room.name)}</div>`).join('')}</div>`;
    const bangkok = trip.hotels.bangkok;
    $('#bangkokPriceNote').textContent = bangkok.status === 'confirmed' ? '' : bangkok.priceNote;
    $('#hotelGrid').innerHTML = bangkok.status === 'confirmed'
      ? `<div class="known-booking hotel-confirmed"><h4>✓ ${escapeHtml(bangkok.name)} <span class="pill ok">${escapeHtml(bangkok.statusLabel)}</span></h4><p>${escapeHtml(bangkok.dateDisplay)} · ${bangkok.nights} 晚</p><p>${escapeHtml(bangkok.summary)}</p></div>`
      : bangkok.candidates.map(hotel => `<div class="hotel-card" data-hotel="${escapeHtml(hotel.name)}" data-price="${hotel.priceCny}"><div><h4>${escapeHtml(hotel.displayName)}</h4><div class="rate">${money(hotel.priceCny)} / 晚</div></div><span class="pill">${escapeHtml(hotel.tier)}</span><p>${escapeHtml(hotel.note)}</p><button class="select-hotel">本机试选</button></div>`).join('');
    $('#decisionNote').hidden = bangkok.status === 'confirmed';
    if (bangkok.status !== 'confirmed') $('#decisionNote').innerHTML = `<b>Marriott Platinum Challenge · 决策项</b><br>${escapeHtml(bangkok.decisionNote)}`;
  }

  function preparationNote(item, compact = false) {
    return `<details class="preparation-note" hidden><summary>${compact ? '备注' : '备注 · 准备情况'}</summary><textarea maxlength="2000" data-note="prep:${escapeHtml(item.key)}" aria-label="${escapeHtml(item.owner || '')} ${escapeHtml(item.label)}的准备备注" placeholder="例如：已买，周三到货"></textarea><small data-prep-hint="${escapeHtml(item.key)}"></small></details>`;
  }

  // Keep the native picker (keyboard, mobile wheel, accessible name). The
  // compact text next to it follows the selected option, including cloud edits.
  function choice(select, kind) {
    return `<span class="prep-choice ${kind}">${select}<span aria-hidden="true"></span></span>`;
  }

  function packingItem(item) {

    const options = Object.entries(packingLabels).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
    return `<div class="packing-item" data-preparation-key="${escapeHtml(item.key)}">${item.cellLabel ? `<small class="packing-variant">${escapeHtml(item.cellLabel)}</small>` : ''}<div class="packing-controls">${item.kind === 'task' ? '' : choice(`<select data-packing-status="${escapeHtml(item.key)}" aria-label="${escapeHtml(item.owner)} ${escapeHtml(item.label.replace(/^(JT|QX) /, ''))}的采购状态"><option value="">待标记</option>${options}</select>`, 'procurement')}<label class="packed-toggle"><input type="checkbox" data-key="${escapeHtml(item.key)}" aria-label="${escapeHtml(item.owner)} ${escapeHtml(item.label.replace(/^(JT|QX) /, ''))}准备好了">已备好</label><label class="packed-toggle review-toggle"><input type="checkbox" data-key="review:${escapeHtml(item.key)}" data-review="${escapeHtml(item.key)}"><span data-review-label="${escapeHtml(item.key)}">对方确认</span></label></div>${preparationNote(item, true)}</div>`;

  }

  function checkItem(item, owner) {
    const key = escapeHtml(item.key);
    return `<div class="task-with-note">
      <input type="checkbox" id="todo-${key}" data-key="${key}" aria-label="${escapeHtml(item.owner || owner)} ${escapeHtml(item.label)}">
      <div><label class="check-item" for="todo-${key}">${escapeHtml(item.label)}</label>${preparationNote({ ...item, owner: item.owner || owner }, true)}</div>
    </div>`;
  }

  function createPreparationFilter(container, packing) {
    const action = packing ? '待备' : '待办';
    const choices = { all: '全部', JT: `JT ${action}`, QX: `QX ${action}` };
    if (packing) choices.review = '待确认';
    const bar = document.createElement('div');
    bar.className = 'prep-filters';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', packing ? '筛选打包清单' : '筛选待办');
    bar.innerHTML = Object.entries(choices).map(([key, label]) =>
      `<button type="button" data-filter="${key}" aria-controls="${container.id}">${label}<b></b></button>`
    ).join('');
    const empty = document.createElement('p');
    empty.className = 'prep-no-results';
    empty.setAttribute('role', 'status');
    container.before(bar, empty);
    let selected = 'all';
    const groups = [...container.querySelectorAll('.preparation-group')];
    const rows = [...container.querySelectorAll('tbody tr')];
    function refresh() {
      const matches = { JT: new Set(), QX: new Set(), review: new Set() };
      const counts = { JT: 0, QX: 0, review: 0 };
      for (const card of container.querySelectorAll('.is-pending, .needs-review')) {
        const row = card.closest('tr');
        const owner = card.closest('[data-column]').dataset.column;
        const filter = card.classList.contains('needs-review') ? 'review' : owner;
        // Both travellers can have a confirmation pending on the very same row.
        counts[filter]++;
        matches[filter].add(row);
      }
      for (const button of bar.children) {
        const key = button.dataset.filter;
        button.setAttribute('aria-pressed', String(key === selected));
        if (key !== 'all') button.querySelector('b').textContent = counts[key];
      }
      // Keep the comparison row and any note being edited in place.
      const editing = document.activeElement?.closest('textarea[data-note]')?.closest('tr');
      for (const row of rows) {
        row.classList.toggle('prep-filtered', selected !== 'all' && row !== editing && !matches[selected].has(row));
      }
      for (const group of groups) {
        group.classList.toggle('prep-filtered', !group.querySelector('tbody tr:not(.prep-filtered)'));
      }
      empty.hidden = groups.some(group => !group.classList.contains('prep-filtered'));
      empty.textContent = empty.hidden ? '' : selected === 'review' ? '暂时没有需要确认的物品' : `${selected === 'all' ? '' : selected + ' '}暂无${action}项`;
    }
    bar.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      selected = button.dataset.filter;
      refresh();
      if (bar.getBoundingClientRect().top <= 1) container.parentElement.scrollIntoView({ block: 'start' });
    });
    container.addEventListener('focusout', event => {
      if (event.target.matches('textarea[data-note]')) requestAnimationFrame(refresh);
    });
    return refresh;
  }

  function renderPackingAndTodos() {
    // Pair existing individual items visually without changing their saved keys.
    const pairs = [{ keys: ['rash-jt', 'rash'], label: '水母衣 / 防晒泳衣' }, { keys: ['swim', 'swim-qx'], label: '泳装' }];
    $('#packingGroups').innerHTML = trip.packing.map(group => {
      const seen = new Set();
      const rows = group.items.map(item => {
        if (seen.has(item.key)) return '';
        const pair = pairs.find(pair => pair.keys.includes(item.key) && pair.keys.every(key => group.items.some(entry => entry.key === key)));
        const sources = pair ? pair.keys.map(key => group.items.find(entry => entry.key === key)) : [item];
        sources.forEach(entry => seen.add(entry.key));
        const entries = sources.flatMap(source => preparationRows(source).map(entry => ({ ...entry, cellLabel: pair?.label === '泳装' ? source.label.replace(/^(JT|QX) /, '') : '' })));
        const shared = entries[0].shared;
        const legacy = sources.filter(source => preparationRows(source).length > 1).map(source => `<details class="legacy-preparation" data-legacy-prep="${escapeHtml(source.key)}" hidden><summary>旧记录</summary><p></p></details>`).join('');
        const name = pair?.label || item.label;
        const [, title, detail] = /^(.*)（([^（）]+)）$/.exec(name) || [null, name];
        const notes = [...new Set([detail, ...sources.map(source => source.note)].filter(Boolean))];
        return `<tr class="preparation-entry"><th scope="row"><span class="packing-name">${escapeHtml(title)}</span>${notes.map(note => `<small class="packing-description">${escapeHtml(note)}</small>`).join('')}${shared ? `<span class="shared-by">共用 ${choice(`<select data-owner="${escapeHtml(item.key)}" aria-label="${escapeHtml(item.label)}负责人"><option value="JT">JT</option><option value="QX">QX</option></select>`, 'assignee')}</span>` : ''}${legacy}</th>${['JT', 'QX'].map(owner => `<td class="preparation-cell" data-column="${owner}">${entries.filter(entry => (entry.shared ? 'JT' : entry.owner) === owner).map(packingItem).join('')}<span class="preparation-empty">${shared ? '共用' : '—'}</span></td>`).join('')}</tr>`;
      }).join('');
      return `<div class="check-group preparation-group"><table class="preparation-table" aria-label="${escapeHtml(group.group)}"><colgroup><col class="preparation-label-col"><col><col></colgroup><thead><tr><th scope="col" class="prep-category">${escapeHtml(group.group)}</th><th scope="col" data-column="JT">JT</th><th scope="col" data-column="QX">QX</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }).join('');
    const owners = ['JT', 'QX'];
    const todoColumns = owners.map(owner => trip.todos.flatMap(group => group.items.filter(item => (item.owner || group.owner) === owner)));
    const todoRows = Array.from({ length: Math.max(...todoColumns.map(items => items.length)) }, (_, index) => `<tr>${owners.map((owner, column) => `<td data-column="${owner}">${todoColumns[column][index] ? checkItem(todoColumns[column][index], owner) : '<span class="preparation-empty">—</span>'}</td>`).join('')}</tr>`).join('');
    $('#todoGroups').innerHTML = `<div class="check-group preparation-group"><table class="preparation-table todo-table"><caption>出发前待办</caption><thead><tr>${owners.map(owner => `<th scope="col" data-column="${owner}">${owner}</th>`).join('')}</tr></thead><tbody>${todoRows}</tbody></table></div>`;
    packingCards = new Map($$('[data-preparation-key]').map(card => [card.dataset.preparationKey, card]));
    packingFilter = createPreparationFilter($('#packingGroups'), true);
    todoFilter = createPreparationFilter($('#todoGroups'), false);
  }

  function renderBudgetAndMemories() {
    $('#budgetList').innerHTML = trip.budget.items.map(item => `<div class="budget-row"><label for="budget-${escapeHtml(item.key)}">${escapeHtml(item.label)}</label><input id="budget-${escapeHtml(item.key)}" type="number" inputmode="decimal" min="0" max="10000000" step="0.01" class="budget-input" data-budget="${escapeHtml(item.key)}" placeholder="${item.defaultCny === null ? '待录入' : ''}"></div>`).join('');
    $('#budgetNote').textContent = trip.hotels.bangkok.status === 'confirmed'
      ? '曼谷酒店 · 2 晚'
      : `${trip.budget.note}选定曼谷酒店草稿后会按 ${trip.hotels.bangkok.nights} 晚自动计入。`;
    $('#memoryGrid').innerHTML = trip.memoryPrompts.map(item => `<div class="memory-card"><h4><label for="note-${escapeHtml(item.key)}">${escapeHtml(item.title)}</label></h4><textarea id="note-${escapeHtml(item.key)}" maxlength="5000" data-note="${escapeHtml(item.key)}" placeholder="${escapeHtml(item.placeholder)}"></textarea></div>`).join('');
  }

  const preparationBlocked = key => /未到货|待收货|未收到|没收到|未确认|待确认|未完成|还没|尚未|待填写|待办理/.test(state.notes[`prep:${key}`] || '');
  function clearReview(key) {
    state.checks[`review:${key}`] = false;
    saveState('checks', `review:${key}`);
  }

  function bindState() {
    $$('select[data-owner]').forEach(select => {
      select.addEventListener('change', () => {
        state.notes[`owner:${select.dataset.owner}`] = select.value;
        state.checks[`review:${select.dataset.owner}`] = false;
        saveState('notes', `owner:${select.dataset.owner}`);
        saveState('checks', `review:${select.dataset.owner}`);
        updateProgress();
      });
    });
    $$('select[data-packing-status]').forEach(select => {
      const item = packingEntries(trip).find(entry => entry.key === select.dataset.packingStatus);
      const selected = state.packingStates[select.dataset.packingStatus] ?? item?.status ?? '';
      select.value = packingLabels[selected] ? selected : '';
      select.dataset.state = select.value || 'unset';
      select.addEventListener('change', () => {
        state.packingStates[select.dataset.packingStatus] = select.value;
        select.dataset.state = select.value || 'unset';
        saveState('packingStates', select.dataset.packingStatus);
        clearReview(select.dataset.packingStatus);
        updateProgress();
      });
    });
    $$('input[type=checkbox][data-key]').forEach(input => {
      input.checked = Boolean(state.checks[input.dataset.key]);
      input.addEventListener('change', () => {
        state.checks[input.dataset.key] = input.checked;
        if (!input.dataset.review && !input.checked && input.closest('#packingGroups')) {
          const reviewKey = `review:${input.dataset.key}`;
          state.checks[reviewKey] = false;
          saveState('checks', reviewKey);
        }
        saveState('checks', input.dataset.key);
        updateProgress();
      });
    });
    $$('textarea[data-note]').forEach(textarea => {
      textarea.value = state.notes[textarea.dataset.note] || '';
      textarea.addEventListener('input', () => {
        state.notes[textarea.dataset.note] = textarea.value;
        saveState('notes', textarea.dataset.note);
        if (textarea.closest('#packingGroups') && textarea.dataset.note.startsWith('prep:')) clearReview(textarea.dataset.note.slice(5));
        updateProgress();
      });
    });
    $$('.hotel-card').forEach(card => card.querySelector('.select-hotel').addEventListener('click', () => {
      state.hotel = card.dataset.hotel;
      state.hotelPrice = Number(card.dataset.price);
      state.budgets.bkkhotel = state.hotelPrice * trip.hotels.bangkok.nights;
      saveState();
      $('#budget-bkkhotel').value = state.budgets.bkkhotel;
      renderHotelState();
      renderBudgetTotal();
      updateProgress();
    }));
    $$('.budget-input').forEach(input => {
      const key = input.dataset.budget;
      input.value = state.budgets[key] ?? '';
      input.addEventListener('input', () => {
        if (!input.validity.valid) { input.reportValidity(); return; }
        state.budgets[key] = input.value === '' ? '' : Number(input.value);
        saveState('budgets', key);
        renderBudgetTotal();
      });
    });
  }

  function renderHotelState() {
    if (trip.hotels.bangkok.status === 'confirmed') return;
    $$('.hotel-card').forEach(card => {
      const selected = card.dataset.hotel === state.hotel;
      card.classList.toggle('selected', selected);
      card.querySelector('.select-hotel').textContent = selected ? '✓ 本机已试选' : '本机试选';
    });
    const row = $('[data-status-key="bangkokHotel"]');
    const mini = $('[data-mobile-status-key="bangkokHotel"] span');
    const pill = $('#bangkokHotelPill');
    if (state.hotel) {
      row.querySelector('.status-summary').textContent = `${state.hotel} · 参考 ${money(state.hotelPrice)}/晚`;
      row.querySelector('.badge').textContent = '本机试选';
      row.querySelector('.badge').className = 'badge ok';
      mini.textContent = state.hotel;
      pill.textContent = `✓ 曼谷酒店草稿：${state.hotel}`;
      pill.className = 'pill ok';
    } else {
      row.querySelector('.status-summary').textContent = '待选择';
      row.querySelector('.badge').textContent = '待定';
      row.querySelector('.badge').className = 'badge warn';
      mini.textContent = '待定';
      pill.textContent = '○ 曼谷酒店待定';
      pill.className = 'pill warn';
    }
  }

  function renderBudgetTotal() {
    $('#budgetTotal').textContent = money(Object.values(state.budgets).reduce((sum, value) => sum + Number(value || 0), 0));
  }

  function updateProgress() {
    let needed = 0;
    let done = 0;
    $$('[data-prep-hint]').forEach(node => {
      const key = node.dataset.prepHint;
      const blocked = preparationBlocked(key);
      const details = node.closest('details');
      const summary = details.querySelector('summary');
      details.classList.toggle('has-note', Boolean(state.notes[`prep:${key}`]));
      const label = blocked ? '备注待办' : state.notes[`prep:${key}`] ? '有备注' : '备注';
      if (summary.textContent !== label) summary.textContent = label;
      summary.classList.toggle('prep-blocked', blocked);
      summary.setAttribute('aria-label', label + ' · ' + details.querySelector('textarea').getAttribute('aria-label'));
      node.textContent = blocked && state.checks[key] ? '请更新未完成的备注' : '';
    });
    const tasks = $$('#todoGroups input[data-key]');
    let tasksDone = 0;
    for (const input of tasks) {
      const complete = input.checked && !preparationBlocked(input.dataset.key);
      input.closest('.task-with-note').classList.toggle('is-pending', !complete);
      if (complete) tasksDone++;
    }
    $$('[data-legacy-prep]').forEach(node => {
      const key = node.dataset.legacyPrep;
      const text = [state.checks[key] ? '之前已共同勾选' : '', packingLabels[state.packingStates[key]] || '', state.notes[`prep:${key}`] || ''].filter(Boolean).join(' · ');
      node.hidden = !text;
      node.querySelector('p').textContent = text;
    });
    let confirmed = 0;
    for (const item of packingEntries(trip)) {
      const card = packingCards.get(item.key);
      const owner = item.shared ? (state.notes[`owner:${item.key}`] === 'QX' ? 'QX' : 'JT') : item.owner;
      const select = card.closest('tr')?.querySelector('[data-owner]');
      if (select) select.value = owner;
      if (item.shared) {
        const cell = card.closest('tr').querySelector(`[data-column="${owner}"]`);
        if (card.parentElement !== cell) cell.prepend(card);
        card.querySelector('input:not([data-review])').setAttribute('aria-label', `${owner} ${item.label}准备好了`);
        card.querySelector('select')?.setAttribute('aria-label', `${owner} ${item.label}的采购状态`);
        const note = card.querySelector('textarea');
        note.setAttribute('aria-label', `${owner} ${item.label}的准备备注`);
        const summary = card.querySelector('summary');
        summary.setAttribute('aria-label', summary.textContent + ' · ' + note.getAttribute('aria-label'));
      }
      const review = card.querySelector('[data-review]');
      const status = card.querySelector('select[data-packing-status]')?.value;
      const checked = state.checks[item.key] === true;
      const required = status !== 'not_needed' && (status !== 'optional' || checked);
      const ready = required && checked && !preparationBlocked(item.key);
      if (required) needed++;
      if (ready) done++;
      review.checked = ready && state.checks[`review:${item.key}`] === true;
      review.disabled = !editingEnabled || !ready;
      review.setAttribute('aria-label', `${owner === 'JT' ? 'QX' : 'JT'}确认 ${item.label}`);
      card.querySelector('[data-review-label]').textContent = `${owner === 'JT' ? 'QX' : 'JT'}确认`;
      if (review.checked) confirmed++;
      card.classList.toggle('is-ready', ready);
      card.classList.toggle('needs-review', ready && !review.checked);
      card.classList.toggle('is-pending', required && !ready);
      card.classList.toggle('is-skipped', status === 'not_needed');
    }
    for (const control of $$('.prep-choice select')) {
      control.nextElementSibling.textContent = control.selectedOptions[0]?.textContent || '';
      if (control.hasAttribute('data-owner')) control.parentNode.dataset.person = control.value;
    }
    packingFilter();
    todoFilter();
    $('#readinessNote').textContent = cloud?.key ? `已备 ${done}/${needed} · 已确认 ${confirmed} · 待办 ${tasksDone}/${tasks.length}` : '';
    const percent = needed ? Math.round(done / needed * 100) : 0;
    const row = $('[data-status-key="packing"]');
    row.querySelector('.status-summary').textContent = `已完成 ${done} / ${needed}`;
    row.querySelector('.badge').textContent = `${percent}%`;
    $('[data-mobile-status-key="packing"] span').textContent = `${percent}%`;
    const majorDone = 2 + (trip.hotels.bangkok.status === 'confirmed' || state.hotel ? 1 : 0);
    const overall = Math.round(((majorDone / 3) * .55 + (percent / 100) * .45) * 100);
    $('#overallPct').textContent = `整体约 ${overall}%`;
  }

  function stageLabel(mode) {
    return mode === 'live' ? '当前：旅途中' : mode === 'memory' ? '当前：纪念册' : '当前：准备期';
  }

  function setMode(mode, persist = true) {
    state.mode = mode;
    if (persist) saveState();
    $$('.mode-btn').forEach(button => button.classList.toggle('active', button.dataset.mode === mode));
    $('#memoryHero').classList.toggle('active', mode === 'memory');
    $('#liveCard').classList.toggle('active', mode === 'live');
    if ($('#preparation')) $('#preparation').hidden = mode !== 'plan';
    $('#mobileStage').textContent = stageLabel(mode);
    if (mode === 'live') renderLive();
    if ($('#tripJournal') && mode === 'memory') activatePanel('memories');
  }

  function shanghaiDate(date) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function renderLive() {
    const now = new Date();
    const start = new Date(`${trip.dates.start}T00:00:00+08:00`);
    const end = new Date(`${trip.dates.end}T23:59:59+08:00`);
    $('#liveDate').textContent = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    if (now < start) {
      $('#countdownPill').textContent = `距离出发 ${Math.max(1, Math.ceil((start - now) / 86400000))} 天`;
      $('#liveContent').innerHTML = '<div class="live-now"><b>还没出发。</b><br>先把酒店、护照、保险和打包收尾。</div>';
      return;
    }
    if (now > end) {
      if (trip.status === 'live') {
        $('#countdownPill').textContent = 'Live · 返程待确认';
        $('#liveContent').innerHTML = '<div class="live-now"><b>返程待确认</b><br>等返程后，再补上最后一段。</div>';
        return;
      }
      $('#countdownPill').textContent = '旅行已结束';
      $('#liveContent').innerHTML = `<div class="live-now"><b>${escapeHtml(trip.number)} 已完成。</b><br>切到 Memory，把照片、花费和两个人的评价补进去。</div>`;
      return;
    }
    const today = shanghaiDate(now);
    const item = trip.itinerary.find(entry => `${trip.dates.start.slice(0, 4)}-${entry.date.replace('.', '-')}` === today);
    $('#countdownPill').textContent = 'Live';
    $('#liveContent').innerHTML = `<div class="live-now"><b>${escapeHtml(item?.liveTitle || '自由日')}</b><br>${escapeHtml(item?.liveDetail || '按当天状态走。')}</div>`;
  }

  function activatePanel(name, shouldScroll = false) {
    $$('.plan-tab').forEach(button => button.classList.toggle('active', button.dataset.panel === name));
    $$('.panel').forEach(panel => panel.classList.toggle('active', panel.id === `panel-${name}`));
    $$('.mobile-nav button').forEach(button => button.classList.toggle('active', button.dataset.panel === name));
    if (shouldScroll) $('#planner').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bindNavigation() {
    $$('.mode-btn').forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
    $$('.plan-tab').forEach(button => button.addEventListener('click', () => activatePanel(button.dataset.panel)));
    $$('[data-jump-panel]').forEach(button => button.addEventListener('click', () => activatePanel(button.dataset.jumpPanel, true)));
    $$('.mobile-nav button').forEach(button => button.addEventListener('click', () => {
      if (button.dataset.action === 'overview') {
        $$('.mobile-nav button').forEach(item => item.classList.toggle('active', item === button));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else activatePanel(button.dataset.panel, true);
    }));
    $('#printBtn').addEventListener('click', () => window.print());
    $('#resetBtn').addEventListener('click', () => cloud?.logout());
  }

  function applyCloudState(remote) {
    state.checks = { ...remote.checks };
    state.packingStates = { ...remote.packingStates };
    state.notes = { ...remote.notes };
    state.budgets = { ...defaultBudgets, ...remote.budgets };
    $$('input[type=checkbox][data-key]').forEach(input => { input.checked = state.checks[input.dataset.key] === true; });
    $$('select[data-packing-status]').forEach(select => {
      const item = packingEntries(trip).find(item => item.key === select.dataset.packingStatus);
      const value = state.packingStates[select.dataset.packingStatus] ?? item?.status ?? '';
      select.value = packingLabels[value] ? value : '';
      select.dataset.state = select.value || 'unset';
    });
    $$('textarea[data-note]').forEach(input => {
      const value = state.notes[input.dataset.note] || '';
      if (input.value !== value) input.value = value;
    });
    $$('.budget-input').forEach(input => {
      const value = String(state.budgets[input.dataset.budget] ?? '');
      if (input.value !== value) input.value = value;
    });
    renderBudgetTotal();
    updateProgress();
  }

  function editable(enabled) {
    editingEnabled = enabled;
    $$('.preparation-note').forEach(node => { node.hidden = !enabled; });
    $$('input[data-key],select[data-packing-status],select[data-owner],textarea[data-note],.budget-input,.select-hotel,#resetBtn').forEach(input => { input.disabled = !enabled; });
    $$('[data-review]').forEach(input => { input.disabled = !enabled || state.checks[input.dataset.review] !== true || preparationBlocked(input.dataset.review); });
  }

  function getLegacyPatch(legacy) {
    const patch = { checks: {}, packingStates: {}, notes: {}, budgets: {} };
    const keys = new Set([...trip.packing, ...trip.todos].flatMap(group => group.items.map(item => item.key)));
    for (const [key, value] of Object.entries(legacy.checks)) if (keys.has(key) && value === true) patch.checks[key] = true;
    for (const item of trip.packing.flatMap(group => group.items)) {
      const value = legacy.packingStates[item.key];
      if (item.kind !== 'task' && (value === '' || packingLabels[value]) && value !== (item.status || '')) patch.packingStates[item.key] = value;
    }
    for (const item of trip.memoryPrompts) if (typeof legacy.notes[item.key] === 'string' && legacy.notes[item.key]) patch.notes[item.key] = legacy.notes[item.key];
    for (const item of trip.budget.items) {
      const value = legacy.budgets[item.key];
      if (value !== defaultBudgets[item.key] && (value === '' || typeof value === 'number' && Number.isFinite(value) && value >= 0)) patch.budgets[item.key] = value;
    }
    return patch;
  }

  async function setupCloud() {
    const { TripCloudSync } = await import('./cloud-sync.mjs?v=20261213-r1');
    const configResponse = await fetch(new URL('./cloud-config.json', new URL('../../app.js', location.href)), { cache: 'no-store' });
    if (!configResponse.ok) throw new Error('云端配置读取失败');
    const config = await configResponse.json();
    const legacyCount = Object.values(legacyPatch).reduce((sum, values) => sum + Object.keys(values).length, 0);
    const labels = Object.fromEntries([
      ...packingEntries(trip).flatMap(item => [{key:item.key,label:`${item.owner} ${item.label}`},{key:`review:${item.key}`,label:`${item.label}互相确认`},{key:`prep:${item.key}`,label:`${item.owner} ${item.label}备注`},{key:`owner:${item.key}`,label:`${item.label}负责人`}]),
      ...trip.packing.flatMap(group => group.items), ...trip.todos.flatMap(group => group.items),
      ...[...trip.packing, ...trip.todos].flatMap(group => group.items.map(item => ({ key: `prep:${item.key}`, label: `${item.label}备注` }))),
      ...trip.budget.items, ...trip.memoryPrompts.map(item => ({ key: item.key, label: item.title }))
    ].map(item => [item.key, item.label]));
    const { createAlbum } = await import('./photo-album.mjs?v=20261213-r1');
    const album = createAlbum({ root: $('#photoAlbum'), apiBase: config.apiBase, trip, getKey: () => cloud?.key || '' });
    cloud = new TripCloudSync({
      apiBase: config.apiBase, tripId: trip.id, onChange: applyCloudState, onEditable: editable,
      onStatus: info => {
        album.setAuth(info.loggedIn);
        $('#cloudStatus').textContent = info.message;
        $('#cloudBar').classList.toggle('login-feedback', info.kind === 'signedout' && info.feedback);
        $('#cloudBar').dataset.status = info.kind;
        $('#cloudLoginPanel').hidden = info.loggedIn || info.kind === 'disabled';
        $('#cloudActions').hidden = !info.loggedIn;
        $('#cloudImport').hidden = !legacyCount || info.imported;
        $('#cloudConflict').hidden = !info.conflicts.length;
        $('#cloudConflictNames').textContent = info.conflicts.map(item => labels[item.key] || item.key).join('、');
        $('#cloudLogin').disabled = info.kind === 'loading' || info.kind === 'saving';
      }
    });
    $('#cloudLoginForm').addEventListener('submit', async event => {
      event.preventDefault();
      if (await cloud.login($('#cloudKey').value, $('#cloudRemember').checked)) $('#cloudKey').value = '';
    });
    $('#cloudRefresh').addEventListener('click', () => cloud.sync());
    $('#cloudLogout').addEventListener('click', () => cloud.logout());
    $('#cloudUseRemote').addEventListener('click', () => cloud.resolveConflicts(true));
    $('#cloudUseLocal').addEventListener('click', () => cloud.resolveConflicts(false));
    $('#cloudImport').addEventListener('click', () => {
      const conflicts = [];
      for (const [group, values] of Object.entries(legacyPatch)) for (const [key, value] of Object.entries(values)) {
        if (Object.hasOwn(cloud.current[group], key) && cloud.current[group][key] !== value) conflicts.push(labels[key] || key);
      }
      const message = `将导入本浏览器的 ${legacyCount} 项旧记录。${conflicts.length ? `以下项目会以旧记录替换云端内容：${conflicts.join('、')}。` : ''}是否导入？`;
      if (confirm(message)) cloud.importLegacy(legacyPatch);
    });
    await cloud.start();
  }

  async function init() {
    const { loadTrip } = await import('./trip-data.mjs?v=20261213-r1');
    trip = await loadTrip(source);
    ({ preparationRows, packingEntries } = await import('./sync-core.mjs?v=20261013-r1'));
    if (!trip.id || !trip.dates || !trip.hotels) throw new Error('Trip Data 结构不完整');
    defaultBudgets = Object.fromEntries(trip.budget.items.map(item => [item.key, item.defaultCny ?? '']));
    const legacy = readState(defaultBudgets);
    legacyPatch = getLegacyPatch(legacy);
    const defaultMode = trip.status === 'live' ? 'live' : trip.status === 'memory' ? 'memory' : 'plan';
    state = { mode: defaultMode, hotel: '', hotelPrice: 0, checks: {}, packingStates: {}, notes: {}, budgets: { ...defaultBudgets } };
    try { state.mode = [localStorage.getItem('jtqx-global-trips-mode'), legacy.mode, defaultMode].find(mode => ['plan', 'live', 'memory'].includes(mode)); } catch { /* Use the trip stage when browser storage is unavailable. */ }
    renderHeader();
    renderStatus();
    renderTimeline();
    renderPreparation();
    renderItinerary();
    renderHotels();
    renderPackingAndTodos();
    renderBudgetAndMemories();
    bindState();
    bindNavigation();
    renderHotelState();
    renderBudgetTotal();
    updateProgress();
    setMode(state.mode, false);
    editable(false);
    document.documentElement.dataset.ready = 'true';
    try { await setupCloud(); } catch {
      $('#cloudStatus').textContent = '暂时无法连接云端，请刷新重试；原有本机记录仍保留';
      $('#cloudBar').dataset.status = 'error';
    }
  }

  init().catch(error => {
    console.error(error);
    $('#appError').hidden = false;
    const retry = document.createElement('button');
    retry.textContent = '重新加载';
    retry.onclick = () => location.reload();
    $('#appError').textContent = '行程暂时打不开。';
    $('#appError').append(retry);
    $('.shell').prepend($('#appError'));
  });
})();
