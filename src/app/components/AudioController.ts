class AudioController {
  private footstepsAudio: HTMLAudioElement | null = null;
  private doorAudio: HTMLAudioElement | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private drinkingAudio: HTMLAudioElement | null = null;
  private lighterAudio: HTMLAudioElement | null = null;
  private smokingAudio: HTMLAudioElement | null = null;
  private vapeInhaleAudio: HTMLAudioElement | null = null;
  private coughingAudio: HTMLAudioElement | null = null;
  private homeAudio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      this.footstepsAudio = new Audio("/footsteps.mp3");
      this.doorAudio = new Audio("/door_open.mp3");
      this.bgmAudio = new Audio("/bgm.mp3");
      this.drinkingAudio = new Audio("/drinking.mp3");
      this.lighterAudio = new Audio("/lighter sound.mp3");
      this.smokingAudio = new Audio("/shorts_by_pazuzustudio-deep-relaxation-night-harp-nature-asmr-545255.mp3");
      this.vapeInhaleAudio = new Audio("/freesound_community-vapeinhale-39129.mp3");
      this.coughingAudio = new Audio("/freesound_community-coughing-cough-89784.mp3");
      this.homeAudio = new Audio("/music_for_videos-good-night-163667.mp3");
      
      if (this.bgmAudio) {
        this.bgmAudio.loop = true;
      }
      if (this.smokingAudio) {
        this.smokingAudio.loop = true;
      }
      if (this.homeAudio) {
        this.homeAudio.loop = true;
      }
    }
  }

  public playFootsteps() {
    if (this.footstepsAudio) {
      this.footstepsAudio.currentTime = 0;
      this.footstepsAudio.volume = 0.8;
      this.footstepsAudio.play().catch((err) => {
        console.warn("Footsteps playback failed:", err);
      });
    }
  }

  public stopFootsteps() {
    if (this.footstepsAudio) {
      // 부드러운 페이드 아웃 처리
      let vol = this.footstepsAudio.volume;
      const fadeInterval = setInterval(() => {
        if (vol > 0.05) {
          vol -= 0.05;
          if (this.footstepsAudio) this.footstepsAudio.volume = vol;
        } else {
          clearInterval(fadeInterval);
          if (this.footstepsAudio) {
            this.footstepsAudio.pause();
            this.footstepsAudio.currentTime = 0;
          }
        }
      }, 25);
    }
  }

  public playDoorOpen() {
    if (this.doorAudio) {
      this.doorAudio.currentTime = 0;
      this.doorAudio.volume = 0.9;
      this.doorAudio.play().catch((err) => {
        console.warn("Door open playback failed:", err);
      });
    }
  }

  public playBGM() {
    if (this.bgmAudio) {
      this.bgmAudio.volume = 0.35; // 배경음악으로 적절하도록 35% 볼륨 설정
      this.bgmAudio.play().catch((err) => {
        console.warn("BGM playback failed:", err);
      });
    }
  }

  public stopBGM() {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
  }

  public playDrinking() {
    if (this.drinkingAudio) {
      this.drinkingAudio.currentTime = 0;
      this.drinkingAudio.volume = 0.8;
      this.drinkingAudio.play().catch((err) => {
        console.warn("Drinking sound playback failed:", err);
      });
    }
  }

  public playLighter() {
    if (this.lighterAudio) {
      this.lighterAudio.currentTime = 0;
      this.lighterAudio.volume = 0.8;
      this.lighterAudio.play().catch((err) => {
        console.warn("Lighter sound playback failed:", err);
      });
    }
  }

  public playSmokingBGM() {
    if (this.smokingAudio) {
      this.smokingAudio.volume = 0.5; // 배경 자연음 및 하프 연주로서 잔잔히 들리게 50% 볼륨 설정
      this.smokingAudio.play().catch((err) => {
        console.warn("Smoking BGM playback failed:", err);
      });
    }
  }

  public stopSmokingBGM() {
    if (this.smokingAudio) {
      this.smokingAudio.pause();
    }
  }

  public playVapeInhale() {
    if (this.vapeInhaleAudio) {
      this.vapeInhaleAudio.currentTime = 0;
      this.vapeInhaleAudio.volume = 0.7;
      this.vapeInhaleAudio.play().catch((err) => {
        console.warn("Vape inhale playback failed:", err);
      });
    }
  }

  public playCoughing() {
    if (this.coughingAudio) {
      this.coughingAudio.currentTime = 0;
      this.coughingAudio.volume = 0.85;
      this.coughingAudio.play().catch((err) => {
        console.warn("Coughing playback failed:", err);
      });
    }
  }

  public stopCoughing() {
    if (this.coughingAudio) {
      this.coughingAudio.pause();
      this.coughingAudio.currentTime = 0;
    }
  }

  public playHomeBGM() {
    if (this.homeAudio) {
      this.homeAudio.currentTime = 0;
      this.homeAudio.volume = 0.45; // 잔잔한 수면 배경음악으로서 45% 볼륨 설정
      this.homeAudio.play().catch((err) => {
        console.warn("Home BGM playback failed:", err);
      });
    }
  }

  public stopHomeBGM() {
    if (this.homeAudio) {
      this.homeAudio.pause();
    }
  }
}

export default AudioController;
