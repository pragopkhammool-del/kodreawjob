// Service Worker for Background & Live Desktop/Mobile Screen Notifications (กดแล้วจบ)
// Handles real Web Push events even when the website tab/link is closed!
// Does NOT intercept or cache network fetches so Vite dev & live API requests stay fresh.

const DEFAULT_ICON =
  '/assets/aistudio/810624000_983971044712451_6466500635178443708_n_81f9a476.jpg';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Fires when a real background Web Push arrives from the server —
// works even when the website tab/link is completely closed!
self.addEventListener('push', (event) => {
  let payload = {
    title: 'มีการแจ้งเตือนใหม่ · กดแล้วจบ',
    body: 'แตะเพื่อเปิดดูข้อความหรืออัปเดตล่าสุด',
    url: '/forum',
    tag: 'kodraewjob-push',
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url:
            typeof parsed.url === 'string' &&
            parsed.url.startsWith('/') &&
            !parsed.url.startsWith('//')
              ? parsed.url
              : '/forum',
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag,
          icon:
            typeof parsed.icon === 'string' && parsed.icon.startsWith('/')
              ? parsed.icon
              : DEFAULT_ICON,
          badge:
            typeof parsed.badge === 'string' && parsed.badge.startsWith('/')
              ? parsed.badge
              : DEFAULT_ICON,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text.slice(0, 240);
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title.slice(0, 140), {
      body: payload.body.slice(0, 260),
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: true,
      requireInteraction: false,
      vibrate: [140, 70, 140],
      data: { url: payload.url },
    })
  );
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
