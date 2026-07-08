# VidEdit by:  Scott Stanford

## Core editor
- Multi-track timeline with drag-and-drop, clip snapping, trim handles, split at playhead
- Live composite preview with playback, scrubbing, and per-clip transforms (position/scale/rotate)
- Media browser with waveform and filmstrip thumbnail generation
- Full clip properties: color effects, audio, transitions, speed control, reverse playback

## Export pipeline
- FFmpeg-based export with hardware encoder fallback (NVENC → QSV → software)
- Supports MP4/MOV/MKV, H.264/H.265, animated GIFs, text overlays, transitions, placement transforms

## Project management
- .vep save/load, autosave, recent projects, start screen
- Full undo/redo history

## Polish
- Aspect ratio selector + fullscreen preview
- CapCut-style timeline ruler with auto-scaling ticks
- Keyboard shortcuts, Edit/Help menus
- Packaged .exe installer via electron-builder
