/* Parlé 7 service worker: streak reminders, payment confirmations and test notifications (no offline caching). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let m = { title: "Parlé 7", body: "Time for French", url: "/app", tag: "streak" };
  try {
    if (e.data) m = Object.assign(m, e.data.json());
  } catch (_) {}
  // Always show the notification: Safari (and iOS) cancel a push subscription whose pushes don't show one, and Chrome
  // replaces a silent push with a generic "site updated in the background" message.
  e.waitUntil(
    self.registration.showNotification(m.title, {
      body: m.body,
      tag: m.tag,
      renotify: true,
      icon: "/icons/icon-192.png", // the full-colour Parlé 7 logo
      badge: "/icons/badge-96.png", // the logo mark in white (Android status bar)
      data: { url: m.url },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/app", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
