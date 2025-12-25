import { supabase } from '../lib/supabase';

export class PushNotificationManager {
  private static instance: PushNotificationManager;
  private registration: ServiceWorkerRegistration | null = null;

  private constructor() {}

  static getInstance(): PushNotificationManager {
    if (!PushNotificationManager.instance) {
      PushNotificationManager.instance = new PushNotificationManager();
    }
    return PushNotificationManager.instance;
  }

  async initialize(): Promise<boolean> {
    try {
      // Check if service workers are supported
      if (!('serviceWorker' in navigator)) {
        console.warn('Service Workers not supported');
        return false;
      }

      // Check if notifications are supported
      if (!('Notification' in window)) {
        console.warn('Notifications not supported');
        return false;
      }

      // Skip service worker registration in development mode
      if (import.meta.env.DEV) {
        console.log('Service Worker registration skipped in development mode');
        return false;
      }

      // Register service worker with correct path for production
      const swPath = `${__BASE_PATH__}/service-worker.js`;
      
      this.registration = await navigator.serviceWorker.register(swPath, {
        scope: __BASE_PATH__ || '/'
      });
      
      console.log('Service Worker registered successfully');

      return true;
    } catch (error) {
      console.warn('Service Worker registration failed (this is normal in development):', error);
      // Don't throw error, just return false to allow app to continue
      return false;
    }
  }

  async requestPermission(): Promise<NotificationPermission> {
    try {
      const permission = await Notification.requestPermission();
      console.log('Notification permission:', permission);
      return permission;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return 'denied';
    }
  }

  async subscribeToPush(userId: string): Promise<boolean> {
    try {
      if (!this.registration) {
        await this.initialize();
      }

      if (!this.registration) {
        throw new Error('Service Worker not registered');
      }

      // Request notification permission
      const permission = await this.requestPermission();
      if (permission !== 'granted') {
        console.warn('Notification permission not granted');
        return false;
      }

      // Subscribe to push notifications
      const subscription = await this.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(
          import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
        )
      });

      // Save subscription to database
      const { error } = await supabase
        .from('profiles')
        .update({
          push_subscription: subscription.toJSON()
        })
        .eq('id', userId);

      if (error) throw error;

      console.log('Push subscription saved successfully');
      return true;
    } catch (error) {
      console.error('Error subscribing to push:', error);
      return false;
    }
  }

  async sendNotification(title: string, options: NotificationOptions & { vibrate?: number[] }): Promise<void> {
    try {
      // Check permission
      if (Notification.permission !== 'granted') {
        console.warn('Notification permission not granted');
        return;
      }

      // Vibrate if supported
      if ('vibrate' in navigator && options.vibrate) {
        navigator.vibrate(options.vibrate);
      }

      // Show notification
      if (this.registration) {
        await this.registration.showNotification(title, {
          ...options,
          icon: options.icon || '/icon-192x192.png',
          badge: options.badge || '/icon-192x192.png',
          requireInteraction: true
        });
      } else {
        // Fallback to regular notification
        new Notification(title, options);
        
        // Vibrate
        if ('vibrate' in navigator && options.vibrate) {
          navigator.vibrate(options.vibrate);
        }
      }
    } catch (error) {
      console.error('Error sending notification:', error);
    }
  }

  async sendTournamentAlert(
    tournamentName: string,
    timeUntilStart: string,
    vibrate: boolean = true
  ): Promise<void> {
    const vibratePattern = vibrate ? [200, 100, 200, 100, 200, 100, 200] : undefined;

    await this.sendNotification('🏆 Tournament Alert', {
      body: `${tournamentName} starts in ${timeUntilStart}! Get ready!`,
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      tag: 'tournament-alert',
      vibrate: vibratePattern,
      data: {
        url: '/tournament-waiting',
        type: 'tournament_alert'
      },
      actions: [
        {
          action: 'open',
          title: 'Join Now'
        },
        {
          action: 'close',
          title: 'Dismiss'
        }
      ]
    });
  }

  async testNotification(): Promise<void> {
    await this.sendNotification('🎮 Test Notification', {
      body: 'This is a test notification with vibration!',
      icon: '/icon-192x192.png',
      vibrate: [200, 100, 200, 100, 200],
      tag: 'test-notification'
    });
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async unsubscribe(userId: string): Promise<boolean> {
    try {
      if (!this.registration) {
        return false;
      }

      const subscription = await this.registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
      }

      // Remove from database
      const { error } = await supabase
        .from('profiles')
        .update({
          push_subscription: null
        })
        .eq('id', userId);

      if (error) throw error;

      return true;
    } catch (error) {
      console.error('Error unsubscribing:', error);
      return false;
    }
  }
}

export const pushNotificationManager = PushNotificationManager.getInstance();
