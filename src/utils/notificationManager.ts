// ✅ Browser Notification Manager with Vibration Support

export class NotificationManager {
  private static permission: NotificationPermission = 'default';

  // Request notification permission
  static async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.warn('This browser does not support notifications');
      return false;
    }

    if (Notification.permission === 'granted') {
      this.permission = 'granted';
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      this.permission = permission;
      return permission === 'granted';
    }

    return false;
  }

  // Show notification with vibration
  static async show(title: string, options?: NotificationOptions & { vibrate?: number[] }) {
    // Request permission if not granted
    if (this.permission !== 'granted') {
      const granted = await this.requestPermission();
      if (!granted) {
        console.warn('Notification permission denied');
        return;
      }
    }

    // Vibrate if supported and pattern provided
    if (options?.vibrate && 'vibrate' in navigator) {
      navigator.vibrate(options.vibrate);
    }

    // Show notification
    const notification = new Notification(title, {
      icon: '/logo.png',
      badge: '/logo.png',
      ...options
    });

    // Auto-close after 10 seconds
    setTimeout(() => notification.close(), 10000);

    return notification;
  }

  // Vibrate device (cross-platform)
  static vibrate(pattern: number | number[]) {
    if ('vibrate' in navigator) {
      navigator.vibrate(pattern);
      return true;
    }
    return false;
  }

  // Tournament-specific notifications
  static async tournamentStarting(tournamentName: string, minutesLeft: number) {
    await this.show(`⏰ Tournament Starting Soon!`, {
      body: `${tournamentName} starts in ${minutesLeft} minute${minutesLeft > 1 ? 's' : ''}!`,
      tag: 'tournament-starting',
      vibrate: [200, 100, 200, 100, 200, 100, 200, 100, 200], // 9 vibrations
      requireInteraction: true
    });
  }

  static async tournamentStarted(tournamentName: string) {
    await this.show(`🔥 Tournament Started!`, {
      body: `${tournamentName} is now live! Play now to compete for prizes!`,
      tag: 'tournament-started',
      vibrate: [300, 100, 300, 100, 300], // 5 strong vibrations
      requireInteraction: true
    });
  }

  static async tournamentEnding(tournamentName: string, minutesLeft: number) {
    await this.show(`⚠️ Tournament Ending Soon!`, {
      body: `Only ${minutesLeft} minute${minutesLeft > 1 ? 's' : ''} left to play ${tournamentName}!`,
      tag: 'tournament-ending',
      vibrate: [400, 100, 400, 100, 400], // 5 urgent vibrations
      requireInteraction: true
    });
  }

  static async tournamentEnded(tournamentName: string) {
    await this.show(`🏁 Tournament Ended!`, {
      body: `${tournamentName} has ended. Winners will be announced soon!`,
      tag: 'tournament-ended',
      vibrate: [200, 100, 200], // 3 vibrations
      requireInteraction: false
    });
  }

  static async tournamentWinner(tournamentName: string, prizeAmount: number) {
    await this.show(`🎉 You Won!`, {
      body: `Congratulations! You won ₦${prizeAmount.toLocaleString()} in ${tournamentName}!`,
      tag: 'tournament-winner',
      vibrate: [500, 200, 500, 200, 500, 200, 500], // 7 celebration vibrations
      requireInteraction: true
    });
  }

  static async newTournament(tournamentName: string, startTime: Date) {
    await this.show(`🏆 New Tournament Available!`, {
      body: `${tournamentName} starts at ${startTime.toLocaleTimeString()}. Register now!`,
      tag: 'new-tournament',
      vibrate: [200, 100, 200], // 3 vibrations
      requireInteraction: true
    });
  }

  static async paymentReceived(amount: number) {
    await this.show(`💰 Payment Received!`, {
      body: `₦${amount.toLocaleString()} has been added to your wallet!`,
      tag: 'payment-received',
      vibrate: [300, 100, 300], // 3 vibrations
      requireInteraction: false
    });
  }

  static async kycApproved() {
    await this.show(`✅ KYC Approved!`, {
      body: `Your KYC verification has been approved. You can now join tournaments!`,
      tag: 'kyc-approved',
      vibrate: [200, 100, 200, 100, 200], // 5 vibrations
      requireInteraction: true
    });
  }

  // Check if notifications are supported
  static isSupported(): boolean {
    return 'Notification' in window;
  }

  // Check if vibration is supported
  static isVibrationSupported(): boolean {
    return 'vibrate' in navigator;
  }

  // Get current permission status
  static getPermission(): NotificationPermission {
    if ('Notification' in window) {
      return Notification.permission;
    }
    return 'denied';
  }
}
