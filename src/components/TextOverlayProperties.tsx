import { useTextOverlayStore, TEXT_PRESETS, type TextOverlay, type TextPresetName, type VerticalPosition } from '../store/textOverlayStore';
import LabeledSlider from './LabeledSlider';

const FONT_FAMILIES = ['Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Georgia', 'Verdana'];
const VERTICAL_POSITIONS: VerticalPosition[] = ['top', 'center', 'bottom'];
const PRESET_NAMES = Object.keys(TEXT_PRESETS) as TextPresetName[];

interface TextOverlayPropertiesProps {
  overlay: TextOverlay;
}

export default function TextOverlayProperties({ overlay }: TextOverlayPropertiesProps) {
  const updateOverlay = useTextOverlayStore((s) => s.updateOverlay);
  const applyPreset = useTextOverlayStore((s) => s.applyPreset);

  const onChange = (partial: Partial<TextOverlay>) => updateOverlay(overlay.id, partial);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-text-secondary">Preset</span>
        <div className="flex gap-2">
          {PRESET_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => applyPreset(overlay.id, name)}
              className="flex-1 rounded border border-border px-2 py-1 text-xs text-text-primary hover:bg-surface"
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-text-secondary">Text</span>
        <textarea
          value={overlay.text}
          onChange={(e) => onChange({ text: e.target.value })}
          rows={2}
          className="w-full resize-none rounded border border-border bg-surface px-2 py-1 text-sm text-text-primary"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-text-secondary">Font Family</span>
        <select
          value={overlay.fontFamily}
          onChange={(e) => onChange({ fontFamily: e.target.value })}
          className="w-full rounded border border-border bg-surface px-2 py-1 text-sm text-text-primary"
        >
          {FONT_FAMILIES.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </label>

      <LabeledSlider
        label="Font Size"
        value={overlay.fontSize}
        min={12}
        max={96}
        unit="px"
        onChange={(v) => onChange({ fontSize: v })}
      />

      <div className="flex gap-2">
        <ToggleButton label="Bold" active={overlay.bold} onClick={() => onChange({ bold: !overlay.bold })} />
        <ToggleButton label="Italic" active={overlay.italic} onClick={() => onChange({ italic: !overlay.italic })} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-secondary">Text Color</span>
          <input
            type="color"
            value={overlay.color}
            onChange={(e) => onChange({ color: e.target.value })}
            className="h-7 w-full rounded border border-border bg-surface"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-secondary">Background</span>
          <input
            type="color"
            value={overlay.backgroundColor}
            onChange={(e) => onChange({ backgroundColor: e.target.value })}
            className="h-7 w-full rounded border border-border bg-surface"
          />
        </label>
      </div>

      <LabeledSlider
        label="Background Opacity"
        value={overlay.backgroundOpacity}
        min={0}
        max={100}
        unit="%"
        onChange={(v) => onChange({ backgroundOpacity: v })}
      />

      <div className="flex flex-col gap-1">
        <span className="text-xs text-text-secondary">Vertical Position</span>
        <div className="flex gap-2">
          {VERTICAL_POSITIONS.map((pos) => (
            <ToggleButton
              key={pos}
              label={pos.charAt(0).toUpperCase() + pos.slice(1)}
              active={overlay.verticalPosition === pos}
              onClick={() => onChange({ verticalPosition: pos })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ToggleButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

function ToggleButton({ label, active, onClick }: ToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded border px-2 py-1 text-xs ${
        active ? 'border-accent bg-accent/20 text-text-primary' : 'border-border text-text-secondary hover:bg-surface'
      }`}
    >
      {label}
    </button>
  );
}
