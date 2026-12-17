/**
 * TouchControlsOverlay.tsx
 * Clean translucent mobile/tablet controls with safe-area padding, touch-action: none,
 * zero backdrop-blur (keeps WebGL frame times smooth), and first-touch WebAudio unlock.
 */

import React, { useRef, useState } from 'react';
import { Scan, Hammer, Hand, ArrowUp, ArrowDown, Crosshair, Zap, Map, Home, Pause } from 'lucide-react';
import { RealAudioEngine } from '../engine/RealAudioEngine';
import { MusicDirector } from '../engine/MusicDirector';
import type { ActiveToolId } from './GameCanvas';

export interface TouchInputState {
  moveX: number; // -1..1 (strafe right positive)
  moveY: number; // -1..1 (forward positive)
  sprint: boolean;
  sprintToggle: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpHeld: boolean;
  diveHeld: boolean;
  crouchTogglePulse: boolean;
  scanPulse: boolean;
  swingPulse: boolean;
  gatherPulse: boolean;
  fireHeld: boolean;
  fireEdge: boolean;
  fireReleaseEdge: boolean;
}

export function createInitialTouchInputState(): TouchInputState {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    sprintToggle: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    jumpHeld: false,
    diveHeld: false,
    crouchTogglePulse: false,
    scanPulse: false,
    swingPulse: false,
    gatherPulse: false,
    fireHeld: false,
    fireEdge: false,
    fireReleaseEdge: false,
  };
}

interface TouchControlsOverlayProps {
  visible: boolean;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  activeTool?: ActiveToolId;
  onSelectTool?: (tool: ActiveToolId) => void;
  onOpenMap?: () => void;
  onToggleBuild?: () => void;
  onOpenPause?: () => void;
}

const JOYSTICK_RADIUS = 46;

const QUICK_SLOTS: { tool: ActiveToolId; num: string; label: string }[] = [
  { tool: 'rock_hammer', num: '1', label: 'Ham' },
  { tool: 'expedition_axe', num: '2', label: 'Axe' },
  { tool: 'wood_spear', num: '3', label: 'Spr' },
  { tool: 'wood_bow', num: '4', label: 'Bow' },
  { tool: 'bio_scanner', num: '5', label: 'Scn' },
  { tool: 'tranq_rifle', num: '6', label: 'Trq' },
  { tool: 'fishing_rod', num: '7', label: 'Rod' },
  { tool: 'crystal_magnum_rifle', num: '8', label: 'Mag' },
  { tool: 'grapple_hook', num: '9', label: 'Grp' },
];

function unlockWebAudio() {
  RealAudioEngine.init();
  MusicDirector.init();
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  visible,
  touchInputRef,
  activeTool,
  onSelectTool,
  onOpenMap,
  onToggleBuild,
  onOpenPause,
}) => {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number; sprint: boolean }>({
    x: 0,
    y: 0,
    sprint: false,
  });
  const [sprintLocked, setSprintLocked] = useState(false);
  const [crouchOn, setCrouchOn] = useState(false);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  if (!visible) return null;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    unlockWebAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOYSTICK_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    const normX = ox / JOYSTICK_RADIUS;
    const normY = -oy / JOYSTICK_RADIUS;
    const sprint = (clamped / JOYSTICK_RADIUS >= 0.72 && normY > 0.25) || (sprintLocked && normY > 0.15);

    touchInputRef.current.moveX = normX;
    touchInputRef.current.moveY = normY;
    touchInputRef.current.sprint = sprint;
    setKnobOffset({ x: ox, y: oy, sprint });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    joyPointerIdRef.current = null;
    touchInputRef.current.moveX = 0;
    touchInputRef.current.moveY = 0;
    touchInputRef.current.sprint = false;
    setKnobOffset({ x: 0, y: 0, sprint: false });
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== null) return;
    e.stopPropagation();
    unlockWebAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    touchInputRef.current.lookDeltaX += dx;
    touchInputRef.current.lookDeltaY += dy;
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none z-30 select-none touch-none"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        touchAction: 'none',
      }}
    >
      {/* Top-Center Quick Touch Buttons: Map / Build / Scan / Pause */}
      <div
        className="pointer-events-auto absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#0b1014]/82 border border-white/15 px-2 py-1 rounded-xl shadow-lg"
        style={{ top: 'max(3.25rem, calc(env(safe-area-inset-top) + 2.75rem))', touchAction: 'none' }}
      >
        {onOpenMap && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              onOpenMap();
            }}
            className="px-2 py-1 rounded-lg bg-[#151c24] active:bg-[#d48b28] active:text-black border border-white/15 text-[10px] font-mono font-bold text-stone-200 flex items-center gap-1"
          >
            <Map className="w-3 h-3 text-[#f4a261]" />
            <span>MAP</span>
          </button>
        )}
        {onToggleBuild && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              onToggleBuild();
            }}
            className="px-2 py-1 rounded-lg bg-[#111d17] active:bg-emerald-500 active:text-black border border-emerald-500/40 text-[10px] font-mono font-bold text-emerald-200 flex items-center gap-1"
          >
            <Home className="w-3 h-3" />
            <span>BUILD</span>
          </button>
        )}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            unlockWebAudio();
            touchInputRef.current.scanPulse = true;
          }}
          className="px-2 py-1 rounded-lg bg-[#0d1c22] active:bg-cyan-400 active:text-black border border-cyan-400/50 text-[10px] font-mono font-bold text-cyan-200 flex items-center gap-1"
        >
          <Scan className="w-3 h-3" />
          <span>SCAN</span>
        </button>
        {onOpenPause && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              onOpenPause();
            }}
            className="px-2 py-1 rounded-lg bg-[#17181d] active:bg-white/25 border border-white/15 text-[10px] font-mono font-bold text-stone-200 flex items-center gap-1"
            aria-label="Pause"
          >
            <Pause className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Right-side invisible camera swipe-orbit zone */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        className="pointer-events-auto absolute top-24 right-0 bottom-48 left-1/2 touch-none"
        style={{ touchAction: 'none' }}
        aria-label="Touch camera orbit pad"
      />

      {/* Left-thumb floating joystick + Sprint toggle + Crouch toggle */}
      <div
        className="pointer-events-auto absolute flex flex-col items-start gap-2 touch-none"
        style={{
          left: 'max(0.85rem, env(safe-area-inset-left))',
          bottom: 'max(5.75rem, calc(env(safe-area-inset-bottom) + 5.25rem))',
          touchAction: 'none',
        }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              setSprintLocked((prev) => {
                const next = !prev;
                touchInputRef.current.sprintToggle = next;
                return next;
              });
            }}
            className={`px-2.5 py-1 rounded-lg border text-[9.5px] font-mono font-bold flex items-center gap-1 ${
              sprintLocked
                ? 'bg-amber-400 text-black border-amber-300'
                : 'bg-[#0b1014]/78 border-white/25 text-stone-200'
            }`}
          >
            <Zap className="w-3 h-3" />
            <span>SPRINT</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              setCrouchOn((v) => !v);
              touchInputRef.current.crouchTogglePulse = true;
            }}
            className={`px-2.5 py-1 rounded-lg border text-[9.5px] font-mono font-bold ${
              crouchOn
                ? 'bg-emerald-400 text-black border-emerald-300'
                : 'bg-[#0b1014]/78 border-white/25 text-stone-200'
            }`}
          >
            CROUCH
          </button>
        </div>

        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          className={`relative w-26 h-26 rounded-full border-2 flex items-center justify-center transition-colors ${
            knobOffset.sprint || sprintLocked
              ? 'bg-[#2a1d0c]/65 border-amber-400/75'
              : 'bg-[#0b1014]/55 border-white/25'
          }`}
          style={{ touchAction: 'none' }}
        >
          <div className="w-9 h-9 rounded-full border border-white/15 pointer-events-none" />
          <div
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
            className={`absolute w-10 h-10 rounded-full border shadow-lg pointer-events-none transition-colors ${
              knobOffset.sprint || sprintLocked
                ? 'bg-amber-400/85 border-amber-200'
                : 'bg-stone-200/65 border-white/70'
            }`}
          />
        </div>
      </div>

      {/* Right-thumb compact action cluster */}
      <div
        className="pointer-events-auto absolute flex flex-col items-end gap-2 touch-none"
        style={{
          right: 'max(0.85rem, env(safe-area-inset-right))',
          bottom: 'max(5.75rem, calc(env(safe-area-inset-bottom) + 5.25rem))',
          touchAction: 'none',
        }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              touchInputRef.current.diveHeld = true;
            }}
            onPointerUp={() => {
              touchInputRef.current.diveHeld = false;
            }}
            onPointerLeave={() => {
              touchInputRef.current.diveHeld = false;
            }}
            onPointerCancel={() => {
              touchInputRef.current.diveHeld = false;
            }}
            className="w-11 h-11 rounded-full bg-[#0a1a24]/80 active:bg-sky-600/85 border border-sky-400/55 text-sky-100 flex flex-col items-center justify-center"
            aria-label="Dive Down"
          >
            <ArrowDown className="w-4 h-4" />
            <span className="text-[8px] font-mono leading-none">DIVE</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              touchInputRef.current.jumpHeld = true;
            }}
            onPointerUp={() => {
              touchInputRef.current.jumpHeld = false;
            }}
            onPointerLeave={() => {
              touchInputRef.current.jumpHeld = false;
            }}
            onPointerCancel={() => {
              touchInputRef.current.jumpHeld = false;
            }}
            className="w-12 h-12 rounded-full bg-[#111418]/80 active:bg-amber-500/85 border border-white/35 text-white flex flex-col items-center justify-center"
            aria-label="Jump or Swim Up"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="text-[8px] font-mono leading-none">JUMP</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              touchInputRef.current.gatherPulse = true;
            }}
            className="w-11 h-11 rounded-full bg-[#0d2018]/82 active:bg-emerald-500/85 border border-emerald-400/60 text-emerald-100 flex flex-col items-center justify-center"
            aria-label="Interact"
          >
            <Hand className="w-4 h-4" />
            <span className="text-[8px] font-mono leading-none">[E]</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              touchInputRef.current.fireHeld = true;
              touchInputRef.current.fireEdge = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              touchInputRef.current.fireHeld = false;
              touchInputRef.current.fireReleaseEdge = true;
            }}
            onPointerCancel={() => {
              touchInputRef.current.fireHeld = false;
              touchInputRef.current.fireReleaseEdge = true;
            }}
            className="w-14 h-14 rounded-full bg-[#2b1708]/85 active:bg-amber-400/90 active:text-black border-2 border-amber-400/75 text-amber-100 flex flex-col items-center justify-center shadow-lg"
            aria-label="Attack or Fire"
          >
            <Crosshair className="w-5 h-5" />
            <span className="text-[8px] font-mono font-bold leading-none">FIRE</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              unlockWebAudio();
              touchInputRef.current.swingPulse = true;
            }}
            className="w-11 h-11 rounded-full bg-[#1a1510]/82 active:bg-amber-500/85 border border-amber-400/50 text-amber-100 flex flex-col items-center justify-center"
            aria-label="Swing Active Tool"
          >
            <Hammer className="w-4 h-4" />
            <span className="text-[8px] font-mono leading-none">TOOL</span>
          </button>
        </div>
      </div>

      {/* Compact Hotbar Tap Strip right above safe bottom edge */}
      {onSelectTool && (
        <div
          className="pointer-events-auto absolute left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#0b1014]/82 border border-white/15 px-1.5 py-1 rounded-xl max-w-[96vw] overflow-x-auto"
          style={{
            bottom: 'max(3.65rem, calc(env(safe-area-inset-bottom) + 3.25rem))',
            touchAction: 'none',
          }}
        >
          {QUICK_SLOTS.map((slot) => {
            const active = activeTool === slot.tool;
            return (
              <button
                key={slot.num}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  unlockWebAudio();
                  onSelectTool(slot.tool);
                }}
                className={`px-2 py-1 rounded-md text-[9.5px] font-mono font-bold whitespace-nowrap border ${
                  active
                    ? 'bg-[#d48b28] text-black border-[#f4a261]'
                    : 'bg-[#151a20] text-stone-300 border-white/10'
                }`}
              >
                {slot.num}:{slot.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
