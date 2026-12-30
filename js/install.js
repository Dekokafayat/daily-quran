// Putting the site on a phone's home screen, sharing it, and moving to a new version.
import { h, icon, btn, toast, topBar, route, S, save } from './app.js';

let offer = null; // Chrome and Samsung Internet hand this over when the site can be installed
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; if (S && /^#\/(install|today)?$/.test(location.hash || '#/today')) route(false); });
addEventListener('appinstalled', () => { offer = null; toast('Installed. Look for Daily Quran among your apps.'); route(false); });

const link = () => new URL('./', document.baseURI).href;
async function share() {
  if (navigator.share) { try { await navigator.share({ title: 'Daily Quran', text: 'Daily Quran, adhkar and hadith', url: link() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link()); toast('Link copied. Paste it into a message.'); } catch { toast(link()); }
}
async function ask() { const o = offer; offer = null; await o.prompt(); await o.userChoice; route(false); }

// A quiet card on Today, until it is installed or put away.
export const installCard = () => !installed() && !S.noinstall && h('div', { class: 'cont' }, icon('phone'), h('a', { class: 'grow plain', href: '#/install' }, h('b', {}, 'Put this on your phone'), h('br'), h('span', { class: 'soft' }, 'Opens like an app, even offline')),
  h('button', { type: 'button', class: 'icon', 'aria-label': 'Hide this', onclick: () => { S.noinstall = true; save(); route(false); toast('Hidden. It is still in Settings.'); } }, icon('close')));

export function pageInstall() {
  const steps = (...x) => h('ol', { class: 'steps' }, x.map((t) => h('li', {}, t)));
  const android = h('section', { class: 'set' }, h('h2', {}, 'Android'), offer ? h('p', { class: 'pad1' }, btn('Install', ask))
    : steps('Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap Add to Home screen, then Install.'),
    h('p', { class: 'soft small pad1' }, 'In Samsung Internet, tap the three lines at the bottom, then Add page to, then Home screen.'));
  const iphone = h('section', { class: 'set' }, h('h2', {}, 'iPhone'), steps('Open this page in Safari.', 'Tap Share, the square with an arrow pointing up. On newer iPhones it may be behind the three dots.', 'Scroll down, tap Add to Home Screen, then Add.'),
    h('p', { class: 'soft small pad1' }, 'If you opened the link inside WhatsApp, open it in Safari first. If you have already used the site in Safari, export a backup from Settings and import it in the app, because iPhone keeps the two apart.'));
  return h('div', {}, topBar('On your phone', '#/settings'), h('div', { class: 'page' },
    installed() ? h('p', { class: 'big' }, 'You are using the installed app.') : h('p', { class: 'big' }, 'Add it to your home screen and it opens like any other app. It is free and there is no app store.'),
    !installed() && (ios ? [iphone, android] : [android, iphone]),
    h('section', { class: 'set' }, h('h2', {}, 'Share it'), h('p', { class: 'soft' }, 'Each phone keeps its own bookmarks, counts and progress. Nobody sees yours.'), h('p', { class: 'pad1' }, btn('Share the link', share))),
    h('p', { class: 'pad1 soft small' }, 'The Quran, adhkar, topics and prayer guide work offline. The recitation needs the internet.')));
}

export function keepFresh() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller; // the very first visit is not an update
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('A new version is ready.', 'Open it', () => location.reload()); });
  navigator.serviceWorker.register('sw.js').then((r) => {
    // An installed app can stay open for days, so look again when it comes back into view.
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); r.update().catch(() => {}); } });
  }).catch(() => {});
}
