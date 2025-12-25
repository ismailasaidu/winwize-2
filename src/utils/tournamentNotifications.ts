// Tournament Notification & Vibration System
// Works on both mobile and desktop

export class TournamentNotificationManager {
  private static instance: TournamentNotificationManager;
  private permission: NotificationPermission = 'default';
  private activeAlerts: Set<string> = new Set();

  private constructor() {
    if ('Notification' in window) {
      this.permission = Notification.permission;
    }
  }

  static getInstance(): TournamentNotificationManager {
    if (!TournamentNotificationManager.instance) {
      TournamentNotificationManager.instance = new TournamentNotificationManager();
    }
    return TournamentNotificationManager.instance;
  }

  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported');
      return false;
    }

    if (this.permission === 'granted') {
      return true;
    }

    try {
      const permission = await Notification.requestPermission();
      this.permission = permission;
      return permission === 'granted';
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }

  // ✅ VIBRATION PATTERNS
  private vibrate(pattern: number[]): void {
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (error) {
        console.warn('Vibration not supported or failed:', error);
      }
    }
  }

  // ✅ SEND NOTIFICATION WITH VIBRATION
  async sendNotification(
    title: string,
    body: string,
    options: {
      icon?: string;
      badge?: string;
      vibrate?: number[];
      requireInteraction?: boolean;
      tag?: string;
    } = {}
  ): Promise<void> {
    // Prevent duplicate notifications
    if (options.tag && this.activeAlerts.has(options.tag)) {
      return;
    }

    // Vibrate first (works even if notifications are denied)
    if (options.vibrate) {
      this.vibrate(options.vibrate);
    }

    // Try to show notification
    if (this.permission === 'granted') {
      try {
        const notification = new Notification(title, {
          body,
          icon: options.icon || '/logo.png',
          badge: options.badge || '/logo.png',
          vibrate: options.vibrate || [200, 100, 200],
          requireInteraction: options.requireInteraction || false,
          tag: options.tag || `notification-${Date.now()}`
        });

        if (options.tag) {
          this.activeAlerts.add(options.tag);
        }

        // Auto-close after 10 seconds
        setTimeout(() => {
          notification.close();
          if (options.tag) {
            this.activeAlerts.delete(options.tag);
          }
        }, 10000);

        // Handle click
        notification.onclick = () => {
          window.focus();
          notification.close();
          if (options.tag) {
            this.activeAlerts.delete(options.tag);
          }
        };
      } catch (error) {
        console.error('Error showing notification:', error);
      }
    } else {
      // Fallback: Show in-app banner
      this.showInAppBanner(title, body);
    }
  }

  // ✅ FALLBACK: IN-APP BANNER
  private showInAppBanner(title: string, body: string): void {
    const banner = document.createElement('div');
    banner.className = 'fixed top-4 right-4 bg-blue-600 text-white px-6 py-4 rounded-xl shadow-2xl z-50 max-w-sm animate-slide-in';
    banner.innerHTML = `
      <div class="flex items-start gap-3">
        <i class="ri-notification-3-line text-2xl"></i>
        <div class="flex-1">
          <div class="font-bold mb-1">${title}</div>
          <div class="text-sm opacity-90">${body}</div>
        </div>
        <button class="text-white hover:text-gray-200" onclick="this.parentElement.parentElement.remove()">
          <i class="ri-close-line text-xl"></i>
        </button>
      </div>
    `;

    document.body.appendChild(banner);

    // Auto-remove after 8 seconds
    setTimeout(() => {
      banner.remove();
    }, 8000);
  }

  // ✅ TOURNAMENT-SPECIFIC ALERTS
  async sendTournamentAlert(
    type: 'starting_soon' | 'starting_now' | 'ending_soon' | 'last_minute',
    tournamentName: string,
    timeLeft: string
  ): Promise<void> {
    const alerts = {
      starting_soon: {
        title: '⏰ Tournament Starting Soon!',
        body: `${tournamentName} starts in ${timeLeft}!`,
        vibrate: [200, 100, 200, 100, 200],
        tag: `tournament-start-${timeLeft}`
      },
      starting_now: {
        title: '🚀 Tournament Starting NOW!',
        body: `${tournamentName} is starting! Get ready!`,
        vibrate: [300, 100, 300, 100, 300, 100, 300],
        requireInteraction: true,
        tag: 'tournament-start-now'
      },
      ending_soon: {
        title: '⚠️ Tournament Ending Soon!',
        body: `Only ${timeLeft} left to play ${tournamentName}!`,
        vibrate: [400, 100, 400, 100, 400],
        tag: `tournament-end-${timeLeft}`
      },
      last_minute: {
        title: '🔴 FINAL MINUTE!',
        body: `Last chance! ${timeLeft} left in ${tournamentName}!`,
        vibrate: [600, 100, 600, 100, 600, 100, 600],
        requireInteraction: true,
        tag: 'tournament-last-minute'
      }
    };

    const alert = alerts[type];
    await this.sendNotification(alert.title, alert.body, alert);
  }

  // ✅ TEST NOTIFICATION (for admin)
  async testNotification(): Promise<void> {
    await this.sendNotification(
      '🧪 Test Notification',
      'If you can see this, notifications are working correctly!',
      {
        vibrate: [200, 100, 200, 100, 200],
        requireInteraction: false,
        tag: 'test-notification'
      }
    );
  }

  // ✅ CLEAR ALL ACTIVE ALERTS
  clearAllAlerts(): void {
    this.activeAlerts.clear();
  }
}

// Export singleton instance
export const tournamentNotifications = TournamentNotificationManager.getInstance();
