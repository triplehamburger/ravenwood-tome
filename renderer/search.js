// Quest search. Kept DOM-free so tests/run.js can require it.

function searchKey(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’]/g, "'").toLowerCase();
}

// Every term must appear in the quest name, area or world name.
// Quests matching on name alone come first; story order is kept otherwise.
function searchQuests(worlds, worldData, query) {
  const terms = searchKey(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const byName = [], byPlace = [];
  for (const world of worlds) {
    for (const quest of worldData.get(world.slug)?.quests || []) {
      const name = searchKey(quest.name);
      const all = `${name}\n${searchKey(quest.area)}\n${searchKey(world.name)}`;
      if (terms.every((t) => name.includes(t))) byName.push({ world, quest });
      else if (terms.every((t) => all.includes(t))) byPlace.push({ world, quest });
    }
  }
  return [...byName, ...byPlace];
}

if (typeof module !== 'undefined') module.exports = { searchQuests };
