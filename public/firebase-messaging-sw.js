// Register before Firebase's default handler, which otherwise opens a browser window.
self.addEventListener('notificationclick', function (event) {
  var data = event.notification.data || {};
  var message = data.FCM_MSG || {};
  var payload = message.data || data;
  var path = payload.path || payload.link;
  if (!path || typeof path !== 'string' || path.indexOf('//') === 0 || path.indexOf('\\') !== -1) return;
  var target;
  try {
    target = new URL(path, self.location.origin);
    if (target.protocol !== 'https:' && target.protocol !== 'http:') return;
    if (target.origin !== self.location.origin && ['lettflix.com', 'www.lettflix.com', 'lettflix.lovable.app'].indexOf(target.hostname) === -1) return;
    target = new URL(target.pathname + target.search + target.hash, self.location.origin).href;
  } catch (_) { return; }
  event.stopImmediatePropagation();
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async function (windows) {
    var sameApp = windows.filter(function (client) { return new URL(client.url).origin === self.location.origin; });
    var client = sameApp.find(function (item) { return item.focused; }) || sameApp[0];
    if (client) {
      var navigated = await client.navigate(target);
      if (navigated) { await navigated.focus(); return; }
    }
    return self.clients.openWindow(target);
  }));
});

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
firebase.messaging();
