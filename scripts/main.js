/* main.js
   - Entry point. Must only call App.init and App.render on window.App and guard for missing methods.
*/
$(function(){
  try {
    if (!window.App || typeof App.init !== 'function' || typeof App.render !== 'function') {
      console.error('[Contract] Missing App.init/App.render');
      return;
    }
    App.init();
    App.render();
  } catch (e) {
    console.error('Initialization failed', e);
  }
});
