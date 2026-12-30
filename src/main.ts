/**
 * Entry point: creates the Phaser game and wires platform hooks.
 */
import Phaser from 'phaser';
import { audio } from './audio/AudioEngine';
import { BASE_HEIGHT, BASE_WIDTH } from './config/display';
import { installLifecycle } from './platform/lifecycle';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { FleetScene } from './scenes/FleetScene';
import { HangarStoryScene } from './scenes/HangarStoryScene';
import { StationScene } from './scenes/StationScene';
import { HudScene } from './scenes/HudScene';
import { InfoScene } from './scenes/InfoScene';
import { LandingScene } from './scenes/LandingScene';
import { SeatScene } from './scenes/SeatScene';
import { MenuScene } from './scenes/MenuScene';
import { MissionHudScene } from './scenes/MissionHudScene';
import { MissionScene } from './scenes/MissionScene';
import { SettingsScene } from './scenes/SettingsScene';
import { StoreScene } from './scenes/StoreScene';
import { TitleRevealScene } from './scenes/TitleRevealScene';
import { TitleScene } from './scenes/TitleScene';
import './style.css';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#05060f',
  scale: {
    // EXPAND keeps the 1920x1080 safe area visible and grows the game size to
    // fill the rest of the screen: no black bars on any aspect ratio.
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: BASE_WIDTH,
    height: BASE_HEIGHT,
  },
  input: { activePointers: 4 },
  render: { antialias: true, powerPreference: 'high-performance' },
  // Sound goes through our own audio engine (src/audio), not Phaser's sound manager.
  audio: { noAudio: true },
  fps: { target: 60 },
  scene: [BootScene, TitleScene, TitleRevealScene, MenuScene, FleetScene, StoreScene, SettingsScene, InfoScene, BattleScene, HudScene, CutsceneScene, MissionScene, LandingScene, MissionHudScene, HangarStoryScene, StationScene, SeatScene],
});

// Dev builds only: expose the game for debugging from the console. Stripped from production builds.
if (import.meta.env.DEV) (window as unknown as { __titanDoom: Phaser.Game }).__titanDoom = game;

interface BackAware {
  handleBack(): 'exit' | 'handled';
  pauseFromSystem?(): void;
}

/** The front-most running scene that handles the back button (HUD over battle, else the menu screen). */
const topScene = (): BackAware | null => {
  const scenes = game.scene.getScenes(true) as unknown as Partial<BackAware>[];
  for (let i = scenes.length - 1; i >= 0; i--) {
    const s = scenes[i]!;
    if (typeof s.handleBack === 'function') return s as BackAware;
  }
  return null;
};

installLifecycle({
  onBackground: () => {
    topScene()?.pauseFromSystem?.();
    audio.suspend();
  },
  onForeground: () => audio.resume(),
  onBack: () => topScene()?.handleBack() ?? 'exit',
});
