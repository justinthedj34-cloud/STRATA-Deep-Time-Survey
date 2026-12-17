import React, { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  Trash2,
  X,
  MapPin,
  Sparkles,
  Focus,
  Award,
} from 'lucide-react';
import {
  PhotoAlbumService,
  type LocalPhotoEntry,
  type PhotoRatingTier,
} from '../engine/PhotoAlbumService';

interface FieldPhotoAlbumViewProps {
  onOpenCamera?: () => void;
  onAlbumChanged?: () => void;
}

const RATING_BADGE: Record<PhotoRatingTier, string> = {
  'PLATINUM SHOT': 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  'GOLD SHOT': 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  'SILVER SHOT': 'bg-slate-400/20 text-slate-200 border-slate-300/40',
  'BRONZE SHOT': 'bg-orange-500/20 text-orange-200 border-orange-400/40',
};

export const FieldPhotoAlbumView: React.FC<FieldPhotoAlbumViewProps> = ({
  onOpenCamera,
  onAlbumChanged,
}) => {
  const [photos, setPhotos] = useState<LocalPhotoEntry[]>(() =>
    PhotoAlbumService.getAllPhotos(),
  );
  const [selected, setSelected] = useState<LocalPhotoEntry | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setPhotos(PhotoAlbumService.getAllPhotos());
    return PhotoAlbumService.subscribe((next) => {
      setPhotos(next);
    });
  }, []);

  useEffect(() => {
    if (!selected) {
      setLightboxSrc(null);
      return;
    }
    let cancelled = false;
    setLightboxSrc(selected.thumbDataUrl ?? null);
    void PhotoAlbumService.getFullResPng(selected.id).then((full) => {
      if (!cancelled && full) {
        setLightboxSrc(full);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const handleDownload = async (entry: LocalPhotoEntry) => {
    setDownloading(true);
    try {
      const png = (await PhotoAlbumService.getFullResPng(entry.id)) || entry.thumbDataUrl;
      if (!png) return;
      const safeName = entry.speciesName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const a = document.createElement('a');
      a.href = png;
      a.download = `paleo_field_${safeName || 'wildlife'}_${entry.capturedAtMs}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = (id: string) => {
    PhotoAlbumService.deletePhoto(id);
    if (selected?.id === id) setSelected(null);
    onAlbumChanged?.();
  };

  const uniqueSpeciesCount = new Set(
    photos.filter((p) => p.speciesId).map((p) => p.speciesId),
  ).size;
  const totalPhotoXp = photos.reduce((acc, p) => acc + (p.xpBonus || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d131a] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/15 text-amber-300">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide text-stone-100 uppercase">
              Wildlife Documentary Field Album
            </h3>
            <p className="text-xs text-stone-400">
              {photos.length} / 24 Local Plates · {uniqueSpeciesCount} Documented Species ·{' '}
              <span className="text-amber-300 font-semibold">+{totalPhotoXp} XP Earned</span>
            </p>
          </div>
        </div>
        {onOpenCamera && (
          <button
            type="button"
            onClick={onOpenCamera}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-bold tracking-wider text-amber-100 uppercase transition hover:bg-amber-500/30"
          >
            <Camera className="h-3.5 w-3.5" />
            Launch Telephoto Camera [P]
          </button>
        )}
      </div>

      {/* Empty State */}
      {photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0b1016] px-6 py-14 text-center">
          <Camera className="mb-3 h-10 w-10 text-stone-500" />
          <p className="text-sm font-semibold text-stone-200">
            No Documentary Field Plates Captured Yet
          </p>
          <p className="mt-1 max-w-md text-xs text-stone-400">
            Press <span className="font-mono text-amber-300">[P]</span> in the field to raise your
            1.0x–8.0x Telephoto Camera. Lock focus onto nesting, herding, stalking, or tamed
            species to earn Expedition XP and automatically populate Compendium portraits.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setSelected(photo)}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d1218] text-left transition hover:border-amber-400/45"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[#080c10]">
                {photo.thumbDataUrl ? (
                  <img
                    src={photo.thumbDataUrl}
                    alt={photo.speciesName}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-stone-500">
                    <Camera className="h-6 w-6 opacity-60" />
                    <span className="text-[10px] uppercase tracking-wider">
                      Cloud Metadata Synced
                    </span>
                  </div>
                )}
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                      RATING_BADGE[photo.rating] || RATING_BADGE['BRONZE SHOT']
                    }`}
                  >
                    {photo.rating}
                  </span>
                </div>
                <div className="absolute top-2 right-2 rounded border border-white/15 bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-stone-200">
                  {photo.zoomX.toFixed(1)}x · {Math.round(photo.distanceM)}m
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2.5 pt-6 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-stone-100">
                      {photo.speciesName}
                    </span>
                    <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {photo.behaviorTag}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-stone-400">
                <span className="truncate flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0 text-amber-400/80" />
                  {photo.gpsLabel}
                </span>
                <span className="shrink-0 font-mono text-amber-300/90">
                  +{photo.xpBonus} XP
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#0b1016] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                    RATING_BADGE[selected.rating] || RATING_BADGE['BRONZE SHOT']
                  }`}
                >
                  {selected.rating}
                </span>
                <h4 className="truncate text-base font-bold text-stone-100">
                  {selected.speciesName}
                </h4>
                <span className="hidden sm:inline-flex items-center gap-1 rounded border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                  <Focus className="h-3 w-3" />
                  {selected.behaviorTag}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-stone-300 transition hover:bg-white/15 hover:text-white"
                aria-label="Close lightbox"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Plate Image */}
            <div className="relative aspect-video w-full bg-[#06090d]">
              {lightboxSrc ? (
                <img
                  src={lightboxSrc}
                  alt={selected.speciesName}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-stone-500">
                  <Camera className="mb-2 h-10 w-10 opacity-50" />
                  <p className="text-xs">
                    Local thumbnail unavailable on this device (metadata synced via CloudSave).
                  </p>
                </div>
              )}
              <div className="absolute bottom-3 left-3 rounded-lg border border-white/15 bg-black/80 px-3 py-1.5 text-xs text-stone-200">
                <span className="font-semibold text-amber-300">{selected.gpsLabel}</span>
                <span className="mx-1.5 text-stone-500">·</span>
                <span>{selected.eraLabel}</span>
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-amber-400" />
                  Score <strong className="font-mono text-stone-100">{selected.score}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Reward <strong className="font-mono text-amber-300">+{selected.xpBonus} XP</strong>
                </span>
                <span className="font-mono text-stone-400">
                  {Math.round(selected.zoomX * 35)}mm ({selected.zoomX.toFixed(1)}x) ·{' '}
                  {Math.round(selected.distanceM)}m
                </span>
                <span className="text-stone-500">
                  {new Date(selected.capturedAtMs).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={downloading || !lightboxSrc}
                  onClick={() => handleDownload(selected)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? 'Exporting...' : 'Download PNG'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(selected.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/25"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
