import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Move,
  RotateCcw,
  Sparkles,
  UserRound,
  ZoomIn,
} from 'lucide-react';
import { AudioControls } from './components/AudioControls';
import { CardCanvas } from './components/CardCanvas';
import { OptimumLogo } from './components/OptimumLogo';
import { DEFAULT_ROLE_ID, OPTIMUM_ROLES } from './data/roles';
import { CARD_THEMES, DEFAULT_THEME_ID, ThemeVariant } from './data/themes';
import { audioEngine } from './utils/audioEngine';
import {
  ensureFontsLoaded,
  LoadedCardAssets,
  loadImage,
  preloadCardAssets,
  renderCardToCanvas,
} from './utils/cardRenderer';

const STORAGE_KEY = 'optimum-ny2027-preferences-v1';
const AUDIO_SESSION_KEY = 'optimum-ny2027-audio-session-v1';

interface SessionAudioPreferences {
  musicPreferred?: boolean;
  sfxEnabled?: boolean;
  volume?: number;
}

function loadSessionAudioPrefs(): SessionAudioPreferences {
  try {
    const raw = sessionStorage.getItem(AUDIO_SESSION_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SessionAudioPreferences;
  } catch {
    return {};
  }
}

interface SavedPreferences {
  name?: string;
  roleId?: string;
  themeId?: ThemeVariant;
}

function loadPreferences(): SavedPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedPreferences;
  } catch {
    return {};
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);

  const [name, setName] = useState<string>(initialPrefs.name ?? 'Kundan');
  const [roleId, setRoleId] = useState<string>(() => {
    const candidate = initialPrefs.roleId;
    return OPTIMUM_ROLES.some((r) => r.id === candidate) ? (candidate as string) : DEFAULT_ROLE_ID;
  });
  const [themeId, setThemeId] = useState<ThemeVariant>(() => {
    const candidate = initialPrefs.themeId;
    return CARD_THEMES.some((t) => t.id === candidate)
      ? (candidate as ThemeVariant)
      : DEFAULT_THEME_ID;
  });

  const [photoImage, setPhotoImage] = useState<HTMLImageElement | null>(null);
  const [photoLabel, setPhotoLabel] = useState<string>('Default Optimum mascot');
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [photoOffsetX, setPhotoOffsetX] = useState<number>(0);
  const [photoOffsetY, setPhotoOffsetY] = useState<number>(0);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');

  const initialAudioPrefs = useMemo(() => loadSessionAudioPrefs(), []);

  const [assets, setAssets] = useState<LoadedCardAssets | null>(null);
  const [fontsReady, setFontsReady] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const [musicPreferred, setMusicPreferred] = useState<boolean>(
    initialAudioPrefs.musicPreferred ?? false
  );
  const [musicOn, setMusicOn] = useState<boolean>(false);
  const [sfxOn, setSfxOn] = useState<boolean>(initialAudioPrefs.sfxEnabled ?? true);
  const [volume, setVolume] = useState<number>(
    typeof initialAudioPrefs.volume === 'number' ? initialAudioPrefs.volume : 0.55
  );
  const pendingResumeRef = useRef<boolean>(initialAudioPrefs.musicPreferred ?? false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const selectedRole = useMemo(
    () =>
      OPTIMUM_ROLES.find((r) => r.id === roleId) ??
      OPTIMUM_ROLES.find((r) => r.id === DEFAULT_ROLE_ID) ??
      OPTIMUM_ROLES[0],
    [roleId]
  );

  const selectedTheme = useMemo(
    () => CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0],
    [themeId]
  );

  const renderState = useMemo(
    () => ({
      name,
      role: selectedRole,
      theme: selectedTheme,
      photoImage,
      photoZoom,
      photoOffsetX,
      photoOffsetY,
    }),
    [name, selectedRole, selectedTheme, photoImage, photoZoom, photoOffsetX, photoOffsetY]
  );

  useEffect(() => {
    let active = true;
    Promise.all([preloadCardAssets(OPTIMUM_ROLES), ensureFontsLoaded()]).then(([loaded]) => {
      if (!active) return;
      setAssets(loaded);
      setFontsReady(true);
    });
    return () => {
      active = false;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      const payload: SavedPreferences = { name, roleId, themeId };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors in private browsing
    }
  }, [name, roleId, themeId]);

  // Sync audio preferences to sessionStorage and audioEngine
  useEffect(() => {
    audioEngine.setVolume(volume);
    audioEngine.setSfxEnabled(sfxOn);
    try {
      const payload: SessionAudioPreferences = {
        musicPreferred,
        sfxEnabled: sfxOn,
        volume,
      };
      sessionStorage.setItem(AUDIO_SESSION_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [musicPreferred, sfxOn, volume]);

  // Remember music preference during current session: resume only AFTER first user gesture
  useEffect(() => {
    const unsubscribe = audioEngine.subscribe(() => {
      setMusicOn(audioEngine.isPlaying());
    });

    const handleFirstGesture = () => {
      if (pendingResumeRef.current && !audioEngine.isPlaying()) {
        pendingResumeRef.current = false;
        void audioEngine.startMusic();
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      audioEngine.stopMusic();
    };
  }, []);

  const handleToggleMusic = async () => {
    pendingResumeRef.current = false;
    const playing = await audioEngine.toggleMusic();
    setMusicPreferred(playing);
    setMusicOn(playing);
    if (playing) {
      void audioEngine.playFireworks();
    } else {
      void audioEngine.playButtonClick();
    }
  };

  const handleToggleSfx = () => {
    const next = !sfxOn;
    audioEngine.setSfxEnabled(next);
    setSfxOn(next);
    if (next) {
      void audioEngine.playButtonClick();
    }
  };

  const handleVolumeChange = (next: number) => {
    setVolume(next);
    audioEngine.setVolume(next);
  };

  const handlePlayFireworks = () => {
    void audioEngine.playFireworks();
  };

  const showStatus = useCallback((message: string) => {
    setExportStatus(message);
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setExportStatus('');
    }, 3400);
  }, []);

  const handlePhotoFile = useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    const img = await loadImage(url);
    if (!img) {
      setUploadError('Could not load that image. Try another photo.');
      URL.revokeObjectURL(url);
      objectUrlRef.current = null;
      return;
    }

    setPhotoImage(img);
    setPhotoLabel(file.name);
    setPhotoZoom(1);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
  }, []);

  const useDefaultMascot = () => {
    void audioEngine.playButtonClick();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPhotoImage(null);
    setPhotoLabel('Default Optimum mascot');
    setPhotoZoom(1);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
    setUploadError('');
  };

  const resetPhotoFraming = () => {
    void audioEngine.playButtonClick();
    setPhotoZoom(1);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
  };

  const handlePanChange = useCallback((x: number, y: number) => {
    setPhotoOffsetX(Number(x.toFixed(3)));
    setPhotoOffsetY(Number(y.toFixed(3)));
  }, []);

  const renderExportBlob = useCallback(
    async (width: number, height: number): Promise<Blob | null> => {
      if (!assets) return null;
      await ensureFontsLoaded();
      const offscreen = document.createElement('canvas');
      renderCardToCanvas(offscreen, renderState, assets, width, height);
      return new Promise((resolve) => {
        offscreen.toBlob((blob) => resolve(blob), 'image/png', 1.0);
      });
    },
    [assets, renderState]
  );

  const buildFilename = (suffix: string) => {
    const safeName = (name.trim() || 'optimum-member')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    return `optimum-new-year-2027-${safeName || 'card'}-${suffix}.png`;
  };

  const handleDownload = async (width: number, height: number, label: string, suffix: string) => {
    if (!assets || isExporting) return;
    setIsExporting(suffix);
    try {
      const blob = await renderExportBlob(width, height);
      if (!blob) {
        showStatus('Export failed. Please try again.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = buildFilename(suffix);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      void audioEngine.playDownloadSuccess();
      showStatus(`${label} downloaded`);
    } catch {
      showStatus('Export failed. Please try again.');
    } finally {
      setIsExporting(null);
    }
  };

  const handleCopyImage = async () => {
    if (!assets || isExporting) return;
    setIsExporting('copy');
    try {
      const blob = await renderExportBlob(1920, 1080);
      if (!blob) {
        showStatus('Could not create image to copy.');
        return;
      }
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        void audioEngine.playDownloadSuccess();
        showStatus('Image copied to clipboard');
      } else {
        showStatus('Clipboard copy not supported in this browser. Use Download HD PNG.');
      }
    } catch {
      showStatus('Copy blocked by browser. Use Download HD PNG instead.');
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip text-[#f5f2fb]">
      {/* Compact single-row header */}
      <header className="sticky top-0 z-30 border-b border-[#d4a438]/18 bg-[#07040e]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 font-display text-base font-bold tracking-tight text-white sm:text-lg"
          >
            <OptimumLogo className="h-5 w-9 text-[#f6ebd2]" />
            <span>Optimum</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#cfc6e0] md:flex">
            <a
              href="#preview"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#ffe384]"
            >
              Preview
            </a>
            <a
              href="#profile"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#ffe384]"
            >
              Photo &amp; Name
            </a>
            <a
              href="#role"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#ffe384]"
            >
              Select Role
            </a>
            <a
              href="#themes"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#ffe384]"
            >
              Themes
            </a>
          </nav>

          <button
            type="button"
            onClick={() => handleDownload(1920, 1080, 'HD PNG (1920×1080)', 'hd')}
            disabled={!assets || isExporting !== null}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-gradient-to-r from-[#f6cf5d] via-[#eab12d] to-[#d9931c] px-4 py-2 text-xs font-bold text-[#140a04] shadow-[0_0_24px_rgba(240,180,44,0.3)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50 sm:text-sm"
          >
            <Download className="h-4 w-4" />
            <span>Download HD</span>
          </button>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1320px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {/* Title intro */}
        <section className="mb-6 flex flex-col gap-2 sm:mb-8">
          <h1
            className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Optimum New Year 2027 Card Generator
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#bcb1d1] sm:text-base">
            Personalize the official Optimum New Year 2027 greeting card with your photo, role
            ribbon, and New Year theme. Photos stay strictly on your device and are never uploaded.
          </p>
        </section>

        {/* Live Card Preview Stage */}
        <section id="preview" className="scroll-mt-20 mb-8 sm:mb-10">
          <div className="rounded-3xl border border-[#f2c14b]/22 bg-[#10081e]/75 p-3 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:p-5">
            <CardCanvas
              state={renderState}
              assets={assets}
              fontsReady={fontsReady}
              onPanChange={handlePanChange}
            />

            {/* Actions bar right below card */}
            <div className="mt-4 flex flex-col gap-3 sm:mt-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2 text-xs text-[#b5a9cb] sm:text-sm">
                <Move className="h-4 w-4 shrink-0 text-[#f2c14b]" />
                <span>Drag inside the circular photo frame to reposition your portrait.</span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
                <button
                  type="button"
                  onClick={() => handleDownload(1920, 1080, 'HD PNG (1920×1080)', 'hd')}
                  disabled={!assets || isExporting !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#f8d362] to-[#dfa122] px-4 py-2.5 text-sm font-bold text-[#140a04] shadow-[0_0_24px_rgba(242,184,48,0.28)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>{isExporting === 'hd' ? 'Exporting…' : 'HD PNG · 1920×1080'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(3840, 2160, 'Ultra HD PNG (3840×2160)', '4k')}
                  disabled={!assets || isExporting !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#f2c14b]/45 bg-[#20113a] px-4 py-2.5 text-sm font-semibold text-[#ffe89a] transition-all hover:border-[#ffd866] hover:bg-[#2a164c] active:scale-[0.98] disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{isExporting === '4k' ? 'Exporting…' : 'Ultra HD · 3840×2160'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={!assets || isExporting !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#826bc2]/45 bg-[#160c29] px-4 py-2.5 text-sm font-semibold text-[#e6def8] transition-all hover:border-[#a996e2] hover:bg-[#21123d] active:scale-[0.98] disabled:opacity-50"
                >
                  {exportStatus === 'Image copied to clipboard' ? (
                    <Check className="h-4 w-4 shrink-0 text-[#52e6a4]" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0" />
                  )}
                  <span>{isExporting === 'copy' ? 'Copying…' : 'Copy Image'}</span>
                </button>
              </div>
            </div>

            {exportStatus && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 flex items-center gap-2 rounded-xl border border-[#f2c14b]/30 bg-[#1a0e30] px-3.5 py-2.5 text-xs font-medium text-[#ffe9a8] sm:text-sm"
              >
                <Check className="h-4 w-4 shrink-0 text-[#52e6a4]" />
                <span>{exportStatus}</span>
              </div>
            )}

            <AudioControls
              musicOn={musicOn}
              sfxOn={sfxOn}
              volume={volume}
              onToggleMusic={handleToggleMusic}
              onToggleSfx={handleToggleSfx}
              onVolumeChange={handleVolumeChange}
              onPlayFireworks={handlePlayFireworks}
            />
          </div>
        </section>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Photo & Name */}
          <section
            id="profile"
            className="scroll-mt-20 rounded-2xl border border-[#826bc2]/28 bg-[#10081f]/80 p-5 sm:p-6 lg:col-span-5"
          >
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Your Name &amp; Photo
            </h2>
            <p className="mt-1 text-xs text-[#aba0c0] sm:text-sm">
              Processed locally in your browser. Zero uploads to any server.
            </p>

            {/* Name Input */}
            <div className="mt-5">
              <label
                htmlFor="member-name"
                className="mb-2 block text-sm font-semibold text-[#ede8f7]"
              >
                Display Name
              </label>
              <input
                id="member-name"
                type="text"
                maxLength={36}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="min-h-[48px] w-full rounded-xl border border-[#f2c14b]/32 bg-[#0a0514] px-4 text-base font-medium text-white placeholder-[#7d7196] outline-none transition-colors focus:border-[#ffd764] focus:ring-2 focus:ring-[#f2c14b]/25"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#9186a8]">
                <span>Appears on the right plate of your card</span>
                <span className="tabular-nums">{name.length}/36</span>
              </div>
            </div>

            {/* Photo Upload Dropzone */}
            <div className="mt-6">
              <span className="mb-2 block text-sm font-semibold text-[#ede8f7]">
                Profile Photo
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoFile(e.target.files?.[0])}
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  handlePhotoFile(e.dataTransfer.files?.[0]);
                }}
                className={`rounded-2xl border border-dashed p-4 text-center transition-colors sm:p-5 ${
                  isDraggingFile
                    ? 'border-[#ffd863] bg-[#f2c14b]/10'
                    : 'border-[#826bc2]/45 bg-[#0a0514]/80 hover:border-[#f2c14b]/55'
                }`}
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1e1038] text-[#f6d165] ring-1 ring-[#f2c14b]/30">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <p className="truncate text-sm font-medium text-white">{photoLabel}</p>
                    <p className="mt-0.5 text-xs text-[#9a8fb2]">
                      Tap to upload or drop PNG, JPG, or WebP
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        void audioEngine.playButtonClick();
                        fileInputRef.current?.click();
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#8f5ae0] to-[#6d42bf] px-4 py-2 text-sm font-semibold text-white transition-all hover:brightness-110 active:scale-[0.98]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>Upload Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={useDefaultMascot}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#826bc2]/40 bg-[#170c2c] px-4 py-2 text-sm font-medium text-[#e4dcf5] transition-colors hover:border-[#f2c14b]/45 hover:text-white active:scale-[0.98]"
                    >
                      <UserRound className="h-4 w-4" />
                      <span>Default Mascot</span>
                    </button>
                  </div>
                </div>
              </div>
              {uploadError && (
                <p className="mt-2 text-xs font-medium text-[#ff9393]">{uploadError}</p>
              )}
            </div>

            {/* Zoom & Position Sliders */}
            <div className="mt-6 space-y-4 border-t border-[#826bc2]/20 pt-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#ede8f7]">Framing Controls</span>
                <button
                  type="button"
                  onClick={resetPhotoFraming}
                  className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-[#f2cb62] transition-colors hover:bg-[#f2c14b]/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-[#c5bad9]">
                  <span className="inline-flex items-center gap-1.5">
                    <ZoomIn className="h-3.5 w-3.5 text-[#f2c14b]" />
                    Zoom
                  </span>
                  <span className="tabular-nums font-medium text-white">
                    {Math.round(photoZoom * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.02}
                  value={photoZoom}
                  onChange={(e) => setPhotoZoom(parseFloat(e.target.value))}
                  aria-label="Zoom profile photo"
                  className="optimum-slider"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-[#c5bad9]">
                    <span>Horizontal</span>
                    <span className="tabular-nums text-white">
                      {Math.round(photoOffsetX * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.01}
                    value={photoOffsetX}
                    onChange={(e) => setPhotoOffsetX(parseFloat(e.target.value))}
                    aria-label="Horizontal photo position"
                    className="optimum-slider"
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-[#c5bad9]">
                    <span>Vertical</span>
                    <span className="tabular-nums text-white">
                      {Math.round(photoOffsetY * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.01}
                    value={photoOffsetY}
                    onChange={(e) => setPhotoOffsetY(parseFloat(e.target.value))}
                    aria-label="Vertical photo position"
                    className="optimum-slider"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Select Your Role */}
          <section
            id="role"
            className="scroll-mt-20 rounded-2xl border border-[#826bc2]/28 bg-[#10081f]/80 p-5 sm:p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Select Your Role
              </h2>
              <span className="text-xs text-[#b5a9cb] sm:text-sm">
                8 official roles · Ribbon updates automatically
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {OPTIMUM_ROLES.map((role) => {
                const isSelected = role.id === selectedRole.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => {
                      setRoleId(role.id);
                      void audioEngine.playRoleSelect();
                    }}
                    aria-pressed={isSelected}
                    className={`group flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#190e2e] shadow-[0_0_24px_rgba(0,0,0,0.45)]'
                        : 'border-[#ffffff]/10 bg-[#08060a] hover:border-[#f2c14b]/40 hover:bg-[#130c20]'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: role.color,
                            boxShadow: `0 0 22px ${role.glowColor}`,
                          }
                        : undefined
                    }
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-6 w-6 shrink-0 rounded-full ring-2 ring-white/20"
                        style={{
                          backgroundColor: role.color,
                          boxShadow: isSelected ? `0 0 12px ${role.color}` : 'none',
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-display text-base font-semibold text-white">
                        {role.name}
                      </span>
                      {role.sparklesSrc && (
                        <img
                          src={role.sparklesSrc}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-6 w-6 shrink-0 object-contain"
                        />
                      )}
                      {role.iconSrc && (
                        <img
                          src={role.iconSrc}
                          alt={role.iconAlt ?? role.name}
                          referrerPolicy="no-referrer"
                          className={`h-6 w-6 shrink-0 object-contain ${
                            role.iconFramed ? 'rounded-sm border border-white/15' : ''
                          }`}
                        />
                      )}
                    </span>

                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-transparent text-[#09040f]'
                          : 'border-white/20 text-transparent group-hover:border-white/40'
                      }`}
                      style={isSelected ? { backgroundColor: role.color } : undefined}
                      aria-hidden="true"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Subtle summary strip showing exact active role color */}
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0a0514] px-4 py-3 text-xs text-[#cfc6e0] sm:text-sm">
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: selectedRole.color }}
              />
              <span>
                Active ribbon: <strong className="font-semibold text-white">{selectedRole.name}</strong>
              </span>
              <span className="text-[#6f6484]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs uppercase text-[#b5a9cb]">
                {selectedRole.color}
              </span>
            </div>
          </section>
        </div>

        {/* Eight New Year Themes */}
        <section
          id="themes"
          className="scroll-mt-20 mt-6 rounded-2xl border border-[#826bc2]/28 bg-[#10081f]/80 p-5 sm:mt-8 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Choose a New Year Theme
            </h2>
            <span className="text-xs text-[#b5a9cb] sm:text-sm">
              8 designs · Original layout stays completely locked
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CARD_THEMES.map((theme) => {
              const isActive = theme.id === selectedTheme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setThemeId(theme.id);
                    void audioEngine.playThemeChange();
                  }}
                  aria-pressed={isActive}
                  className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all active:scale-[0.99] ${
                    isActive
                      ? 'border-[#ffd764] bg-[#1a0f30] shadow-[0_0_24px_rgba(242,193,75,0.22)]'
                      : 'border-white/12 bg-[#0a0514] hover:border-[#f2c14b]/45 hover:bg-[#140b24]'
                  }`}
                >
                  <div
                    className="relative h-16 w-full"
                    style={{ background: theme.swatch }}
                  >
                    {isActive && (
                      <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#ffd764] text-[#140a04] shadow-md">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="font-display text-sm font-bold text-white sm:text-[15px]">
                      {theme.name}
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-[#aba0c0]">
                      {theme.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quiet Export Footer */}
        <footer className="mt-10 border-t border-[#f2c14b]/15 pt-6 text-center text-xs text-[#9b8fb2] sm:flex sm:items-center sm:justify-between sm:text-left">
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <OptimumLogo className="h-4 w-7 text-[#f2c14b]" />
            <span>Optimum New Year 2027 Card Generator</span>
          </div>
          <p className="mt-2 sm:mt-0">
            All photos are processed locally in your browser. Optimum Community · New Year 2027.
          </p>
        </footer>
      </main>
    </div>
  );
}
