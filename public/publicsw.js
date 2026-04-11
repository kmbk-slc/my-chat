self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const options = {
    body: data.body || '新着メッセージがあります',
    icon: '/icon.png',
    badge: '/icon.png',
  };
  event.waitUntil(self.registration.showNotification(data.title || '通知', options));
});