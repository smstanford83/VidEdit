import { useState } from 'react';
import { useAspectRatioStore, ASPECT_RATIO_PRESETS } from '../store/aspectRatioStore';

export default function AspectRatioSelector() {
  const selectedPreset = useAspectRatioStore((s) => s.selectedPreset);
  const customWidth = useAspectRatioStore((s) => s.customWidth);
  const customHeight = useAspectRatioStore((s) => s.customHeight);
  const setPreset = useAspectRatioStore((s) => s.setPreset);
  const setCustomRatio = useAspectRatioStore((s) => s.setCustomRatio);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-text-secondary hover:bg-surface hover:text-text-primary"
      >
        <AspectRatioIcon />
        <span>{selectedPreset}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full right-0 z-50 mb-1 flex w-44 flex-col rounded border border-border bg-panel py-1 shadow-lg">
            {ASPECT_RATIO_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setPreset(preset.name);
                  setOpen(false);
                }}
                className="flex items-center justify-between gap-3 px-3 py-1.5 text-left text-sm text-text-primary hover:bg-surface"
              >
                <span className="flex items-center gap-2">
                  {selectedPreset === preset.name ? (
                    <CheckIcon />
                  ) : (
                    <span className="inline-block w-3.5" />
                  )}
                  {preset.name}
                </span>
                <RatioGlyph ratio={preset.ratio} />
              </button>
            ))}
            {selectedPreset === 'Custom' && (
              <div className="flex items-center gap-2 px-3 py-2">
                <input
                  type="number"
                  min={1}
                  value={customWidth}
                  onChange={(e) => setCustomRatio(Number(e.target.value), customHeight)}
                  className="w-14 rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-text-primary"
                />
                <span className="text-xs text-text-secondary">:</span>
                <input
                  type="number"
                  min={1}
                  value={customHeight}
                  onChange={(e) => setCustomRatio(customWidth, Number(e.target.value))}
                  className="w-14 rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-text-primary"
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function RatioGlyph({ ratio }: { ratio: number | null }) {
  const r = ratio ?? 1;
  const portrait = r < 1;
  const w = portrait ? 10 : 16;
  const h = portrait ? 16 : 10;
  return (
    <span
      className="inline-block shrink-0 rounded-sm border border-text-secondary"
      style={{ width: w, height: h }}
    />
  );
}

function AspectRatioIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.3">
      <rect x="1.5" y="3.5" width="13" height="9" rx="1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-accent" fill="currentColor">
      <path d="M6.5 11.5 2.5 7.5l1.1-1.1 2.9 2.9 6-6L13.6 4.4z" />
    </svg>
  );
}
