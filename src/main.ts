/**
 * Entry point: creates the Phaser game and wires platform hooks.
 */
import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from './config/display';
import { installLifecycle } from './platform/lifecycle';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { HudScene } from './scenes/HudScene';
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
  fps: { target: 60 },
  scene: [BootScene, BattleScene, HudScene],
});

// Dev builds only: expose the game for debugging from the console. Stripped from production builds.
if (import.meta.env.DEV) (window as unknown as { __titanDoom: Phaser.Game }).__titanDoom = game;

const hud = (): HudScene | null => {
  const scene = game.scene.getScene('hud') as HudScene | null;
  return scene && game.scene.isActive('hud') ? scene : null;
};

installLifecycle({
  onBackground: () => hud()?.pauseFromSystem(),
  onBack: () => hud()?.handleBack() ?? 'exit',
});
