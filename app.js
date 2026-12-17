'use strict';
/* PopManon — suivi d'émissions TV, séries et films (100 % local, localStorage) */

/* ---------- Utilitaires ---------- */
const KEY = 'popmanon-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => { const z = new Date(d); return z.getFullYear() + '-' + String(z.getMonth() + 1).padStart(2, '0') + '-' + String(z.getDate()).padStart(2, '0'); };
const today = () => iso(new Date());
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const fr = s => s ? s.split('-').reverse().join('/') : '';
const uid = () => Math.random().toString(36).slice(2, 9);
const mkSeason = n => ({ eps: Array.from({ length: n }, () => ({ seen: false, at: 0 })) });

/* ---------- Données ---------- */
function demo() {
  const e = (d, t, s) => ({ id: uid(), date: plus(d), title: t, seen: !!s, at: s ? Date.now() + d * 1e5 : 0 });
  const mk = (counts, seenN) => counts.map((c, i) => ({
    eps: Array.from({ length: c }, (_, j) => {
      const k = counts.slice(0, i).reduce((a, b) => a + b, 0) + j;
      return { seen: k < seenN, at: k < seenN ? k + 1 : 0 };
    })
  }));
  return {
    shows: [
      { id: uid(), name: 'Top Chef', img: '', platform: 'M6+', eps: [e(-14, 'Épisode 1', 1), e(-7, 'Épisode 2', 1), e(0, 'Épisode 3'), e(7, 'Épisode 4')] },
      { id: uid(), name: 'Hot Ones France', img: '', platform: 'YouTube', eps: [e(-3, 'Invité surprise', 1), e(4, 'Spécial été')] }
    ],
    series: [
      { id: uid(), name: 'Severance', img: '', platform: 'Apple TV+', seasons: mk([9, 10], 5) },
      { id: uid(), name: 'The Bear', img: '', platform: 'Disney+', seasons: mk([8], 0) }
    ],
    films: [
      { id: uid(), name: 'Le Fabuleux Destin d’Amélie Poulain', img: '', platform: 'Prime Video', upcoming: false, date: '', seen: false, at: 0 },
      { id: uid(), name: 'Dune : Deuxième partie', img: '', platform: 'Canal+', upcoming: false, date: '', seen: false, at: 0 },
      { id: uid(), name: 'Film à venir (exemple)', img: '', platform: 'Cinéma', upcoming: true, date: plus(30), seen: false, at: 0 },
      { id: uid(), name: 'Intouchables', img: '', platform: 'Netflix', upcoming: false, date: '', seen: true, at: 1 }
    ]
  };
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.shows && d.series && d.films) return d; } catch (x) { /* données absentes ou corrompues */ }
  return demo();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (x) { alert('Stockage plein : exportez une sauvegarde ou supprimez des images.'); }
}
let S = load();
let tab = 'home';
const ui = { open: {}, add: {}, hist: false, rand: null };

/* ---------- Images : compression 200px / JPEG 0.65 ---------- */
const compress = f => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onerror = ko;
  r.onload = () => {
    const im = new Image();
    im.onerror = ko;
    im.onload = () => {
      const s = Math.min(1, 200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', .65));
    };
    im.src = r.result;
  };
  r.readAsDataURL(f);
});

/* ---------- Briques d'affichage ---------- */
const svg = p => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const TABS = [
  ['home', 'Accueil', '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  ['shows', 'Émissions', '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'],
  ['series', 'Séries', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/>'],
  ['films', 'Films', '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>']
];
const thumb = x => x.img ? `<img class="th" src="${esc(x.img)}" alt="">` : `<div class="th">${esc((x.name || '?')[0].toUpperCase())}</div>`;
const badge = x => x.platform ? `<span class="badge">${esc(x.platform)}</span>` : '';
const acts = (k, id) => `<button class="ic" data-act="edit" data-kind="${k}" data-id="${id}" aria-label="Modifier">✎</button><button class="ic" data-act="del" data-kind="${k}" data-id="${id}" aria-label="Supprimer">🗑</button>`;
const empty = t => `<p class="mu" style="text-align:center;padding:26px 0">🍿 ${t}</p>`;
const addBlock = (k, l) => ui.add[k] ? `<div class="card">${form(k)}</div>` : `<button class="pri" style="width:100%" data-act="addForm" data-kind="${k}">${l}</button>`;
const isFut = f => f.upcoming && f.date && f.date > today();

/* ---------- Formulaires (création en place / modification en fenêtre) ---------- */
const PL = {
  shows: ['M6+', 'TF1+', 'France.tv', 'Canal+', 'Arte', 'Netflix', 'Prime Video', 'YouTube'],
  series: ['Netflix', 'Prime Video', 'Disney+', 'Apple TV+', 'Max', 'Canal+'],
  films: ['Netflix', 'Prime Video', 'Disney+', 'Cinéma', 'Canal+', 'Apple TV+']
};
const snHtml = n => Array.from({ length: n }, (_, i) => `<div class="row"><span class="grow">Saison ${i + 1} · épisodes</span><input type="number" class="ne" min="1" max="99" value="8" style="width:84px"></div>`).join('');
function form(k, x) {
  x = x || {}; const nw = !x.id;
  return `<div class="frm" data-img="${esc(x.img || '')}">
  <label>Nom</label><input name="name" value="${esc(x.name)}" placeholder="Nom">
  <label>Image</label>
  <div class="row"><div id="pv">${thumb(x)}</div><div class="grow"><input type="file" name="file" accept="image/*"><input name="url" placeholder="ou coller une URL d’image" value="${x.img && !x.img.startsWith('data:') ? esc(x.img) : ''}"></div></div>
  <label>${k === 'films' ? 'Disponible sur' : 'Plateforme / chaîne'}</label>
  <input name="platform" value="${esc(x.platform)}" placeholder="Choisir ci-dessous ou écrire">
  <div class="chips">${PL[k].map(p => `<button class="chip" data-act="chip" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>
  ${k === 'films' ? `<label class="chk"><input type="checkbox" name="up" ${x.upcoming ? 'checked' : ''}> Pas encore sorti</label><label>Date de sortie</label><input type="date" name="date" value="${esc(x.date)}">` : ''}
  ${k === 'series' && nw ? `<label>Nombre de saisons</label><input type="number" name="ns" min="1" max="30" value="1"><div id="sn">${snHtml(1)}</div>` : ''}
  <div class="row"><button class="pri grow" data-act="save" data-kind="${k}" data-id="${x.id || ''}">${nw ? 'Ajouter' : 'Enregistrer'}</button><button data-act="${nw ? 'addForm' : 'close'}" data-kind="${k}">Annuler</button></div></div>`;
}
const openSheet = h => { $('#sheet').innerHTML = `<div class="sh">${h}</div>`; $('#sheet').hidden = false; };
const closeSheet = () => { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; };

/* ---------- Vues ---------- */
function vHome() {
  const t = today(), nx = [];
  S.shows.forEach(s => {
    const e = s.eps.filter(e => !e.seen && e.date <= t).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (e) nx.push({ s, sub: `${e.title || 'Épisode'} · ${fr(e.date)}`, attr: `data-act="seenEp" data-id="${s.id}" data-e="${e.id}"` });
  });
  S.series.forEach(s => {
    for (let i = 0; i < s.seasons.length; i++) {
      const j = s.seasons[i].eps.findIndex(e => !e.seen);
      if (j >= 0) { nx.push({ s, sub: `Saison ${i + 1} Épisode ${j + 1}`, attr: `data-act="seenSer" data-id="${s.id}" data-s="${i}" data-e="${j}"` }); break; }
    }
  });
  const pool = S.films.filter(f => !f.seen && !isFut(f));
  if (!ui.rand || ui.rand.some(id => !pool.find(f => f.id === id))) ui.rand = pool.map(f => f.id).sort(() => Math.random() - .5).slice(0, 3);
  const recos = ui.rand.map(id => pool.find(f => f.id === id)).filter(Boolean);
  const wait = S.shows.reduce((a, s) => a + s.eps.filter(e => !e.seen && e.date <= t).length, 0);
  const cours = S.series.filter(s => { const v = s.seasons.flatMap(z => z.eps).filter(e => e.seen).length; return v > 0 && v < s.seasons.reduce((a, z) => a + z.eps.length, 0); }).length;
  return `<h1><img src="icon.svg" alt="">PopManon</h1><p class="mu">Ce qui t’attend aujourd’hui</p>
  <div class="stats"><div class="stat"><b>${wait}</b>épisodes en attente</div><div class="stat"><b>${cours}</b>séries en cours</div><div class="stat"><b>${S.films.filter(f => !f.seen).length}</b>films à voir</div></div>
  <h2>À regarder prochainement</h2>
  ${nx.length ? nx.map(n => `<div class="card row">${thumb(n.s)}<div class="grow"><div class="t">${esc(n.s.name)}</div><div class="mu">${esc(n.sub)}</div>${badge(n.s)}</div><label class="mu row" style="gap:6px">Vu <input type="checkbox" ${n.attr}></label></div>`).join('') : empty('Tout est à jour !')}
  <div class="row"><h2 class="grow">Idées de films</h2><button data-act="rand">Rafraîchir</button></div>
  ${recos.length ? recos.map(f => `<div class="card row">${thumb(f)}<div class="grow"><div class="t">${esc(f.name)}</div>${badge(f)}</div></div>`).join('') : empty('Ajoute des films à voir pour avoir des idées.')}
  <p style="text-align:center;margin-top:34px"><button class="ic" style="font-size:12px" data-act="backup">⚙ Sauvegarde</button></p>`;
}

function cShow(s) {
  const t = today(), un = s.eps.filter(e => !e.seen).sort((a, b) => a.date.localeCompare(b.date));
  const rec = s.eps.filter(e => e.seen).sort((a, b) => b.at - a.at).slice(0, 3);
  const line = (e, off) => `<div class="ep${off ? ' off' : ''}"><input type="checkbox" data-act="seenEp" data-id="${s.id}" data-e="${e.id}" ${e.seen ? 'checked' : ''} ${off ? 'disabled' : ''}><div class="grow"><div class="t">${esc(e.title || 'Épisode')}</div><div class="mu">${fr(e.date)}</div></div>${off ? '<span class="badge c">Bientôt</span>' : ''}</div>`;
  return `<div class="card"><div class="row">${thumb(s)}<div class="grow"><div class="t">${esc(s.name)}</div>${badge(s)}</div>${acts('shows', s.id)}</div>
  ${rec.length ? `<div class="mu" style="margin-top:10px">Récemment vus</div>${rec.map(e => line(e)).join('')}` : ''}
  <div class="mu" style="margin-top:10px">À voir</div>${un.length ? un.map(e => line(e, e.date > t)).join('') : '<p class="mu">Aucun épisode prévu.</p>'}
  <button style="width:100%;margin-top:8px" data-act="addEp" data-id="${s.id}">+ Ajouter une date</button></div>`;
}
const vShows = () => `<h1>Émissions TV</h1>` + (S.shows.length ? S.shows.map(cShow).join('') : empty('Aucune émission pour le moment.')) + addBlock('shows', '+ Ajouter une émission TV');

function cSer(s) {
  const all = s.seasons.flatMap(z => z.eps), tot = all.length, vu = all.filter(e => e.seen).length;
  const rec = []; s.seasons.forEach((z, i) => z.eps.forEach((e, j) => e.seen && rec.push({ i, j, at: e.at }))); rec.sort((a, b) => b.at - a.at);
  const row = (i, j, e) => `<div class="ep"><input type="checkbox" data-act="seenSer" data-id="${s.id}" data-s="${i}" data-e="${j}" ${e.seen ? 'checked' : ''}><div class="grow">Saison ${i + 1} Épisode ${j + 1}</div></div>`;
  const first = s.seasons.findIndex(z => z.eps.some(e => !e.seen));
  return `<div class="card"><div class="row">${thumb(s)}<div class="grow"><div class="t">${esc(s.name)}</div>${badge(s)}</div>${acts('series', s.id)}</div>
  <div class="bar"><i style="width:${tot ? vu / tot * 100 : 0}%"></i></div><div class="mu">${vu} / ${tot} vus</div>
  ${rec.length ? `<div class="mu" style="margin-top:10px">Récemment vus</div>${rec.slice(0, 3).map(r => row(r.i, r.j, s.seasons[r.i].eps[r.j])).join('')}` : ''}
  ${s.seasons.map((z, i) => { const key = s.id + i, op = ui.open[key] === undefined ? i === first : ui.open[key], body = z.eps.map((e, j) => e.seen ? '' : row(i, j, e)).join(''); return `<details data-k="${key}" ${op ? 'open' : ''}><summary>Saison ${i + 1} <span class="mu">${z.eps.filter(e => e.seen).length}/${z.eps.length}</span></summary>${body || '<p class="mu">Saison terminée ✓</p>'}</details>`; }).join('')}
  <button style="width:100%;margin-top:8px" data-act="addSeason" data-id="${s.id}">+ Ajouter une saison</button></div>`;
}
const vSeries = () => `<h1>Séries</h1>` + (S.series.length ? S.series.map(cSer).join('') : empty('Aucune série pour le moment.')) + addBlock('series', '+ Ajouter une série');

function cFilm(f) {
  const fut = isFut(f);
  return `<div class="card row" style="${fut ? 'opacity:.5' : ''}">${thumb(f)}<div class="grow"><div class="t">${esc(f.name)}</div>${badge(f)} ${fut ? `<span class="badge c">Sortie le ${fr(f.date)}</span>` : ''}</div>
  <label class="mu row" style="gap:6px">Vu <input type="checkbox" data-act="seenFilm" data-id="${f.id}" ${f.seen ? 'checked' : ''} ${fut ? 'disabled' : ''}></label>${acts('films', f.id)}</div>`;
}
function vFilms() {
  const l = S.films.filter(f => !f.seen), h = S.films.filter(f => f.seen).sort((a, b) => b.at - a.at);
  return `<h1>Films</h1><div class="row"><h2 class="grow" style="margin:6px 0">À voir (${l.length})</h2><button data-act="hist">Historique (${h.length})</button></div>`
    + (l.length ? l.map(cFilm).join('') : empty('Rien à voir pour l’instant.'))
    + (ui.hist ? `<h2>Historique de visionnage</h2>` + (h.length ? h.map(cFilm).join('') : empty('Aucun film vu.')) : '')
    + addBlock('films', '+ Ajouter un film');
}

function render() {
  $('#nav').innerHTML = TABS.map(([k, l, i]) => `<button class="tab${tab === k ? ' on' : ''}" data-act="tab" data-k="${k}">${svg(i)}<span>${l}</span></button>`).join('');
  $('#app').innerHTML = { home: vHome, shows: vShows, series: vSeries, films: vFilms }[tab]();
}

/* ---------- Actions ---------- */
document.addEventListener('click', ev => {
  if (ev.target.id === 'sheet') return closeSheet();
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const d = b.dataset, k = d.kind, find = (c, id) => S[c].find(x => x.id === id);
  switch (d.act) {
    case 'tab': tab = d.k; scrollTo(0, 0); break;
    case 'seenEp': { const e = find('shows', d.id).eps.find(e => e.id === d.e); e.seen = b.checked; e.at = b.checked ? Date.now() : 0; save(); break; }
    case 'seenSer': { const e = find('series', d.id).seasons[d.s].eps[d.e]; e.seen = b.checked; e.at = b.checked ? Date.now() : 0; save(); break; }
    case 'seenFilm': { const f = find('films', d.id); f.seen = b.checked; f.at = b.checked ? Date.now() : 0; save(); break; }
    case 'del': { const x = find(k, d.id); if (!confirm(`Supprimer « ${x.name} » ?`)) return; S[k] = S[k].filter(i => i.id !== d.id); save(); break; }
    case 'edit': return openSheet('<h2>Modifier</h2>' + form(k, find(k, d.id)));
    case 'addForm': ui.add[k] = !ui.add[k]; break;
    case 'chip': b.closest('.frm').querySelector('[name=platform]').value = d.v; return;
    case 'save': {
      const f = b.closest('.frm'), q = n => f.querySelector(`[name=${n}]`), name = q('name').value.trim();
      if (!name) { q('name').focus(); return; }
      let x = d.id ? find(k, d.id) : null; const nw = !x;
      if (nw) { x = { id: uid() }; if (k === 'shows') x.eps = []; if (k === 'series') x.seasons = []; if (k === 'films') { x.seen = false; x.at = 0; } S[k].push(x); }
      Object.assign(x, { name, img: q('url').value.trim() || f.dataset.img || '', platform: q('platform').value.trim() });
      if (k === 'films') { x.upcoming = q('up').checked; x.date = q('date').value; }
      if (nw && k === 'series') x.seasons = [...f.querySelectorAll('.ne')].map(i => mkSeason(Math.min(99, Math.max(1, +i.value || 1))));
      ui.add[k] = false; closeSheet(); save(); break;
    }
    case 'addEp': return openSheet(`<h2>Nouvel épisode</h2><div class="frm"><label>Date de sortie</label><input type="date" name="date" value="${today()}"><label>Titre de l’épisode</label><input name="title" placeholder="Titre"><div class="row"><button class="pri grow" data-act="saveEp" data-id="${d.id}">Ajouter</button><button data-act="close">Annuler</button></div></div>`);
    case 'saveEp': {
      const f = b.closest('.frm'), date = f.querySelector('[name=date]').value; if (!date) return;
      find('shows', d.id).eps.push({ id: uid(), date, title: f.querySelector('[name=title]').value.trim(), seen: false, at: 0 });
      closeSheet(); save(); break;
    }
    case 'addSeason': {
      const s = find('series', d.id), n = parseInt(prompt(`Nombre d’épisodes de la saison ${s.seasons.length + 1} ?`, '8'), 10);
      if (!n || n < 1) return; s.seasons.push(mkSeason(Math.min(n, 99))); save(); break;
    }
    case 'rand': ui.rand = null; break;
    case 'hist': ui.hist = !ui.hist; break;
    case 'backup': return openSheet(`<h2>Sauvegarde</h2><p class="mu" style="margin-bottom:14px">Tes données restent sur ce téléphone. Exporte-les de temps en temps.</p><button class="pri" style="width:100%;margin-bottom:12px" data-act="export">Exporter (.json)</button><label>Importer une sauvegarde</label><input type="file" id="imp" accept=".json,application/json"><button style="width:100%" data-act="close">Fermer</button>`);
    case 'export': { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'popmanon-' + today() + '.json'; a.click(); return; }
    case 'close': return closeSheet();
    default: return;
  }
  render();
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.name === 'file' && t.files[0]) {
    const f = t.closest('.frm');
    try { f.dataset.img = await compress(t.files[0]); f.querySelector('#pv').innerHTML = thumb({ img: f.dataset.img }); f.querySelector('[name=url]').value = ''; }
    catch (x) { alert('Image illisible.'); }
  }
  if (t.id === 'imp' && t.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result); if (!d.shows || !d.series || !d.films) throw 0;
        if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) return;
        S = d; ui.rand = null; save(); closeSheet(); render();
      } catch (x) { alert('Fichier de sauvegarde invalide.'); }
    };
    r.readAsText(t.files[0]);
  }
});

/* Nombre d'épisodes par saison dans le formulaire de création d'une série */
document.addEventListener('input', ev => {
  if (ev.target.name !== 'ns') return;
  const n = Math.min(30, Math.max(1, +ev.target.value || 1)), box = ev.target.closest('.frm').querySelector('#sn');
  const old = [...box.querySelectorAll('.ne')].map(i => i.value);
  box.innerHTML = snHtml(n);
  box.querySelectorAll('.ne').forEach((i, j) => { if (old[j]) i.value = old[j]; });
});

/* Saisons dépliées : on garde leur état entre deux affichages */
document.addEventListener('toggle', ev => { const k = ev.target.dataset && ev.target.dataset.k; if (k) ui.open[k] = ev.target.open; }, true);
/* Recalcule « Bientôt » / « Sortie le » quand on rouvre l'app un autre jour */
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

render();
