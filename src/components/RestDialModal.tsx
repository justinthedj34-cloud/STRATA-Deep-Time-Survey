import React from 'react';
import {
  Sunrise,
  Sun,
  Sunset,
  X,
  ShieldCheck,
  Flame,
  BedDouble,
  Clock,
  Sprout,
} from 'lucide-react';

interface RestDialModalProps {
  isOpen: boolean;
  clockText: string;
  dayNumber: number;
  isSheltered: boolean;
  nearCampfire: boolean;
  sourceLabel?: string;
  onRestToHour: (targetHour: number, label: string) => void;
  onRestDays: (days: number) => void;
  onClose: () => void;
}

const DIAL_OPTIONS = [
  {
    targetHour: 6,
    title: 'Rest Until Dawn',
    timeLabel: '06:00',
    desc: 'Wake to crisp morning light & calm wildlife foraging.',
    icon: Sunrise,
    accent: 'border-amber-400/35 hover:border-amber-300/70 bg-amber-500/10 hover:bg-amber-500/20',
    iconColor: 'text-amber-300',
  },
  {
    targetHour: 12,
    title: 'Rest Until Midday',
    timeLabel: '12:00',
    desc: 'High zenith sun for surveying, aerial recon & telephoto clarity.',
    icon: Sun,
    accent: 'border-sky-400/35 hover:border-sky-300/70 bg-sky-500/10 hover:bg-sky-500/20',
    iconColor: 'text-sky-300',
  },
  {
    targetHour: 18,
    title: 'Rest Until Dusk',
    timeLabel: '18:00',
    desc: 'Golden hour twilight when nocturnal hunters emerge.',
    icon: Sunset,
    accent: 'border-orange-400/35 hover:border-orange-300/70 bg-orange-500/10 hover:bg-orange-500/20',
    iconColor: 'text-orange-300',
  },
] as const;

export const RestDialModal: React.FC<RestDialModalProps> = ({
  isOpen,
  clockText,
  dayNumber,
  isSheltered,
  nearCampfire,
  sourceLabel = 'Expedition Field Bunk',
  onRestToHour,
  onRestDays,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-amber-500/30 bg-[#0d1218] p-6 text-stone-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <BedDouble className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-wide text-amber-100">
                {sourceLabel}
              </h2>
              <p className="flex items-center gap-2 text-xs text-stone-400">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  Day {dayNumber} · Current Time <strong className="font-mono text-stone-200">{clockText}</strong>
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-stone-400 transition hover:bg-white/15 hover:text-white"
            aria-label="Close rest dial"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Perimeter Safety & Recovery Badges */}
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#090d12] px-3.5 py-2.5 text-[11px]">
          {isSheltered && (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Sheltered Interior
            </span>
          )}
          {nearCampfire && (
            <span className="inline-flex items-center gap-1 rounded bg-orange-500/15 px-2 py-0.5 font-semibold text-orange-300">
              <Flame className="h-3.5 w-3.5" />
              Warm Campfire Perimeter
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-stone-400">
            <Sprout className="h-3.5 w-3.5 text-emerald-400" />
            Restores HP, Stamina, Body Warmth & ticks Farm Plots forward
          </span>
        </div>

        {/* Time-of-Day Rest Dial */}
        <div className="space-y-2.5">
          {DIAL_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.targetHour}
                type="button"
                onClick={() => onRestToHour(opt.targetHour, opt.title)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${opt.accent}`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/35">
                    <Icon className={`h-5 w-5 ${opt.iconColor}`} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-stone-100">{opt.title}</div>
                    <div className="text-[11px] text-stone-400">{opt.desc}</div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-white/15 bg-black/45 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
                  {opt.timeLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Multi-Day Ecosystem Advance */}
        <div className="mt-4 border-t border-white/10 pt-3.5">
          <div className="mb-2 text-[10px] font-bold tracking-widest text-stone-500 uppercase">
            Extended Expedition Rest (Hatching & Crop Growth)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { days: 1, label: '+1 Day' },
              { days: 3, label: '+3 Days' },
              { days: 7, label: '+7 Days' },
            ].map((item) => (
              <button
                key={item.days}
                type="button"
                onClick={() => onRestDays(item.days)}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-amber-100"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
