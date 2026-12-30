// Runs before first paint so a dark room stays dark.
(function () {
  var t = 'auto', s = {};
  var read = function () { try { s = JSON.parse(localStorage.getItem('daily-quran')) || {}; } catch (e) {} };
  read(); t = s.theme || 'auto';
  window.applyTheme = function (theme) {
    read();
    var p = new Intl.DateTimeFormat('en-GB', { timeZone: s.here === true ? undefined : 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':');
    var m = p[0] * 60 + +p[1];
    var dark = theme === 'dark' || (theme !== 'light' && (m >= 19 * 60 || m < 6 * 60 + 30));
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var c = document.querySelector('meta[name=theme-color]');
    if (c) c.content = dark ? '#071A3B' : '#8CC4FF';
  };
  window.applyTheme(t);
})();
