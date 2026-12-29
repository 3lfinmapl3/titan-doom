/**
 * Draws a solid ship (shipMesh.ts) standing in the hangar: lit by the lamps
 * above and the open bay beyond, mirrored in the polished floor, with nozzles
 * that glow. Draws straight into the game's own WebGL picture between the
 * sprites behind it and those in front.
 *
 * The camera looks level into the hangar: `horizon` is its eye height on the
 * screen. `project` tells where a point of the ship is, for sprites to go with it.
 */
import Phaser from 'phaser';
import type { ShipId } from '../../config/ships';
import { hullOf, type HullSpec } from './hulls';
import { buildShip, inFlame, STRIDE, type Part, type ShipMesh } from './shipMesh';

export interface Eye {
  /** Screen position of the point straight ahead. */
  x: number;
  horizon: number;
  /** Pixels per unit at distance 1. */
  focal: number;
  /** Above the floor, and in front of the ship's place. */
  height: number;
  distance: number;
}

export interface Pose {
  /** Middle of the ship, from its place on the floor. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** Pixels per unit there. */
  scale: number;
}

const NEAR = 0.05;
const FAR = 90;

const VERTEX = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec4 aColor;
attribute float aHeat;
uniform mat3 uTurn;
uniform vec3 uPlace;
uniform float uSize;
uniform float uMirror;
uniform float uTall;
uniform vec4 uEye;
uniform vec4 uScreen;
varying vec3 vPos;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vColor;
varying float vHeat;
void main() {
  vec3 p = uTurn * (aPos * vec3(1.0, uTall, 1.0) * uSize) + uPlace;
  vNormal = uTurn * aNormal;
  vLocal = aNormal;
  vPos = p;
  vUv = aUv;
  vColor = aColor;
  vHeat = aHeat;
  p.y *= uMirror;
  float w = p.z + uEye.w;
  gl_Position = vec4(
    (uEye.x / uScreen.x * 2.0 - 1.0) * w + uScreen.z * 2.0 / uScreen.x * p.x,
    (1.0 - uEye.y / uScreen.y * 2.0) * w + uScreen.z * 2.0 / uScreen.y * (p.y - uEye.z),
    (w * ${(FAR + NEAR).toFixed(2)} - ${(2 * FAR * NEAR).toFixed(2)}) / ${(FAR - NEAR).toFixed(2)}, w);
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D uPaint;
uniform vec4 uEye;
uniform float uMirror;
uniform float uAlpha;
uniform vec3 uGlow;
uniform vec4 uFire;
varying vec3 vPos;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vColor;
varying float vHeat;

float light(vec2 uv) { return dot(texture2D(uPaint, uv).rgb, vec3(0.33)); }

void main() {
  vec4 paint = texture2D(uPaint, vUv);
  if (vColor.a > 0.5 && paint.a < 0.5) discard;
  vec3 n = normalize(vNormal);
  vec3 local = normalize(vLocal);
  // The painting lies on what faces up; steep walls are plain plating.
  float flat_ = smoothstep(0.12, 0.5, abs(local.y)) * vColor.a;
  vec3 plate = vec3(0.17, 0.185, 0.22) * (0.8 + 0.2 * step(0.5, fract(vUv.y * 46.0)));
  vec3 base = mix(mix(vColor.rgb, plate, vColor.a), pow(paint.rgb, vec3(1.35)) * vColor.rgb * 1.5, flat_);
  // Painted seams and panels catch the light like real ones.
  float e = 1.0 / 1024.0;
  vec2 slope = vec2(light(vUv + vec2(e, 0.0)) - light(vUv - vec2(e, 0.0)), light(vUv + vec2(0.0, e)) - light(vUv - vec2(0.0, e)));
  n = normalize(n + vec3(-slope.x, 0.0, slope.y) * 0.9 * flat_);

  vec3 eye = normalize(vec3(0.0, uEye.z, -uEye.w) - vPos);
  vec3 bay = normalize(vec3(0.15, 0.42, 0.9));
  vec3 lamp = normalize(vec3(-0.45, 0.8, -0.5));
  float up = n.y * 0.5 + 0.5;
  vec3 lit = mix(vec3(0.16, 0.09, 0.26), vec3(0.36, 0.34, 0.48), up);
  lit += vec3(1.0, 0.95, 0.92) * max(dot(n, lamp), 0.0) * 0.72;
  lit += vec3(0.45, 0.55, 1.0) * max(dot(n, bay), 0.0) * 0.45;
  vec3 color = base * lit;
  float shine = pow(max(dot(n, normalize(lamp + eye)), 0.0), 38.0) * 0.4 + pow(max(dot(n, normalize(bay + eye)), 0.0), 22.0) * 0.5;
  color += vec3(0.72, 0.75, 1.0) * shine * (0.25 + base);
  // The violet strips along the walls draw the edges.
  float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
  color += vec3(0.42, 0.2, 0.85) * rim * 0.42;
  // Painted lamps shine by themselves.
  float hi = max(paint.r, max(paint.g, paint.b));
  float lo = min(paint.r, min(paint.g, paint.b));
  color += paint.rgb * smoothstep(0.32, 0.6, hi - lo) * smoothstep(0.5, 0.8, hi) * flat_ * 1.1;
  // The engines: their insides, and what they light around them.
  float far = distance(vPos, uFire.xyz);
  color += uGlow * uFire.w * 0.05 / (0.02 + far * far) * max(dot(n, normalize(uFire.xyz - vPos)) + 0.25, 0.0) * (0.3 + base);
  color += mix(uGlow, vec3(1.0), clamp(vHeat * uFire.w, 0.0, 1.0) * 0.75) * vHeat * vHeat * (0.35 + uFire.w * 1.6);
  float a = uAlpha;
  if (uMirror < 0.0) a *= clamp(1.0 - vPos.y * 3.2, 0.0, 1.0);
  gl_FragColor = vec4(color * a, a);
}`;

interface Gpu {
  program: WebGLProgram;
  attributes: readonly { at: number; size: number; offset: number }[];
  uniform: (name: string) => WebGLUniformLocation | null;
  parts: Record<'hull' | 'gear', { vertices: WebGLBuffer; indices: WebGLBuffer; count: number }>;
  paint: WebGLTexture;
}

const LAYOUT = [['aPos', 3, 0], ['aNormal', 3, 3], ['aUv', 2, 6], ['aColor', 4, 8], ['aHeat', 1, 12]] as const;

interface Built {
  mesh: ShipMesh;
  paint: HTMLCanvasElement;
}
/** Built once per ship and tier; a few milliseconds each. */
const built = new Map<string, Built>();

/** What is painted on her: her tier, or how the story left her. */
export type Livery = number | 'damaged';
const tierOf = (look: Livery): number => (look === 'damaged' ? 0 : look);

const files = (id: ShipId, look: Livery): { paint: string; mask: string } => ({ paint: `hull-${id}-${look}`, mask: `hull-${id}-${look}-mask` });

/** Call from a scene's preload; ships that were shown before cost nothing. */
export function loadShipModel(scene: Phaser.Scene, id: ShipId, look: Livery): void {
  const keys = files(id, look);
  if (built.has(keys.paint) || scene.textures.exists(keys.paint)) return;
  scene.load.image(keys.paint, `assets/v2/hull_${id}_${look}.jpg`);
  scene.load.image(keys.mask, `assets/v2/hull_${id}_${look}_mask.png`);
}

function build(scene: Phaser.Scene, id: ShipId, look: Livery, spec: HullSpec): Built {
  const keys = files(id, look);
  const known = built.get(keys.paint);
  if (known) return known;
  const read = (key: string, size: number): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(scene.textures.get(key).getSourceImage() as HTMLImageElement, 0, 0, size, size);
    return ctx;
  };
  const SIZE = 1024;
  const outline = read(keys.mask, SIZE).getImageData(0, 0, SIZE, SIZE).data;
  const ctx = read(keys.paint, SIZE);
  const picture = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [(i % SIZE) / SIZE, Math.floor(i / SIZE) / SIZE];
    picture.data[i * 4 + 3] = inFlame(spec, x - 0.5, y) ? 0 : outline[i * 4]!;
  }
  ctx.putImageData(picture, 0, 0);
  const mesh = buildShip((u, v) => outline[(Math.min(SIZE - 1, Math.floor(v * SIZE)) * SIZE + Math.min(SIZE - 1, Math.floor(u * SIZE))) * 4]! > 127, spec);
  const out = { mesh, paint: ctx.canvas };
  built.set(keys.paint, out);
  // Both pictures now live on in `out`.
  scene.textures.remove(keys.paint);
  scene.textures.remove(keys.mask);
  return out;
}

export class ShipModel extends Phaser.GameObjects.Extern {
  readonly mesh: ShipMesh;
  readonly eye: Eye = { x: 0, horizon: 0, focal: 1000, height: 0.3, distance: 1.5 };
  readonly pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
  /** Engine glow 0 (cold) .. 1 (idle about 0.3) and beyond for a burst. */
  heat = 0.3;
  /** 1 = gear down, 0 = drawn in. */
  gear = 1;
  /** How strongly the floor mirrors the ship. */
  mirror = 0.2;
  private readonly size: number;
  private readonly paint: HTMLCanvasElement;
  private readonly glow: Phaser.Display.Color;
  private gpu: Gpu | null = null;
  private turn = new Float32Array(9);

  constructor(scene: Phaser.Scene, id: ShipId, look: Livery) {
    super(scene);
    const spec = hullOf(id, tierOf(look));
    ({ mesh: this.mesh, paint: this.paint } = build(scene, id, look, spec));
    this.size = spec.scale;
    this.glow = Phaser.Display.Color.IntegerToColor(spec.glow);
    scene.add.existing(this);
    // After a lost context everything on the GPU is gone; the next frame makes it again.
    const forget = (): void => void (this.gpu = null);
    const { renderer } = scene.game;
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, forget);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, forget);
      this.release();
    });
  }

  /** Height of the ship's middle when it stands on the floor. */
  get stance(): number {
    return this.mesh.stance * this.size;
  }

  /** Where a point of the ship (mesh units) is on the screen. */
  project(p: { x: number; y: number; z: number }): ScreenPoint {
    this.aim();
    const { turn: m, pose, size, eye } = this;
    const at = (row: number): number => (m[row]! * p.x + m[row + 3]! * p.y + m[row + 6]! * p.z) * size;
    const w = Math.max(NEAR, at(2) + pose.z + eye.distance);
    const scale = eye.focal / w;
    return { x: eye.x + (at(0) + pose.x) * scale, y: eye.horizon - (at(1) + pose.y - eye.height) * scale, scale: scale * size };
  }

  /** Where a point on the floor is on the screen; `z` from the ship's place. */
  floor(x: number, z: number): ScreenPoint {
    const { eye } = this;
    const scale = eye.focal / Math.max(NEAR, z + eye.distance);
    return { x: eye.x + x * scale, y: eye.horizon + eye.height * scale, scale };
  }

  /** Columns: the ship's right, up and nose. */
  private aim(): void {
    const { yaw, pitch, roll } = this.pose;
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    this.turn.set([
      cy * cr + sy * sp * sr, -cp * sr, cy * sp * sr - sy * cr,
      cy * sr - sy * sp * cr, cp * cr, -cy * sp * cr - sy * sr,
      sy * cp, sp, cy * cp,
    ]);
  }

  override render(renderer: Phaser.Renderer.WebGL.WebGLRenderer, _context: unknown, matrix: Phaser.GameObjects.Components.TransformMatrix): void {
    const { gl } = renderer;
    const gpu = (this.gpu ??= this.upload(gl));
    const { eye, pose, glow } = this;
    const { width, height } = this.scene.scale;
    this.aim();
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(gpu.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.paint);
    const u = gpu.uniform;
    gl.uniform1i(u('uPaint'), 0);
    gl.uniformMatrix3fv(u('uTurn'), false, this.turn);
    gl.uniform3f(u('uPlace'), pose.x, pose.y, pose.z);
    gl.uniform1f(u('uSize'), this.size);
    // The camera's shake moves the picture.
    gl.uniform4f(u('uEye'), eye.x + matrix.tx, eye.horizon + matrix.ty, eye.height, eye.distance);
    gl.uniform4f(u('uScreen'), width, height, eye.focal, 0);
    gl.uniform3f(u('uGlow'), glow.redGL, glow.greenGL, glow.blueGL);
    const fire = this.fire();
    gl.uniform4f(u('uFire'), fire.x, fire.y, fire.z, this.heat);

    const passes = this.mirror > 0.01 ? [-1, 1] : [1];
    for (const side of passes) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u('uMirror'), side);
      gl.uniform1f(u('uAlpha'), side > 0 ? 1 : this.mirror);
      for (const name of ['gear', 'hull'] as const) {
        if (name === 'gear' && this.gear <= 0.02) continue;
        // The legs fold up into the belly.
        gl.uniform1f(u('uTall'), name === 'gear' ? this.gear : 1);
        const part = gpu.parts[name];
        gl.bindBuffer(gl.ARRAY_BUFFER, part.vertices);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.indices);
        for (const a of gpu.attributes) {
          gl.enableVertexAttribArray(a.at);
          gl.vertexAttribPointer(a.at, a.size, gl.FLOAT, false, STRIDE * 4, a.offset * 4);
        }
        gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, 0);
      }
    }
    for (const a of gpu.attributes) gl.disableVertexAttribArray(a.at);
    gl.disable(gl.DEPTH_TEST);
  }

  /** The middle of the engines, in the hangar. */
  private fire(): { x: number; y: number; z: number } {
    const { mouths } = this.mesh;
    const y = mouths.reduce((s, m) => s + m.y, 0) / mouths.length;
    const z = mouths[0]!.z - 0.05;
    const { turn: m, pose, size } = this;
    return { x: pose.x + (m[3]! * y + m[6]! * z) * size, y: pose.y + (m[4]! * y + m[7]! * z) * size, z: pose.z + (m[5]! * y + m[8]! * z) * size };
  }

  private upload(gl: WebGLRenderingContext): Gpu {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Ship shader: ${gl.getProgramInfoLog(program)}`);
    const buffer = (target: number, data: Float32Array | Uint16Array): WebGLBuffer => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(target, b);
      gl.bufferData(target, data as BufferSource, gl.STATIC_DRAW);
      return b;
    };
    const part = (p: Part): Gpu['parts']['hull'] => ({ vertices: buffer(gl.ARRAY_BUFFER, p.vertices), indices: buffer(gl.ELEMENT_ARRAY_BUFFER, p.indices), count: p.indices.length });
    const paint = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, paint);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.paint);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Seen at a low angle: keep the deck sharp along its length.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      program, paint,
      parts: { hull: part(this.mesh.hull), gear: part(this.mesh.gear) },
      attributes: LAYOUT.map(([name, size, offset]) => ({ at: gl.getAttribLocation(program, name), size, offset })).filter((a) => a.at >= 0),
      uniform: (name) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        return places.get(name)!;
      },
    };
  }

  private release(): void {
    const { gpu } = this;
    this.gpu = null;
    if (!gpu) return;
    const { gl } = this.scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    gl.deleteProgram(gpu.program);
    gl.deleteTexture(gpu.paint);
    for (const p of Object.values(gpu.parts)) {
      gl.deleteBuffer(p.vertices);
      gl.deleteBuffer(p.indices);
    }
  }
}
