/**
 * GamepadController.ts
 * Zero-allocation browser Gamepad API poller for PS2 / DualSense / Xbox / generic USB controllers.
 * Supports Pad 0 (Player 1) and Pad 1 (Player 2 Split-Screen) with 0.15 stick deadzone,
 * standard button mapping, edge detection, and automatic PlayStation vs Xbox glyph detection.
 */

export type InputGlyphKind = 'keyboard' | 'xbox' | 'playstation';

export interface GamepadFrameInput {
  connected: boolean;
  glyph: 'xbox' | 'playstation';
  id: string;
  moveX: number; // -1..1 (right positive)
  moveY: number; // -1..1 (up/forward positive)
  lookX: number; // -1..1 (right positive)
  lookY: number; // -1..1 (down positive unless inverted)
  sprintHeld: boolean;
  jumpHeld: boolean;
  jumpEdge: boolean;
  crouchHeld: boolean;
  crouchToggleEdge: boolean;
  interactEdge: boolean;
  buildToggleEdge: boolean;
  hotbarPrevEdge: boolean;
  hotbarNextEdge: boolean;
  aimHeld: boolean;
  attackHeld: boolean;
  attackEdge: boolean;
  attackReleaseEdge: boolean;
  pauseEdge: boolean;
  mapEdge: boolean;
  dpadUpEdge: boolean;
  dpadDownEdge: boolean;
  dpadLeftEdge: boolean;
  dpadRightEdge: boolean;
  throttleValue: number; // 0..1 (R2/RT)
  brakeValue: number; // 0..1 (L2/LT)
  hasAnyActivity: boolean;
}

const DEADZONE = 0.15;

function createEmptyFrame(): GamepadFrameInput {
  return {
    connected: false,
    glyph: 'xbox',
    id: '',
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    sprintHeld: false,
    jumpHeld: false,
    jumpEdge: false,
    crouchHeld: false,
    crouchToggleEdge: false,
    interactEdge: false,
    buildToggleEdge: false,
    hotbarPrevEdge: false,
    hotbarNextEdge: false,
    aimHeld: false,
    attackHeld: false,
    attackEdge: false,
    attackReleaseEdge: false,
    pauseEdge: false,
    mapEdge: false,
    dpadUpEdge: false,
    dpadDownEdge: false,
    dpadLeftEdge: false,
    dpadRightEdge: false,
    throttleValue: 0,
    brakeValue: 0,
    hasAnyActivity: false,
  };
}

function applyDeadzone(val: number): number {
  const abs = Math.abs(val);
  if (abs <= DEADZONE) return 0;
  const scaled = (abs - DEADZONE) / (1 - DEADZONE);
  return val < 0 ? -Math.min(1, scaled) : Math.min(1, scaled);
}

function detectGlyphFromId(id: string): 'xbox' | 'playstation' {
  const low = id.toLowerCase();
  if (
    low.includes('playstation') ||
    low.includes('dualshock') ||
    low.includes('dualsense') ||
    low.includes('sony') ||
    low.includes('ps2') ||
    low.includes('ps3') ||
    low.includes('ps4') ||
    low.includes('ps5') ||
    low.includes('054c')
  ) {
    return 'playstation';
  }
  return 'xbox';
}

export class GamepadController {
  private readonly frames: [GamepadFrameInput, GamepadFrameInput] = [
    createEmptyFrame(),
    createEmptyFrame(),
  ];
  private readonly prevButtons: [Uint8Array, Uint8Array] = [
    new Uint8Array(20),
    new Uint8Array(20),
  ];

  private btnPressed(pad: Gamepad, idx: number, threshold = 0.4): boolean {
    const b = pad.buttons[idx];
    if (!b) return false;
    return b.pressed || b.value > threshold;
  }

  private btnValue(pad: Gamepad, idx: number): number {
    const b = pad.buttons[idx];
    if (!b) return 0;
    return b.value > 0 ? b.value : b.pressed ? 1 : 0;
  }

  public pollSlot(
    slotIndex: 0 | 1,
    sensitivity = 1.0,
    invertY = false
  ): GamepadFrameInput {
    const out = this.frames[slotIndex];
    const prev = this.prevButtons[slotIndex];
    const pads =
      typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
        ? navigator.getGamepads()
        : null;

    // Collect connected pads cleanly without allocating
    let pad: Gamepad | null = null;
    if (pads) {
      let foundCount = 0;
      for (let i = 0; i < pads.length; i++) {
        const candidate = pads[i];
        if (candidate && candidate.connected) {
          if (foundCount === slotIndex) {
            pad = candidate;
            break;
          }
          foundCount++;
        }
      }
    }

    if (!pad) {
      out.connected = false;
      out.moveX = 0;
      out.moveY = 0;
      out.lookX = 0;
      out.lookY = 0;
      out.sprintHeld = false;
      out.jumpHeld = false;
      out.jumpEdge = false;
      out.crouchHeld = false;
      out.crouchToggleEdge = false;
      out.interactEdge = false;
      out.buildToggleEdge = false;
      out.hotbarPrevEdge = false;
      out.hotbarNextEdge = false;
      out.aimHeld = false;
      out.attackHeld = false;
      out.attackEdge = false;
      out.attackReleaseEdge = false;
      out.pauseEdge = false;
      out.mapEdge = false;
      out.dpadUpEdge = false;
      out.dpadDownEdge = false;
      out.dpadLeftEdge = false;
      out.dpadRightEdge = false;
      out.throttleValue = 0;
      out.brakeValue = 0;
      out.hasAnyActivity = false;
      prev.fill(0);
      return out;
    }

    out.connected = true;
    out.id = pad.id || '';
    out.glyph = detectGlyphFromId(out.id);

    const ax0 = pad.axes[0] ?? 0;
    const ax1 = pad.axes[1] ?? 0;
    const ax2 = pad.axes[2] ?? 0;
    const ax3 = pad.axes[3] ?? 0;

    out.moveX = applyDeadzone(ax0);
    out.moveY = -applyDeadzone(ax1); // Forward stick (-1 raw) = +1 moveY
    out.lookX = applyDeadzone(ax2) * sensitivity;
    out.lookY = applyDeadzone(ax3) * sensitivity * (invertY ? -1 : 1);

    const bJump = this.btnPressed(pad, 0) ? 1 : 0; // A / Cross
    const bCrouch = this.btnPressed(pad, 1) ? 1 : 0; // B / Circle
    const bInteract = this.btnPressed(pad, 2) ? 1 : 0; // X / Square
    const bBuild = this.btnPressed(pad, 3) ? 1 : 0; // Y / Triangle
    const bLb = this.btnPressed(pad, 4) ? 1 : 0; // LB / L1
    const bRb = this.btnPressed(pad, 5) ? 1 : 0; // RB / R1
    const bLt = this.btnPressed(pad, 6, 0.3) ? 1 : 0; // LT / L2
    const bRt = this.btnPressed(pad, 7, 0.3) ? 1 : 0; // RT / R2
    const bSelect = this.btnPressed(pad, 8) ? 1 : 0; // View / Share
    const bStart = this.btnPressed(pad, 9) ? 1 : 0; // Menu / Options
    const bSprint = this.btnPressed(pad, 10) ? 1 : 0; // L3
    const bUp = this.btnPressed(pad, 12) ? 1 : 0;
    const bDown = this.btnPressed(pad, 13) ? 1 : 0;
    const bLeft = this.btnPressed(pad, 14) ? 1 : 0;
    const bRight = this.btnPressed(pad, 15) ? 1 : 0;

    out.jumpHeld = bJump === 1;
    out.jumpEdge = bJump === 1 && prev[0] === 0;
    out.crouchHeld = bCrouch === 1;
    out.crouchToggleEdge = bCrouch === 1 && prev[1] === 0;
    out.interactEdge = bInteract === 1 && prev[2] === 0;
    out.buildToggleEdge = bBuild === 1 && prev[3] === 0;
    out.hotbarPrevEdge = bLb === 1 && prev[4] === 0;
    out.hotbarNextEdge = bRb === 1 && prev[5] === 0;
    out.aimHeld = bLt === 1;
    out.attackHeld = bRt === 1;
    out.attackEdge = bRt === 1 && prev[7] === 0;
    out.attackReleaseEdge = bRt === 0 && prev[7] === 1;
    out.mapEdge = bSelect === 1 && prev[8] === 0;
    out.pauseEdge = bStart === 1 && prev[9] === 0;
    out.sprintHeld = bSprint === 1;
    out.dpadUpEdge = bUp === 1 && prev[12] === 0;
    out.dpadDownEdge = bDown === 1 && prev[13] === 0;
    out.dpadLeftEdge = bLeft === 1 && prev[14] === 0;
    out.dpadRightEdge = bRight === 1 && prev[15] === 0;
    out.throttleValue = this.btnValue(pad, 7);
    out.brakeValue = this.btnValue(pad, 6);

    out.hasAnyActivity =
      Math.abs(out.moveX) > 0.05 ||
      Math.abs(out.moveY) > 0.05 ||
      Math.abs(out.lookX) > 0.05 ||
      Math.abs(out.lookY) > 0.05 ||
      (bJump | bCrouch | bInteract | bBuild | bLb | bRb | bLt | bRt | bSelect | bStart | bSprint | bUp | bDown | bLeft | bRight) !== 0;

    prev[0] = bJump;
    prev[1] = bCrouch;
    prev[2] = bInteract;
    prev[3] = bBuild;
    prev[4] = bLb;
    prev[5] = bRb;
    prev[6] = bLt;
    prev[7] = bRt;
    prev[8] = bSelect;
    prev[9] = bStart;
    prev[10] = bSprint;
    prev[12] = bUp;
    prev[13] = bDown;
    prev[14] = bLeft;
    prev[15] = bRight;

    return out;
  }
}
