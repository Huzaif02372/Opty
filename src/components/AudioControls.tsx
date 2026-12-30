import { Music, Sparkles, Volume2, VolumeX } from 'lucide-react';

interface AudioControlsProps {
  musicOn: boolean;
  sfxOn: boolean;
  volume: number;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onVolumeChange: (next: number) => void;
  onPlayFireworks: () => void;
}

export function AudioControls({
  musicOn,
  sfxOn,
  volume,
  onToggleMusic,
  onToggleSfx,
  onVolumeChange,
  onPlayFireworks,
}: AudioControlsProps) {
  return (
    <div
      className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#826bc2]/28 bg-[#0b0516]/85 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4"
      aria-label="Audio controls"
    >
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <button
          type="button"
          onClick={onToggleMusic}
          aria-pressed={musicOn}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] sm:text-sm ${
            musicOn
              ? 'border-[#f2c14b]/70 bg-gradient-to-r from-[#3a1a66] to-[#281149] text-[#ffe99a] shadow-[0_0_18px_rgba(242,193,75,0.22)]'
              : 'border-white/15 bg-[#140a24] text-[#d6cde8] hover:border-[#f2c14b]/45 hover:text-white'
          }`}
        >
          <Music className="h-4 w-4 shrink-0" />
          <span>{musicOn ? 'Music ON' : 'Music OFF'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSfx}
          aria-pressed={sfxOn}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] sm:text-sm ${
            sfxOn
              ? 'border-[#826bc2]/70 bg-[#21113b] text-[#e9e2f8]'
              : 'border-white/15 bg-[#140a24] text-[#a59ab9] hover:border-[#826bc2]/45 hover:text-white'
          }`}
        >
          {sfxOn ? (
            <Volume2 className="h-4 w-4 shrink-0 text-[#b7a2f2]" />
          ) : (
            <VolumeX className="h-4 w-4 shrink-0" />
          )}
          <span>{sfxOn ? 'SFX ON' : 'SFX OFF'}</span>
        </button>

        <button
          type="button"
          onClick={onPlayFireworks}
          className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#f2c14b]/35 bg-[#190e2e] px-3.5 py-2 text-xs font-semibold text-[#ffe38a] transition-all hover:border-[#ffd863] hover:bg-[#231340] active:scale-[0.98] sm:col-span-1 sm:text-sm"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>Fireworks</span>
        </button>
      </div>

      <div className="flex items-center gap-3 sm:min-w-[200px]">
        <label
          htmlFor="audio-volume"
          className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#c5bad9]"
        >
          {volume <= 0.01 ? (
            <VolumeX className="h-4 w-4 text-[#9a8fb2]" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#f2c14b]" />
          )}
          <span>Volume</span>
        </label>
        <input
          id="audio-volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          aria-label="Audio volume"
          className="optimum-slider"
        />
        <span className="w-9 text-right text-xs font-semibold tabular-nums text-white">
          {Math.round(volume * 100)}%
        </span>
      </div>
    </div>
  );
}
