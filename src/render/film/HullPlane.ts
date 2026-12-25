/**
 * Ground without end: a hull painting laid out flat in space and seen through a
 * Lens, in true perspective from skimming height to straight above. One shader
 * draws it: the repeating painting with some depth, one decal on top (a wound,
 * a landing bay), haze towards the horizon, and the light of one explosion.
 */
import Phaser from 'phaser';
import type { Lens } from '../../story/film/Lens';

export interface HullLook {
  /** Repeating painting, and the units one copy covers. */
  ground: string;
  tile: number;
  decal: string;
  /** Colour far away, distance where it starts and how fast it thickens. */
  haze: number;
  hazeFrom: number;
  hazeRate: number;
  /** Height of the relief in units, 0 for none. */
  relief: number;
  /** Depth of the wall below the south edge, which can be seen from further south; none by default. */
  wall?: number;
  /** Colour of the light along the edge, and whether the edge is torn. */
  rim: number;
  torn: boolean;
}

export interface HullState {
  time: number;
  /** The ground lies between these two lines (y, north is smaller). */
  south: number;
  north: number;
  /** Half its width, around x = 0; endless by default. */
  side?: number;
  /** Middle and size of the decal; null hides it. */
  decal: { x: number; y: number; w: number; h: number } | null;
  /** An explosion's light. */
  blast: { x: number; y: number; radius: number; power: number } | null;
  /** The shadow of a ship above. */
  shadow: { x: number; y: number; radius: number; power: number } | null;
  /** 0 hidden .. 1. */
  alpha: number;
}

const SOURCE = `
precision highp float;
varying vec2 outTexCoord;
uniform sampler2D uGround;
uniform sampler2D uDecal;
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec4 uView;
uniform vec2 uShift;
uniform float uTile;
uniform vec4 uBox;
uniform vec4 uEdge;
uniform float uTorn;
uniform vec3 uRim;
uniform vec3 uHaze;
uniform vec2 uHazeAt;
uniform float uRelief;
uniform float uTime;
uniform float uAlpha;
uniform vec4 uBlast;
uniform vec4 uShadow;

float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float bump(vec2 uv) { vec3 c = texture2D(uGround, uv, 2.7).rgb; return clamp(dot(c, vec3(0.5, 0.9, 1.1)) * 1.15, 0.0, 1.0); }

// The south edge steps in and out in blocks, as built things do.
float front(float x) { return uEdge.w > 0.0 ? uEdge.x + floor(hash(vec2(floor(x / 620.0), 7.0)) * 4.0) * 130.0 : uEdge.x; }

void main() {
  vec2 p = (outTexCoord - 0.5) * uRes - vec2(uShift.x, -uShift.y);
  float cr = cos(uView.w), sr = sin(uView.w);
  p = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr);
  vec3 ray = vec3(p.x, uView.z * uView.x + p.y * uView.y, -uView.z * uView.y + p.y * uView.x);
  if (uEdge.w > 0.0 && ray.y > 0.0 && uCam.y < uEdge.x) {
    float s = (front(uCam.x + ray.x * (uEdge.x - uCam.y) / ray.y) - uCam.y) / ray.y;
    vec3 w = vec3(uCam.xy, uCam.z) + ray * s;
    if (w.z < 0.0 && w.z > -uEdge.w && abs(w.x) < uEdge.z) {
      float down = -w.z / uEdge.w;
      vec3 c = texture2D(uGround, vec2(w.x, w.z * 1.3) * 2.3 / uTile + 0.31).rgb;
      float warm = max(0.0, max(c.r, c.b) - c.g - 0.16);
      c = c * (0.62 - 0.45 * down) + c * warm * 3.0;
      c += uRim * (1.0 - smoothstep(0.0, 0.05, down)) * 1.4;
      float dist = length(ray) * s;
      c = mix(c, uHaze, 1.0 - exp(-max(0.0, dist - uHazeAt.x) * uHazeAt.y));
      float fade = 1.0 - smoothstep(0.7, 1.0, down);
      gl_FragColor = vec4(c * fade, fade) * uAlpha;
      return;
    }
  }
  if (ray.z > -0.5) { gl_FragColor = vec4(0.0); return; }
  float t = uCam.z / -ray.z;
  vec2 at = uCam.xy + ray.xy * t;
  float dist = length(ray) * t;
  vec2 uv = at / uTile;
  vec2 flatAt = at;

  // Relief: walk down through the plates until the ray meets one.
  float deep = 1.0;
  if (uRelief > 0.0) {
    float fall = clamp(1.0 - dist / 5200.0, 0.0, 1.0);
    vec2 walk = -ray.xy / -ray.z * uRelief / uTile * fall;
    float reach = length(walk) * uTile;
    if (reach > 260.0) walk *= 260.0 / reach;
    float level = 1.0, found = 0.0, before = 0.0;
    vec2 hit = uv, spot = uv + walk;
    for (int i = 0; i < 12; i++) {
      float h = bump(spot);
      float gap = h - level;
      if (found < 0.5 && gap >= 0.0) {
        float k = clamp(before / max(1e-3, before + gap), 0.0, 1.0);
        hit = mix(spot + walk / 12.0, spot, k);
        found = 1.0;
        deep = level;
      }
      before = -gap;
      level -= 1.0 / 12.0;
      spot -= walk / 12.0;
    }
    uv = found > 0.5 ? hit : uv;
    if (found < 0.5) deep = 0.0;
    at = uv * uTile;
  }

  float edge = uEdge.y;
  if (uTorn > 0.5) {
    edge += (hash(vec2(floor(at.x / 210.0), 1.0)) - 0.5) * 330.0 + (hash(vec2(floor(at.x / 64.0), 2.0)) - 0.5) * 130.0;
    edge += (hash(vec2(floor(at.x / 17.0), 3.0)) - 0.5) * 34.0;
  }
  float inside = min(min(edge - at.y, at.y - front(at.x)), uEdge.z - abs(at.x));
  vec4 d = vec4(0.0);
  vec2 q = (at - uBox.xy) / uBox.zw;
  if (uTorn < 0.5) {
    // A deck is flat: no relief where the decal covers the ground.
    vec2 f = (flatAt - uBox.xy) / uBox.zw;
    if (uBox.z > 0.0 && abs(f.x) < 0.5 && abs(f.y) < 0.5 && texture2D(uDecal, f + 0.5).a > 0.5) { q = f; at = flatAt; }
  }
  if (uBox.z > 0.0 && abs(q.x) < 0.5 && abs(q.y) < 0.5) d = texture2D(uDecal, q + 0.5);
  if (inside < 0.0 && d.a < 0.01) { gl_FragColor = vec4(0.0); return; }

  vec3 c = texture2D(uGround, uv).rgb;
  // The same painting at another size and place, very faintly, so the repeat doesn't show.
  c *= 0.72 + 0.62 * dot(texture2D(uGround, uv * 0.217 + 0.37, 1.0).rgb, vec3(0.6, 0.8, 0.8));
  c *= 0.75 + 0.35 * deep;

  // The rim of the hull, then the decal, which may reach out over it.
  float hull = step(0.0, inside);
  c *= smoothstep(0.0, 60.0, inside) * 0.75 + 0.25;
  c += uRim * (1.0 - smoothstep(0.0, uTorn > 0.5 ? 9.0 : 14.0, inside));
  c = d.rgb + c * hull * (1.0 - d.a);
  float solid = max(hull, d.a);

  // Lights in the painting breathe, and run in waves along the hull.
  float warm = max(0.0, max(c.r, c.b) - c.g - 0.16);
  c += c * warm * (1.3 + 1.5 * sin(uTime * 1.7 - at.y * 0.004 + at.x * 0.002));

  float lit = 0.0;
  if (uBlast.w > 0.0) {
    float b = length(at - uBlast.xy) / uBlast.z;
    lit = uBlast.w / (1.0 + b * b * 5.0);
    c += c * vec3(3.4, 1.5, 0.55) * lit + vec3(0.32, 0.1, 0.02) * lit * lit;
  }
  if (uShadow.w > 0.0) c *= 1.0 - uShadow.w * (1.0 - smoothstep(0.45, 1.0, length(at - uShadow.xy) / uShadow.z));

  float fog = 1.0 - exp(-max(0.0, dist - uHazeAt.x) * uHazeAt.y);
  c = mix(c, uHaze * (1.0 + lit * 2.0) * solid, fog);
  // The furthest ground thins out into whatever stands behind it.
  float gone = 1.0 - smoothstep(0.72, 0.99, fog);
  gl_FragColor = vec4(c, solid) * uAlpha * gone;
}
`;

const rgb = (c: number): number[] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

/**
 * The relief costs the most. A phone that can't keep up does without it for
 * the rest of the session.
 */
const SLOW = { fps: 38, frames: 45 } as const;
let slowFrames = 0;

export class HullPlane {
  readonly image: Phaser.GameObjects.Shader;
  private lens: Lens | null = null;
  private state: HullState | null = null;

  constructor(scene: Phaser.Scene, depth: number, look: HullLook) {
    const { width, height } = scene.scale;
    shrinkSmoothly(scene, look.ground, true);
    shrinkSmoothly(scene, look.decal, false);
    this.image = scene.add.shader({
      name: 'hull-plane',
      fragmentSource: SOURCE,
      setupUniforms: (set: (name: string, value: unknown) => void) => {
        const { lens, state } = this;
        if (!lens || !state) return;
        const { decal, blast, shadow } = state;
        set('uGround', 0);
        set('uDecal', 1);
        set('uRes', [this.image.width, this.image.height]);
        set('uCam', [lens.x, -lens.y, lens.z]);
        set('uView', [Math.sin(lens.pitch), Math.cos(lens.pitch), lens.focal, lens.roll]);
        set('uShift', [lens.shiftX, lens.shiftY]);
        set('uTile', look.tile);
        set('uBox', decal ? [decal.x, -decal.y, decal.w, decal.h] : [0, 0, 0, 0]);
        set('uEdge', [-state.south, -state.north, state.side ?? 1e7, look.wall ?? 0]);
        set('uTorn', look.torn ? 1 : 0);
        set('uRim', rgb(look.rim));
        set('uHaze', rgb(look.haze));
        set('uHazeAt', [look.hazeFrom, look.hazeRate]);
        if (slowFrames < SLOW.frames) slowFrames = scene.game.loop.actualFps < SLOW.fps ? slowFrames + 1 : 0;
        set('uRelief', slowFrames < SLOW.frames ? look.relief : 0);
        set('uTime', state.time);
        set('uAlpha', state.alpha);
        set('uBlast', blast ? [blast.x, -blast.y, blast.radius, blast.power] : [0, 0, 1, 0]);
        set('uShadow', shadow ? [shadow.x, -shadow.y, shadow.radius, shadow.power] : [0, 0, 1, 0]);
      },
    }, width / 2, height / 2, width, height, [look.ground, look.decal]);
    this.image.setScrollFactor(0).setDepth(depth).setVisible(false);
  }

  /** `zoom`: of the scene's own camera, which must not touch this picture. */
  show(lens: Lens, state: HullState, zoom = 1): void {
    this.image.setScale(1 / zoom);
    this.lens = lens;
    this.state = state;
    this.image.setVisible(state.alpha > 0.004);
  }

  hide(): void {
    this.image.setVisible(false);
  }

  destroy(): void {
    this.image.destroy();
  }
}

const done = new WeakSet<object>();

/** Mip levels and (for ground) endless repeat: without them the far hull is a storm of pixels. */
function shrinkSmoothly(scene: Phaser.Scene, key: string, repeat: boolean): void {
  const renderer = scene.sys.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const { gl } = renderer;
  const texture = (scene.textures.get(key).source[0]?.glTexture as { webGLTexture?: WebGLTexture } | null)?.webGLTexture;
  if (!texture || done.has(texture)) return;
  done.add(texture);
  const before = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (repeat) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.bindTexture(gl.TEXTURE_2D, before);
}
