<script lang="ts">
  import CfopResult from './features/cube/CfopResult.svelte';
  import Battle from './features/battle/Battle.svelte';
  import { t, locale } from './ui/i18n.svelte';
  import { offline, connectOffline, applyUpdate } from './ui/offline.svelte';
  import {
    Bluetooth,
    Swords,
    Box,
    ChevronDown,
    CloudCheck,
    CloudOff,
    CloudAlert,
    Compass,
    LoaderCircle,
    ChevronLeft,
    ChevronRight,
    Copy,
    Maximize,
    Minimize,
    Crosshair,
    Expand,
    Power,
    RotateCcw,
    Shrink,
    Trash2,
    MessageSquare,
    Info,
    History,
    Moon,
    Plus,
    Settings2,
    Shuffle,
    Sun,
    Timer,
    TrendingUp,
    TriangleAlert,
    Volume2,
    VolumeX,
    X,
  } from '@lucide/svelte';
  import TimerSurface from './ui/TimerSurface.svelte';
  import CustomCursor from './ui/CustomCursor.svelte';
  import SolveHistory from './features/solves/SolveHistory.svelte';
  import Button from './ui/button/Button.svelte';
  import Brand from './ui/Brand.svelte';
  import Settings from './ui/Settings.svelte';
  import BackgroundMedia from './features/background/BackgroundMedia.svelte';
  import { BackgroundLibrary } from './features/background/library.svelte';
  import CatPet from './features/cat-pet/CatPet.svelte';
  import { CatPetPreferences } from './features/cat-pet/cat-pet.svelte';
  import type { CatActivity } from './features/cat-pet/settings';
  import { revealTheme, stopThemeTransition } from './ui/theme-transition';
  import { transitionTab } from './ui/tab-transition';
  import { spotlight } from './ui/spotlight';
  import { keepScreenAwake } from './adapters/wake-lock';
  import {
    recordSolve,
    draft,
    editPenalty,
    scoreCs,
    single,
  } from './features/solves/practice-solve';
  import { inspectionPenalty, warningAt } from './core/timer/inspection';
  import type { TimerSnapshot } from './core/timer/timer-engine';
  import { onMount, untrack } from 'svelte';
  import CubePreview from './features/cube/CubePreview.svelte';
  import CubeOrbit from './features/cube/CubeOrbit.svelte';
  import ReconstructionPlayer from './features/cube/ReconstructionPlayer.svelte';
  import SmartCubePanel from './features/cube/SmartCubePanel.svelte';
  import SmartScrambleTokens from './features/cube/SmartScrambleTokens.svelte';
  import { SmartCubeController } from './features/cube/smart-cube.svelte';
  import type { SmartScrambleSnapshot } from './core/cube/smart-cube';
  import type { Reconstruction } from './core/cube/reconstruction';
  import {
    CubeGestureDetector,
    GESTURE_PAIR_WINDOW_MS,
    POST_SOLVE_GESTURES,
    type ArmedGesture,
    type PostSolveGestureAction,
  } from './core/cube/cube-gestures';
  import {
    detectScrambleCue,
    scrambleProgress,
  } from './core/cube/scramble-feedback';
  import { createScrambleSound } from './adapters/audio/scramble-sound';
  import BluetoothTimerPanel from './features/timer/BluetoothTimerPanel.svelte';
  import { BluetoothTimerController } from './features/timer/bt-timer.svelte';
  import { ScrambleQueue, type ScrambleView } from './features/cube/scramble';

  import { Practice } from './features/practice.svelte';
  import Sessions from './features/Sessions.svelte';
  import {
    breakdown,
    label,
    score,
    type Detail,
    type Point,
  } from './core/statistics';
  import { display } from './features/stats/display';
  const MAX_CORRECTION_MOVES = 12;
  const isBattlePath = () => /^\/battle\/?$/.test(location.pathname);
  let tab = $state(isBattlePath() ? 'battle' : 'timer');
  function navigate(next: string, fromHistory = false) {
    const prev = tab;
    if ((next === 'battle') !== (tab === 'battle')) {
      if (!fromHistory) {
        window.history.replaceState({ tab }, '', location.href);
        window.history.pushState(
          { tab: next },
          '',
          next === 'battle' ? '/battle' : '/',
        );
      }
      if (next === 'battle') {
        manualFocus = false;
        void smartCube.disconnect();
        void btTimer.disconnect();
      }
    }
    transitionTab(prev, next, options.reduced || fromHistory, () => {
      tab = next;
      window.scrollTo(0, 0);
      if (next === 'timer') requestAnimationFrame(focusTimer);
    });
  }
  function restoreTab(event: PopStateEvent) {
    if (isBattlePath() === (tab === 'battle')) return;
    if (
      active ||
      smartCube.status === 'connecting' ||
      btTimer.status === 'connecting' ||
      document.querySelector('dialog[open]')
    ) {
      window.history.pushState({ tab }, '', tab === 'battle' ? '/battle' : '/');
      return;
    }
    navigate(
      isBattlePath()
        ? 'battle'
        : event.state?.tab === 'history'
          ? 'history'
          : event.state?.tab === 'stats'
            ? 'stats'
            : 'timer',
      true,
    );
  }
  let panelsHidden = $state({
    history: false,
    preview: false,
    statistics: false,
  });
  let history = $state<SolveHistory>();
  let timer = $state<TimerSurface>();
  let smartPanel = $state<SmartCubePanel>();
  let btTimerPanel = $state<BluetoothTimerPanel>();
  let smartMenuOpen = $state(false);
  let smartMenuWrap = $state<HTMLElement>();
  let previewSource = $state<'live' | 'scramble'>('live');
  let details = $state.raw<Detail>();
  let dialog: HTMLDialogElement;
  let copied = $state('');
  const store = new Practice();
  const options = $derived(store.options);
  const networkStatus = $derived(
    [
      t(offline.online ? 'Online' : 'Offline'),
      t(
        offline.failed
          ? 'Offline cache unavailable'
          : offline.ready
            ? 'Offline ready'
            : 'Preparing offline access',
      ),
    ].join(' · '),
  );
  let settings: Settings;
  const backgrounds = new BackgroundLibrary();
  let backgroundPreview = $state(false);
  let panelTransparencyPreview = $state<number | null | undefined>(undefined);
  const activePanelTransparency = $derived(
    panelTransparencyPreview !== undefined
      ? panelTransparencyPreview
      : options.panelTransparency,
  );
  $effect(() => backgrounds.connect());
  const catPet = new CatPetPreferences();
  $effect(() => catPet.connect());
  let battleActivity = $state<CatActivity>('idle');
  let battleHolding = $state(false);
  let manualFocus = $state(false);
  let dismissed = $state(false);
  let checkedAt = $state(Date.now());
  const reminder = $derived(
    options.reminderDays > 0 &&
      !dismissed &&
      checkedAt -
        Date.parse(offline.fullExport || store.current?.createdAt || '') >=
        options.reminderDays * 86400000,
  );
  let previewDialog = $state<HTMLDialogElement>();
  let previewOpen = $state(false);
  let previewMode = $state<'2D' | '3D'>('2D');
  let full = $state(false);
  let dark = $state(true);
  let supportsFull = $state(false);
  function toggleFocus() {
    manualFocus = !manualFocus;
    focusTimer();
  }
  function shortcuts(e: KeyboardEvent) {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.isComposing ||
      e.defaultPrevented ||
      document.querySelector('dialog[open]') ||
      (e.target instanceof Element &&
        e.target.closest(
          'input,textarea,select,[contenteditable],[role=combobox],[role=menu]',
        ))
    )
      return;
    if (active) return;
    const key = e.key.toLowerCase();
    if (key === 's' || key === '?') settings.open(key === '?');
    else if (key === 'm' && tab !== 'stats') history?.enter();
    else if (tab === 'timer' && key === 'f') toggleFocus();
    else if (tab === 'timer' && key === 'g' && smartCube.connected)
      smartCube.resetGyro();
    else if (key === 'escape' && smartMenuOpen) smartMenuOpen = false;
    else if (key === 'escape' && manualFocus) toggleFocus();
    else if (tab === 'timer' && key === 'n' && view.current) {
      void queue.next();
      focusTimer();
    } else return;
    e.preventDefault();
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      feedback = t('Fullscreen unavailable');
    }
    focusTimer();
  }
  $effect(() => {
    locale.language = options.language;
    document.documentElement.lang = options.language;
  });

  const entries = $derived(details ? breakdown(details.rows, details.n) : []);
  const title = $derived(
    details ? label(details.n) + ': ' + display(details.ms) : '',
  );
  function show(d: Detail) {
    details = d;
    copied = '';
    dialog.showModal();
  }
  function rowText(r: ReturnType<typeof breakdown>[number], i: number) {
    const value = display(score(r.p));
    return (
      i +
      1 +
      '. ' +
      (r.removed ? '(' + value + ')' : value) +
      ' · ' +
      r.p.penalty +
      ' · ' +
      new Date(r.p.solvedAt).toLocaleString(locale.language)
    );
  }
  async function inspectPoint(p: Point) {
    if (p.sessionId !== store.current?.id) {
      const row = await store.readSolve(p.id);
      if (row) {
        dialog.close();
        history?.open(row);
      }
      return;
    }
    const solve = solves.find((s) => s.id === p.id);
    if (solve) {
      dialog.close();
      history?.open(solve);
    }
  }

  let sessionId = '';
  let savedId = '';
  let view = $state.raw<ScrambleView>({
    current: null,
    status: 'loading',
    canBack: false,
  });
  let feedback = $state('');
  const sound = $derived(store.prefs?.inspectionSoundEnabled ?? false);
  const timerReady = $derived(
    !offline.applying &&
      !!view.current &&
      !!store.current &&
      !store.busy &&
      !store.error,
  );
  let armed = '';
  let pendingSmartPlus2Id = $state('');
  function applySmartPostSolvePlus2() {
    if (result && result.source === 'SMART_CUBE' && result.penalty === 'NONE') {
      pendingSmartPlus2Id = '';
      void store.save({ ...result, ...editPenalty(result, 'PLUS2') }, 'edit');
    } else if (
      snapshot.state === 'STOPPED' &&
      snapshot.result?.source === 'SMART_CUBE' &&
      snapshot.result.penalty === 'NONE'
    ) {
      pendingSmartPlus2Id = snapshot.result.id;
    }
  }
  $effect(() => {
    if (
      pendingSmartPlus2Id &&
      result &&
      result.id === pendingSmartPlus2Id &&
      !store.busy
    ) {
      const target = result;
      pendingSmartPlus2Id = '';
      if (target.source === 'SMART_CUBE' && target.penalty === 'NONE') {
        void store.save({ ...target, ...editPenalty(target, 'PLUS2') }, 'edit');
      }
    }
  });
  const smartCube: SmartCubeController = new SmartCubeController({
    getTimerSnapshot: () => snapshot,
    isTimerReady: () => timerReady,
    isInspectionEnabled: (): boolean =>
      store.prefs?.smartInspectionEnabled ?? false,
    onSmartInspect: (atMs) => timer?.smartInspect(atMs),
    onSmartStart: (atMs) => timer?.smartStart(atMs),
    onSmartStop: (atMs) => timer?.smartStop(atMs),
    onSmartPostSolvePlus2: applySmartPostSolvePlus2,
    onPostSolveMove: (move, atMs) => handlePostSolveCubeMove(move, atMs),
    onSmartInterrupt: (atMs) => timer?.interrupt(atMs),
    getReconstructionMode: () =>
      !store.options.reconstruction
        ? 'off'
        : store.options.reconstructionGyro
          ? 'gyro'
          : 'moves',
  });
  const rec = $derived(smartCube.lastReconstruction);
  let postSolveRecord = $state.raw<Reconstruction | null>(null);
  let postSolveOpen = $state(false);
  let postSolveDialog = $state<HTMLDialogElement>();
  let postSolvePlayer = $state<ReturnType<typeof ReconstructionPlayer>>();
  const gestureDetector = new CubeGestureDetector();
  let armedGesture = $state.raw<ArmedGesture | null>(null);
  let triggeredGesture = $state<PostSolveGestureAction | null>(null);
  let confirmDeleteReplay = $state(false);
  let armedTimer: ReturnType<typeof setTimeout> | undefined;
  let triggeredTimer: ReturnType<typeof setTimeout> | undefined;
  const btTimer = new BluetoothTimerController({
    getTimerSnapshot: () => snapshot,
    isTimerReady: () => timerReady,
    onHandsOn: (atMs) => timer?.btHandsOn(atMs),
    onReady: (atMs) => timer?.btReady(atMs),
    onHandsOff: (atMs) => timer?.btHandsOff(atMs),
    onStart: (atMs) => timer?.btStart(atMs),
    onStop: (durationMs, atMs) => timer?.btStop(durationMs, atMs),
    onReset: (atMs) => timer?.btReset(atMs),
    onDisconnect: (atMs) => timer?.btDisconnect(atMs),
  });
  const showLiveCube = $derived(
    smartCube.connected &&
      smartCube.liveFacelets !== null &&
      previewSource === 'live',
  );
  const inspection: boolean = $derived(
    smartCube.connected
      ? (store.prefs?.smartInspectionEnabled ?? false)
      : (store.prefs?.inspectionEnabled ?? false),
  );
  const queue = new ScrambleQueue((next) => {
    view = next;
    feedback = '';
    smartCube.setScramble(next.current);
  });
  const scrambleAudio = createScrambleSound();
  let smartWrongSeq = $state(0);
  let smartReadySeq = $state(0);
  let scrambleW = $state(0);
  let scrambleH = $state(0);
  const scrambleTracePath = $derived.by(() => {
    const w = scrambleW;
    const h = scrambleH;
    if (w < 20 || h < 20) return '';
    const p = 1.25;
    const x1 = w - p;
    const y1 = h - p;
    const r = Math.min(16, (w - 2 * p) / 2, (h - 2 * p) / 2);
    return `M${w / 2} ${p} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${p + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${p + r} A${r} ${r} 0 0 1 ${p} ${y1 - r} V${p + r} A${r} ${r} 0 0 1 ${p + r} ${p} Z`;
  });
  let prevSmartScramble: SmartScrambleSnapshot | null = null;
  onMount(() => {
    store.watchChanges();
    const closeDialog = () => {
      dialogEpoch++;
    };
    const closeSmartMenu = (e: PointerEvent) => {
      if (
        smartMenuOpen &&
        smartMenuWrap &&
        e.target instanceof Node &&
        !smartMenuWrap.contains(e.target)
      ) {
        smartMenuOpen = false;
      }
    };
    document.addEventListener('close', closeDialog, true);
    document.addEventListener('pointerdown', closeSmartMenu);
    const disconnect = connectOffline();
    const refresh = () => {
      checkedAt = Date.now();
    };
    window.addEventListener('focus', refresh);
    const media = matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      dark = media.matches;
      full = !!document.fullscreenElement;
      supportsFull = !!document.fullscreenEnabled;
    };
    sync();
    media.addEventListener('change', sync);
    document.addEventListener('fullscreenchange', sync);
    void store.run(() => store.load());
    void queue.next();
    return () => {
      media.removeEventListener('change', sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('close', closeDialog, true);
      document.removeEventListener('pointerdown', closeSmartMenu);
      store.destroy();
      smartCube.destroy();
      scrambleAudio.destroy();
      void btTimer.disconnect();
      disconnect();
      window.removeEventListener('focus', refresh);
      queue.destroy();
      if (armedTimer !== undefined) clearTimeout(armedTimer);
      if (triggeredTimer !== undefined) clearTimeout(triggeredTimer);
    };
  });
  function focusTimer() {
    document
      .querySelector<HTMLButtonElement>('.timer-surface')
      ?.focus({ preventScroll: true });
  }
  async function copy() {
    const selected = view;
    if (!selected.current) return;
    try {
      await navigator.clipboard.writeText(selected.current);
      if (view === selected) feedback = t('Copied');
    } catch {
      if (view === selected)
        feedback = t('Copy failed. Select the text instead.');
    }
  }
  const theme = $derived(
    options.theme === 'system' ? (dark ? 'dark' : 'light') : options.theme,
  );
  let snapshot = $state<TimerSnapshot>({
    state: 'IDLE',
    durationMs: 0,
    interrupted: false,
    clockInvalid: false,
    needsReview: false,
    result: null,
  });
  const smartScrambleActive = $derived(
    smartCube.connected &&
      smartCube.liveFacelets !== null &&
      snapshot.state !== 'RUNNING' &&
      smartCube.scrambleState.moves.length > 0,
  );
  const smartProgress = $derived(
    scrambleProgress(smartScrambleActive ? smartCube.scrambleState : null),
  );
  const smartCorrectionCount = $derived(
    smartCube.connected && snapshot.state !== 'RUNNING'
      ? smartCube.scrambleState.correctionMoves.length
      : 0,
  );
  const smartOverLimit = $derived(smartCorrectionCount > MAX_CORRECTION_MOVES);
  const smartWrong = $derived(smartCorrectionCount > 0 && !smartOverLimit);
  const smartScrambleReady = $derived(
    smartScrambleActive && smartCube.scrambleState.phase === 'READY',
  );
  const smartInspecting = $derived(
    smartCube.connected &&
      snapshot.state === 'INSPECTING' &&
      snapshot.inspectingMs != null,
  );
  const smartInspectRatio = $derived(
    !smartInspecting || snapshot.inspectingMs == null
      ? 0
      : Math.max(0, Math.min(1, 1 - snapshot.inspectingMs / 15000)),
  );
  const smartInspectPenalty = $derived(
    !smartInspecting || snapshot.inspectingMs == null
      ? 'NONE'
      : inspectionPenalty(snapshot.inspectingMs),
  );
  const smartInspectWarning = $derived(
    !smartInspecting || snapshot.inspectingMs == null || !options.visual
      ? 0
      : warningAt(snapshot.inspectingMs),
  );
  const smartInspectDisplay = $derived.by(() => {
    if (!smartInspecting || snapshot.inspectingMs == null) return '';
    if (smartInspectPenalty === 'DNF') return 'DNF';
    if (smartInspectPenalty === 'PLUS2') return '+2';
    return options.countdown
      ? String(Math.ceil((15000 - snapshot.inspectingMs) / 1000))
      : '—';
  });
  const traceActive = $derived(smartScrambleActive || smartInspecting);
  const traceRatio = $derived(
    smartInspecting ? smartInspectRatio : smartProgress.ratio,
  );
  const smartScramblePhase = $derived(
    smartInspecting
      ? smartInspectPenalty === 'DNF' ||
        smartInspectPenalty === 'PLUS2' ||
        smartInspectWarning === 12
        ? 'inspect-danger'
        : smartInspectWarning === 8
          ? 'inspect-warn'
          : 'inspect'
      : !smartScrambleActive
        ? undefined
        : smartOverLimit || smartWrong
          ? 'wrong'
          : smartCube.scrambleState.phase === 'SCRAMBLING' &&
              smartCube.scrambleState.halfTurnPending
            ? 'half'
            : smartCube.scrambleState.phase.toLowerCase(),
  );
  $effect(() => {
    if (!smartCube.connected || snapshot.state === 'RUNNING' || postSolveOpen) {
      prevSmartScramble = null;
      return;
    }
    const next = smartCube.scrambleState;
    const cue = detectScrambleCue(prevSmartScramble, next);
    prevSmartScramble = next;
    if (!cue) return;
    if (cue === 'wrong') smartWrongSeq += 1;
    if (cue === 'ready') smartReadySeq += 1;
    untrack(() => {
      if (options.scrambleSound) {
        scrambleAudio.play(cue, {
          progressRatio: scrambleProgress(next).ratio,
          volume: options.volume,
        });
      }
    });
  });
  const solving = $derived(snapshot.state === 'RUNNING');
  const catActivity = $derived<CatActivity>(
    tab === 'battle'
      ? battleActivity
      : solving
        ? 'solving'
        : snapshot.state === 'INSPECTING' || snapshot.inspectingMs != null
          ? 'inspecting'
          : 'idle',
  );
  const playBackground = $derived(
    !options.reduced && !(solving && backgrounds.appearance.pause),
  );
  const dimBackground = $derived(solving && backgrounds.appearance.dim);
  const auto = $derived(options.autoFocus && snapshot.state === 'RUNNING');
  const ambientTone = $derived.by(() => {
    const el = snapshot.inspectingMs;
    if (snapshot.state === 'READY') return 'ready';
    if (snapshot.state === 'HOLDING') return 'holding';
    if (el != null) {
      const pen = inspectionPenalty(el);
      if (pen === 'DNF') return 'danger';
      if (pen === 'PLUS2') return 'plus2';
      const w = options.visual ? warningAt(el) : 0;
      if (w === 12) return 'danger';
      if (w === 8) return 'warn';
      return 'inspect';
    }
    if (snapshot.state === 'STOPPED') {
      const pen = result?.penalty ?? snapshot.result?.penalty ?? 'NONE';
      if (pen === 'DNF') return 'danger';
      if (pen === 'PLUS2') return 'plus2';
      if (options.pb && store.pbWins.length) return 'pb';
    }
    if (snapshot.state === 'RUNNING') return 'running';
    if (smartCube.connected && smartCube.scrambleState.phase === 'READY')
      return 'ready';
    return 'idle';
  });
  $effect(() => {
    if (snapshot.state !== 'IDLE' && snapshot.state !== 'STOPPED')
      stopThemeTransition();
  });
  $effect(() => {
    if (active) smartMenuOpen = false;
  });
  $effect(() => {
    if (!options.keepAwake) return;
    return keepScreenAwake();
  });
  const ambientIdle = $derived(
    ambientTone === 'idle' || ambientTone === 'pb' || ambientTone === 'plus2',
  );
  const AMBIENT_MOTES = [
    {
      x: '8%',
      y: '18%',
      s: 4,
      dx: '26px',
      dy: '-38px',
      dur: '17s',
      delay: '-2s',
      alt: false,
    },
    {
      x: '16%',
      y: '72%',
      s: 6,
      dx: '-22px',
      dy: '-44px',
      dur: '22s',
      delay: '-9s',
      alt: true,
    },
    {
      x: '24%',
      y: '34%',
      s: 3,
      dx: '18px',
      dy: '-30px',
      dur: '15s',
      delay: '-5s',
      alt: false,
    },
    {
      x: '31%',
      y: '86%',
      s: 5,
      dx: '24px',
      dy: '-36px',
      dur: '19s',
      delay: '-13s',
      alt: true,
    },
    {
      x: '42%',
      y: '14%',
      s: 3.5,
      dx: '-20px',
      dy: '28px',
      dur: '21s',
      delay: '-7s',
      alt: true,
    },
    {
      x: '49%',
      y: '62%',
      s: 4.5,
      dx: '22px',
      dy: '-40px',
      dur: '18s',
      delay: '-11s',
      alt: false,
    },
    {
      x: '58%',
      y: '24%',
      s: 3,
      dx: '-26px',
      dy: '-32px',
      dur: '16s',
      delay: '-4s',
      alt: false,
    },
    {
      x: '66%',
      y: '78%',
      s: 6.5,
      dx: '18px',
      dy: '-48px',
      dur: '24s',
      delay: '-15s',
      alt: true,
    },
    {
      x: '73%',
      y: '42%',
      s: 3.5,
      dx: '-16px',
      dy: '-28px',
      dur: '14s',
      delay: '-1s',
      alt: false,
    },
    {
      x: '81%',
      y: '19%',
      s: 5,
      dx: '-28px',
      dy: '24px',
      dur: '20s',
      delay: '-8s',
      alt: true,
    },
    {
      x: '88%',
      y: '64%',
      s: 4,
      dx: '-20px',
      dy: '-42px',
      dur: '19s',
      delay: '-12s',
      alt: false,
    },
    {
      x: '93%',
      y: '32%',
      s: 5.5,
      dx: '-24px',
      dy: '-34px',
      dur: '23s',
      delay: '-6s',
      alt: true,
    },
  ] as const;
  const solves = $derived(store.solves);
  const latest = $derived(solves.at(-1));
  let stoppedId: string | null = null;
  let stoppedAt = '';
  const active = $derived(
    offline.applying ||
      store.busy ||
      !!store.error ||
      !store.current ||
      snapshot.state === 'INSPECTING' ||
      snapshot.state === 'RUNNING' ||
      snapshot.state === 'HOLDING' ||
      snapshot.state === 'READY' ||
      snapshot.needsReview,
  );
  let dialogEpoch = $state(0);
  $effect(() => {
    void dialogEpoch;
    if (
      store.remoteChange &&
      !active &&
      !document.querySelector('dialog[open]')
    ) {
      store.remoteChange = false;
      void store.run(() => store.load());
    }
  });
  const bestCs = $derived.by(() => {
    const pb = store.stats.metric(1).best;
    return pb ? pb.ms / 10 : null;
  });
  const result = $derived.by(() => {
    if (!snapshot.result) return;
    const index = store.stats.index.get(snapshot.result.id);
    return index === undefined ? undefined : solves[index];
  });
  const postSolveReady = $derived(
    postSolveOpen &&
      postSolveRecord !== null &&
      result !== undefined &&
      result.id === postSolveRecord.solveId &&
      snapshot.state === 'STOPPED' &&
      !snapshot.needsReview &&
      tab === 'timer',
  );
  $effect(() => {
    const dlg = postSolveDialog;
    if (!dlg) return;
    if (postSolveReady) {
      if (!dlg.open) {
        dlg.showModal();
        dlg.focus({ preventScroll: true });
        dialogEpoch++;
      }
    } else if (dlg.open) {
      dlg.close();
    }
  });
  function closePostSolveReplay() {
    postSolveOpen = false;
    confirmDeleteReplay = false;
    gestureDetector.reset();
    armedGesture = null;
    if (armedTimer !== undefined) clearTimeout(armedTimer);
    if (postSolveDialog?.open) postSolveDialog.close();
    focusTimer();
  }
  function executeDeletePostSolve() {
    confirmDeleteReplay = false;
    if (result && !active) {
      const target = result;
      closePostSolveReplay();
      void store.save(target, 'delete').then(focusTimer);
    }
  }
  function triggerPostSolveAction(action: PostSolveGestureAction) {
    triggeredGesture = action;
    if (triggeredTimer !== undefined) clearTimeout(triggeredTimer);
    triggeredTimer = setTimeout(() => {
      triggeredGesture = null;
    }, 650);
    if (confirmDeleteReplay) {
      if (action === 'PLAY_PAUSE') {
        executeDeletePostSolve();
      } else {
        confirmDeleteReplay = false;
      }
      return;
    }
    switch (action) {
      case 'NEXT':
        closePostSolveReplay();
        break;
      case 'PLAY_PAUSE':
        postSolvePlayer?.togglePlay();
        break;
      case 'PLUS2':
        changePenalty('PLUS2');
        break;
      case 'DNF':
        changePenalty('DNF');
        break;
      case 'DELETE':
        if (result && !active) {
          confirmDeleteReplay = true;
        }
        break;
    }
  }
  function handlePostSolveCubeMove(move: string, atMs: number): boolean {
    if (!postSolveReady) return false;
    const ev = gestureDetector.feed(move, atMs);
    if (ev.kind === 'armed') {
      armedGesture = ev.armed;
      if (armedTimer !== undefined) clearTimeout(armedTimer);
      armedTimer = setTimeout(() => {
        armedGesture = null;
      }, GESTURE_PAIR_WINDOW_MS);
    } else if (ev.kind === 'triggered') {
      armedGesture = null;
      if (armedTimer !== undefined) clearTimeout(armedTimer);
      triggerPostSolveAction(ev.action);
    } else {
      armedGesture = null;
    }
    return true;
  }
  function gestureActionLabel(action: PostSolveGestureAction): string {
    switch (action) {
      case 'NEXT':
        return t('Next');
      case 'PLAY_PAUSE':
        return t('Play / Pause');
      case 'PLUS2':
        return '+2';
      case 'DNF':
        return 'DNF';
      case 'DELETE':
        return t('Delete');
    }
  }
  function changePenalty(p: 'DNF' | 'PLUS2') {
    if (!result || active) return;
    const value = result.penalty === p ? 'NONE' : p;
    if (result.penaltyReason === 'INSPECTION') {
      history?.open(result, false, value);
      return;
    }
    void store
      .save({ ...result, ...editPenalty(result, value) }, 'edit')
      .then(focusTimer);
  }
  function keepResult(): void {
    const result = snapshot.result;
    if (!result || savedId === result.id) return;
    savedId = result.id;
    // Claimed synchronously so it is written in the solve's own transaction.
    const reconstruction =
      result.source === 'SMART_CUBE'
        ? smartCube.takeReconstruction(result.id, stoppedAt)
        : undefined;
    if (reconstruction) {
      postSolveRecord = reconstruction;
      postSolveOpen = true;
      confirmDeleteReplay = false;
      gestureDetector.reset();
      armedGesture = null;
      triggeredGesture = null;
    } else if (result.source === 'SMART_CUBE') {
      postSolveRecord = null;
      postSolveOpen = false;
      confirmDeleteReplay = false;
    }
    void store.save(
      draft(recordSolve(result, armed, stoppedAt), sessionId),
      'create',
      () => {
        void queue.advanceAfterSolve();
      },
      reconstruction,
    );
  }
  function receiveSnapshot(next: TimerSnapshot): void {
    if (
      (snapshot.state === 'IDLE' || snapshot.state === 'STOPPED') &&
      (next.state === 'INSPECTING' ||
        next.state === 'HOLDING' ||
        next.state === 'READY' ||
        next.state === 'RUNNING') &&
      view.current
    ) {
      armed = view.current;
      sessionId = store.current?.id ?? '';
    }
    if (
      next.state === 'STOPPED' &&
      next.result &&
      next.result.id !== stoppedId
    ) {
      stoppedId = next.result.id;
      stoppedAt = new Date().toISOString();
    }
    snapshot = next;
    if (next.state === 'STOPPED' && !next.needsReview) keepResult();
  }
</script>

<svelte:head>
  <meta name="theme-color" content={theme === 'dark' ? '#090b10' : '#f8fafc'} />
</svelte:head>

<svelte:window onkeydown={shortcuts} onpopstate={restoreTab} />
<div
  class={[
    'app-shell',
    {
      compact: options.compact,
      reduce: options.reduced,
      focused: manualFocus,
      auto,
      inspecting: snapshot.inspectingMs != null,
      'smart-inspecting': smartInspecting,
      'smart-connected': smartCube.connected,
      'ambient-calm': !ambientIdle,
      'no-history': !options.left,
      'no-stats': !options.right,
      'no-scramble': manualFocus && !options.focusScramble,
    },
  ]}
  data-theme={theme}
  data-custom-background={backgrounds.active ? '' : undefined}
  data-accent={options.accent}
  data-font={options.font}
  data-ambient={ambientTone}
  style:--scale={options.scale / 100}
  style:--moves={options.scrambleSize + 'px'}
  style:--timer-color={options.timerColor ?? undefined}
  style:--scramble-color={options.scrambleColor ?? undefined}
  data-panel-transparency={activePanelTransparency !== null ? '' : undefined}
  style:--panel-opacity={activePanelTransparency !== null
    ? `${100 - activePanelTransparency}%`
    : undefined}
  style:--panel-head-opacity={activePanelTransparency !== null
    ? `${Math.min(100, Math.round((100 - activePanelTransparency) * 1.15))}%`
    : undefined}
  style:--panel-alpha={activePanelTransparency !== null
    ? String((100 - activePanelTransparency) / 100)
    : undefined}
  style:--panel-blur-scale={activePanelTransparency !== null
    ? String(Math.min(1, (100 - activePanelTransparency) / 52))
    : undefined}
>
  <CustomCursor
    solving={snapshot.state === 'RUNNING'}
    reduced={options.reduced}
    override={catPet.cursorOverride}
  />
  <CatPet
    prefs={catPet}
    activity={catActivity}
    reduced={options.reduced}
    preparing={tab === 'battle'
      ? battleHolding
      : snapshot.state === 'HOLDING' || snapshot.state === 'READY'}
  />
  <div class="ambient-bg" aria-hidden="true">
    {#if backgrounds.active}
      <BackgroundMedia
        entry={backgrounds.active}
        appearance={backgrounds.appearance}
        playing={playBackground}
        videoEnabled={!backgroundPreview}
        dimmed={dimBackground}
      />
    {:else}
      <div class="ambient-aurora"></div>
      <div class="ambient-grid"></div>

      <div class="ambient-motes">
        {#each AMBIENT_MOTES as m, i (i)}
          <span
            class={['ambient-mote', { 'is-alt': m.alt }]}
            style:left={m.x}
            style:top={m.y}
            style:width={m.s + 'px'}
            style:height={m.s + 'px'}
            style:--dx={m.dx}
            style:--dy={m.dy}
            style:--dur={m.dur}
            style:--delay={m.delay}
          ></span>
        {/each}
      </div>
      <div class="ambient-vignette"></div>
      <div class="ambient-grain"></div>
    {/if}
  </div>
  <Settings
    bind:this={settings}
    {backgrounds}
    {catPet}
    bind:backgroundPreview
    bind:panelTransparencyPreview
    {playBackground}
    {dimBackground}
    {store}
    focus={focusTimer}
    {navigate}
  />
  <SmartCubePanel
    bind:this={smartPanel}
    cube={smartCube}
    {active}
    focus={focusTimer}
  />
  <BluetoothTimerPanel
    bind:this={btTimerPanel}
    {btTimer}
    {active}
    onBeforeConnect={async () => {
      if (smartCube.connected) await smartCube.disconnect();
    }}
    focus={focusTimer}
  />
  {#if offline.applying}
    <div class="updating" role="status">{t('Updating…')}</div>
  {:else if !active && !store.undo && offline.waiting && !offline.later}
    <div class="notice update" role="status">
      {offline.blocked
        ? t('Close other Cubision tabs and retry.')
        : offline.updateError
          ? t('Update failed')
          : t('Update available')}
      <button
        onclick={() => {
          if (!active) void applyUpdate();
        }}
      >
        {t('Update now')}
      </button>
      <button onclick={() => (offline.later = true)}>{t('Later')}</button>
    </div>
  {:else if !active && !store.undo && reminder}
    <div class="notice" role="status">
      {t('Time to create a full backup')}
      <button
        onclick={() => {
          dismissed = true;
          settings.open(false, true, true);
        }}
      >
        {t('Export')}
      </button>
      <button onclick={() => (dismissed = true)}>{t('Later')}</button>
    </div>
  {/if}
  <a href="#main" class="skip-link">
    {tab === 'battle' ? t('Battle') : t('Skip to timer')}
  </a>
  <header class="app-header">
    <Brand />
    <nav class="main-nav" aria-label={t('Main navigation')}>
      {#each ['timer', 'history', 'stats', 'battle'] as key (key)}
        <button
          type="button"
          class={['nav-item', { selected: tab === key }]}
          aria-current={tab === key ? 'page' : undefined}
          disabled={active ||
            (key === 'battle' &&
              (smartCube.status === 'connecting' ||
                btTimer.status === 'connecting'))}
          onclick={() => navigate(key)}
        >
          {#if key === 'timer'}<Timer
              size={17}
            />Timer{:else if key === 'history'}<History size={17} />{t(
              'History',
            )}{:else if key === 'battle'}<Swords size={17} />{t(
              'Battle',
            )}{:else}<TrendingUp size={17} />{t('Statistics')}{/if}
        </button>
      {/each}
    </nav>
    <div class="header-actions">
      {#if offline.enabled}
        <button
          class="offline-state"
          disabled={active}
          data-ready={offline.ready}
          data-online={offline.online}
          title={networkStatus}
          aria-label={networkStatus}
          onclick={() => settings.open(false, true)}
        >
          {#if !offline.online}<CloudOff
              size={17}
            />{:else if offline.failed}<CloudAlert
              size={17}
            />{:else if offline.ready}<CloudCheck
              size={17}
            />{:else}<LoaderCircle size={17} />{/if}
        </button>
      {/if}
      <Button
        variant="ghost"
        size="icon"
        disabled={active}
        title={theme === 'dark'
          ? t('Switch to light theme')
          : t('Switch to dark theme')}
        aria-label={theme === 'dark'
          ? t('Switch to light theme')
          : t('Switch to dark theme')}
        onclick={(event) => {
          const next = theme === 'dark' ? 'light' : 'dark';
          void revealTheme(event.currentTarget, options.reduced, () =>
            store.preferences({ theme: next }),
          );
        }}
      >
        {#if theme === 'dark'}<Sun />{:else}<Moon />{/if}
      </Button>{#if tab === 'timer'}
        <Button
          variant="ghost"
          size="icon"
          class="focus-control"
          disabled={active}
          aria-label={manualFocus ? t('Exit Focus Mode') : 'Focus Mode'}
          title="Focus Mode (F)"
          onclick={toggleFocus}
        >
          {#if manualFocus}<Shrink />{:else}<Crosshair />{/if}
        </Button>
      {/if}
      {#if supportsFull}<Button
          variant="ghost"
          size="icon"
          class="fullscreen-control"
          disabled={active}
          title={full ? t('Exit fullscreen') : t('Fullscreen')}
          aria-label={full ? t('Exit fullscreen') : t('Fullscreen')}
          onclick={fullscreen}
        >
          {#if full}<Minimize />{:else}<Maximize />{/if}
        </Button>{/if}
      <Button
        variant="ghost"
        size="icon"
        disabled={active}
        aria-label={t('Settings')}
        title={t('Settings') + ' (S)'}
        onclick={() => settings.open()}
      >
        <Settings2 />
      </Button>
    </div>
  </header>

  {#if tab !== 'battle'}
    <div class="practice-toolbar">
      <div class="toolbar-selectors">
        <div class="select-wrap puzzle-badge">
          <Box size={17} /> 3×3×3
        </div>
        <span class="toolbar-divider"></span>
        <Sessions {store} {active} focus={focusTimer} />
        {#if tab === 'timer'}
          <button
            type="button"
            class="manual manage mobile-manual"
            disabled={active}
            onclick={() => history?.enter()}
            aria-label={t('Manual entry')}
            title={t('Manual entry') + ' (M)'}
          >
            <Plus size={17} />
          </button>
        {/if}
        <span class="toolbar-divider"></span>
        <div class="smart-menu-anchor" bind:this={smartMenuWrap}>
          <button
            type="button"
            class={[
              'manage',
              'smart-cube-trigger',
              {
                'is-connected': smartCube.connected || btTimer.connected,
                'is-open': smartMenuOpen,
              },
            ]}
            data-testid="smart-cube-trigger"
            disabled={active && !smartCube.connected}
            aria-haspopup="menu"
            aria-expanded={smartMenuOpen}
            onclick={() => {
              smartMenuOpen = !smartMenuOpen;
            }}
            aria-label={t('Bluetooth devices')}
            title={t('Bluetooth devices')}
          >
            {#if smartCube.connected}
              <span class="smart-live-dot" aria-hidden="true"></span>
              <span class="smart-trigger-label">
                {smartCube.batteryLevel !== null
                  ? `${smartCube.batteryLevel}%`
                  : smartCube.deviceName || 'GAN'}
              </span>
              <ChevronDown size={14} class="smart-chevron" />
            {:else if btTimer.connected}
              <span class="smart-live-dot" aria-hidden="true"></span>
              <span class="smart-trigger-label">
                {btTimer.deviceName || 'BT Timer'}
              </span>
              <ChevronDown size={14} class="smart-chevron" />
            {:else}
              <Bluetooth size={16} />
              <span class="smart-trigger-label">Bluetooth</span>
              <ChevronDown size={14} class="smart-chevron" />
            {/if}
          </button>

          {#if smartMenuOpen}
            <div
              class="smart-dropdown panel"
              role="menu"
              aria-label={t('Bluetooth devices')}
            >
              {#if smartCube.connected}
                <div class="smart-menu-status">
                  <span class="smart-live-dot" aria-hidden="true"></span>
                  <span class="smart-menu-device">
                    {smartCube.deviceName || t('Smart cube')}
                  </span>
                  <span class="smart-menu-pill">
                    {smartCube.batteryLevel !== null
                      ? `${smartCube.batteryLevel}%`
                      : t('Connected')}
                  </span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    void smartCube.resetSolved();
                  }}
                >
                  <RotateCcw size={15} />
                  <span>{t('Reset cube')}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onclick={() => {
                    smartMenuOpen = false;
                    smartCube.resetGyro();
                  }}
                >
                  <Compass size={15} />
                  <span>{t('Reset gyro')}</span>
                  <kbd class="smart-menu-kbd" aria-hidden="true">G</kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    smartPanel?.open();
                  }}
                >
                  <Box size={15} />
                  <span>{t('Cube details')}</span>
                </button>
                <div class="smart-menu-sep" role="separator"></div>
                <button
                  type="button"
                  role="menuitem"
                  class="is-danger"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    void smartCube.disconnect();
                  }}
                >
                  <Power size={15} />
                  <span>{t('Disconnect')}</span>
                </button>
              {:else if btTimer.connected}
                <div class="smart-menu-status">
                  <span class="smart-live-dot" aria-hidden="true"></span>
                  <span class="smart-menu-device">
                    {btTimer.deviceName || t('Bluetooth Timer')}
                  </span>
                  <span class="smart-menu-pill">{t('Connected')}</span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    btTimerPanel?.open();
                  }}
                >
                  <Timer size={15} />
                  <span>{t('Timer details')}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    void btTimer.disconnect();
                    smartPanel?.open();
                  }}
                >
                  <Box size={15} />
                  <span>{t('Switch to Smart Cube')}</span>
                </button>
                <div class="smart-menu-sep" role="separator"></div>
                <button
                  type="button"
                  role="menuitem"
                  class="is-danger"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    void btTimer.disconnect();
                  }}
                >
                  <Power size={15} />
                  <span>{t('Disconnect')}</span>
                </button>
              {:else}
                <div class="smart-menu-header">
                  <span>{t('Connect device')}</span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  class="bt-device-option"
                  data-testid="bt-menu-smart-cube"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    smartPanel?.open();
                  }}
                >
                  <span class="bt-device-icon is-cube" aria-hidden="true">
                    <Box size={16} />
                  </span>
                  <span class="bt-device-text">
                    <span>{t('Smart cube')}</span>
                    <span class="bt-device-sub">GAN Gen2 / Gen3 / Gen4</span>
                  </span>
                  <ChevronRight
                    size={15}
                    class="bt-device-arrow"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  class="bt-device-option"
                  data-testid="bt-menu-timer"
                  disabled={active}
                  onclick={() => {
                    smartMenuOpen = false;
                    btTimerPanel?.open();
                  }}
                >
                  <span class="bt-device-icon is-timer" aria-hidden="true">
                    <Timer size={16} />
                  </span>
                  <span class="bt-device-text">
                    <span>{t('Bluetooth Timer')}</span>
                    <span class="bt-device-sub">QiYi / GAN Timer</span>
                  </span>
                  <ChevronRight
                    size={15}
                    class="bt-device-arrow"
                    aria-hidden="true"
                  />
                </button>
                {#if !smartCube.supported}
                  <p class="smart-menu-unsupported">
                    {t('Web Bluetooth unavailable on this browser')}
                  </p>
                {/if}
              {/if}
            </div>
          {/if}
        </div>
      </div>
      <div class="inspection-options">
        <label class="inspect-toggle">
          <input
            type="checkbox"
            aria-label="Inspection 15s"
            disabled={active}
            checked={inspection}
            onchange={(e) => {
              void store.preferences({
                ...(smartCube.connected
                  ? { smartInspectionEnabled: e.currentTarget.checked }
                  : { inspectionEnabled: e.currentTarget.checked }),
              });
              focusTimer();
            }}
          />
          <span class="inspect-label-full">
            {smartCube.connected
              ? t('Smart cube inspection')
              : 'Inspection 15s'}
          </span>
          <span class="inspect-label-short" aria-hidden="true">15s</span>
        </label>
        <label
          class={['sound-toggle', { 'is-hidden-mobile': !inspection }]}
          title={t('Sound at 8 / 12s')}
        >
          <input
            type="checkbox"
            aria-label={t('Sound at 8 / 12s')}
            disabled={active || !inspection}
            checked={sound}
            onchange={(e) => {
              void store.preferences({
                inspectionSoundEnabled: e.currentTarget.checked,
              });
              focusTimer();
            }}
          />
          <span class="sound-icon" aria-hidden="true">
            {#if sound && inspection}<Volume2 size={16} />{:else}<VolumeX
                size={16}
              />{/if}
          </span>
          <span class="sound-label">{t('Sound at 8 / 12s')}</span>
        </label>
      </div>
    </div>
  {/if}
  {#if store.error}<div class="notice" role="alert">
      {store.error} <button onclick={() => store.retry()}>{t('Retry')}</button>
      {#if store.recover}
        <button disabled={store.busy} onclick={store.recover}>
          {t('Save draft to current session')}
        </button>
      {/if}
    </div>{/if}
  {#if store.undo}<div class="notice" role="status">
      {t('Solve deleted')} ·
      <button disabled={active} onclick={() => store.restore()}>
        {t('Undo')}
      </button>
    </div>{/if}
  <dialog
    class="panel solve-dialog stats-detail-dialog"
    aria-label={t('Statistics details')}
    bind:this={dialog}
  >
    {#if details}
      <div class="dialog-header">
        <div class="dialog-title-group">
          <h2>{label(details.n)}</h2>
          <span class="count-badge">
            {store.sessions.find((s) => s.id === details?.end.sessionId)?.name}
          </span>
        </div>
        <button
          type="button"
          class="dialog-close"
          aria-label={t('Close')}
          onclick={() => dialog.close()}
        >
          <X size={18} />
        </button>
      </div>

      <div class="detail-hero">
        <strong class="detail-hero-time">{display(details.ms)}</strong>
        <p class="detail-sub">{t('Parentheses mark excluded solves')}</p>
      </div>

      <div class="break-list">
        {#each entries as r, i (r.p.id)}
          <button
            type="button"
            class={['break-row', { 'is-removed': r.removed }]}
            disabled={store.busy}
            onclick={() => inspectPoint(r.p)}
          >
            <span class="break-idx">{i + 1}</span>
            <span class="break-time">
              {r.removed
                ? '(' + display(score(r.p)) + ')'
                : display(score(r.p))}
            </span>
            <span class="break-badge-slot">
              {#if r.p.penalty === 'PLUS2'}<span class="detail-pill is-warn">
                  +2
                </span>{:else if r.p.penalty === 'DNF'}<span
                  class="detail-pill is-danger"
                >
                  DNF
                </span>{/if}
            </span>
            <span class="break-date">
              {new Date(r.p.solvedAt).toLocaleString(locale.language)}
            </span>
          </button>
        {/each}
      </div>

      <div class="dialog-footer">
        <div class="dialog-footer-left">
          <button
            type="button"
            onclick={async () => {
              try {
                await navigator.clipboard.writeText(
                  [title, ...entries.map(rowText)].join('\n'),
                );
                copied = t('Copied');
              } catch {
                copied = t('Copy failed');
              }
            }}
          >
            <Copy size={13} />{t('Copy')}
          </button>
          {#if copied}<span class="detail-feedback" role="status">
              {copied}
            </span>{/if}
        </div>
        <button type="button" onclick={() => dialog.close()}>
          {t('Close')}
        </button>
      </div>
    {/if}
  </dialog>
  {#snippet panelHandle(
    panel: keyof typeof panelsHidden,
    id: string,
    label: string,
  )}
    <button
      type="button"
      class="panel-toggle"
      aria-label={label}
      title={label}
      aria-controls={id}
      aria-expanded={!panelsHidden[panel]}
      disabled={active}
      onclick={() => (panelsHidden[panel] = !panelsHidden[panel])}
    >
      {#if (panel === 'history') !== panelsHidden[panel]}<ChevronLeft
          size={16}
        />{:else}<ChevronRight size={16} />{/if}
    </button>
  {/snippet}
  <main
    id="main"
    class={tab === 'timer'
      ? 'workspace'
      : tab === 'battle'
        ? 'battle-page'
        : 'page ' + tab}
  >
    {#if tab === 'battle'}
      <Battle
        bind:activity={battleActivity}
        bind:holding={battleHolding}
        scrambleSound={options.scrambleSound}
        soundVolume={options.volume}
      />
    {:else}
      <div class="panel-frame history-frame">
        {#if tab === 'timer' && options.left}
          {@render panelHandle(
            'history',
            'solve-history-panel',
            t('History panel'),
          )}
        {/if}
        {#key store.current?.id}<SolveHistory
            bind:this={history}
            full={tab === 'history'}
            collapsed={tab === 'timer' && panelsHidden.history}
            {show}
            {solves}
            {bestCs}
            {active}
            {store}
            scramble={view.current}
            focus={focusTimer}
            advance={() => {
              void queue.advanceAfterSolve();
            }}
          />{/key}
      </div>
    {/if}
    {#if tab === 'stats'}
      {#await import('./features/stats/Dashboard.svelte')}<p>
          {t('Loading statistics…')}
        </p>{:then module}<module.default {store} {show} />{:catch}<p>
          {t('Unable to load statistics.')}
        </p>{/await}
    {:else if tab === 'timer'}<div class="center-column">
        <section
          class="scramble-panel panel"
          bind:clientWidth={scrambleW}
          bind:clientHeight={scrambleH}
          aria-labelledby="scramble-title"
          data-smart-phase={smartScramblePhase}
          data-smart-shake={smartWrongSeq
            ? smartWrongSeq % 2
              ? 'a'
              : 'b'
            : undefined}
          data-smart-ready-flash={smartReadySeq
            ? smartReadySeq % 2
              ? 'a'
              : 'b'
            : undefined}
          onanimationend={(e) => {
            if (e.animationName.startsWith('scramble-shake')) smartWrongSeq = 0;
            if (e.animationName.startsWith('scramble-ready')) smartReadySeq = 0;
          }}
        >
          {#if smartInspecting}
            <div
              class="scramble-inspect-stage"
              data-testid="scramble-inspect-stage"
            >
              <span class="scramble-inspect-pill">
                <span class="status-dot" aria-hidden="true"></span>
                <span>
                  Inspection{smartInspectPenalty === 'NONE' &&
                  smartInspectWarning
                    ? ` · ${smartInspectWarning}s`
                    : ''}
                </span>
              </span>
              <strong class="scramble-inspect-value" aria-live="off">
                {smartInspectDisplay}
              </strong>
            </div>
          {:else}
            <div class="scramble-top">
              <div class="section-title">
                <Shuffle size={16} />
                <h2 id="scramble-title">Scramble</h2>
                {#if smartScrambleActive && !smartOverLimit}
                  <span
                    class={[
                      'scramble-progress-badge',
                      {
                        'is-ready': smartScrambleReady,
                        'is-wrong': smartWrong,
                        'is-half':
                          !smartWrong &&
                          smartCube.scrambleState.phase === 'SCRAMBLING' &&
                          smartCube.scrambleState.halfTurnPending,
                      },
                    ]}
                    data-testid="scramble-progress-count"
                  >
                    {smartProgress.completed}/{smartProgress.total}
                  </span>
                {/if}
              </div>
              <div class="scramble-actions">
                <Button
                  variant="ghost"
                  size="icon"
                  title={t('Previous scramble')}
                  aria-label={t('Previous scramble')}
                  disabled={active || !view.canBack}
                  onclick={() => {
                    queue.previous();
                    focusTimer();
                  }}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title={t('Copy scramble')}
                  aria-label={t('Copy scramble')}
                  disabled={active || !view.current}
                  onclick={() => {
                    void copy();
                    focusTimer();
                  }}
                >
                  <Copy />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title={t('Next scramble')}
                  aria-label={t('Next scramble')}
                  disabled={active || !view.current}
                  onclick={() => {
                    void queue.next();
                    focusTimer();
                  }}
                >
                  <ChevronRight />
                </Button>
                {#if options.preview}
                  <button
                    type="button"
                    class="mobile-cube-btn"
                    title={t('Cube preview')}
                    aria-label={t('Cube preview')}
                    disabled={active || !view.current}
                    onclick={() => {
                      previewOpen = true;
                      previewDialog?.showModal();
                    }}
                  >
                    <Box size={15} aria-hidden="true" />
                    <span aria-hidden="true">Cube</span>
                  </button>
                {/if}
              </div>
            </div>
            {#if view.current}{#key view.current}<p
                  class="algorithm scramble-enter"
                  data-testid="scramble"
                >
                  {#if smartOverLimit}
                    <span class="scramble-correction">
                      {t('Solve cube again to continue')}
                    </span>
                  {:else if smartWrong}
                    {#if smartScrambleActive}
                      <span class="scramble-context-dim" aria-hidden="true">
                        <SmartScrambleTokens
                          snapshot={smartCube.scrambleState}
                          tracking={true}
                          variant="timer"
                          dimmed={true}
                        />
                      </span>
                    {/if}
                    <span
                      class="scramble-correction scramble-undo-strip"
                      aria-label={t('Wrong turn · Undo')}
                    >
                      {#each smartCube.scrambleState.correctionMoves as move, idx (idx)}{idx >
                        0
                          ? ' '
                          : ''}<span
                          class={['undo-chip', { 'is-first': idx === 0 }]}
                        >
                          {move}
                        </span>{/each}
                    </span>
                  {:else if smartScrambleActive}
                    <SmartScrambleTokens
                      snapshot={smartCube.scrambleState}
                      tracking={true}
                      variant="timer"
                    />
                  {:else}{view.current}{/if}
                </p>{/key}
              {#if smartCube.connected && snapshot.state !== 'RUNNING'}
                <div class="smart-scramble-bar" role="status">
                  {#if smartCube.syncTimedOut && smartCube.scrambleState.phase === 'SYNCING'}
                    <span class="smart-pill is-warn">
                      {t(
                        'No data from cube yet — turn a face or re-enter MAC.',
                      )}
                    </span>
                    <button
                      type="button"
                      class="smart-inline-btn"
                      disabled={active}
                      onclick={() => void smartCube.refreshState()}
                    >
                      {t('Sync state')}
                    </button>
                    <button
                      type="button"
                      class="smart-inline-btn"
                      disabled={active}
                      onclick={async () => {
                        await smartCube.forgetMacAndDisconnect();
                        smartPanel?.open();
                      }}
                    >
                      {t('Re-enter MAC')}
                    </button>
                  {:else if smartCube.scrambleState.phase === 'SYNCING'}
                    <span class="smart-pill">{t('Syncing cube…')}</span>
                  {:else if smartOverLimit}
                    <span class="smart-pill is-warn">
                      {t('Solve cube again to continue')}
                    </span>
                  {:else if smartWrong}
                    <span class="smart-pill is-warn">
                      {t('Wrong turn · Undo')}:
                      <strong>
                        {smartCube.scrambleState.correctionMoves.join(' ')}
                      </strong>
                    </span>
                  {:else if smartCube.scrambleState.phase === 'READY'}
                    <span class="smart-pill is-ready">
                      {t('Scrambled · Turn cube to start')}
                    </span>
                  {:else if smartCube.scrambleState.phase === 'UNSOLVED'}
                    <span class="smart-pill is-warn">
                      {t('Solve or reset cube to follow scramble')}
                    </span>
                    <button
                      type="button"
                      class="smart-inline-btn"
                      disabled={active}
                      onclick={() => void smartCube.resetSolved()}
                    >
                      {t('Reset cube')}
                    </button>
                  {/if}
                </div>
              {/if}
            {:else if view.status === 'error'}<p role="alert">
                {t('Unable to generate scramble.')}
                <Button
                  variant="outline"
                  onclick={() => {
                    void queue.next();
                    focusTimer();
                  }}
                >
                  {t('Retry')}
                </Button>
              </p>
            {:else}<p role="status">{t('Generating scramble…')}</p>{/if}
            {#if feedback}<small role="status">{feedback}</small>{/if}
          {/if}
          {#if traceActive}
            <svg
              class={[
                'scramble-progress-bar',
                { 'is-inspecting': smartInspecting },
              ]}
              data-testid="scramble-progress-bar"
              aria-hidden="true"
              viewBox="0 0 {Math.max(1, scrambleW)} {Math.max(1, scrambleH)}"
            >
              {#if scrambleTracePath}
                <path
                  class="scramble-trace-track"
                  d={scrambleTracePath}
                  pathLength="100"
                />
                <path
                  class={[
                    'scramble-trace-glow',
                    { 'is-empty': traceRatio <= 0 },
                  ]}
                  d={scrambleTracePath}
                  pathLength="100"
                  style:stroke-dashoffset={100 - traceRatio * 100}
                />
                <path
                  class={[
                    'scramble-trace-fill',
                    { 'is-empty': traceRatio <= 0 },
                  ]}
                  d={scrambleTracePath}
                  pathLength="100"
                  style:stroke-dashoffset={100 - traceRatio * 100}
                />
                {#if traceRatio > 0 && traceRatio < 1}
                  <path
                    class="scramble-trace-tip"
                    d={scrambleTracePath}
                    pathLength="100"
                    style:stroke-dashoffset={2.4 - traceRatio * 100}
                  />
                {/if}
              {/if}
            </svg>
          {/if}
        </section>

        {#if smartCube.connected}
          <div class="smart-center-stage" data-testid="smart-center-stage">
            <CubeOrbit
              scramble={view.current ?? ''}
              live={true}
              stage={true}
              gyroResetRevision={smartCube.gyroResetRevision}
              subscribeLiveCube={(fn) => smartCube.subscribeLiveCube(fn)}
              subscribeGyro={(fn) => smartCube.subscribeGyro(fn)}
              onResetGyro={() => smartCube.resetGyro()}
            />
          </div>
        {/if}

        {#key (store.current?.id ?? '') + options.holdDurationMs}<TimerSurface
            bind:this={timer}
            {options}
            ready={timerReady}
            {inspection}
            {sound}
            stopped={result}
            cleared={snapshot.state === 'STOPPED' &&
              !!snapshot.result &&
              !snapshot.needsReview &&
              !store.busy &&
              !store.error &&
              !result}
            notice={options.pb && !active ? store.notice : ''}
            {snapshot}
            smartConnected={smartCube.connected}
            smartReady={smartCube.scrambleState.phase === 'READY'}
            btConnected={btTimer.connected}
            btNeedsReset={btTimer.connected &&
              btTimer.padState === 'hands_on' &&
              snapshot.state === 'IDLE'}
            smartTurns={snapshot.state === 'RUNNING'
              ? smartCube.solveMoves
              : smartCube.lastSolveMoves}
            smartTps={snapshot.state === 'STOPPED' &&
            smartCube.lastSolveMoves !== null &&
            smartCube.lastSolveDurationMs
              ? (
                  smartCube.lastSolveMoves /
                  Math.max(0.001, smartCube.lastSolveDurationMs / 1000)
                ).toFixed(2)
              : null}
            onSnapshot={receiveSnapshot}
            onKeep={keepResult}
            hasMemoryData={() => store.busy || !!store.error}
          />{/key}

        {#if smartCube.connected && snapshot.state === 'STOPPED' && !snapshot.needsReview && smartCube.lastCfop}
          <CfopResult
            result={smartCube.lastCfop}
            solveDurationMs={smartCube.lastSolveDurationMs}
          />
        {:else if smartCube.connected && snapshot.state === 'STOPPED' && !snapshot.needsReview && smartCube.lastCfopSkipped}
          <p class="cfop-skipped-note" role="status" data-testid="cfop-skipped">
            {t('CFOP breakdown unavailable (Bluetooth resynced during solve)')}
          </p>
        {/if}
        {#if smartCube.connected && snapshot.state === 'STOPPED' && !snapshot.needsReview && rec}
          <p
            class={[
              'reconstruction-note',
              { 'is-error': rec.kind === 'failed' },
            ]}
            role={rec.kind === 'failed' ? 'alert' : 'status'}
            data-testid="reconstruction-status"
          >
            {#if rec.kind === 'failed'}
              {t(
                rec.reason === 'RESYNC'
                  ? 'Reconstruction not saved: Bluetooth resynced during the solve'
                  : rec.reason === 'TOO_LONG'
                    ? 'Reconstruction not saved: solve exceeds 10 minutes'
                    : 'Reconstruction not saved: move sequence does not reach solved',
              )}
            {:else if result?.id === rec.solveId}
              {t('Reconstruction saved')} · {rec.moves}
              {t('moves')}{#if rec.gyroStatus === 'RECORDED'}
                · {t('with gyro')}{:else if rec.gyroStatus === 'UNSUPPORTED'}
                · {t('without gyro (this cube does not support gyro)')}{/if}
              {#if postSolveRecord?.solveId === result.id}
                <button
                  type="button"
                  class="reconstruction-reopen"
                  onclick={() => (postSolveOpen = true)}
                >
                  {t('Watch replay')}
                </button>
              {/if}
            {:else}
              {t('Saving reconstruction…')}
            {/if}
          </p>
        {/if}
        <div class="quick-actions">
          {#if options.quick && result && snapshot.state === 'STOPPED' && !snapshot.needsReview}
            <button
              disabled={active}
              aria-pressed={result.penalty === 'PLUS2'}
              title="+2"
              onclick={() => changePenalty('PLUS2')}
            >
              +2
            </button>
            <button
              disabled={active}
              aria-pressed={result.penalty === 'DNF'}
              title="DNF"
              onclick={() => changePenalty('DNF')}
            >
              DNF
            </button>
            <button
              disabled={active}
              title={t('Comment')}
              aria-label={t('Comment')}
              onclick={() => result && history?.open(result, true)}
            >
              <MessageSquare />
            </button>
            <button
              disabled={active}
              title={t('Solve details')}
              aria-label={t('Solve details')}
              onclick={() => result && history?.open(result)}
            >
              <Info />
            </button>
            <button
              disabled={active}
              title={t('Delete solve')}
              aria-label={t('Delete solve')}
              onclick={() =>
                result && store.save(result, 'delete').then(focusTimer)}
            >
              <Trash2 />
            </button>
          {:else if snapshot.state === 'IDLE' && latest}
            <button
              type="button"
              class="mobile-latest"
              disabled={active}
              title={t('Latest solve')}
              onclick={() => history?.open(latest)}
            >
              <span class="latest-idx">#{solves.length}</span>
              <span
                class={[
                  'latest-val',
                  {
                    'best-time': bestCs !== null && scoreCs(latest) === bestCs,
                    dnf: latest.penalty === 'DNF',
                  },
                ]}
              >
                {single(latest)}{#if latest.penalty === 'PLUS2'}<sup>
                    +2
                  </sup>{/if}
              </span>
              {#if latest.interrupted}<span aria-label={t('Interrupted solve')}>
                  <TriangleAlert size={12} />
                </span>{/if}
            </button>
          {/if}
        </div>
        <section class="metrics-panel" aria-label={t('Session statistics')}>
          {#each options.metrics.map( (n) => store.stats.metric(n) ) as series (series.n)}
            <button
              class={[
                'metric',
                { 'pb-fresh': !active && store.pbWins.includes(series.n) },
              ]}
              disabled={active || series.current === undefined}
              onclick={() => show(series.at(solves, solves.length - 1)!)}
            >
              <span>{label(series.n)}</span><strong>
                {display(series.current)}
              </strong>
            </button>
          {/each}
        </section>
      </div>
      <aside class="detail-column">
        {#snippet previewModes()}
          {#if smartCube.connected && smartCube.liveFacelets !== null}
            <div
              class="preview-modes smart-source-modes"
              data-mode={previewSource}
              role="group"
              aria-label={t('Smart cube')}
            >
              <button
                type="button"
                aria-pressed={previewSource === 'live'}
                title={t('Live cube')}
                onclick={() => (previewSource = 'live')}
              >
                Live
              </button>
              <button
                type="button"
                aria-pressed={previewSource === 'scramble'}
                title={t('Target scramble')}
                onclick={() => (previewSource = 'scramble')}
              >
                Alg
              </button>
            </div>
          {/if}
          {#if !smartCube.connected}
            <div
              class="preview-modes"
              data-mode={previewMode}
              role="group"
              aria-label={t('Cube preview')}
            >
              {#each ['2D', '3D'] as const as mode (mode)}
                <button
                  type="button"
                  aria-pressed={previewMode === mode}
                  onclick={() => (previewMode = mode)}
                >
                  {mode}
                </button>
              {/each}
            </div>
          {/if}
        {/snippet}
        {#snippet preview(scramble: string)}
          <div
            class="preview-stage"
            data-mode={smartCube.connected ? '2D' : previewMode}
          >
            {#if !smartCube.connected && previewMode === '3D'}
              <CubeOrbit {scramble} />
            {:else}
              <CubePreview
                {scramble}
                facelets={showLiveCube ? smartCube.liveFacelets : null}
              />
              <div class="preview-legend" aria-hidden="true">
                <span class="swatch is-white"></span>
                <span class="swatch is-green"></span>
                <span>{t('U white · F green')}</span>
              </div>
            {/if}
          </div>
        {/snippet}
        {#if options.preview}
          <div class="panel-frame preview-frame">
            {@render panelHandle(
              'preview',
              'timer-cube-preview',
              t('Cube preview'),
            )}
            <section
              id="timer-cube-preview"
              class="preview-panel panel"
              data-panel-slide="right"
              inert={panelsHidden.preview}
            >
              <div class="panel-heading">
                <h2>{t('Cube preview')}</h2>
                <div class="preview-controls">
                  {@render previewModes()}
                  <button
                    type="button"
                    class="preview-expand"
                    title={t('Expand preview')}
                    aria-label={t('Expand preview')}
                    disabled={active || !view.current}
                    onclick={() => {
                      previewOpen = true;
                      previewDialog?.showModal();
                    }}
                  >
                    <Expand size={16} />
                  </button>
                </div>
              </div>
              {#if view.current}{#if !previewOpen}{@render preview(
                    view.current,
                  )}{/if}{:else}<p class="preview-empty">
                  {t('Waiting for scramble')}
                </p>{/if}
            </section>
          </div>
          <dialog
            bind:this={previewDialog}
            onclose={() => {
              previewOpen = false;
              focusTimer();
            }}
            onclick={(e) => {
              if (e.target === e.currentTarget) previewDialog?.close();
            }}
            class="panel cube-dialog"
            aria-label={t('Cube preview')}
          >
            <div class="panel-heading">
              <h2>{t('Cube preview')}</h2>
              <div class="preview-controls">
                {@render previewModes()}
                <button
                  type="button"
                  class="preview-expand"
                  aria-label={t('Close')}
                  title={t('Close')}
                  onclick={() => previewDialog?.close()}
                >
                  <Shrink size={18} />
                </button>
              </div>
            </div>
            {#if view.current}
              <p class="cube-dialog-scramble">{view.current}</p>
              {#if previewOpen}{@render preview(view.current)}{/if}
            {/if}
          </dialog>{/if}
        <div class="panel-frame statistics-frame">
          {@render panelHandle(
            'statistics',
            'timer-session-statistics',
            t('Session statistics'),
          )}
          <section
            id="timer-session-statistics"
            class="pb-panel panel"
            data-panel-slide="right"
            inert={panelsHidden.statistics}
          >
            <h2>{t('Session statistics')}</h2>
            <table {@attach spotlight}>
              <thead>
                <tr><th></th><th>{t('Current')}</th><th>{t('Best')}</th></tr>
              </thead>
              <tbody>
                {#each store.stats.series as s (s.n)}
                  <tr
                    class={{
                      'pb-fresh': !active && store.pbWins.includes(s.n),
                    }}
                  >
                    <th><span class="pb-label">{label(s.n)}</span></th><td>
                      <button
                        disabled={active || s.current === undefined}
                        onclick={() => show(s.at(solves, solves.length - 1)!)}
                      >
                        {display(s.current)}
                      </button>
                    </td>
                    <td class={{ 'pb-value': s.n === 1 }}>
                      <button
                        disabled={active || !s.best}
                        onclick={() => s.best && show(s.best)}
                      >
                        {display(s.best?.ms)}
                      </button>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </section>
        </div>
      </aside>{/if}
  </main>
  <dialog
    bind:this={postSolveDialog}
    tabindex="-1"
    class="panel solve-dialog solve-detail-dialog has-replay post-solve-replay-dialog"
    aria-label={t('Solve reconstruction')}
    data-testid="post-solve-replay"
    onclick={(e) => {
      if (e.target === e.currentTarget) closePostSolveReplay();
    }}
    onclose={() => {
      postSolveOpen = false;
      confirmDeleteReplay = false;
      gestureDetector.reset();
      armedGesture = null;
      if (armedTimer !== undefined) clearTimeout(armedTimer);
      focusTimer();
    }}
  >
    {#if postSolveReady && postSolveRecord && result}
      <div class="dialog-header">
        <div class="dialog-title-group">
          <h2>{t('Solve reconstruction')}</h2>
        </div>
        <div class="detail-header-actions">
          <button
            type="button"
            class="primary post-solve-next-btn"
            data-testid="post-solve-next"
            onclick={closePostSolveReplay}
          >
            {t('Next')}
          </button>
          <button
            type="button"
            class="dialog-close"
            aria-label={t('Close')}
            onclick={closePostSolveReplay}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <ReconstructionPlayer
        bind:this={postSolvePlayer}
        record={postSolveRecord}
        scramble={result.scramble}
        solvedAt={result.solvedAt}
        displayTime={single(result)}
        penalty={result.penalty}
        inspectionMs={result.inspectionMs}
        reduced={options.reduced}
      />

      {#if smartCube.connected}
        <div
          class={['cube-gesture-bar', { 'is-confirming': confirmDeleteReplay }]}
          role="group"
          aria-label={t('Cube controls')}
          data-testid="cube-gesture-bar"
        >
          {#if confirmDeleteReplay}
            <div class="cube-gesture-heading">
              <span class="cube-gesture-title is-danger">
                {t('Delete this solve?')}
              </span>
              <span class="cube-gesture-hint">
                <i class="cube-swatch is-U" aria-hidden="true"></i>{t(
                  'White top',
                )}
                <span class="cube-hint-sep" aria-hidden="true">·</span>
                <i class="cube-swatch is-F" aria-hidden="true"></i>{t(
                  'Green front',
                )}
              </span>
            </div>
            <div class="cube-gesture-list">
              <button
                type="button"
                class={[
                  'cube-gesture-chip',
                  'is-danger',
                  { 'is-armed': armedGesture?.action === 'PLAY_PAUSE' },
                ]}
                data-gesture-action="CONFIRM_DELETE"
                onclick={executeDeletePostSolve}
              >
                <i class="cube-swatch is-R" aria-hidden="true"></i>
                <kbd>
                  {#if armedGesture?.action === 'PLAY_PAUSE'}
                    {armedGesture.firstMove} → {armedGesture.expectedMove}
                  {:else}
                    R R'
                  {/if}
                </kbd>
                <span>{t('Confirm delete')}</span>
              </button>
              <button
                type="button"
                class={[
                  'cube-gesture-chip',
                  { 'is-armed': armedGesture?.action === 'PLUS2' },
                ]}
                data-gesture-action="CANCEL_DELETE"
                onclick={() => (confirmDeleteReplay = false)}
              >
                <i class="cube-swatch is-L" aria-hidden="true"></i>
                <kbd>
                  {#if armedGesture?.action === 'PLUS2'}
                    {armedGesture.firstMove} → {armedGesture.expectedMove}
                  {:else}
                    L L'
                  {/if}
                </kbd>
                <span>{t('Cancel')}</span>
              </button>
            </div>
          {:else}
            <div class="cube-gesture-heading">
              <span class="cube-gesture-title">{t('Cube controls')}</span>
              <span class="cube-gesture-hint">
                <i class="cube-swatch is-U" aria-hidden="true"></i>{t(
                  'White top',
                )}
                <span class="cube-hint-sep" aria-hidden="true">·</span>
                <i class="cube-swatch is-F" aria-hidden="true"></i>{t(
                  'Green front',
                )}
              </span>
            </div>
            <div class="cube-gesture-list">
              {#each POST_SOLVE_GESTURES as g (g.action)}
                <button
                  type="button"
                  class={[
                    'cube-gesture-chip',
                    {
                      'is-armed': armedGesture?.action === g.action,
                      'is-triggered': triggeredGesture === g.action,
                      'is-on':
                        (g.action === 'PLUS2' && result.penalty === 'PLUS2') ||
                        (g.action === 'DNF' && result.penalty === 'DNF'),
                      'is-danger': g.action === 'DELETE',
                    },
                  ]}
                  data-gesture-action={g.action}
                  onclick={() => triggerPostSolveAction(g.action)}
                >
                  <i class={'cube-swatch is-' + g.face} aria-hidden="true"></i>
                  <kbd>
                    {#if armedGesture?.action === g.action}
                      {armedGesture.firstMove} → {armedGesture.expectedMove}
                    {:else}
                      {g.pairLabel}
                    {/if}
                  </kbd>
                  <span>{gestureActionLabel(g.action)}</span>
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    {/if}
  </dialog>
</div>
