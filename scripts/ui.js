/* ui.js
   - Responsible for rendering the UI, handling DOM interactions and accessibility.
   - Exposes window.App with App.init and App.render to satisfy the contract.
*/
(function($){
  'use strict';

  window.App = window.App || {};

  // Application state lives here; persistent parts are stored via HydrationHelpers.
  App.state = {
    settings: null,
    todayKey: null,
    reminderTimer: null,
    toastTimeout: null
  };

  // Render helpers: build components using template literals and jQuery
  function buildHeaderControls(settings){
    return $(`
      <div class="flex flex-col sm:flex-row sm:items-center sm:gap-4 w-full">
        <div class="flex items-center gap-3">
          <label for="goalInput" class="sr-only">Daily goal</label>
          <input id="goalInput" type="number" min="100" step="50" aria-label="Daily goal in milliliters" value="${settings.goal}" class="w-28 px-3 py-2 rounded-md border border-slate-200 focus:ring-2 focus:ring-emerald-200">
          <span class="text-sm text-slate-600">ml goal</span>
        </div>
        <div class="mt-3 sm:mt-0 sm:ml-auto flex items-center gap-3">
          <button id="saveGoalBtn" class="px-3 py-2 rounded-md btn-primary focus:outline-none focus:ring-2 focus:ring-emerald-300" aria-label="Save daily goal">Save Goal</button>
          <button id="resetBtn" class="px-3 py-2 rounded-md bg-white border border-slate-200 text-slate-700 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-100" aria-label="Reset today's entries">Reset Today</button>
        </div>
      </div>
    `);
  }

  function buildProgress(total, goal){
    const pct = Math.min(100, Math.round((total / goal) * 100));
    // Use inline style for conic gradient stop based on pct
    const angle = Math.round((pct / 100) * 360);
    return $(`
      <div class="flex flex-col items-center gap-4">
        <div class="halo" style="background: conic-gradient(var(--accent-500) 0deg ${angle}deg, rgba(16,185,129,0.12) ${angle}deg 360deg);" aria-hidden="true">
          <div class="halo-inner" role="img" aria-label="Progress towards daily water goal">
            <div class="text-center">
              <div class="text-lg font-semibold text-slate-900">${pct}%</div>
              <div class="text-xs text-slate-500">of ${goal} ml</div>
            </div>
          </div>
        </div>
        <div class="text-sm text-slate-600">You have consumed <span class="font-medium text-slate-800">${total} ml</span> today</div>
      </div>
    `);
  }

  function buildQuickAdd(){
    return $(`
      <div class="flex flex-wrap gap-3 items-center">
        <div class="flex gap-2">
          <button class="btn-quick px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-200 quick-add" data-amount="100" aria-label="Add 100 ml">100 ml</button>
          <button class="btn-quick px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-200 quick-add" data-amount="250" aria-label="Add 250 ml">250 ml</button>
          <button class="btn-quick px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-200 quick-add" data-amount="500" aria-label="Add 500 ml">500 ml</button>
        </div>
        <div class="flex items-center gap-2">
          <label for="customAmt" class="sr-only">Custom amount</label>
          <input id="customAmt" type="number" min="10" step="10" placeholder="Custom ml" aria-label="Custom amount ml" class="w-28 px-3 py-2 rounded-md border border-slate-200 focus:ring-2 focus:ring-emerald-200">
          <button id="addCustomBtn" class="px-3 py-2 rounded-md btn-primary focus:outline-none focus:ring-2 focus:ring-emerald-300">Add</button>
        </div>
      </div>
    `);
  }

  function buildEntriesList(entries){
    if (!entries || entries.length === 0){
      return $(`<div class="text-sm text-slate-500">No drinks logged yet — add one to get started.</div>`);
    }
    const list = $(`<ul class="space-y-3 w-full" aria-live="polite"></ul>`);
    entries.forEach(item => {
      const li = $(`
        <li class="flex items-center justify-between gap-3 p-3 rounded-md bg-white/80 border border-slate-100">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 flex items-center justify-center rounded-full bg-emerald-50 text-emerald-600 font-semibold">${item.amount}</div>
            <div>
              <div class="font-medium text-slate-800">${item.amount} ml</div>
              <div class="text-xs text-slate-500">${HydrationHelpers.formatTime(item.ts)}</div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button class="edit-entry px-2 py-1 text-sm text-slate-600 hover:text-slate-800 focus:outline-none" data-id="${item.id}" aria-label="Edit entry ${item.amount} ml">Edit</button>
            <button class="delete-entry px-2 py-1 text-sm text-rose-600 hover:underline focus:outline-none" data-id="${item.id}" aria-label="Delete entry ${item.amount} ml">Delete</button>
          </div>
        </li>
      `);
      list.append(li);
    });
    return list;
  }

  function buildReminders(settings){
    return $(`
      <div class="flex items-center gap-3 sm:gap-6">
        <label class="inline-flex items-center gap-2">
          <input id="reminderToggle" type="checkbox" ${settings.reminder.enabled ? 'checked' : ''} class="h-4 w-4" aria-label="Enable reminders">
          <span class="text-sm text-slate-700">Reminders</span>
        </label>
        <div class="flex items-center gap-2">
          <label for="reminderMinutes" class="sr-only">Minutes between reminders</label>
          <input id="reminderMinutes" type="number" min="15" step="5" value="${settings.reminder.minutes}" class="w-20 px-2 py-1 rounded-md border border-slate-200 text-sm" aria-label="Minutes between reminders">
          <span class="text-sm text-slate-500">minutes</span>
        </div>
        <div class="ml-auto text-sm text-slate-600">Streak: <span id="streakDisplay" class="font-medium text-slate-800">--</span> days</div>
      </div>
    `);
  }

  // Toast / Nudge UI
  App.showToast = function(message){
    // remove existing toast
    $('.toast').remove();
    const t = $("<div class='toast' role='status' aria-live='polite'></div>");
    t.html(`<div class=\"flex items-start gap-3\"><div class=\"w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-semibold\">H</div><div><div class=\"font-medium text-slate-800\">Hydration nudge</div><div class=\"text-sm text-slate-600\">${message}</div></div></div>`);
    $('body').append(t);
    // animate in
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      t.hide().slideDown(250);
    }
    // auto dismiss
    clearTimeout(App.state.toastTimeout);
    App.state.toastTimeout = setTimeout(() => { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) t.slideUp(200, ()=>t.remove()); else t.remove(); }, 6000);
  };

  // Start reminders using settings
  App.startReminders = function(){
    const s = App.state.settings;
    App.stopReminders();
    if (!s.reminder.enabled) return;
    const ms = Math.max(15, Number(s.reminder.minutes)) * 60000;
    // Simple interval nudges while page is open
    App.state.reminderTimer = setInterval(()=>{
      // Gentle check: if already met goal, give congratulatory message instead
      const total = HydrationHelpers.computeTotalFor(App.state.todayKey);
      if (total >= s.goal){
        App.showToast(`Nice! You've met your goal for today (${total} ml). Consider resting.`);
      } else {
        const remaining = Math.max(0, s.goal - total);
        App.showToast(`Time for a sip — ${remaining} ml left to reach your goal.`);
      }
    }, ms);
  };

  App.stopReminders = function(){
    if (App.state.reminderTimer) { clearInterval(App.state.reminderTimer); App.state.reminderTimer = null; }
  };

  // Bind events after rendering
  function bindEvents(){
    // Save goal
    $('#saveGoalBtn').off('click').on('click', function(){
      const val = Number($('#goalInput').val());
      if (!HydrationHelpers.isPositiveNumber(val) || val < 100) {
        App.showToast('Please enter a reasonable goal (>=100 ml).');
        return;
      }
      App.state.settings.goal = Math.round(val);
      HydrationHelpers.saveSettings(App.state.settings);
      App.showToast('Daily goal saved');
      App.render();
    });

    // Reset today
    $('#resetBtn').off('click').on('click', function(){
      if (!confirm('Clear all entries for today? This cannot be undone.')) return;
      const entries = HydrationHelpers.loadAllEntries();
      entries[App.state.todayKey] = [];
      HydrationHelpers.saveAllEntries(entries);
      App.showToast('Today\'s entries cleared');
      App.render();
    });

    // Quick add buttons
    $('.quick-add').off('click').on('click', function(){
      const amt = Number($(this).data('amount'));
      HydrationHelpers.addEntryFor(App.state.todayKey, amt);
      App.showToast(`${amt} ml added`);
      App.render();
    });

    // Custom add
    $('#addCustomBtn').off('click').on('click', function(){
      const val = Number($('#customAmt').val());
      if (!HydrationHelpers.isPositiveNumber(val) || val < 10){
        App.showToast('Enter a valid amount (>=10 ml).');
        return;
      }
      HydrationHelpers.addEntryFor(App.state.todayKey, Math.round(val));
      $('#customAmt').val('');
      App.showToast('Added');
      App.render();
    });

    // Delete entry
    $('.delete-entry').off('click').on('click', function(){
      const id = $(this).data('id');
      const ok = confirm('Delete this entry?');
      if (!ok) return;
      HydrationHelpers.deleteEntry(App.state.todayKey, id);
      App.showToast('Entry deleted');
      App.render();
    });

    // Edit entry inline
    $('.edit-entry').off('click').on('click', function(){
      const id = $(this).data('id');
      const items = HydrationHelpers.getEntriesFor(App.state.todayKey);
      const item = items.find(i => i.id === id);
      if (!item) return;
      const newVal = prompt('Edit amount (ml):', item.amount);
      if (newVal === null) return;
      if (!HydrationHelpers.isPositiveNumber(newVal)) { App.showToast('Invalid amount'); return; }
      HydrationHelpers.editEntry(App.state.todayKey, id, Math.round(Number(newVal)));
      App.showToast('Entry updated');
      App.render();
    });

    // Reminders toggle and minutes
    $('#reminderToggle').off('change').on('change', function(){
      App.state.settings.reminder.enabled = $(this).is(':checked');
      HydrationHelpers.saveSettings(App.state.settings);
      App.startReminders();
      App.showToast(App.state.settings.reminder.enabled ? 'Reminders enabled' : 'Reminders disabled');
    });
    $('#reminderMinutes').off('change').on('change', function(){
      const v = Number($(this).val());
      if (!HydrationHelpers.isPositiveNumber(v) || v < 15) { App.showToast('Please set at least 15 minutes'); $(this).val(App.state.settings.reminder.minutes); return; }
      App.state.settings.reminder.minutes = Math.round(v);
      HydrationHelpers.saveSettings(App.state.settings);
      App.startReminders();
      App.showToast('Reminder interval saved');
    });

    // Help button
    $('#helpBtn').off('click').on('click', function(){
      App.showToast('Tip: Use quick-add buttons, set reminders, and build streaks by meeting your daily goal.');
    });

    // Keyboard shortcuts
    $(document).off('keydown.hydration').on('keydown.hydration', function(e){
      // Space => add default 250ml (when not focusing an input)
      const active = document.activeElement;
      const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
      if (isInput) return;
      if (e.key === ' '){ e.preventDefault(); HydrationHelpers.addEntryFor(App.state.todayKey, 250); App.showToast('250 ml added (shortcut)'); App.render(); }
      if (e.key === 'g' || e.key === 'G'){ e.preventDefault(); $('#goalInput').focus(); }
    });

    // Accessibility: focus visible styling handled by Tailwind focus utilities
  }

  // Main render
  App.render = function(){
    try{
      const settings = App.state.settings || HydrationHelpers.loadSettings();
      App.state.settings = settings;
      App.state.todayKey = HydrationHelpers.todayKey();
      const total = HydrationHelpers.computeTotalFor(App.state.todayKey);
      const entries = HydrationHelpers.getEntriesFor(App.state.todayKey);
      const streak = HydrationHelpers.computeStreak(settings.goal);

      const container = $("<div class='space-y-6'></div>");

      // Top controls
      const ctrl = buildHeaderControls(settings);
      container.append($(`<section class='card p-4 sm:p-6' aria-labelledby='controlsHeading'></section>`).append(ctrl));

      // Main grid
      const grid = $(`<section class='grid grid-cols-1 md:grid-cols-3 gap-6'></section>`);

      // Left: Progress
      const progressCard = $(`<div class='card p-6 flex flex-col items-center'></div>`);
      progressCard.append(buildProgress(total, settings.goal));
      grid.append(progressCard);

      // Middle: add controls
      const addCard = $(`<div class='card p-6 md:col-span-2'></div>`);
      addCard.append(`<h2 class='text-sm text-slate-600 mb-3'>Quick add</h2>`);
      addCard.append(buildQuickAdd());
      addCard.append(`<hr class='my-4'>`);
      addCard.append(`<div class='mb-3'>${buildReminders(settings).prop('outerHTML')}</div>`);
      // replace streak display after building
      grid.append(addCard);

      container.append(grid);

      // Entries
      const entriesCard = $(`<section class='card p-4 sm:p-6' aria-labelledby='entriesHeading'>
        <h3 id='entriesHeading' class='text-sm font-semibold text-slate-800 mb-3'>Today's log</h3>
      </section>`);

      entriesCard.append(buildEntriesList(entries));
      container.append(entriesCard);

      // Footer summary
      const summary = $(`<div class='text-sm text-slate-600 flex items-center justify-between'><div>Goal: ${settings.goal} ml</div><div>Consumed: ${total} ml</div><div>Remaining: ${Math.max(0, settings.goal - total)} ml</div></div>`);
      container.append($(`<div class='mt-2'></div>`).append(summary));

      // Render
      $('#app').empty().append(container);

      // Set streak display value if present
      $('#streakDisplay').text(streak);

      // Bind all event handlers
      bindEvents();

      // Ensure reminders running
      App.startReminders();

    } catch (e){
      console.error('Render failed', e);
      App.showToast('An error occurred while rendering the app. See console.');
    }
  };

  App.init = function(){
    try{
      App.state.settings = HydrationHelpers.loadSettings();
      App.state.todayKey = HydrationHelpers.todayKey();
      // Start reminders only if enabled
      if (App.state.settings && App.state.settings.reminder && App.state.settings.reminder.enabled){
        App.startReminders();
      }

      // Small friendly greeting if first time
      const entriesForToday = HydrationHelpers.getEntriesFor(App.state.todayKey);
      if (entriesForToday.length === 0){
        // Delay briefly so rendering occurs first
        setTimeout(()=>{ App.showToast('Welcome! Add water with quick-add or custom amounts. Press Space to add 250 ml.'); }, 600);
      }

    } catch (e){
      console.error('Init failed', e);
    }
  };

})(jQuery);
