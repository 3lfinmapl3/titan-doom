/** Names of the pictures of what drifts in space. The files are in assets/v2 (tools/process-art-v2.ps1). */
import type { DeviceKind, RockLook } from '../config/hazards';

export const rockTexture = (look: string, piece: number): string => `hazard-${look}-${piece}`;
export const deviceTexture = (kind: DeviceKind): string => `hazard-${kind}`;

export const ROCK_LOOKS: readonly RockLook[] = ['titan', 'asteroid', 'ice', 'yard'];
export const DEVICE_KINDS: readonly DeviceKind[] = ['mine', 'fuel', 'wire', 'well', 'turret'];
