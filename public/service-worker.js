const CACHE_NAME = 'winwize-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/sounds/correct-answer.mp3',
  '/sounds/wrong-answer.mp3',
  '/sounds/game-music.mp3',
  '/sounds/quiz-background.mp3'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .catch((error) => {
        console.error('Cache installation failed:', error);
      })
  );
  self.skipWaiting();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Cache hit - return response
        if (response) {
          return response;
        }
        return fetch(event.request).then(
          (response) => {
            // Check if valid response
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Clone the response
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          }
        );
      })
      .catch(() => {
        // Return offline page if available
        return caches.match('/index.html');
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Handle push notifications
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'New notification from Winwize',
    icon: 'https://readdy.ai/api/search-image?query=blue%20square%20app%20icon%20with%20white%20letter%20W%20bold%20modern%20minimalist%20design%20solid%20blue%20background%20white%20typography%20clean%20professional%20gaming%20app%20logo%20simple%20geometric&width=192&height=192&seq=winwize-blue-w-icon-192&orientation=squarish',
    badge: 'https://readdy.ai/api/search-image?query=blue%20square%20app%20icon%20with%20white%20letter%20W%20bold%20modern%20minimalist%20design%20solid%20blue%20background%20white%20typography%20clean%20professional%20gaming%20app%20logo%20simple%20geometric&width=96&height=96&seq=winwize-blue-w-icon-96&orientation=squarish',
    vibrate: [200, 100, 200],
    tag: 'winwize-notification',
    requireInteraction: false
  };

  event.waitUntil(
    self.registration.showNotification('Winwize', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow('/')
  );
});
