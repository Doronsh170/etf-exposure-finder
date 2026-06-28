const state = {
  universe: [],
  sectorMap: [],
  metadata: null,
  query: '',
  results: []
};

const els = {
  searchInput: document.getElementById('searchInput'),
  clearBtn: document.getElementById('clearBtn'),
  quickTags: document.getElementById('quickTags'),
  modeNote: document.getElementById('modeNote'),
  typeFilter: document.getElementById('typeFilter'),
  exchangeFilter: document.getElementById('exchangeFilter'),
  curatedOnly: document.getElementById('curatedOnly'),
  results: document.getElementById('results'),
  resultTitle: document.getElementById('resultTitle'),
  resultCount: document.getElementById('resultCount'),
  universeTable: document.getElementById('universeTable'),
  statsCard: document.getElementById('statsCard'),
  summaryGrid: document.getElementById('summaryGrid')
};

const quickSearches = ['שבבים', 'תוכנה', 'סייבר', 'ביוטק', 'קריפטו', 'גרעין', 'בנקים', 'אנרגיה', 'QQQ', 'SMH', 'XBI'];

function normalize(value) {
  return String(value || '').toLowerCase().trim();
}

function cleanTicker(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('he-IL');
}

async function loadData() {
  const [universe, sectorMap, metadata] = await Promise.all([
    fetch('etf_universe_all.json').then(r => r.json()),
    fetch('sector_theme_map.json').then(r => r.json()),
    fetch('metadata.json').then(r => r.json())
  ]);
  state.universe = universe;
  state.sectorMap = sectorMap;
  state.metadata = metadata;
  hydrateControls();
  renderQuickTags();
  renderStats();
  search('');
}

function hydrateControls() {
  const types = [...new Set(state.universe.map(x => x.derived_type).filter(Boolean))].sort();
  const exchanges = [...new Set(state.universe.map(x => x.exchange_name).filter(Boolean))].sort();
  for (const t of types) {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    els.typeFilter.appendChild(opt);
  }
  for (const x of exchanges) {
    const opt = document.createElement('option');
    opt.value = x;
    opt.textContent = x;
    els.exchangeFilter.appendChild(opt);
  }
}

function renderQuickTags() {
  els.quickTags.innerHTML = quickSearches.map(q => `<button class="tag-btn" type="button" data-q="${q}">${q}</button>`).join('');
  els.quickTags.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      els.searchInput.value = btn.dataset.q;
      search(btn.dataset.q);
    });
  });
}

function renderStats() {
  const m = state.metadata || {};
  els.statsCard.innerHTML = `
    <div class="stat-line"><span>Universe</span><strong>${formatNumber(m.universe_count)}</strong></div>
    <div class="stat-line"><span>Nasdaq</span><strong>${formatNumber(m.nasdaq_listed_count)}</strong></div>
    <div class="stat-line"><span>Other-listed</span><strong>${formatNumber(m.other_listed_count)}</strong></div>
    <div class="stat-line"><span>מפת תמות</span><strong>${formatNumber(m.sector_map_count)}</strong></div>
  `;
  const leveraged = state.universe.filter(x => x.derived_type === 'Leveraged').length;
  const inverse = state.universe.filter(x => x.derived_type === 'Inverse').length;
  const curated = state.universe.filter(x => x.is_curated).length;
  const bonds = state.universe.filter(x => x.derived_type === 'Bond / Income').length;
  els.summaryGrid.innerHTML = `
    <div class="summary-card"><span>ETF ממופים לתמות</span><strong>${formatNumber(curated)}</strong></div>
    <div class="summary-card"><span>אגח / הכנסה</span><strong>${formatNumber(bonds)}</strong></div>
    <div class="summary-card"><span>ממונפים</span><strong>${formatNumber(leveraged)}</strong></div>
    <div class="summary-card"><span>שורט / הפוכים</span><strong>${formatNumber(inverse)}</strong></div>
  `;
}

function passesFilters(item) {
  const type = els.typeFilter.value;
  const exchange = els.exchangeFilter.value;
  if (type && item.derived_type !== type) return false;
  if (exchange && item.exchange_name !== exchange) return false;
  if (els.curatedOnly.checked && !item.is_curated) return false;
  return true;
}

function sectorSearch(query) {
  const q = normalize(query);
  if (!q) return [];
  const rows = state.sectorMap.filter(row => {
    const blob = normalize([
      row.theme_en, row.theme_he, row.search_terms, row.aliases?.join(' '), row.ticker, row.name, row.role, row.exposure_type
    ].join(' '));
    return blob.includes(q);
  });
  const byTicker = new Map();
  for (const row of rows) {
    if (!byTicker.has(row.ticker)) byTicker.set(row.ticker, row);
  }
  return [...byTicker.values()].sort((a, b) => a.priority - b.priority).map(row => {
    const u = state.universe.find(x => x.ticker === row.ticker) || {};
    return {
      ticker: row.ticker,
      name: row.name || u.name || '',
      derived_type: row.exposure_type || u.derived_type || 'Mapped ETF',
      exchange_name: u.exchange_name || '',
      is_curated: true,
      themes: [{theme_en: row.theme_en, theme_he: row.theme_he, role: row.role, exposure_type: row.exposure_type}],
      tradingview_url: row.tradingview_url,
      source: 'sector'
    };
  });
}

function universeSearch(query) {
  const q = normalize(query);
  const ticker = cleanTicker(query);
  if (!q) return state.universe.filter(passesFilters).slice(0, 60);
  let items = state.universe.filter(item => {
    const exactTicker = item.ticker === ticker;
    const blob = normalize([item.ticker, item.name, item.exchange_name, item.derived_type, item.themes?.map(t => `${t.theme_en} ${t.theme_he} ${t.role}`).join(' ')].join(' '));
    return exactTicker || blob.includes(q);
  });
  items.sort((a, b) => {
    if (a.ticker === ticker) return -1;
    if (b.ticker === ticker) return 1;
    if (a.is_curated !== b.is_curated) return a.is_curated ? -1 : 1;
    return a.ticker.localeCompare(b.ticker);
  });
  return items.filter(passesFilters).slice(0, 300);
}

function search(query) {
  state.query = query;
  const trimmed = query.trim();
  const sector = sectorSearch(trimmed);
  const universe = universeSearch(trimmed);
  let results;
  if (sector.length) {
    const existing = new Set(sector.map(x => x.ticker));
    results = [...sector, ...universe.filter(x => !existing.has(x.ticker))];
    els.resultTitle.textContent = `תוצאות לפי סקטור / תמה`;
    els.modeNote.textContent = `זוהו התאמות במפת התמות. התוצאות הראשונות הן ETF רלוונטיים למסחר.`;
  } else if (trimmed) {
    results = universe;
    const exact = state.universe.find(x => x.ticker === cleanTicker(trimmed));
    if (exact) {
      els.resultTitle.textContent = `כרטיס ETF: ${exact.ticker}`;
      els.modeNote.textContent = `נמצא סימבול ETF/ETP ביקום המלא.`;
    } else {
      els.resultTitle.textContent = `חיפוש Universe`;
      els.modeNote.textContent = `לא נמצאה תמה ממופה. מוצגות התאמות לפי סימבול או שם.`;
    }
  } else {
    results = universe;
    els.resultTitle.textContent = `ETF מרכזיים מתוך היקום`;
    els.modeNote.textContent = `הקלד סקטור, תמה או סימבול ETF.`;
  }
  state.results = results.filter(passesFilters);
  renderResults();
  renderUniverseTable();
}

function chipClass(type) {
  const t = normalize(type);
  if (t.includes('inverse')) return 'chip inverse';
  if (t.includes('leveraged')) return 'chip leveraged';
  return 'chip';
}

function renderResults() {
  const items = state.results.slice(0, 90);
  els.resultCount.textContent = `${formatNumber(state.results.length)} תוצאות`;
  if (!items.length) {
    els.results.innerHTML = `<div class="empty">לא נמצאו תוצאות. נסה חיפוש אחר, למשל שבבים, QQQ או קריפטו.</div>`;
    return;
  }
  els.results.innerHTML = items.map(item => {
    const themes = (item.themes || []).slice(0, 2);
    const themeText = themes.map(t => [t.theme_he, t.theme_en, t.role].filter(Boolean).join(' | ')).join('<br>');
    const curatedChip = item.is_curated ? '<span class="chip curated">ממופה לתמה</span>' : '';
    return `
      <article class="card">
        <div class="card-top">
          <div>
            <div class="ticker">${item.ticker}</div>
            <div class="name">${item.name || 'ללא שם'}</div>
          </div>
        </div>
        <div class="chips">
          <span class="${chipClass(item.derived_type)}">${item.derived_type || 'ETF / ETP'}</span>
          ${curatedChip}
        </div>
        <div class="meta">
          ${item.exchange_name ? `בורסה: ${item.exchange_name}<br>` : ''}
          ${themeText ? `תמה: ${themeText}` : ''}
        </div>
        <div class="card-actions">
          <a href="${item.tradingview_url}" target="_blank" rel="noopener">פתיחה ב-TradingView</a>
        </div>
      </article>
    `;
  }).join('');
}

function renderUniverseTable() {
  const rows = state.results.slice(0, 300);
  els.universeTable.innerHTML = rows.map(item => `
    <tr>
      <td dir="ltr"><strong>${item.ticker}</strong></td>
      <td>${item.name || ''}</td>
      <td>${item.derived_type || ''}</td>
      <td>${item.exchange_name || ''}</td>
      <td><a href="${item.tradingview_url}" target="_blank" rel="noopener">גרף</a></td>
    </tr>
  `).join('');
}

function applyFilters() {
  search(els.searchInput.value);
}

els.searchInput.addEventListener('input', e => search(e.target.value));
els.clearBtn.addEventListener('click', () => {
  els.searchInput.value = '';
  search('');
  els.searchInput.focus();
});
els.typeFilter.addEventListener('change', applyFilters);
els.exchangeFilter.addEventListener('change', applyFilters);
els.curatedOnly.addEventListener('change', applyFilters);

loadData().catch(err => {
  console.error(err);
  els.results.innerHTML = `<div class="empty">שגיאה בטעינת קבצי הדאטה. אם פתחת את הקובץ ישירות מהמחשב, העלה אותו לגיטהאב Pages או הפעל שרת מקומי.</div>`;
  els.statsCard.textContent = 'טעינת נתונים נכשלה';
});
