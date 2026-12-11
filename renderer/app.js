/* Spiral Tracker renderer — quest tracking UI.
 * Data model:
 *   worlds.json        -> [{slug,name,arc,kind,quests,description?}]
 *   data/worlds/<slug> -> {worldSlug,worldName,description,quests:[{id,name,area,steps,instance,gold,xp}]}
 *   profile file       -> {name, done:{"<slug>":[questId,...]}}
 */

const state = {
  worlds: [],            // index from main process
  worldData: new Map(),  // slug -> parsed world json
  profiles: [],          // [slug]
  profile: null,         // {name, done}
  activeSlug: null,
  profileModalMode: null // 'new' | 'edit'
};

const $ = (id) => document.getElementById(id);

/* ---------------- profiles ---------------- */

async function refreshProfiles() {
  state.profiles = await window.api.listProfiles();
  const sel = $('profileSelect');
  sel.innerHTML = '';
  const none = document.createElement('option');
  none.value = '';
  none.textContent = state.profiles.length ? 'Select profile…' : 'No profiles yet';
  sel.appendChild(none);
  for (const slug of state.profiles) {
    const opt = document.createElement('option');
    opt.value = slug;
    opt.textContent = slug;
    sel.appendChild(opt);
  }
  if (state.profile) sel.value = state.profiles.includes(state.profile.__slug) ? state.profile.__slug : '';
}

async function loadProfile(slug) {
  if (!slug) { state.profile = null; renderSidebar(); return; }
  state.profile = await window.api.getProfile(slug);
  if (!state.profile) state.profile = { name: slug, done: {} };
  state.profile.__slug = slug;
  renderSidebar();
  if (state.activeSlug) renderWorld(state.activeSlug);
}

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'profile';
}

async function saveCurrentProfile() {
  if (!state.profile) return;
  const { __slug, ...rest } = state.profile;
  await window.api.saveProfile(__slug, rest);
}

function openProfileModal(mode) {
  state.profileModalMode = mode;
  $('profileModalTitle').textContent = mode === 'new' ? 'New Wizard Profile' : 'Rename Wizard Profile';
  $('profileNameInput').value = mode === 'edit' && state.profile ? state.profile.name : '';
  $('profileModal').classList.remove('hidden');
  $('profileNameInput').focus();
}

function closeProfileModal() {
  $('profileModal').classList.add('hidden');
}

async function confirmProfileModal() {
  const name = $('profileNameInput').value.trim();
  if (!name) { $('profileNameInput').focus(); return; }
  if (state.profileModalMode === 'new') {
    let slug = slugify(name);
    let i = 2;
    while (state.profiles.includes(slug)) slug = `${slugify(name)}-${i++}`;
    state.profile = { name, __slug: slug, done: {} };
    await saveCurrentProfile();
    await refreshProfiles();
    $('profileSelect').value = slug;
    toast(`Profile “${name}” created`);
  } else if (state.profile) {
    const oldSlug = state.profile.__slug;
    state.profile.name = name;
    const newSlug = slugify(name);
    if (newSlug !== oldSlug && !state.profiles.includes(newSlug)) {
      await window.api.deleteProfile(oldSlug);
      state.profile.__slug = newSlug;
      await saveCurrentProfile();
    } else {
      await saveCurrentProfile();
    }
    await refreshProfiles();
    $('profileSelect').value = state.profile.__slug;
  }
  closeProfileModal();
  renderSidebar();
  if (state.activeSlug) renderWorld(state.activeSlug);
}

async function deleteProfile() {
  if (!state.profile) return;
  const name = state.profile.name;
  if (!confirm(`Delete profile “${name}”? This cannot be undone.`)) return;
  await window.api.deleteProfile(state.profile.__slug);
  state.profile = null;
  await refreshProfiles();
  renderSidebar();
  if (state.activeSlug) renderWorld(state.activeSlug);
  toast(`Profile “${name}” deleted`);
}

/* ---------------- progress helpers ---------------- */

function doneIds(slug) {
  if (!state.profile) return new Set();
  return new Set(state.profile.done[slug] || []);
}

function toggleQuest(slug, questId) {
  if (!state.profile) {
    toast('Create a wizard profile first to save progress');
    return;
  }
  const set = doneIds(slug);
  if (set.has(questId)) set.delete(questId); else set.add(questId);
  state.profile.done[slug] = [...set].sort((a, b) => a - b);
  saveCurrentProfile();
  renderSidebar();
  renderWorld(slug);
}

function worldStats(slug) {
  const data = state.worldData.get(slug);
  const total = data ? data.quests.length : 0;
  const done = doneIds(slug).size;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

function overallStats() {
  let done = 0, total = 0, started = 0, finished = 0;
  for (const w of state.worlds) {
    const s = worldStats(w.slug);
    done += s.done; total += s.total;
    if (s.done > 0) started++;
    if (s.total > 0 && s.done === s.total) finished++;
  }
  return { done, total, started, finished, worlds: state.worlds.length, pct: total ? Math.round((done / total) * 100) : 0 };
}

/* ---------------- sidebar ---------------- */

function renderSidebar() {
  const o = overallStats();
  $('progressPct').textContent = `${o.pct}%`;
  $('statQuests').textContent = `${o.done} / ${o.total}`;
  $('statFinished').textContent = `${o.finished} / ${o.worlds}`;
  $('statStarted').textContent = `${o.started} / ${o.worlds}`;
  const C = 2 * Math.PI * 52;
  $('ringFg').style.strokeDashoffset = String(C * (1 - o.pct / 100));

  const list = $('worldList');
  list.innerHTML = '';
  let lastArc = null;
  for (const w of state.worlds) {
    if (w.arc !== lastArc) {
      lastArc = w.arc;
      const lbl = document.createElement('div');
      lbl.className = 'world-group-label';
      lbl.textContent = w.arc;
      list.appendChild(lbl);
    }
    const s = worldStats(w.slug);
    const item = document.createElement('div');
    item.className = 'world-item' + (w.kind === 'side' ? ' side' : '') + (state.activeSlug === w.slug ? ' active' : '');
    const dotClass = s.done === 0 ? '' : s.done === s.total && s.total > 0 ? ' finished' : ' started';
    item.innerHTML = `<div class="w-dot${dotClass}"></div><div class="w-name"></div><div class="w-count">${s.done}/${s.total}</div>`;
    item.querySelector('.w-name').textContent = w.name;
    item.addEventListener('click', () => selectWorld(w.slug));
    list.appendChild(item);
  }
}

/* ---------------- world view ---------------- */

const STEP_LABEL = {
  explore: 'Explore', talk: 'Talk', mob: 'MOB', boss: 'BOSS',
  elite: 'ELITE', interact: 'Interact', d_and_c: 'D&C', dnd: 'D&C',
  collect: 'Collect', cheat: 'Cheat', puzzle: 'Puzzle', tutorial: 'Tutorial',
  cantrip: 'Cantrip', pet: 'Pet', fish: 'Fish', photomancy: 'Photomancy',
  myth_photomancy: 'Myth Photo', shadow_photomancy: 'Shadow Photo',
  monstrology: 'Monstrology', minigame: 'Minigame', challenge_boss: 'Challenge Boss',
  solo: 'Solo'
};

// Badge-style steps (the site shows tallies for these, not Explore/Talk/Interact)
const BADGE_STEPS = new Set(['mob', 'boss', 'elite', 'd_and_c', 'dnd', 'collect',
  'cheat', 'puzzle', 'cantrip', 'pet', 'fish', 'photomancy', 'myth_photomancy',
  'shadow_photomancy', 'monstrology', 'minigame', 'challenge_boss', 'solo']);

function badgeClasses(quest) {
  const badges = [];
  const counts = {};
  for (const s of quest.steps || []) {
    const t = s.type === 'dnd' ? 'd_and_c' : s.type;
    counts[t] = (counts[t] || 0) + 1;
  }
  if (quest.instance) badges.push({ cls: 'instance', text: 'Instance' });
  for (const [t, n] of Object.entries(counts)) {
    if (!BADGE_STEPS.has(t)) continue;
    badges.push({ cls: t, text: (n > 1 ? `${n}× ` : '') + (STEP_LABEL[t] || t.toUpperCase()) });
  }
  return badges;
}

async function selectWorld(slug) {
  state.activeSlug = slug;
  if (!state.worldData.has(slug)) {
    state.worldData.set(slug, await window.api.worldData(slug));
  }
  $('welcome').classList.add('hidden');
  $('worldView').classList.remove('hidden');
  renderSidebar();
  renderWorld(slug);
}

function renderWorld(slug) {
  const data = state.worldData.get(slug);
  if (!data) return;
  const idx = state.worlds.find((w) => w.slug === slug);
  $('worldArc').textContent = (idx ? idx.arc : '') + (idx && idx.kind === 'side' ? ' · Side world' : '');
  $('worldTitle').textContent = data.worldName;
  $('worldDesc').textContent = data.description || '';

  const s = worldStats(slug);
  $('worldPct').textContent = `${s.pct}%`;
  $('worldCount').textContent = `${s.done} / ${s.total}`;

  const tally = {};
  for (const q of data.quests) for (const b of badgeClasses(q)) tally[b.text.replace(/^\d+× /, '')] = (tally[b.text.replace(/^\d+× /, '')] || 0) + 1;
  $('badgeTally').innerHTML = Object.entries(tally)
    .map(([k, v]) => `<span class="tally"><b>${v}</b> ${k}</span>`)
    .join('');

  const done = doneIds(slug);
  const list = $('questList');
  list.innerHTML = '';
  // Area zones can reappear later in the line (multi-area quests), so compute
  // each zone's totals once and emit a heading only the first time it appears.
  const areaTotals = new Map();
  for (const q of data.quests) {
    if (!areaTotals.has(q.area)) {
      areaTotals.set(q.area, {
        total: data.quests.filter((x) => x.area === q.area).length,
        done: data.quests.filter((x) => x.area === q.area && done.has(x.id)).length
      });
    }
  }
  const emittedAreas = new Set();
  for (const q of data.quests) {
    if (!emittedAreas.has(q.area)) {
      emittedAreas.add(q.area);
      const t = areaTotals.get(q.area);
      const h = document.createElement('div');
      h.className = 'area-heading';
      h.innerHTML = `<span></span><span class="area-count">${t.done}/${t.total}</span>`;
      h.querySelector('span').textContent = q.area;
      list.appendChild(h);
    }

    const row = document.createElement('div');
    row.className = 'quest' + (done.has(q.id) ? ' done' : '');
    const badges = badgeClasses(q);
    row.innerHTML = `
      <button class="quest-check" aria-label="toggle done">${done.has(q.id) ? '✓' : ''}</button>
      <div class="quest-body">
        <div class="quest-name"></div>
        <div class="quest-meta">${
          [q.xp ? `${q.xp} XP` : null, q.gold ? `${q.gold} gold` : null].filter(Boolean).join(' · ')
        }</div>
        <div class="quest-badges"></div>
      </div>`;
    row.querySelector('.quest-name').textContent = `${q.id}. ${q.name}`;
    row.querySelector('.quest-check').addEventListener('click', () => toggleQuest(slug, q.id));
    const badgeBox = row.querySelector('.quest-badges');
    for (const b of badges) {
      const el = document.createElement('span');
      el.className = `badge ${b.cls}`;
      el.textContent = b.text;
      badgeBox.appendChild(el);
    }
    list.appendChild(row);
  }
}

/* ---------------- toast ---------------- */

let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

/* ---------------- boot ---------------- */

async function init() {
  state.worlds = await window.api.worldsIndex();
  await refreshProfiles();
  renderSidebar();

  $('profileSelect').addEventListener('change', (e) => loadProfile(e.target.value));
  $('btnNewProfile').addEventListener('click', () => openProfileModal('new'));
  $('btnEditProfile').addEventListener('click', () => {
    if (!state.profile) { toast('Select a profile first'); return; }
    openProfileModal('edit');
  });
  $('btnDeleteProfile').addEventListener('click', deleteProfile);
  $('btnSaveProfile').addEventListener('click', confirmProfileModal);
  $('btnCancelProfile').addEventListener('click', closeProfileModal);
  $('profileNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmProfileModal(); });
  $('profileModal').addEventListener('click', (e) => { if (e.target === $('profileModal')) closeProfileModal(); });

  const ver = await window.api.appVersion();
  document.title = `Spiral Tracker v${ver}`;
}

init().catch((err) => { console.error(err); toast('Failed to start: ' + err.message); });
