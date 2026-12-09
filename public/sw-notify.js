// Service Worker for Desktop & Mobile Screen Notifications (กดแล้วจบ)
// Keeps notification delivery working across Desktop Chrome/Edge/Firefox/Safari,
// Android Chrome, and iOS Safari Home Screen Web Apps without interfering with network caching.

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl =
    event.notification &&
    event.notification.data &&
    typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/forum';

  // Allow only safe relative paths inside this origin
  const safePath = rawUrl.startsWith('/') && !rawUrl.startsWith('//') ? rawUrl : '/forum';
  const targetFullUrl = new URL(safePath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({ type: 'KODRAEWJOB_NOTIFICATION_CLICK', url: safePath });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetFullUrl);
        }
        return undefined;
      })
  );
});
