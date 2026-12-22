/**
 * Keeps one Phaser image per simulation entity id. Each frame the renderer
 * calls `begin()`, `get()` for every live entity, then `end()`, which hides
 * and recycles images whose entity is gone. No per-frame allocations once warm.
 */
import Phaser from 'phaser';

export class SpritePool {
  private readonly live = new Map<number, Phaser.GameObjects.Image>();
  private readonly free: Phaser.GameObjects.Image[] = [];
  private readonly seen = new Set<number>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    private readonly blend: Phaser.BlendModes = Phaser.BlendModes.NORMAL,
  ) {}

  begin(): void {
    this.seen.clear();
  }

  /** Image for `id`; `created` is true the first frame it's used. */
  get(id: number, texture: string): { img: Phaser.GameObjects.Image; created: boolean } {
    this.seen.add(id);
    let img = this.live.get(id);
    if (img) return { img, created: false };
    img = this.free.pop() ?? this.scene.add.image(0, 0, texture).setDepth(this.depth).setBlendMode(this.blend);
    img.setTexture(texture).setVisible(true).setAlpha(1).setScale(1).setRotation(0).clearTint();
    this.live.set(id, img);
    return { img, created: true };
  }

  end(): void {
    for (const [id, img] of this.live) {
      if (this.seen.has(id)) continue;
      img.setVisible(false);
      this.live.delete(id);
      this.free.push(img);
    }
  }
}
