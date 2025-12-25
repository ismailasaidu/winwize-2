class AudioManager {
  private correctSound: HTMLAudioElement;
  private wrongSound: HTMLAudioElement;
  private backgroundMusic: HTMLAudioElement;
  private waitingMusic: HTMLAudioElement;
  private isMuted: boolean = false;
  private initialized: boolean = false;
  private soundEnabled: boolean = true;
  private audioContext: AudioContext | null = null;
  private isBackgroundMusicPlaying: boolean = false;

  constructor() {
    // ✅ FIX: Use DIFFERENT working audio URLs for each sound
    this.correctSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3');
    this.wrongSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3');
    this.backgroundMusic = new Audio('https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3');
    // ✅ Use a DIFFERENT URL for waiting music to avoid conflicts
    this.waitingMusic = new Audio('https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3');
    
    // Configure background music
    this.backgroundMusic.loop = true;
    this.backgroundMusic.volume = 0.3;
    
    // Configure waiting music
    this.waitingMusic.loop = true;
    this.waitingMusic.volume = 0.2;
    
    // Configure sound effects - LOUDER
    this.correctSound.volume = 1.0;
    this.wrongSound.volume = 1.0;

    // ✅ FIX: Add preload attribute for all audio
    this.correctSound.preload = 'auto';
    this.wrongSound.preload = 'auto';
    this.backgroundMusic.preload = 'auto';
    this.waitingMusic.preload = 'auto';

    // Add load event handlers with better logging
    this.correctSound.addEventListener('canplaythrough', () => {
      console.log('✅ Correct sound loaded and ready');
    });
    this.wrongSound.addEventListener('canplaythrough', () => {
      console.log('✅ Wrong sound loaded and ready');
    });
    this.backgroundMusic.addEventListener('canplaythrough', () => {
      console.log('✅ Background music loaded and ready');
    });
    this.waitingMusic.addEventListener('canplaythrough', () => {
      console.log('✅ Waiting music loaded and ready');
    });

    // ✅ IMPROVED: Better error handlers that don't throw errors
    this.correctSound.onerror = (e) => {
      console.warn('⚠️ Correct sound failed to load (non-critical)');
    };
    this.wrongSound.onerror = (e) => {
      console.warn('⚠️ Wrong sound failed to load (non-critical)');
    };
    this.backgroundMusic.onerror = (e) => {
      console.warn('⚠️ Background music failed to load (non-critical)');
    };
    this.waitingMusic.onerror = (e) => {
      console.warn('⚠️ Waiting music failed to load (non-critical) - continuing without it');
    };

    // Load mute preference
    const savedMuteState = localStorage.getItem('audioMuted');
    this.isMuted = savedMuteState === 'true';

    // Initialize audio context
    this.initAudioContext();

    // Setup mobile audio unlock
    this.setupMobileAudioUnlock();
    
    console.log('🎵 AudioManager initialized');
  }

  private initAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioContext = new AudioContextClass();
        console.log('🔊 Audio context created');
      }
    } catch (error) {
      console.warn('⚠️ Could not create audio context:', error);
    }
  }

  private setupMobileAudioUnlock() {
    const unlockAudio = async () => {
      try {
        if (this.audioContext && this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
          console.log('🔊 Audio context resumed');
        }

        // Try to play and pause all audio to unlock
        const unlockPromises = [
          this.correctSound.play().then(() => this.correctSound.pause()).catch(() => {}),
          this.wrongSound.play().then(() => this.wrongSound.pause()).catch(() => {}),
          this.backgroundMusic.play().then(() => this.backgroundMusic.pause()).catch(() => {}),
          this.waitingMusic.play().then(() => this.waitingMusic.pause()).catch(() => {})
        ];

        await Promise.all(unlockPromises);
        
        // Reset all to beginning
        this.correctSound.currentTime = 0;
        this.wrongSound.currentTime = 0;
        this.backgroundMusic.currentTime = 0;
        this.waitingMusic.currentTime = 0;

        this.initialized = true;
        console.log('🔊 Mobile audio unlocked and initialized');
        
        document.removeEventListener('touchstart', unlockAudio);
        document.removeEventListener('touchend', unlockAudio);
        document.removeEventListener('click', unlockAudio);
      } catch (error) {
        console.warn('⚠️ Audio unlock failed:', error);
      }
    };

    document.addEventListener('touchstart', unlockAudio, { once: true });
    document.addEventListener('touchend', unlockAudio, { once: true });
    document.addEventListener('click', unlockAudio, { once: true });
  }

  private async ensureAudioContext() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch (error) {
        console.warn('⚠️ Could not resume audio context:', error);
      }
    }
  }

  async play(soundType: 'questionReveal' | 'correct' | 'wrong' | 'background' | 'correctAnswer' | 'wrongAnswer') {
    if (this.isMuted) return;

    await this.ensureAudioContext();

    try {
      switch (soundType) {
        case 'correct':
        case 'correctAnswer':
          await this.playCorrectSound();
          break;
        case 'wrong':
        case 'wrongAnswer':
          await this.playWrongSound();
          break;
        case 'background':
          await this.playBackgroundMusic();
          break;
      }
    } catch (error) {
      console.warn(`⚠️ Could not play ${soundType} sound:`, error);
    }
  }

  // ✅ IMPROVED: Better waiting music with fallback
  async playWaitingMusic() {
    if (this.isMuted) return;
    
    try {
      await this.ensureAudioContext();
      
      // Stop any other music first
      this.stopBackgroundMusic();
      
      this.waitingMusic.volume = 0.15;
      this.waitingMusic.loop = true;
      this.waitingMusic.currentTime = 0;
      
      await this.waitingMusic.play();
      console.log('🎵 Waiting music started');
    } catch (error) {
      console.log('⚠️ Waiting music not available - continuing without it');
      
      // Try to start on user interaction
      const startMusic = async () => {
        try {
          if (this.waitingMusic && this.waitingMusic.paused && !this.isMuted) {
            await this.waitingMusic.play();
            console.log('🎵 Waiting music started after user interaction');
          }
        } catch (e) {
          // Silently fail - music is optional
        }
      };
      
      document.addEventListener('click', startMusic, { once: true });
      document.addEventListener('touchstart', startMusic, { once: true });
    }
  }

  stopWaitingMusic() {
    try {
      if (this.waitingMusic) {
        this.waitingMusic.pause();
        this.waitingMusic.currentTime = 0;
        console.log('🔇 Waiting music stopped');
      }
    } catch (error) {
      // Silently fail
    }
  }

  async playBackgroundMusic() {
    if (this.isMuted) return;
    
    try {
      await this.ensureAudioContext();
      
      // Stop waiting music if playing
      this.stopWaitingMusic();
      
      this.backgroundMusic.volume = 0.2;
      this.backgroundMusic.loop = true;
      
      if (!this.backgroundMusic.paused) {
        this.backgroundMusic.currentTime = 0;
      }
      
      await this.backgroundMusic.play();
      this.isBackgroundMusicPlaying = true;
      console.log('🎵 Background music started');
    } catch (error) {
      console.log('⚠️ Background music autoplay prevented - will start on user interaction');
      
      const startMusic = async () => {
        try {
          if (this.backgroundMusic && this.backgroundMusic.paused && !this.isMuted) {
            await this.backgroundMusic.play();
            this.isBackgroundMusicPlaying = true;
            console.log('🎵 Background music started after user interaction');
          }
        } catch (e) {
          console.log('Could not start music:', e);
        }
      };
      
      document.addEventListener('click', startMusic, { once: true });
      document.addEventListener('touchstart', startMusic, { once: true });
    }
  }

  stopBackgroundMusic() {
    try {
      if (this.backgroundMusic) {
        this.backgroundMusic.pause();
        this.backgroundMusic.currentTime = 0;
        this.isBackgroundMusicPlaying = false;
        console.log('🔇 Background music stopped');
      }
    } catch (error) {
      // Silently fail
    }
  }

  async playCorrectSound() {
    if (this.isMuted) return;

    try {
      await this.ensureAudioContext();
      
      this.correctSound.currentTime = 0;
      this.correctSound.volume = 1.0;
      
      await this.correctSound.play();
      console.log('✅ Correct sound played');
    } catch (error) {
      console.warn('⚠️ Could not play correct sound:', error);
    }
  }

  async playWrongSound() {
    if (this.isMuted) return;

    try {
      await this.ensureAudioContext();
      
      this.wrongSound.currentTime = 0;
      this.wrongSound.volume = 1.0;
      
      await this.wrongSound.play();
      console.log('❌ Wrong sound played');
    } catch (error) {
      console.warn('⚠️ Could not play wrong sound:', error);
    }
  }

  setBackgroundVolume(volume: number) {
    if (this.backgroundMusic) {
      this.backgroundMusic.volume = Math.max(0, Math.min(1, volume));
    }
    if (this.waitingMusic) {
      this.waitingMusic.volume = Math.max(0, Math.min(1, volume));
    }
  }

  setSoundEffectsVolume(volume: number) {
    const vol = Math.max(0, Math.min(1, volume));
    if (this.correctSound) this.correctSound.volume = vol;
    if (this.wrongSound) this.wrongSound.volume = vol;
  }

  toggleSound(): boolean {
    this.isMuted = !this.isMuted;
    this.soundEnabled = !this.isMuted;
    
    localStorage.setItem('audioMuted', this.isMuted.toString());
    
    console.log(this.isMuted ? '🔇 Sound muted' : '🔊 Sound unmuted');
    
    if (this.isMuted) {
      this.backgroundMusic.pause();
      this.waitingMusic.pause();
    } else {
      if (this.isBackgroundMusicPlaying && this.backgroundMusic.paused) {
        this.backgroundMusic.play().catch(e => console.log('Could not resume music:', e));
      }
    }
    
    return this.soundEnabled;
  }

  pauseBackgroundMusic() {
    if (this.backgroundMusic && !this.backgroundMusic.paused) {
      this.backgroundMusic.pause();
      console.log('⏸️ Background music paused');
    }
  }

  resumeBackgroundMusic() {
    if (this.backgroundMusic && this.backgroundMusic.paused && !this.isMuted) {
      this.backgroundMusic.play().catch(error => {
        console.log('Could not resume background music:', error);
      });
      console.log('▶️ Background music resumed');
    }
  }

  isSoundEnabled(): boolean {
    return this.soundEnabled && !this.isMuted;
  }

  forceInit() {
    this.initialized = true;
    console.log('🔊 Audio force initialized');
  }

  stopAll() {
    this.stopBackgroundMusic();
    this.stopWaitingMusic();
    console.log('🔇 All audio stopped');
  }
}

export const audioManager = new AudioManager();
