import { loadTrip } from './trip-data.mjs?v=20261213-r1';

// A failed ledger request must not prevent reading a day's story (or vice versa).
async function read(url, json = false) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${url} (${response.status})`);
  return json ? response.json() : response.text();
}

async function loadSection(root, name, load) {
  try {
    await load();
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = name + '暂时打不开。';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '重新加载';
    retry.onclick = () => {
      retry.disabled = true;
      retry.textContent = '正在加载…';
      loadSection(root, name, load);
    };
    message.append(retry);
    root.replaceChildren(message);
  }
}

function enableViewer(journal) {
  const dialog = document.createElement('dialog');
  dialog.className = 'journal-lightbox';
  dialog.setAttribute('aria-label', '原图');
  dialog.innerHTML = `<div class="viewer-tools"><button aria-label="上一张">←</button>
    <span></span><button aria-label="下一张">→</button><button>关闭大图</button></div>
    <img alt=""><p aria-live="polite"></p>`;
  document.body.append(dialog);
  const [previous, next, close] = dialog.querySelectorAll('button');
  const image = dialog.querySelector('img');
  let group, index, start;
  function show(i) {
    index = (i + group.length) % group.length;
    const img = group[index];
    image.src = img.src;
    image.className = img.className;
    image.alt = img.alt;
    dialog.querySelector('p').textContent = img.closest('figure')?.querySelector('figcaption')?.textContent || img.alt;
    dialog.querySelector('span').textContent = (index + 1) + ' / ' + group.length;
    previous.disabled = next.disabled = group.length < 2;
    journal.dispatchEvent(new CustomEvent('journal-photo', { detail: img }));
  }
  previous.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  close.onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  dialog.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  };
  image.draggable = false;
  image.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) { start = null; return; }
    image.setPointerCapture(event.pointerId);
    start = event;
  };
  image.onpointercancel = () => { start = null; };
  image.onpointerup = event => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.4)) show(index - Math.sign(dx));
  };
  journal.querySelectorAll('img').forEach(img => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', `查看大图：${img.alt}`);
    const open = () => {
      const container = img.closest('.day-gallery, .gallery, .chapters, .photo-grid');
      group = container ? [...container.querySelectorAll('img')] : [img];
      show(group.indexOf(img));
      dialog.showModal();
    };
    img.addEventListener('click', open);
    img.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
    });
  });
}

const journal = document.querySelector('#tripJournal');
const ledger = document.querySelector('#tripLedger');
if (journal && ledger) {
  const config = async () => (await loadTrip(document.body.dataset.tripSource)).journal;
  loadSection(journal, '游记', async () => {
    journal.innerHTML = await read((await config()).content);
    enableViewer(journal);
    document.dispatchEvent(new Event('trip-journal-ready'));
  });
  loadSection(ledger, '账本', async () => {
    const { ledgerView, ledger: dataPath } = await config();
    const [view, data, { mountLedger }] = await Promise.all([
      read(ledgerView), read(dataPath, true), import('./journal-ledger.mjs?v=20261213-r2')
    ]);
    ledger.innerHTML = view;
    mountLedger(ledger, data);
  });
}
