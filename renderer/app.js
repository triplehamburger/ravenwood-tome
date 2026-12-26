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
  profileModalMode: null, // 'new' | 'edit'
  screen: 'home'         // 'home' | 'tracker'
};

const $ = (id) => document.getElementById(id);

/* ---------------- screens ---------------- */

function showScreen(name) {
  state.screen = name;
  $('homeScreen').classList.toggle('hidden', name !== 'home');
  $('trackerScreen').classList.toggle('hidden', name !== 'tracker');
}

/* ---------------- home screen ---------------- */

async function ensureWorldData() {
  for (const w of state.worlds) {
    if (!state.worldData.has(w.slug)) {
      state.worldData.set(w.slug, await window.api.worldData(w.slug));
    }
  }
}

async function renderHome() {
  showScreen('home');
  await ensureWorldData();
  state.profiles = await window.api.listProfiles();
  const grid = $('wizardGrid');
  grid.innerHTML = '';

  for (const slug of state.profiles) {
    const profile = await window.api.getProfile(slug);
    if (!profile) continue;
    const card = document.createElement('div');
    card.className = 'wizard-card';
    if (profile.school) card.dataset.school = profile.school;

    // Progress bar reflects the CURRENT world only, not the whole story.
    const currentSlug = profile.currentWorld || null;
    const currentData = currentSlug ? state.worldData.get(currentSlug) : null;
    const curDone = currentData ? (profile.done[currentSlug] || []).length : 0;
    const curTotal = currentData ? currentData.quests.length : 0;
    const curPct = curTotal ? Math.round((curDone / curTotal) * 100) : 0;
    const currentWorld = currentWorldName(profile);

    card.innerHTML = `
      <div class="wizard-card-top">
        <div class="wizard-avatar"></div>
        <div>
          <div class="wizard-card-name"></div>
          <div class="wizard-card-sub"></div>
        </div>
      </div>
      <div class="wizard-card-bar"><div class="wizard-card-fill"></div></div>`;
    const avatar = card.querySelector('.wizard-card-top .wizard-avatar');
    if (profile.school) {
      const img = document.createElement('img');
      img.src = `assets/schools/${profile.school}.png`;
      img.alt = `${profile.school} school`;
      img.className = 'school-icon';
      avatar.appendChild(img);
      avatar.title = `${profile.school} school`;
    } else {
      avatar.textContent = profile.name[0].toUpperCase();
    }
    card.querySelector('.wizard-card-name').textContent = profile.name;
    // Sub line: level + current world name only.
    const sub = [];
    if (profile.level) sub.push(`Level ${profile.level}`);
    if (currentWorld) sub.push(currentWorld);
    card.querySelector('.wizard-card-sub').textContent = sub.join(' · ');
    card.querySelector('.wizard-card-fill').style.width = `${curPct}%`;
    card.addEventListener('click', () => enterTracker(slug));
    grid.appendChild(card);
  }
}

function currentWorldName(profile) {
  // An explicit marker (e.g. imported from spiraltracker) wins.
  if (profile.currentWorld) {
    const w = state.worlds.find((x) => x.slug === profile.currentWorld);
    if (w) return w.name;
  }
  // Otherwise: first world (in story order) with some progress but not complete.
  for (const w of state.worlds) {
    const data = state.worldData.get(w.slug);
    if (!data) continue;
    const doneCount = (profile.done[w.slug] || []).length;
    if (doneCount > 0 && doneCount < data.quests.length) return w.name;
  }
  return null;
}

function renderSchoolBadge(profile) {
  const badge = $('schoolBadge');
  badge.innerHTML = '';
  if (profile && profile.school) {
    badge.dataset.school = profile.school;
    const img = document.createElement('img');
    img.src = `assets/schools/${profile.school}.png`;
    img.alt = `${profile.school} school`;
    img.className = 'school-icon small';
    badge.appendChild(img);
    badge.title = `${profile.school} school`;
  } else {
    delete badge.dataset.school;
    badge.textContent = '?';
    badge.title = 'No school set — edit the profile to add one';
  }
}

async function enterTracker(slug) {
  state.profile = await window.api.getProfile(slug);
  if (!state.profile) state.profile = { name: slug, done: {} };
  state.profile.__slug = slug;
  showScreen('tracker');
  $('brandWizard').textContent = state.profile.name;
  renderSchoolBadge(state.profile);
  $('profileSelect').value = slug;
  renderSidebar();
  // Re-open the last world if any, else welcome.
  if (state.activeSlug) {
    await selectWorld(state.activeSlug);
  } else {
    $('welcome').classList.remove('hidden');
    $('worldView').classList.add('hidden');
  }
}

function goHome() {
  state.profile = null;
  renderHome();
}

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
  $('profileModalTitle').textContent = mode === 'new' ? 'New Wizard Profile' : 'Edit Wizard Profile';
  $('profileNameInput').value = mode === 'edit' && state.profile ? state.profile.name : '';
  $('profileSchoolSelect').value = mode === 'edit' && state.profile ? (state.profile.school || '') : '';
  $('profileModal').classList.remove('hidden');
  $('profileNameInput').focus();
}

function closeProfileModal() {
  $('profileModal').classList.add('hidden');
}

async function confirmProfileModal() {
  const name = $('profileNameInput').value.trim();
  if (!name) { $('profileNameInput').focus(); return; }
  const school = $('profileSchoolSelect').value || undefined;
  if (state.profileModalMode === 'new') {
    let slug = slugify(name);
    let i = 2;
    while (state.profiles.includes(slug)) slug = `${slugify(name)}-${i++}`;
    state.profile = { name, __slug: slug, done: {} };
    if (school) state.profile.school = school;
    await saveCurrentProfile();
    await refreshProfiles();
    $('profileSelect').value = slug;
    toast(`Profile “${name}” created`);
  } else if (state.profile) {
    const oldSlug = state.profile.__slug;
    state.profile.name = name;
    if (school) state.profile.school = school; else delete state.profile.school;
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
    $('brandWizard').textContent = state.profile.name;
    renderSchoolBadge(state.profile);
  }
  closeProfileModal();
  if (state.screen === 'home') { renderHome(); return; }
  renderSidebar();
  if (state.activeSlug) renderWorld(state.activeSlug);
}

async function deleteProfile() {
  if (!state.profile) return;
  const name = state.profile.name;
  if (!confirm(`Delete profile “${name}”? This cannot be undone.`)) return;
  await window.api.deleteProfile(state.profile.__slug);
  state.profile = null;
  state.activeSlug = null;
  await refreshProfiles();
  goHome();
  toast(`Profile “${name}” deleted`);
}

/* ---------------- progress helpers ---------------- */

function doneIds(slug) {
  if (!state.profile) return new Set();
  return new Set(state.profile.done[slug] || []);
}

// Main-story worlds in story order (side worlds are excluded — they stay separate).
function mainStorySlugs() {
  return state.worlds.filter((w) => w.kind === 'main').map((w) => w.slug);
}

async function toggleQuest(slug, questId) {
  if (!state.profile) {
    toast('Create a wizard profile first to save progress');
    return;
  }
  // Catch-up needs every prior world's quest list; load any that aren't cached.
  await ensureWorldData();
  const set = doneIds(slug);
  const story = mainStorySlugs();
  const worldIdx = story.indexOf(slug);
  if (set.has(questId)) {
    set.delete(questId);
    state.profile.done[slug] = [...set].sort((a, b) => a - b);
    // Story catch-down: unchecking a main-line quest unchecks every later
    // main-line quest too (the mirror of catch-up).
    if (worldIdx >= 0) {
      let removed = 0;
      for (let i = worldIdx + 1; i < story.length; i++) {
        const wSlug = story[i];
        const next = new Set(state.profile.done[wSlug] || []);
        for (const q of (state.worldData.get(wSlug)?.quests || [])) {
          if (next.has(q.id)) {
            next.delete(q.id);
            removed++;
          }
        }
        state.profile.done[wSlug] = [...next].sort((a, b) => a - b);
      }
      if (removed > 0) toast(`Story catch-down: ${removed} later quest${removed === 1 ? '' : 's'} unticked`);
    }
  } else {
    set.add(questId);
    // Story-order catch-up: completing a main-line quest ticks every earlier
    // main-line quest across all prior worlds (side worlds stay separate).
    if (worldIdx >= 0) {
      let added = 0;
      for (let i = 0; i <= worldIdx; i++) {
        const wSlug = story[i];
        const prev = new Set(state.profile.done[wSlug] || []);
        for (const q of (state.worldData.get(wSlug)?.quests || [])) {
          if ((i < worldIdx || q.id <= questId) && !prev.has(q.id)) {
            prev.add(q.id);
            added++;
          }
        }
        state.profile.done[wSlug] = [...prev].sort((a, b) => a - b);
      }
      if (added > 0) toast(`Story catch-up: ${added} earlier quest${added === 1 ? '' : 's'} ticked`);
    } else {
      state.profile.done[slug] = [...set].sort((a, b) => a - b);
    }
  }
  await saveCurrentProfile();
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

// Arcs the user has collapsed in the sidebar; remembered across launches.
const collapsedArcs = new Set(JSON.parse(localStorage.getItem('collapsedArcs') || '[]'));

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
  let group = null;
  for (const w of state.worlds) {
    if (w.arc !== lastArc) {
      lastArc = w.arc;
      group = document.createElement('details');
      group.open = !collapsedArcs.has(w.arc);
      const lbl = document.createElement('summary');
      lbl.className = 'world-group-label';
      lbl.textContent = w.arc;
      group.appendChild(lbl);
      group.addEventListener('toggle', (e) => {
        if (e.target.open) collapsedArcs.delete(w.arc); else collapsedArcs.add(w.arc);
        localStorage.setItem('collapsedArcs', JSON.stringify([...collapsedArcs]));
      });
      list.appendChild(group);
    }
    const s = worldStats(w.slug);
    const complete = s.total > 0 && s.done === s.total;
    const inProgress = s.done > 0 && !complete;
    const countCls = complete ? ' complete' : inProgress ? ' progress' : '';
    const item = document.createElement('div');
    item.className = 'world-item' + (w.kind === 'side' ? ' side' : '') + (state.activeSlug === w.slug ? ' active' : '');
    item.innerHTML = `<div class="w-name"></div><div class="w-count${countCls}">${s.done}/${s.total}</div>`;
    item.querySelector('.w-name').textContent = w.name;
    item.addEventListener('click', () => selectWorld(w.slug));
    group.appendChild(item);
  }
  renderSearch();
}

/* ---------------- search ---------------- */

const MAX_RESULTS = 100;

// While there is a query, results take the place of the progress/world list.
function renderSearch() {
  const query = $('questSearch').value.trim();
  $('searchResults').classList.toggle('hidden', !query);
  $('worldsNav').classList.toggle('hidden', !!query);
  const list = $('searchList');
  list.innerHTML = '';
  if (!query) return;

  const results = searchQuests(state.worlds, state.worldData, query);
  $('searchCount').textContent = results.length > MAX_RESULTS
    ? `First ${MAX_RESULTS} of ${results.length} quests`
    : `${results.length || 'No'} quest${results.length === 1 ? '' : 's'} found`;
  for (const { world, quest } of results.slice(0, MAX_RESULTS)) {
    const item = document.createElement('button');
    item.className = 'search-result' + (doneIds(world.slug).has(quest.id) ? ' done' : '');
    item.innerHTML = '<div class="quest-name"></div><div class="quest-meta"></div>';
    item.querySelector('.quest-name').textContent = quest.name;
    item.querySelector('.quest-meta').textContent = [world.name, quest.area].filter(Boolean).join(' · ');
    item.addEventListener('click', () => openQuest(world.slug, quest.id));
    list.appendChild(item);
  }
}

async function openQuest(slug, questId) {
  await selectWorld(slug);
  const row = $('questList').querySelector(`[data-id="${questId}"]`);
  row.focus({ preventScroll: true }); // :focus style highlights the row
  row.scrollIntoView({ block: 'center' });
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
  $('worldTitle').textContent = idx ? idx.name : data.worldName;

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
    row.dataset.id = q.id;
    row.tabIndex = -1; // focusable from search results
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

  $('questSearch').addEventListener('input', renderSearch);
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'f' && state.screen === 'tracker' && $('profileModal').classList.contains('hidden')) {
      e.preventDefault();
      $('questSearch').select();
    }
  });
  $('btnHome').addEventListener('click', goHome);
  $('profileSelect').addEventListener('change', (e) => {
    if (e.target.value) enterTracker(e.target.value);
  });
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

  // Boot to the home screen.
  await renderHome();
}

init().catch((err) => { console.error(err); toast('Failed to start: ' + err.message); });
