/* helpers.js
   - Responsible for data storage, validation, and small utilities.
   - Exposes a HydrationHelpers namespace for other modules.
*/
(function(window, $){
  'use strict';

  const LS_KEYS = {
    ENTRIES: 'hydration.entries.v1',
    SETTINGS: 'hydration.settings.v1'
  };

  // Utilities
  function formatTime(ts){
    const d = new Date(ts);
    return d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  }

  function todayKey(date){
    const d = date ? new Date(date) : new Date();
    return d.toISOString().slice(0,10); // YYYY-MM-DD
  }

  function loadJSON(key){
    try{
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch(e){
      console.error('loadJSON error', e);
      return null;
    }
  }

  function saveJSON(key, obj){
    try{
      localStorage.setItem(key, JSON.stringify(obj));
      return true;
    } catch(e){
      console.error('saveJSON error', e);
      return false;
    }
  }

  // Get all entries object: { 'YYYY-MM-DD': [ {id, amount, ts} ] }
  function loadAllEntries(){
    return loadJSON(LS_KEYS.ENTRIES) || {};
  }

  function saveAllEntries(entries){
    return saveJSON(LS_KEYS.ENTRIES, entries);
  }

  function loadSettings(){
    const defaults = { goal: 2000, unit: 'ml', reminder: {enabled:false, minutes:60}, lastRemindAt: null };
    const s = loadJSON(LS_KEYS.SETTINGS) || {};
    return Object.assign({}, defaults, s);
  }

  function saveSettings(settings){
    return saveJSON(LS_KEYS.SETTINGS, settings);
  }

  function generateId(){
    return 'id_' + Math.random().toString(36).slice(2,10);
  }

  // Add entry for a specific date (ISO yyyy-mm-dd)
  function addEntryFor(dateKey, amount){
    if (!dateKey) dateKey = todayKey();
    const entries = loadAllEntries();
    entries[dateKey] = entries[dateKey] || [];
    const item = { id: generateId(), amount: Number(amount), ts: Date.now() };
    entries[dateKey].push(item);
    saveAllEntries(entries);
    return item;
  }

  function deleteEntry(dateKey, id){
    const entries = loadAllEntries();
    if (!entries[dateKey]) return false;
    const idx = entries[dateKey].findIndex(e => e.id === id);
    if (idx === -1) return false;
    entries[dateKey].splice(idx,1);
    saveAllEntries(entries);
    return true;
  }

  function editEntry(dateKey, id, newAmount){
    const entries = loadAllEntries();
    if (!entries[dateKey]) return false;
    const item = entries[dateKey].find(e => e.id === id);
    if (!item) return false;
    item.amount = Number(newAmount);
    item.ts = Date.now();
    saveAllEntries(entries);
    return true;
  }

  function getEntriesFor(dateKey){
    const entries = loadAllEntries();
    return (entries[dateKey] || []).slice().sort((a,b)=>b.ts - a.ts);
  }

  function computeTotalFor(dateKey){
    const items = getEntriesFor(dateKey);
    return items.reduce((s,i)=>s + Number(i.amount), 0);
  }

  // Compute days streak where total >= goal
  function computeStreak(goal){
    const entries = loadAllEntries();
    const dates = Object.keys(entries).sort().reverse(); // newest first
    if (dates.length === 0) return 0;
    let streak = 0;
    let cursor = new Date();

    function keyFor(d){ return d.toISOString().slice(0,10); }

    while(true){
      const key = keyFor(cursor);
      const total = (entries[key] || []).reduce((s,i)=>s + Number(i.amount), 0);
      if (total >= goal) {
        streak += 1;
      } else {
        break;
      }
      // move to previous day
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  // Validation
  function isPositiveNumber(v){
    const n = Number(v);
    return !isNaN(n) && isFinite(n) && n > 0;
  }

  // Expose helpers
  window.HydrationHelpers = {
    formatTime,
    todayKey,
    loadAllEntries,
    saveAllEntries,
    addEntryFor,
    deleteEntry,
    editEntry,
    getEntriesFor,
    computeTotalFor,
    loadSettings,
    saveSettings,
    computeStreak,
    isPositiveNumber
  };

})(window, jQuery);
