import { StrictMode } from 'react'
import './i18n'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { pushNotificationManager } from './utils/pushNotifications';

// Initialize push notifications (non-blocking)
pushNotificationManager.initialize().then((success) => {
  if (success) {
    console.log('Push notifications initialized successfully');
  } else {
    console.log('Push notifications not available (this is normal in development)');
  }
}).catch((error) => {
  console.log('Push notifications initialization skipped:', error);
});

// Register service worker with proper error handling
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js')
      .then((registration) => {
        console.log('SW registered:', registration);
        
        // Check for updates every hour
        setInterval(() => {
          registration.update();
        }, 60 * 60 * 1000);
      })
      .catch((error) => {
        console.log('SW registration failed:', error);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
