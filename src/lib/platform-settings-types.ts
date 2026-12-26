export interface PlatformControls {
  uploads_paused: boolean;
  maintenance_mode: boolean;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_tone: 'info' | 'warning' | 'danger';
}

export const DEFAULT_PLATFORM_CONTROLS: PlatformControls = {
  uploads_paused: false,
  maintenance_mode: false,
  announcement_enabled: false,
  announcement_text: '',
  announcement_tone: 'info',
};

export interface CrAutoPublishSetting {
  enabled: boolean;
  threshold: number;
}

export const DEFAULT_CR_AUTO_PUBLISH: CrAutoPublishSetting = {
  enabled: false,
  threshold: 10,
};
