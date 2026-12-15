import { useCallback, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  BouncingBallParams,
  CameraPreset,
  LiveTelemetry,
  PendulumParams,
  PhysicsLabViewport,
  ProjectileParams,
} from './components/PhysicsLabViewport';
import { PythonPackageView } from './components/PythonPackageView';
import {
  calculateBounceEnergyLossPct,
  calculateGravitationalPE,
  calculateKineticEnergy,
  calculateNextBounceHeight,
  calculatePendulumPeriod,
  calculateProjectileMetrics,
  ExperimentId,
  pendulumEnergies,
  validateFloat,
} from './physics/calculations';

type ActiveView = 'menu' | ExperimentId | 'python_package';

const SPEED_OPTIONS = [0.25, 0.5, 1.0, 1.5, 2.0];

interface ValidatedNumberControlProps {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  value: number;
  draft: string;
  error: string;
  onSliderChange: (val: number) => void;
  onDraftChange: (raw: string) => void;
}

function ValidatedNumberControl({
  id,
  label,
  unit,
  min,
  max,
  step,
  value,
  draft,
  error,
  onSliderChange,
  onDraftChange,
}: ValidatedNumberControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            aria-invalid={Boolean(error)}
            className={`w-20 px-2.5 py-1 text-right text-sm font-mono tabular-nums rounded-md border bg-white focus:outline-none focus:ring-2 ${
              error
                ? 'border-red-500 text-red-700 focus:ring-red-200'
                : 'border-slate-300 text-slate-900 focus:ring-sky-200 focus:border-sky-600'
            }`}
          />
          <span className="text-xs font-mono text-slate-500 w-10">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={`${label} slider`}
        onChange={(e) => onSliderChange(Number(e.target.value))}
        className="w-full accent-sky-700 cursor-pointer h-2 bg-slate-200 rounded-lg"
      />
      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
        <span>
          Min: {min} {unit}
        </span>
        <span>
          Max: {max} {unit}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
          {error}
        </p>
      )}
    </div>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('menu');
  const [showInstructions, setShowInstructions] = useState(false);

  // Playback & Camera state
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [resetSignal, setResetSignal] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('default');
  const [cameraPresetSignal, setCameraPresetSignal] = useState(0);
  const [statusLabel, setStatusLabel] = useState('Paused · Ready');

  // Experiment 1: Pendulum state
  const [pendulumParams, setPendulumParams] = useState<PendulumParams>({
    lengthM: 2.5,
    initialAngleDeg: 30,
  });
  const [lenDraft, setLenDraft] = useState('2.5');
  const [lenError, setLenError] = useState('');
  const [angDraft, setAngDraft] = useState('30');
  const [angError, setAngError] = useState('');

  // Experiment 2: Projectile state
  const [projectileParams, setProjectileParams] = useState<ProjectileParams>({
    initialVelocity: 24,
    launchAngleDeg: 45,
  });
  const [velDraft, setVelDraft] = useState('24');
  const [velError, setVelError] = useState('');
  const [launchAngDraft, setLaunchAngDraft] = useState('45');
  const [launchAngError, setLaunchAngError] = useState('');

  // Experiment 3: Bouncing Ball state
  const [ballParams, setBallParams] = useState<BouncingBallParams>({
    initialHeight: 10,
    gravity: 9.81,
    restitution: 0.8,
  });
  const [heightDraft, setHeightDraft] = useState('10');
  const [heightError, setHeightError] = useState('');
  const [gravDraft, setGravDraft] = useState('9.81');
  const [gravError, setGravError] = useState('');
  const [restDraft, setRestDraft] = useState('0.80');
  const [restError, setRestError] = useState('');

  // Live telemetry from Three.js engine
  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    elapsedTime: 0,
    thetaDeg: 30,
    omegaRadS: 0,
    projX: 0,
    projY: 1.2,
    projVx: 16.97,
    projVy: 16.97,
    projLanded: false,
    ballHeight: 10,
    ballVy: 0,
    bounceCount: 0,
    lastEnergyLossJ: 0,
    lastEnergyLossPct: 0,
    currentPeakHeight: 10,
    ballAtRest: false,
  });

  const navigateTo = (view: ActiveView) => {
    setIsPlaying(false);
    setActiveView(view);
    setStatusLabel('Paused · Ready');
    setCameraPreset('default');
    setResetSignal((n) => n + 1);
  };

  const handlePlay = () => {
    if (
      (activeView === 'projectile' && telemetry.projLanded) ||
      (activeView === 'bouncing_ball' && telemetry.ballAtRest)
    ) {
      setResetSignal((n) => n + 1);
    }
    setIsPlaying(true);
    setStatusLabel(activeView === 'projectile' ? 'Running · In flight' : 'Running');
  };

  const handlePause = () => {
    setIsPlaying(false);
    setStatusLabel('Paused');
  };

  const handleReset = () => {
    setIsPlaying(false);
    setResetSignal((n) => n + 1);
    setStatusLabel('Reset · Ready');
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetSignal((n) => n + 1);
  };

  const handleAutoStop = useCallback((reason: 'landed' | 'rest') => {
    setIsPlaying(false);
    setStatusLabel(
      reason === 'landed'
        ? 'Completed · Projectile landed'
        : 'Completed · Ball came to rest'
    );
  }, []);

  // Derived theoretical calculations
  const pendulumPeriod = calculatePendulumPeriod(pendulumParams.lengthM, 9.81);
  const pendulumEnergy = pendulumEnergies(
    1.0,
    pendulumParams.lengthM,
    (telemetry.thetaDeg * Math.PI) / 180,
    telemetry.omegaRadS,
    9.81
  );

  const projMetrics = calculateProjectileMetrics(
    projectileParams.initialVelocity,
    projectileParams.launchAngleDeg,
    9.81,
    1.2
  );
  const projSpeed = Math.hypot(telemetry.projVx, telemetry.projVy);

  const ballPE = calculateGravitationalPE(1.0, telemetry.ballHeight, ballParams.gravity);
  const ballKE = calculateKineticEnergy(1.0, telemetry.ballVy);
  const ballTheoLossPct = calculateBounceEnergyLossPct(ballParams.restitution);
  const ballNextPeak = calculateNextBounceHeight(
    telemetry.currentPeakHeight,
    ballParams.restitution
  );

  const viewportMode = activeView === 'python_package' ? 'menu' : activeView;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateTo('menu')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            3D Physics Laboratory
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigateTo('menu')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === 'menu'
                  ? 'text-sky-700 border-b-2 border-sky-700'
                  : 'hover:text-slate-900'
              }`}
            >
              Main Menu
            </button>
            <button
              type="button"
              onClick={() => navigateTo('pendulum')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === 'pendulum'
                  ? 'text-sky-700 border-b-2 border-sky-700'
                  : 'hover:text-slate-900'
              }`}
            >
              Pendulum
            </button>
            <button
              type="button"
              onClick={() => navigateTo('projectile')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === 'projectile'
                  ? 'text-sky-700 border-b-2 border-sky-700'
                  : 'hover:text-slate-900'
              }`}
            >
              Projectile
            </button>
            <button
              type="button"
              onClick={() => navigateTo('bouncing_ball')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === 'bouncing_ball'
                  ? 'text-sky-700 border-b-2 border-sky-700'
                  : 'hover:text-slate-900'
              }`}
            >
              Bouncing Ball
            </button>
            <button
              type="button"
              onClick={() => navigateTo('python_package')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === 'python_package'
                  ? 'text-sky-700 border-b-2 border-sky-700'
                  : 'hover:text-slate-900'
              }`}
            >
              Python Package
            </button>
          </nav>

          <a
            href="/3D_Physics_Laboratory.zip"
            download="3D_Physics_Laboratory.zip"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </a>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {activeView === 'python_package' ? (
          <PythonPackageView />
        ) : activeView === 'menu' ? (
          <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
            {/* Hero Welcome + Live 3D Showcase Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-xs font-medium text-slate-500">
                    HCI &amp; Computer Graphics · Virtual Mechanics Workbench
                  </p>
                  <h1 className="text-3xl font-bold text-slate-900 tracking-tight text-balance leading-tight">
                    Interactive 3D Physics Laboratory
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Welcome to the 3D Physics Laboratory. Select one of the three classical mechanics
                    experiments below to adjust physical parameters, observe real-time 3D animations,
                    and verify analytical formulas.
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('pendulum')}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Start Pendulum Lab
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('python_package')}
                      className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View Python / VPython Code
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInstructions((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                  >
                    {showInstructions ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                    Instructions &amp; About This Laboratory
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 min-h-[360px] lg:h-[400px] relative">
                <PhysicsLabViewport
                  mode="menu"
                  isPlaying={false}
                  speedMultiplier={1}
                  resetSignal={resetSignal}
                  cameraPreset={cameraPreset}
                  cameraPresetSignal={cameraPresetSignal}
                  pendulumParams={pendulumParams}
                  projectileParams={projectileParams}
                  bouncingBallParams={ballParams}
                  onTelemetry={setTelemetry}
                  onAutoStop={handleAutoStop}
                />
                <div className="pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 rounded-md bg-slate-900/90 text-xs text-slate-200 border border-slate-700">
                  3D Lab Showcase · Drag to orbit · Scroll to zoom
                </div>
              </div>
            </section>

            {/* Collapsible Instructions & About Panel */}
            {showInstructions && (
              <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                    3D Camera Navigation
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Left-drag inside the 3D viewport to orbit around the apparatus, scroll the
                    mouse wheel to zoom in and out, or right-drag to pan. Preset buttons let you
                    snap smoothly to Front, Side, Top, or 3D views.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                    Parameter Validation &amp; Playback
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every experiment provides consistent Play, Pause, Reset, and Speed controls
                    alongside synchronized sliders and range-validated numeric inputs that prevent
                    invalid physical states.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                    Python &amp; VPython Deliverable
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    The full desktop VPython source project is bundled and ready for Windows and VS
                    Code. Open the Python Package tab or click Download ZIP in the header to run
                    the VPython application locally.
                  </p>
                </div>
              </section>
            )}

            {/* Three Experiment Selection Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">
                    Experiment 01 · Harmonic Oscillation
                  </p>
                  <h2 className="text-xl font-semibold text-slate-900">Pendulum Motion</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Explore periodic motion with a metallic bob, fixed stand, and live angle arc.
                    Compare RK4 motion against the theoretical period T = 2π√(L/g).
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500">Length · Initial Angle</span>
                  <button
                    type="button"
                    onClick={() => navigateTo('pendulum')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start Experiment
                  </button>
                </div>
              </article>

              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">
                    Experiment 02 · Parabolic Kinematics
                  </p>
                  <h2 className="text-xl font-semibold text-slate-900">Projectile Motion</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Aim the rotating launch barrel and trace ideal 3D projectile paths without air
                    resistance. Inspect live velocity vectors, max height, and range.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500">Velocity · Launch Angle</span>
                  <button
                    type="button"
                    onClick={() => navigateTo('projectile')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start Experiment
                  </button>
                </div>
              </article>

              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">
                    Experiment 03 · Inelastic Collisions
                  </p>
                  <h2 className="text-xl font-semibold text-slate-900">Bouncing Ball</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Observe gravitational free-fall, impact squash deformation, bounce counting,
                    and mechanical energy loss governed by the coefficient of restitution.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500">Height · Gravity · Restitution</span>
                  <button
                    type="button"
                    onClick={() => navigateTo('bouncing_ball')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start Experiment
                  </button>
                </div>
              </article>
            </section>
          </div>
        ) : (
          /* Two-Zone Simulation Sandbox */
          <div className="max-w-[1400px] mx-auto px-6 py-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Zone: Large 3D Visualization Stage */}
              <section className="lg:col-span-8 space-y-3">
                <div className="relative h-[460px] lg:h-[620px]">
                  <PhysicsLabViewport
                    mode={viewportMode}
                    isPlaying={isPlaying}
                    speedMultiplier={speedMultiplier}
                    resetSignal={resetSignal}
                    cameraPreset={cameraPreset}
                    cameraPresetSignal={cameraPresetSignal}
                    pendulumParams={pendulumParams}
                    projectileParams={projectileParams}
                    bouncingBallParams={ballParams}
                    onTelemetry={setTelemetry}
                    onAutoStop={handleAutoStop}
                  />

                  {/* Top-Left Title & Status Overlay (solid translucent, no backdrop-blur) */}
                  <div className="pointer-events-none absolute top-4 left-4 bg-slate-900/90 border border-slate-700 rounded-lg px-4 py-2.5 text-white">
                    <div className="text-sm font-semibold">
                      {activeView === 'pendulum'
                        ? 'Experiment 1: Pendulum Motion'
                        : activeView === 'projectile'
                        ? 'Experiment 2: Projectile Motion'
                        : 'Experiment 3: Bouncing Ball'}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{statusLabel}</div>
                  </div>

                  {/* Bottom Camera Controls Bar */}
                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
                    <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/90 border border-slate-700 rounded-lg p-1">
                      <span className="px-2 text-xs text-slate-300 inline-flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5" />
                        Camera
                      </span>
                      {(['default', 'front', 'side', 'top'] as CameraPreset[]).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleCameraPreset(preset)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            cameraPreset === preset
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {preset === 'default'
                            ? '3D View'
                            : preset.charAt(0).toUpperCase() + preset.slice(1)}
                        </button>
                      ))}
                    </div>

                    <div className="hidden sm:block bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-300">
                      Drag to rotate · Scroll to zoom · Right-drag to pan
                    </div>
                  </div>
                </div>
              </section>

              {/* Right Zone: Control, Calculations & Physics Concept Deck */}
              <aside className="lg:col-span-4 space-y-4">
                {/* Consistent Playback & Navigation Card */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() => navigateTo('menu')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Main Menu
                    </button>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      t = {telemetry.elapsedTime.toFixed(2)} s
                    </span>
                  </div>

                  {/* Play / Pause / Reset Row */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={handlePlay}
                      disabled={isPlaying}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        isPlaying
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-sky-700 hover:bg-sky-800 text-white cursor-pointer'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      {activeView === 'projectile' ? 'Launch' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePause}
                      disabled={!isPlaying}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        !isPlaying
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-slate-800 hover:bg-slate-900 text-white cursor-pointer'
                      }`}
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>

                  {/* Animation Speed Selector */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-600">
                      Animation Speed
                    </span>
                    <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
                      {SPEED_OPTIONS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setSpeedMultiplier(spd)}
                          className={`py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                            speedMultiplier === spd
                              ? 'bg-white text-slate-900 font-semibold shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Parameter Controls Card */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Experiment Parameters
                  </h2>

                  {activeView === 'pendulum' && (
                    <div className="space-y-4">
                      <ValidatedNumberControl
                        id="pendulum-length"
                        label="Pendulum Length (L)"
                        unit="m"
                        min={0.5}
                        max={5.0}
                        step={0.1}
                        value={pendulumParams.lengthM}
                        draft={lenDraft}
                        error={lenError}
                        onSliderChange={(val) => {
                          setLenError('');
                          setLenDraft(val.toFixed(1));
                          setPendulumParams((p) => ({ ...p, lengthM: val }));
                        }}
                        onDraftChange={(raw) => {
                          setLenDraft(raw);
                          const res = validateFloat(raw, 0.5, 5.0, 'Pendulum Length');
                          if (!res.ok || res.value === null) {
                            setLenError(res.error);
                          } else {
                            setLenError('');
                            setPendulumParams((p) => ({ ...p, lengthM: res.value! }));
                          }
                        }}
                      />
                      <ValidatedNumberControl
                        id="pendulum-angle"
                        label="Initial Angle (θ₀)"
                        unit="deg"
                        min={-75}
                        max={75}
                        step={1}
                        value={pendulumParams.initialAngleDeg}
                        draft={angDraft}
                        error={angError}
                        onSliderChange={(val) => {
                          setAngError('');
                          setAngDraft(String(val));
                          setPendulumParams((p) => ({ ...p, initialAngleDeg: val }));
                        }}
                        onDraftChange={(raw) => {
                          setAngDraft(raw);
                          const res = validateFloat(raw, -75, 75, 'Initial Angle');
                          if (!res.ok || res.value === null) {
                            setAngError(res.error);
                          } else {
                            setAngError('');
                            setPendulumParams((p) => ({
                              ...p,
                              initialAngleDeg: res.value!,
                            }));
                          }
                        }}
                      />
                    </div>
                  )}

                  {activeView === 'projectile' && (
                    <div className="space-y-4">
                      <ValidatedNumberControl
                        id="proj-velocity"
                        label="Initial Velocity (v₀)"
                        unit="m/s"
                        min={5}
                        max={45}
                        step={0.5}
                        value={projectileParams.initialVelocity}
                        draft={velDraft}
                        error={velError}
                        onSliderChange={(val) => {
                          setVelError('');
                          setVelDraft(val.toFixed(1));
                          setProjectileParams((p) => ({ ...p, initialVelocity: val }));
                        }}
                        onDraftChange={(raw) => {
                          setVelDraft(raw);
                          const res = validateFloat(raw, 5, 45, 'Initial Velocity');
                          if (!res.ok || res.value === null) {
                            setVelError(res.error);
                          } else {
                            setVelError('');
                            setProjectileParams((p) => ({
                              ...p,
                              initialVelocity: res.value!,
                            }));
                          }
                        }}
                      />
                      <ValidatedNumberControl
                        id="proj-angle"
                        label="Launch Angle (θ)"
                        unit="deg"
                        min={5}
                        max={85}
                        step={1}
                        value={projectileParams.launchAngleDeg}
                        draft={launchAngDraft}
                        error={launchAngError}
                        onSliderChange={(val) => {
                          setLaunchAngError('');
                          setLaunchAngDraft(String(val));
                          setProjectileParams((p) => ({ ...p, launchAngleDeg: val }));
                        }}
                        onDraftChange={(raw) => {
                          setLaunchAngDraft(raw);
                          const res = validateFloat(raw, 5, 85, 'Launch Angle');
                          if (!res.ok || res.value === null) {
                            setLaunchAngError(res.error);
                          } else {
                            setLaunchAngError('');
                            setProjectileParams((p) => ({
                              ...p,
                              launchAngleDeg: res.value!,
                            }));
                          }
                        }}
                      />
                    </div>
                  )}

                  {activeView === 'bouncing_ball' && (
                    <div className="space-y-4">
                      <ValidatedNumberControl
                        id="ball-height"
                        label="Initial Height (h₀)"
                        unit="m"
                        min={1}
                        max={20}
                        step={0.5}
                        value={ballParams.initialHeight}
                        draft={heightDraft}
                        error={heightError}
                        onSliderChange={(val) => {
                          setHeightError('');
                          setHeightDraft(val.toFixed(1));
                          setBallParams((p) => ({ ...p, initialHeight: val }));
                        }}
                        onDraftChange={(raw) => {
                          setHeightDraft(raw);
                          const res = validateFloat(raw, 1, 20, 'Initial Height');
                          if (!res.ok || res.value === null) {
                            setHeightError(res.error);
                          } else {
                            setHeightError('');
                            setBallParams((p) => ({ ...p, initialHeight: res.value! }));
                          }
                        }}
                      />
                      <ValidatedNumberControl
                        id="ball-gravity"
                        label="Gravity (g)"
                        unit="m/s²"
                        min={1.6}
                        max={25.0}
                        step={0.1}
                        value={ballParams.gravity}
                        draft={gravDraft}
                        error={gravError}
                        onSliderChange={(val) => {
                          setGravError('');
                          setGravDraft(val.toFixed(2));
                          setBallParams((p) => ({ ...p, gravity: val }));
                        }}
                        onDraftChange={(raw) => {
                          setGravDraft(raw);
                          const res = validateFloat(raw, 1.6, 25.0, 'Gravity');
                          if (!res.ok || res.value === null) {
                            setGravError(res.error);
                          } else {
                            setGravError('');
                            setBallParams((p) => ({ ...p, gravity: res.value! }));
                          }
                        }}
                      />
                      <ValidatedNumberControl
                        id="ball-restitution"
                        label="Restitution (e)"
                        unit="ratio"
                        min={0.1}
                        max={0.98}
                        step={0.02}
                        value={ballParams.restitution}
                        draft={restDraft}
                        error={restError}
                        onSliderChange={(val) => {
                          setRestError('');
                          setRestDraft(val.toFixed(2));
                          setBallParams((p) => ({ ...p, restitution: val }));
                        }}
                        onDraftChange={(raw) => {
                          setRestDraft(raw);
                          const res = validateFloat(
                            raw,
                            0.1,
                            0.98,
                            'Coefficient of Restitution'
                          );
                          if (!res.ok || res.value === null) {
                            setRestError(res.error);
                          } else {
                            setRestError('');
                            setBallParams((p) => ({ ...p, restitution: res.value! }));
                          }
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Live Data & Theoretical Calculations Card */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Measurements &amp; Calculations
                  </h2>

                  {activeView === 'pendulum' && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <dt className="text-slate-500">Current Angle (θ)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.thetaDeg >= 0 ? '+' : ''}
                          {telemetry.thetaDeg.toFixed(2)}°
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Elapsed Time</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.elapsedTime.toFixed(2)} s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Theoretical Period (T)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-sky-700 text-sm">
                          {pendulumPeriod.toFixed(3)} s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Angular Velocity (ω)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.omegaRadS.toFixed(2)} rad/s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Kinetic / Potential</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {pendulumEnergy.kineticEnergy.toFixed(2)} /{' '}
                          {pendulumEnergy.potentialEnergy.toFixed(2)} J
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Total Energy</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {pendulumEnergy.totalEnergy.toFixed(2)} J
                        </dd>
                      </div>
                    </dl>
                  )}

                  {activeView === 'projectile' && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <dt className="text-slate-500">Horizontal Pos (x)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.projX.toFixed(2)} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Vertical Pos (y)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.projY.toFixed(2)} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Velocity (vx, vy)</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          ({telemetry.projVx.toFixed(1)}, {telemetry.projVy.toFixed(1)}) m/s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Instant Speed |v|</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {projSpeed.toFixed(2)} m/s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Max Height (Hₘₐₓ)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-sky-700 text-sm">
                          {projMetrics.maxHeight.toFixed(2)} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Horizontal Range (R)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-sky-700 text-sm">
                          {projMetrics.horizontalRange.toFixed(2)} m
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-slate-500">Total Flight Time (T)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {projMetrics.totalFlightTime.toFixed(2)} s
                        </dd>
                      </div>
                    </dl>
                  )}

                  {activeView === 'bouncing_ball' && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <dt className="text-slate-500">Current Height (h)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.ballHeight.toFixed(2)} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Vertical Velocity (vy)</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                          {telemetry.ballVy >= 0 ? '+' : ''}
                          {telemetry.ballVy.toFixed(2)} m/s
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Bounce Count</dt>
                        <dd className="font-mono tabular-nums font-semibold text-sky-700 text-sm">
                          {telemetry.bounceCount}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Energy Loss / Bounce</dt>
                        <dd className="font-mono tabular-nums font-semibold text-amber-700 text-sm">
                          {ballTheoLossPct.toFixed(1)}% ({telemetry.lastEnergyLossJ.toFixed(1)} J)
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">PE / KE</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {ballPE.toFixed(1)} / {ballKE.toFixed(1)} J
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Next Peak Estimate</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-800">
                          {ballNextPeak.toFixed(2)} m
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>

                {/* Short Educational Physics Explanation */}
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-slate-700 leading-relaxed space-y-1.5">
                  <p className="font-semibold text-slate-900">
                    Physics Concept &amp; Assumptions
                  </p>
                  {activeView === 'pendulum' && (
                    <p>
                      Gravity supplies a restoring torque proportional to sin(θ). The theoretical
                      period <span className="font-mono">T = 2π√(L/g)</span> uses the small-angle
                      approximation (θ ≤ 15°), massless string, and zero air drag, while the 3D
                      motion integrates the exact nonlinear equation with RK4.
                    </p>
                  )}
                  {activeView === 'projectile' && (
                    <p>
                      Ideal projectile motion neglects air resistance: horizontal speed stays
                      constant (<span className="font-mono">vx = v₀cosθ</span>) while gravity
                      accelerates vertical motion downward at{' '}
                      <span className="font-mono">9.81 m/s²</span>. At the green peak marker,{' '}
                      <span className="font-mono">vy = 0</span>.
                    </p>
                  )}
                  {activeView === 'bouncing_ball' && (
                    <p>
                      On each impact, rebound speed scales by the coefficient of restitution{' '}
                      <span className="font-mono">e = |v_after / v_before|</span>. Kinetic energy
                      scales as speed squared, so each bounce loses{' '}
                      <span className="font-mono">(1 − e²) × 100%</span> of mechanical energy.
                    </p>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
