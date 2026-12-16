/* Gaku — galleria: miniature, filtri, ricerca, ordinamento */
'use strict';

const Gallery = (() => {
  let all = [];          // tutte le schede
  let shown = [];        // schede filtrate e ordinate (ordine usato anche dal visualizzatore)
  const thumbUrls = new Map(); // id -> objectURL miniatura
  const state = { tipo: '', artista: '', sort: 'recenti', q: '' };
  let io = null;

  try { Object.assign(state, JSON.parse(localStorage.getItem('gaku.filters') || '{}'), { q: '' }); } catch (_) {}
  const persist = () => { try { localStorage.setItem('gaku.filters', JSON.stringify({ tipo: state.tipo, artista: state.artista, sort: state.sort })); } catch (_) {} };

  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const coll = new Intl.Collator('it', { sensitivity: 'base', numeric: true });

  function matches(w) {
    if (state.tipo && w.tipo !== state.tipo) return false;
    if (state.artista && (w.artista || '').trim() !== state.artista) return false;
    if (state.q) {
      const hay = norm([w.titolo, w.artista, w.tecnica, w.note, w.provenienza, w.anno, w.dedicaTesto, TIPI[w.tipo] && TIPI[w.tipo].label].join(' '));
      if (!norm(state.q).split(/\s+/).filter(Boolean).every(t => hay.includes(t))) return false;
    }
    return true;
  }

  function sorter(a, b) {
    switch (state.sort) {
      case 'artista': return coll.compare(a.artista || '￿', b.artista || '￿') || coll.compare(a.titolo || '', b.titolo || '');
      case 'titolo': return coll.compare(a.titolo || '￿', b.titolo || '￿');
      case 'anno': return (parseInt(b.anno) || -1) - (parseInt(a.anno) || -1);
      case 'valore': return (b.valore ?? -1) - (a.valore ?? -1);
      default: return (b.createdAt || 0) - (a.createdAt || 0);
    }
  }

  function edition(w) {
    if (w.tipo !== 'lito_limitata' || !(w.tiraturaNum || w.tiraturaTot)) return '';
    return `${w.tiraturaNum || '?'}/${w.tiraturaTot || '?'}`;
  }

  function updateControls() {
    const c = { '': all.length, disegno: 0, lito_firmata: 0, lito_limitata: 0 };
    all.forEach(w => { if (c[w.tipo] != null) c[w.tipo]++; });
    $('#cAll').textContent = c[''];
    $('#cDis').textContent = c.disegno;
    $('#cLf').textContent = c.lito_firmata;
    $('#cLl').textContent = c.lito_limitata;
    $$('#chips .chip').forEach(b => b.classList.toggle('on', b.dataset.tipo === state.tipo));

    const artists = [...new Set(all.map(w => (w.artista || '').trim()).filter(Boolean))].sort(coll.compare);
    if (state.artista && !artists.includes(state.artista)) state.artista = '';
    $('#fArtist').innerHTML = '<option value="">Tutti gli artisti</option>' +
      artists.map(a => `<option value="${esc(a)}"${a === state.artista ? ' selected' : ''}>${esc(a)}</option>`).join('');
    $('#fSort').value = state.sort;
  }

  async function loadThumb(img) {
    const id = img.dataset.id;
    let url = thumbUrls.get(id);
    if (!url) {
      const b = await DB.image(id, 'thumb');
      if (!b) return;
      url = URL.createObjectURL(b);
      thumbUrls.set(id, url);
    }
    img.onload = () => img.classList.add('ok');
    img.src = url;
  }

  function render() {
    shown = all.filter(matches).sort(sorter);
    const grid = $('#grid');
    $('#empty').hidden = all.length > 0;
    $('#noResults').hidden = !(all.length > 0 && shown.length === 0);
    grid.innerHTML = shown.map((w, i) => {
      const ratio = w.w && w.h ? `${w.w} / ${w.h}` : '3 / 4';
      const ed = edition(w);
      return `<button class="card" data-i="${i}">
        <div class="ph" style="aspect-ratio:${ratio}">
          <img data-id="${esc(w.id)}" alt="">
          <span class="badge ${w.tipo}">${esc(TIPI[w.tipo] ? TIPI[w.tipo].short : '')}</span>
          ${ed ? `<span class="ed">${esc(ed)}</span>` : ''}
        </div>
        <div class="meta"><div class="t">${esc(w.titolo || 'Senza titolo')}</div><div class="a">${esc([w.artista, w.anno].filter(Boolean).join(' · ') || '—')}</div></div>
      </button>`;
    }).join('');

    if (io) io.disconnect();
    io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); loadThumb(en.target); } });
    }, { rootMargin: '600px 0px' });
    $$('img[data-id]', grid).forEach(img => io.observe(img));
  }

  async function refresh(change) {
    if (change && change.images && change.images.includes('thumb')) dropThumb(change.saved);
    if (change && change.deleted) dropThumb(change.deleted);
    all = await DB.all();
    updateControls();
    render();
  }

  function dropThumb(id) {
    const u = thumbUrls.get(id);
    if (u) { URL.revokeObjectURL(u); thumbUrls.delete(id); }
  }

  function bind() {
    $('#chips').onclick = e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      state.tipo = b.dataset.tipo;
      persist(); updateControls(); render();
    };
    $('#fArtist').onchange = e => { state.artista = e.target.value; persist(); render(); };
    $('#fSort').onchange = e => { state.sort = e.target.value; persist(); render(); };
    let t;
    $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 150); };
    $('#grid').onclick = e => {
      const c = e.target.closest('.card');
      if (c) Viewer.open(shown.map(w => w.id), +c.dataset.i);
    };
  }

  document.addEventListener('DOMContentLoaded', bind);
  return { refresh, list: () => shown };
})();
