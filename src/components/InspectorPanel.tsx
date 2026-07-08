import {
  useTimelineStore,
  MIN_TRANSITION_DURATION,
  MAX_TRANSITION_DURATION,
  SPEED_OPTIONS,
  type ClipCrop,
  type TimelineClip,
} from '../store/timelineStore';
import { useMediaStore } from '../store/mediaStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import LabeledSlider from './LabeledSlider';
import TextOverlayProperties from './TextOverlayProperties';

const ROTATIONS = [0, 90, 180, 270] as const;

export default function InspectorPanel() {
  const selectedClipId = useTimelineStore((s) => s.selectedClipId);
  const clip = useTimelineStore((s) => s.clips.find((c) => c.id === selectedClipId)) ?? null;
  const updateClipEffects = useTimelineStore((s) => s.updateClipEffects);
  const updateClipAudio = useTimelineStore((s) => s.updateClipAudio);
  const detachAudio = useTimelineStore((s) => s.detachAudio);
  const mediaItem = useMediaStore((s) => s.items.find((i) => i.id === clip?.mediaItemId));

  const selectedOverlayId = useTextOverlayStore((s) => s.selectedOverlayId);
  const overlay = useTextOverlayStore((s) => s.overlays.find((o) => o.id === selectedOverlayId)) ?? null;

  return (
    <div className="flex h-full min-h-0 w-80 shrink-0 flex-col border-l border-border bg-panel">
      <div className="border-b border-border px-3 py-2 text-md font-semibold text-text-primary">Properties</div>
      <div className="flex-1 overflow-y-auto p-3">
        {overlay ? (
          <TextOverlayProperties overlay={overlay} />
        ) : !clip || !mediaItem ? (
          <p className="text-sm text-text-secondary">No clip selected</p>
        ) : mediaItem.type === 'audio' ? (
          <div className="flex flex-col gap-4">
            <p className="truncate text-sm text-text-primary">{mediaItem.fileName}</p>
            <AudioControls clip={clip} onChange={(partial) => updateClipAudio(clip.id, partial)} />
            <hr className="border-border" />
            <SpeedControls clip={clip} />
            <hr className="border-border" />
            <TransitionControls clip={clip} />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="truncate text-sm text-text-primary">{mediaItem.fileName}</p>

            <LabeledSlider
              label="Brightness"
              value={clip.effects.brightness}
              min={-100}
              max={100}
              onChange={(v) => updateClipEffects(clip.id, { brightness: v })}
            />
            <LabeledSlider
              label="Contrast"
              value={clip.effects.contrast}
              min={-100}
              max={100}
              onChange={(v) => updateClipEffects(clip.id, { contrast: v })}
            />
            <LabeledSlider
              label="Saturation"
              value={clip.effects.saturation}
              min={-100}
              max={100}
              onChange={(v) => updateClipEffects(clip.id, { saturation: v })}
            />
            <LabeledSlider
              label="Color Temperature"
              value={clip.effects.temperature}
              min={-100}
              max={100}
              onChange={(v) => updateClipEffects(clip.id, { temperature: v })}
            />
            <LabeledSlider
              label="Opacity"
              value={clip.effects.opacity}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateClipEffects(clip.id, { opacity: v })}
            />

            <div className="flex flex-col gap-1">
              <span className="text-xs text-text-secondary">Flip</span>
              <div className="flex gap-2">
                <ToggleButton
                  label="Horizontal"
                  active={clip.effects.flipHorizontal}
                  onClick={() => updateClipEffects(clip.id, { flipHorizontal: !clip.effects.flipHorizontal })}
                  grow
                />
                <ToggleButton
                  label="Vertical"
                  active={clip.effects.flipVertical}
                  onClick={() => updateClipEffects(clip.id, { flipVertical: !clip.effects.flipVertical })}
                  grow
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs text-text-secondary">Rotation</span>
              <button
                type="button"
                onClick={() => {
                  const currentIndex = ROTATIONS.indexOf(clip.effects.rotation);
                  const next = ROTATIONS[(currentIndex + 1) % ROTATIONS.length];
                  updateClipEffects(clip.id, { rotation: next });
                }}
                className="w-fit rounded border border-border px-3 py-1 text-xs text-text-primary hover:bg-surface"
              >
                Rotate 90° (currently {clip.effects.rotation}°)
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs text-text-secondary">Crop (px)</span>
              <div className="grid grid-cols-2 gap-2">
                <CropField
                  label="Left"
                  value={clip.effects.crop.left}
                  onChange={(v) => updateClipEffects(clip.id, { crop: mergeCrop(clip.effects.crop, { left: v }) })}
                />
                <CropField
                  label="Right"
                  value={clip.effects.crop.right}
                  onChange={(v) => updateClipEffects(clip.id, { crop: mergeCrop(clip.effects.crop, { right: v }) })}
                />
                <CropField
                  label="Top"
                  value={clip.effects.crop.top}
                  onChange={(v) => updateClipEffects(clip.id, { crop: mergeCrop(clip.effects.crop, { top: v }) })}
                />
                <CropField
                  label="Bottom"
                  value={clip.effects.crop.bottom}
                  onChange={(v) => updateClipEffects(clip.id, { crop: mergeCrop(clip.effects.crop, { bottom: v }) })}
                />
              </div>
            </div>

            <hr className="border-border" />

            <AudioControls clip={clip} onChange={(partial) => updateClipAudio(clip.id, partial)} />

            <button
              type="button"
              onClick={() => detachAudio(clip.id)}
              className="w-fit rounded border border-border px-3 py-1 text-xs text-text-primary hover:bg-surface"
            >
              Detach Audio
            </button>

            <hr className="border-border" />

            <SpeedControls clip={clip} />

            <hr className="border-border" />

            <TransitionControls clip={clip} />
          </div>
        )}
      </div>
    </div>
  );
}

function mergeCrop(crop: ClipCrop, partial: Partial<ClipCrop>): ClipCrop {
  return { ...crop, ...partial };
}

interface AudioControlsProps {
  clip: TimelineClip;
  onChange: (partial: Partial<TimelineClip['audio']>) => void;
}

function AudioControls({ clip, onChange }: AudioControlsProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-text-secondary">Audio</span>
        <ToggleButton label="Mute" active={clip.audio.muted} onClick={() => onChange({ muted: !clip.audio.muted })} />
      </div>
      <LabeledSlider
        label="Volume"
        value={clip.audio.volume}
        min={0}
        max={200}
        unit="%"
        onChange={(v) => onChange({ volume: v })}
      />
      <LabeledSlider
        label="Fade In"
        value={clip.audio.fadeInSeconds}
        min={0}
        max={Math.floor(clip.duration)}
        step={0.1}
        unit="s"
        onChange={(v) => onChange({ fadeInSeconds: v })}
      />
      <LabeledSlider
        label="Fade Out"
        value={clip.audio.fadeOutSeconds}
        min={0}
        max={Math.floor(clip.duration)}
        step={0.1}
        unit="s"
        onChange={(v) => onChange({ fadeOutSeconds: v })}
      />
    </div>
  );
}

interface SpeedControlsProps {
  clip: TimelineClip;
}

function SpeedControls({ clip }: SpeedControlsProps) {
  const setClipSpeed = useTimelineStore((s) => s.setClipSpeed);
  const setClipReversed = useTimelineStore((s) => s.setClipReversed);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-text-secondary">Speed</span>
      <div className="flex gap-1">
        {SPEED_OPTIONS.map((speed) => (
          <button
            key={speed}
            type="button"
            onClick={() => setClipSpeed(clip.id, speed)}
            className={`flex-1 rounded border px-2 py-1 text-xs ${
              clip.speed === speed
                ? 'border-accent bg-accent/20 text-text-primary'
                : 'border-border text-text-secondary hover:bg-surface'
            }`}
          >
            {speed}x
          </button>
        ))}
      </div>
      <ToggleButton
        label="Reverse Playback"
        active={clip.reversed}
        onClick={() => setClipReversed(clip.id, !clip.reversed)}
      />
    </div>
  );
}

interface TransitionControlsProps {
  clip: TimelineClip;
}

function TransitionControls({ clip }: TransitionControlsProps) {
  const setClipTransition = useTimelineStore((s) => s.setClipTransition);

  if (!clip.transitionIn && !clip.transitionOut) {
    return (
      <p className="text-xs text-text-secondary">
        No transitions applied. Drag one from the Effects tab onto this clip.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs text-text-secondary">Transitions</span>
      {clip.transitionIn && (
        <TransitionRow
          label={`In: ${TRANSITION_LABELS[clip.transitionIn.type]}`}
          duration={clip.transitionIn.duration}
          onChangeDuration={(d) => setClipTransition(clip.id, 'in', { ...clip.transitionIn!, duration: d })}
          onRemove={() => setClipTransition(clip.id, 'in', null)}
        />
      )}
      {clip.transitionOut && (
        <TransitionRow
          label={`Out: ${TRANSITION_LABELS[clip.transitionOut.type]}`}
          duration={clip.transitionOut.duration}
          onChangeDuration={(d) => setClipTransition(clip.id, 'out', { ...clip.transitionOut!, duration: d })}
          onRemove={() => setClipTransition(clip.id, 'out', null)}
        />
      )}
    </div>
  );
}

const TRANSITION_LABELS: Record<string, string> = {
  fadeIn: 'Fade In',
  fadeOut: 'Fade Out',
  crossDissolve: 'Cross-dissolve',
};

interface TransitionRowProps {
  label: string;
  duration: number;
  onChangeDuration: (duration: number) => void;
  onRemove: () => void;
}

function TransitionRow({ label, duration, onChangeDuration, onRemove }: TransitionRowProps) {
  return (
    <div className="flex flex-col gap-1 rounded border border-border p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-text-primary">{label}</span>
        <button type="button" onClick={onRemove} className="text-xs text-text-secondary hover:text-text-primary">
          Remove
        </button>
      </div>
      <LabeledSlider
        label="Duration"
        value={duration}
        min={MIN_TRANSITION_DURATION}
        max={MAX_TRANSITION_DURATION}
        step={0.1}
        unit="s"
        onChange={onChangeDuration}
      />
    </div>
  );
}

interface ToggleButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  grow?: boolean;
}

function ToggleButton({ label, active, onClick, grow = false }: ToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded border px-3 py-1 text-xs ${grow ? 'flex-1' : 'shrink-0'} ${
        active ? 'border-accent bg-accent/20 text-text-primary' : 'border-border text-text-secondary hover:bg-surface'
      }`}
    >
      {label}
    </button>
  );
}

interface CropFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

function CropField({ label, value, onChange }: CropFieldProps) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-text-secondary">
      {label}
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        className="w-16 rounded border border-border bg-surface px-1.5 py-0.5 text-right text-text-primary"
      />
    </label>
  );
}
