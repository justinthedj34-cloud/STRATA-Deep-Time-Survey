/**
 * WorldCalendar.ts
 * Lightweight In-Game Calendar & Time-of-Day clock for ecosystem regrowth,
 * mud trackway aging (1–2 in-game days sun-dried persistence), and Campfire Rest time skipping.
 *
 * - 30 in-game days per month, 12 months per year.
 * - Real-time pace: 1 in-game day = 24 real minutes (1 in-game hour = 60 real seconds).
 * - Supports instant advancement (+6h, +1d, +3d, +1w, +1mo) when resting at Campfire / Field Tent.
 */

export interface CalendarDateInfo {
  totalDays: number;
  dayOfMonth: number; // 1..30
  month: number;      // 1..12
  year: number;       // 1..N
  hour: number;       // 0..23
  minute: number;     // 0..59
  formattedShort: string; // e.g. "Day 1 · Mo 1 · 08:30"
  formattedDate: string;  // e.g. "Year 1 · Month 1 · Day 1"
  formattedClock: string; // e.g. "08:30"
}

type CalendarListener = (info: CalendarDateInfo, daysJumped: number) => void;

// 1 in-game day = 1440 real seconds (24 real minutes)
const REAL_SECONDS_PER_GAME_DAY = 1440;

class WorldCalendarService {
  // Start on Day 1, Month 1, Year 1 at 08:30 AM (crisp morning sunlight over Drumheller!)
  private totalDays = 8.5 / 24.0;
  private listeners: Set<CalendarListener> = new Set();

  public getTotalDays(): number {
    return this.totalDays;
  }

  public getTimeOfDayHours(): number {
    const dayFraction = this.totalDays - Math.floor(this.totalDays);
    return dayFraction * 24.0;
  }

  public getDate(): CalendarDateInfo {
    const wholeDays = Math.floor(this.totalDays);
    const dayFraction = this.totalDays - wholeDays;
    const totalMinutes = Math.floor(dayFraction * 24 * 60);
    const hour = Math.floor(totalMinutes / 60) % 24;
    const minute = totalMinutes % 60;

    const year = Math.floor(wholeDays / 360) + 1;
    const dayOfYear = wholeDays % 360;
    const month = Math.floor(dayOfYear / 30) + 1;
    const dayOfMonth = (dayOfYear % 30) + 1;

    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');

    return {
      totalDays: this.totalDays,
      dayOfMonth,
      month,
      year,
      hour,
      minute,
      formattedClock: `${hh}:${mm}`,
      formattedShort: `Day ${dayOfMonth} · Mo ${month} · ${hh}:${mm}`,
      formattedDate: `Year ${year} · Month ${month} · Day ${dayOfMonth}`,
    };
  }

  public update(deltaSec: number): void {
    const dt = Math.min(Math.max(deltaSec, 0), 0.1);
    this.totalDays += dt / REAL_SECONDS_PER_GAME_DAY;
  }

  public advanceHours(hours: number): CalendarDateInfo {
    return this.advanceDays(hours / 24.0);
  }

  public advanceDays(days: number): CalendarDateInfo {
    const safeDays = Math.max(0, days);
    this.totalDays += safeDays;
    const info = this.getDate();
    for (const cb of this.listeners) {
      cb(info, safeDays);
    }
    return info;
  }

  public setTotalDays(nextTotalDays: number): CalendarDateInfo {
    this.totalDays = Math.max(0, Number.isFinite(nextTotalDays) ? nextTotalDays : 8.5 / 24.0);
    const info = this.getDate();
    for (const cb of this.listeners) {
      cb(info, 0);
    }
    return info;
  }

  public subscribe(cb: CalendarListener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

export const WorldCalendar = new WorldCalendarService();
