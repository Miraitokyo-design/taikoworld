import type { SongConfig } from '../types/content';

/** 브라우저 localStorage에 사용자가 직접 작곡한 곡을 저장할 때 사용하는 키 */
const CUSTOM_SONGS_STORAGE_KEY = 'taiko_world_custom_songs_v1';

/**
 * 브라우저 localStorage에서 사용자가 직접 작곡해 저장한 곡 목록을 안전하게 불러오는 함수
 * - 시크릿 모드나 저장 데이터 손상 시에도 앱이 깨지지 않도록 try/catch와 스키마 검증을 함께 수행합니다.
 * @returns 저장된 사용자 작곡 곡 배열
 */
export function loadCustomSongs(): SongConfig[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    // 곡 메타데이터(bpm, 마디/스텝 수)와 각 레이어 배열(steps)까지 검증해 손상 데이터로 인한 크래시 차단
    return parsed.filter((item): item is SongConfig => {
      if (typeof item !== 'object' || item === null) return false;
      const song = item as Partial<SongConfig>;
      return (
        typeof song.id === 'string' &&
        song.id.trim().length > 0 &&
        typeof song.title === 'string' &&
        typeof song.bpm === 'number' &&
        Number.isFinite(song.bpm) &&
        song.bpm > 0 &&
        typeof song.stepsPerMeasure === 'number' &&
        Number.isInteger(song.stepsPerMeasure) &&
        song.stepsPerMeasure > 0 &&
        typeof song.totalSteps === 'number' &&
        Number.isInteger(song.totalSteps) &&
        song.totalSteps > 0 &&
        Array.isArray(song.layers) &&
        song.layers.every(
          (layer) =>
            typeof layer === 'object' &&
            layer !== null &&
            typeof layer.instrumentId === 'string' &&
            Array.isArray(layer.steps) &&
            layer.steps.every((step) => typeof step === 'string')
        )
      );
    });
  } catch {
    return [];
  }
}

/**
 * 사용자가 직접 작곡한 곡 목록을 브라우저 localStorage에 저장하는 함수
 * @param customSongs - 저장할 커스텀 곡 배열
 */
export function saveCustomSongs(customSongs: SongConfig[]): void {
  try {
    window.localStorage.setItem(
      CUSTOM_SONGS_STORAGE_KEY,
      JSON.stringify(customSongs)
    );
  } catch {
    // 저장 용량 초과 또는 프라이빗 브라우징 제한 시 조용히 무시
  }
}
