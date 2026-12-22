/// <reference types="vite/client" />

interface ViljatilaDebugApi {
  snapshot: () => Record<string, unknown>;
  disablePersist: () => void;
  unlockLateGame: () => void;
  giveCoins: (n: number) => void;
  giveCarriedCash: (n: number) => void;
  forceWeather: (kind: 'sun' | 'rain') => void;
  forceBoost: (kind: 'speed' | 'capacity') => void;
  startFever: () => void;
  startRush: () => void;
  forceVip: () => void;
  setHudVisible: (visible: boolean) => void;
  setCameraPreset: (preset: 'follow' | 'field' | 'stall') => void;
  teleport: (x: number, y: number) => void;
}

interface Window {
  __viljatila: ViljatilaDebugApi;
}
