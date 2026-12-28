// Added to the app's service worker (vite.config.ts, workbox importScripts): shows the bottle
// reminders sent by the Supabase function "bottle-reminders", and opens the app when one is tapped.
self.addEventListener("push", (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (e) { m = { body: event.data && event.data.text() }; }
  const scope = self.registration.scope;
  event.waitUntil(self.registration.showNotification(m.title || "Cépage", {
    body: m.body || "",
    icon: scope + "icon-192.png",
    badge: scope + "icon-192.png",
    tag: "bottle-reminder",
    data: { url: new URL(m.url || "./#/", scope).href },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of open) if ("focus" in c) { await c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
