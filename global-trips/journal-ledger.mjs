// Integer cents keep the imported ledger's two currencies precise.
export function toCnyCents(row, rate) {
  if (row.amount === null || row.amount === '' || !Number.isFinite(row.amount) || row.amount < 0) return null;
  if (!['CNY','THB'].includes(row.currency) || !Number.isFinite(rate) || rate <= 0 || rate > 1) return null;
  const cents = Math.round(row.amount * 100);
  if (!Number.isSafeInteger(cents)) return null;
  if (row.currency === 'CNY') return cents;
  // Keep the rate in decimal units until the last division (e.g. ฿42.50 × 0.19).
  const scale = 10 ** (String(rate).split('.')[1]?.length || 0);
  const units = Math.round(rate * scale);
  if (units && Number.isSafeInteger(cents * units)) return Math.round(cents * units / scale);
  return Math.round(cents * rate);
}


// Upgrade known seed fields while preserving local edits and custom rows.
export function migrateLedgerRows(rows, data) {
  const removed = new Set(data.migration?.removedIds || []);
  const current = new Map(data.rows.map(row => [row.id, row]));
  return rows.filter(row => !removed.has(row.id)).map(row => {
    const before = data.migration?.previous?.[row.id];
    const next = current.get(row.id);
    if (!before || !next) return {...row};
    const result = {...row};
    for (const key of Object.keys(next)) {
      if (row[key] === before[key]) result[key] = next[key];
    }
    return result;
  });
}


// Shared by the section headings and the category picker.
const categoryIcons = {
  餐饮:'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 21V3c-3 1-5 5-5 10h5',
  交通:'M4 11l2-6h12l2 6m-16 0h16l1 2v5H3v-5zM5 18v2m14-2v2M6 14h2m8 0h2',
  住宿:'M3 4v16m18 0V11a3 3 0 0 0-3-3h-7v7H3m8 0h10M8 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  购物:'M5 7h14l2 14H3zM9 10V6a3 3 0 0 1 6 0v4',
  体验:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  行前采购:'M5 6h14v14H5zM9 6V3h6v3m-6 4v6m6-6v6m-8 4v1m10-1v1',
  其他:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm14-1v9m-4-4.5h8',
  大项:'M4 3h16v18l-4-2-4 2-4-2-4 2zM8 8h8m-8 4h6'
};
function categoryIcon(category) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', categoryIcons[category] || categoryIcons.其他);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(path);
  return svg;
}
function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
const categoryName = category => category === '大项' ? '机票与酒店' : category;

export function mountLedger(root, data){
  const seed=data.rows;
  const key='jtqx-trip001-memory-budget-20261011-v4';
  const statuses={contract:'合同价',estimate:'估算',stated:'本人报金额',lower:'下界/约数',reference:'参考估算',unconfirmed:'未确认支付',missing:'待补',paid:'实际支付',likely:'待核归属',duplicate:'重复参考（不计入）'};
  const order=['大项','交通','住宿','体验','餐饮','购物','行前采购','其他','待核项目','待补'];
  const initialRate = data.exchangeRateTHBtoCNY ?? .2;
  let rows = seed.map(row => ({...row})), rate = initialRate;
  const body = root.querySelector('#journal-ledgerBody');
  const search = root.querySelector('#journal-search');
  const matches = root.querySelector('#journal-matches');
  const saveState = root.querySelector('#journal-saveState');
  const addStatus = root.querySelector('#journal-addStatus');
  const fx = root.querySelector('#journal-fxRate');
  const views = new Map();
  const money = cents => '¥' + (cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const convert = row => toCnyCents(row, rate);
  const counted = row => row.included && row.status !== 'duplicate';
  const showWarning = message => {
    saveState.textContent = message;
    saveState.classList.add('save-warning');
  };
  let snapshot, unreadable = false;
  try {
    snapshot = localStorage.getItem(key);
    if (snapshot !== null) {
      const old = JSON.parse(snapshot);
      if (!Array.isArray(old.rows) || !old.rows.every(r => r && typeof r.id === 'string' && typeof r.item === 'string' &&
          ['CNY','THB'].includes(r.currency) && (r.amount === null || Number.isFinite(r.amount) && r.amount >= 0))) {
        throw new Error('Invalid ledger');
      }
      rows = old.revision === data.revision ? old.rows : migrateLedgerRows(old.rows, data);
      if (Number(old.rate) > 0 && Number(old.rate) <= 1) rate = Number(old.rate);
      if (old.revision !== data.revision) localStorage.setItem(key + '-before-r3', snapshot);
    }
  } catch {
    unreadable = true;
    showWarning('无法读取本机账本，修改请导出备份');
  }
  fx.value = rate;
  function save() {
    addStatus.textContent = '';
    if (unreadable) return false;
    try {
      if (localStorage.getItem(key) !== snapshot) {
        showWarning('另一页面已改账本。本页未保存，请导出后刷新。');
        return false;
      }
      const next = JSON.stringify({ rows, rate, revision: data.revision, lastEditedAt: new Date().toISOString() });
      localStorage.setItem(key, next);
      snapshot = next;
      saveState.textContent = '已保存到本机';
      saveState.classList.remove('save-warning');
      return true;
    } catch {
      showWarning('未能保存到本机，请导出备份');
      return false;
    }
  }
  const sections = new Map();
  const find = root.querySelector('#journal-find');
  const searchBox = root.querySelector('#journal-searchBox');
  function filterRows() {
    const query = search.value.trim().toLowerCase();
    let count = 0, subtotal = 0;
    for (const [category, section] of sections) {
      let groupTotal = 0, visible = 0;
      for (const row of section.rows) {
        const matched = !query || [row.item, category, categoryName(category), row.note]
          .some(value => String(value ?? '').toLowerCase().includes(query));
        views.get(row).hidden = !matched;
        if (!matched) continue;
        visible++;
        if (counted(row)) groupTotal += convert(row) ?? 0;
      }
      section.heading.hidden = !visible;
      section.total.textContent = money(groupTotal);
      subtotal += groupTotal;
      count += visible;
    }
    matches.textContent = !query ? '' : count ? `${count} 笔匹配 · 小计 ${money(subtotal)}` : '没找到这笔花费，换个关键词试试。';
  }
  function toggleSearch(show) {
    searchBox.hidden = !show;
    find.setAttribute('aria-expanded', String(show));
    if (show) {
      search.focus({preventScroll:true});
      search.scrollIntoView({block:'nearest'});
    }
    else {
      search.value = '';
      filterRows();
      find.focus({preventScroll:true});
    }
  }
  find.onclick = () => toggleSearch(searchBox.hidden);
  search.addEventListener('input', filterRows);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); toggleSearch(false); }
  });

  function render() {
    body.replaceChildren();
    views.clear();
    sections.clear();
    for (const category of new Set([...order, ...rows.map(r => r.category)])) {
      const group = rows.filter(r => r.category === category);
      if (!group.length) continue;
      const heading = element('h4', 'expense-group');
      const total = element('span');
      heading.append(categoryIcon(category), categoryName(category), total);
      sections.set(category, {heading, total, rows:group});
      body.append(heading);
      for (const row of group) {
        const entry = element('button', 'expense-row');
        entry.type = 'button';
        entry.dataset.expenseId = row.id;
        entry.setAttribute('aria-haspopup', 'dialog');
        entry.title = '查看或编辑花费';
        entry.classList.toggle('unincluded', !counted(row));
        const name = element('span', 'expense-label', row.item);
        const amount = convert(row);
        const value = element('strong', 'expense-value', amount === null ? '待填' : money(amount));
        if (row.currency === 'THB' && amount !== null) {
          value.append(element('small', '', '฿' + row.amount.toLocaleString('zh-CN', {minimumFractionDigits:Number.isInteger(row.amount) ? 0 : 2, maximumFractionDigits:2})));
        }
        const badge = !counted(row) ? '未计入' : ['estimate','lower','reference'].includes(row.status) ? '估算' : '';
        if (badge) name.append(element('small', '', badge));
        if (row.note) name.append(element('span', 'expense-print-note', row.note));
        entry.append(name, value);
        entry.onclick = () => openEditor(row);
        views.set(row, entry);
        body.append(entry);
      }
    }
    refreshTotals();
  }
  function refreshTotals() {
    filterRows();
    const considered=rows.filter(r=>counted(r)&&convert(r)!==null);
    const major=considered.filter(r=>r.category==='大项').reduce((s,r)=>s+convert(r),0);
    const other=considered.filter(r=>r.category!=='大项').reduce((s,r)=>s+convert(r),0);
    root.querySelector('#journal-'+'majorTotal').textContent=money(major);
    root.querySelector('#journal-'+'otherTotal').textContent=money(other);
    root.querySelector('#journal-'+'grandTotal').textContent=money(major+other);
    root.querySelector('#journal-'+'footerTotal').textContent=money(major+other);
    root.querySelector('#journal-'+'countNotice').textContent=rows.length+' 笔';
    const groups = [
      {name:'交通', color:'#457f9c', test:r => r.category === '交通' || (r.category === '大项' && r.id === 'air')},
      {name:'住宿', color:'#63aa9a', test:r => r.category === '住宿' || (r.category === '大项' && ['ozen','fourpoints'].includes(r.id))},
      {name:'机票与酒店', color:'#558881', test:r => r.category === '大项'},
      {name:'餐饮', color:'#dba875', test:r => r.category === '餐饮'},
      {name:'采购', color:'#b57f9d', test:r => r.category === '购物' || r.category === '行前采购'},
      {name:'体验及其他', color:'#8d8b9f', test:() => true}
    ];
    let cum=0;const stops=[];const legend=root.querySelector('#journal-'+'spendLegend');legend.replaceChildren();
    groups.forEach(g=>{const subset=considered.filter(r=>g.test(r)&&!groups.slice(0,groups.indexOf(g)).some(prev=>prev.test(r)));const val=subset.reduce((s,r)=>s+convert(r),0);if(!val)return;const pct=100*val/(major+other);stops.push(`${g.color} ${cum}% ${cum+pct}%`);cum+=pct;const line=document.createElement('div');line.className='legend-line';line.innerHTML=`<span class="legend-dot" style="background:${g.color}"></span><strong>${g.name}</strong><span>${money(val)}</span><em>${pct.toFixed(1)}%</em>`;legend.appendChild(line)});
    root.querySelector('#journal-'+'spendDonut').style.background=stops.length?'conic-gradient('+stops.join(',')+')':'#dbe8ea';root.querySelector('#journal-'+'donutTotal').textContent=money(major+other);

  }
  fx.onchange = () => {
    if (!fx.reportValidity()) { fx.value = rate; return; }
    rate = Number(fx.value);
    render();
    save();
  };
  const form = root.querySelector('#journal-newExpense');
  const editor = root.querySelector('#journal-editor');
  const add = root.querySelector('#journal-addRow');
  const field = name => form.elements.namedItem(name);
  let editing = null;
  function openEditor(row = null) {
    editing = row;
    form.reset();
    root.querySelector('#journal-editorTitle').textContent = row ? '编辑花费' : '记一笔';
    form.querySelector('[type=submit]').textContent = row ? '保存修改' : '保存';
    field('amount').required = !row;
    field('amount').value = row?.amount ?? '';
    field('currency').value = row?.currency ?? 'CNY';
    field('item').value = row?.item ?? '';
    field('note').value = row?.note ?? '';
    field('included').checked = row ? counted(row) : true;
    const picker = form.querySelector('.expense-categories');
    picker.replaceChildren();
    const categories = new Set(Object.keys(categoryIcons));
    if (row?.category) categories.add(row.category);
    for (const name of categories) {
      const label = element('label');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = 'category';
      radio.value = name;
      radio.checked = name === (row?.category || '餐饮');
      label.append(radio, categoryIcon(name), categoryName(name));
      picker.append(label);
    }
    // Old rows may have a contract price or another basis unavailable on new entries.
    const basis = field('status');
    basis.replaceChildren();
    for (const key of new Set(['paid', 'estimate', ...(row ? Object.keys(statuses) : []), row?.status])) {
      if (key) basis.add(new Option(statuses[key] || key, key));
    }
    basis.value = row?.status || 'paid';
    refreshDraft();
    // Inspect an existing receipt without raising a phone keyboard.
    field('amount').autofocus = !row;
    editor.showModal();
    editor.scrollTop = 0;
    const initial = row ? root.querySelector('#journal-editorTitle') : field('amount');
    initial.focus({preventScroll:true});
  }
  function refreshDraft() {
    const duplicate = field('status').value === 'duplicate';
    if (duplicate) field('included').checked = false;
    field('included').disabled = duplicate;
    const currency = field('currency').value;
    const amount = field('amount').valueAsNumber;
    const converted = toCnyCents({currency,amount},rate);
    root.querySelector('#journal-symbol').textContent = currency === 'THB' ? '฿' : '¥';
    root.querySelector('#journal-conversion').textContent = currency !== 'THB' ? '' :
      (converted == null ? '' : '约 ' + money(converted) + ' · ') + '1 泰铢 = ' + rate + ' 元';
  }
  add.onclick = () => openEditor();
  root.querySelector('#journal-cancelExpense').onclick = () => editor.close();
  form.addEventListener('input', refreshDraft);
  form.addEventListener('change', refreshDraft);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!editor.open || !form.reportValidity()) return;
    const item = field('item').value.trim();
    const amount = field('amount').value === '' ? null : field('amount').valueAsNumber;
    if (!item || (amount !== null && (!Number.isFinite(amount) || amount < 0))) return;
    const row = editing || {id:'custom_' + crypto.randomUUID()};
    const status = field('status').value;
    Object.assign(row, {
      item, amount,
      category:field('category').value, currency:field('currency').value,
      status:status === 'missing' && amount !== null ? 'stated' : status,
      included:field('included').checked && status !== 'duplicate',
      note:field('note').value.trim()
    });
    editor.close();
    if (!editing) {
      rows.push(row);
      search.value = '';
    }
    render();
    if (save()) addStatus.textContent = (editing ? '已更新' : '已新增') + '「' + item + '」';
    const target = views.get(row);
    if (editing) (target.hidden ? search : target).focus({preventScroll:true});
    else add.focus({preventScroll:true});
  });
  function download(text,file,type){const blob=new Blob([text],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
  root.querySelector('#journal-'+'exportJson').onclick=()=>download(JSON.stringify({tripId:'2026-maldives-bangkok',exportedAt:new Date().toISOString(),exchangeRateTHBtoCNY:rate,rows},null,2),'Trip001_预算账本.json','application/json');
  root.querySelector('#journal-'+'exportCsv').onclick=()=>{const h=['category','item','amount','currency','status','included','note'];const lines=[h.join(','),...rows.map(r=>h.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(','))];download('\ufeff'+lines.join('\n'),'Trip001_预算账本.csv','text/csv;charset=utf-8')};
  root.querySelector('#journal-'+'resetBudget').onclick=()=>{if(confirm('还原至最初填写的旅行预算吗？当前修改会被覆盖。')){rows=seed.map(r=>({...r}));rate=initialRate;fx.value=rate;search.value='';render();save()}};
  render();
}
