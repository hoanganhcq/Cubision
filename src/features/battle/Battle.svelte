<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    Swords,
    SlidersHorizontal,
    ArrowLeftRight,
    RotateCcw,
    ChevronDown,
    History,
    Shuffle,
    X,
  } from '@lucide/svelte';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import { CubeSlot } from '../cube/cube-slot.svelte';
  import {
    isWebBluetoothSupported,
    preloadGanBluetooth,
  } from '../../adapters/bluetooth/gan-cube';
  import { ScrambleQueue, type ScrambleView } from '../cube/scramble';
  import BattlePlayer from './BattlePlayer.svelte';
  import type { CatActivity } from '../cat-pet/settings';
  import { createScrambleSound } from '../../adapters/audio/scramble-sound';
  import type { ScrambleCue } from '../../core/cube/scramble-feedback';

  // Read-only report for UI overlays (Cat Pet); never drives battle logic.
  let {
    activity = $bindable('idle'),
    holding = $bindable(false),
    scrambleSound = true,
    soundVolume = 70,
  }: {
    activity?: CatActivity;
    holding?: boolean;
    scrambleSound?: boolean;
    soundVolume?: number;
  } = $props();

  const scrambleAudio = createScrambleSound();
  function playBattleScrambleCue(
    playerId: number,
    cue: ScrambleCue,
    ratio: number,
  ) {
    if (!scrambleSound) return;
    const isLeft = swapped ? playerId === 2 : playerId === 1;
    scrambleAudio.play(cue, {
      progressRatio: ratio,
      volume: soundVolume,
      pan: isLeft ? -0.35 : 0.35,
    });
  }

  const reserved = new Set<string>();
  const formats = ['3', '5', '7', 'target', 'endless'] as const;
  type Format = (typeof formats)[number];
  const players = [1, 2].map((id) => ({ id, cube: new CubeSlot(reserved) }));
  let swapped = $state(false);
  let format = $state<Format>('3');
  let target = $state(3);
  let inspection = $state(false);
  let settings: HTMLDialogElement;
  const sides = $derived(swapped ? [...players].reverse() : players);

  import {
    goal,
    score,
    stats,
    time,
    type BattleInput,
    type Row,
  } from '../../core/timer/scoring';
  import { formatDuration } from '../../core/timer/format-duration';
  import { rounds } from '../../data/battle-history';
  let names = $state(['', '']);
  const display = (i: number) => names[i] || t('Player') + ' ' + (i + 1);
  let summary: HTMLDialogElement;
  let history = $state.raw<Row[]>([]);
  let failed = $state(false);
  let pending = $state.raw<Row[]>([]);
  let matchId = $state(crypto.randomUUID());
  let number = $state(1);
  const rows = $derived(history.filter((r) => r.matchId === matchId));
  const totals = $derived([stats(rows, 0), stats(rows, 1)]);
  const last = $derived(rows.find((r) => r.round === number));
  const champion = $derived(
    totals.findIndex((v) => v.wins >= goal(format, target)),
  );
  function outcome(row: Row) {
    return (
      (row.winner === null ? t('Draw') : '★ ' + row.names[row.winner]) +
      (row.gapCs === null ? '' : ' · ' + formatDuration(row.gapCs * 10))
    );
  }
  async function save(row: Row) {
    try {
      await rounds.put(row);
      pending = pending.filter((p) => p.id !== row.id);
    } catch {
      if (!pending.some((p) => p.id === row.id)) pending = [...pending, row];
    }
  }
  async function load() {
    try {
      const stored = await rounds.orderBy('created').reverse().toArray();
      const ids = new Set(history.map((r) => r.id));
      history = [...history, ...stored.filter((r) => !ids.has(r.id))];
      failed = false;
    } catch {
      failed = true;
    }
  }

  let view = $state.raw<ScrambleView>({
    current: null,
    status: 'loading',
    canBack: false,
  });

  import {
    round,
    advance,
    dnf,
    packet,
    cue,
    timerStart,
    timerStop,
    type Round,
  } from '../../core/timer/battle';
  import { BluetoothTimerController } from '../timer/bt-timer.svelte';
  import { isSolvedFacelets } from '../../core/cube/smart-cube';
  let race = $state(false);
  let active = $state<Round | null>(null);
  let now = $state(0);
  const finished = $derived(active?.lanes.every((l) => l.stopMs !== null));
  $effect(() => {
    holding =
      holds.size > 0 ||
      timers.some(
        ({ padState }) => padState === 'hands_on' || padState === 'ready',
      );
    const lanes = active?.lanes.filter((l) => l.stopMs === null) ?? [];
    activity = lanes.some((l) => l.startMs !== null)
      ? 'solving'
      : active?.inspection && lanes.some((l) => l.readyMs !== null)
        ? 'inspecting'
        : 'idle';
  });

  $effect(() => {
    if (!finished || !active) return;
    const result = score(active, inputs);
    if (!result) return;
    untrack(() => {
      if (last) {
        if (
          last.results[0]?.cs === result.results[0]?.cs &&
          last.results[1]?.cs === result.results[1]?.cs &&
          last.results[0]?.plus === result.results[0]?.plus &&
          last.results[1]?.plus === result.results[1]?.plus &&
          last.winner === result.winner
        )
          return;
        const updated: Row = { ...last, ...result };
        history = [updated, ...history.slice(1)];
        void save(updated);
        if (champion >= 0) {
          settings.close();
          summary.showModal();
        }
        return;
      }
      const row: Row = {
        ...result,
        id: matchId + ':' + number,
        matchId,
        round: number,
        created: Date.now(),
        names: [display(0), display(1)],
        scramble: view.current ?? '',
        format: label(format),
      };
      history = [row, ...history];
      void save(row);
      if (champion >= 0) {
        settings.close();
        summary.showModal();
      }
    });
  });
  $effect(() => {
    if (!finished || !last || champion >= 0) return;
    const timer = setTimeout(() => {
      number++;
      next();
    }, 2000);
    return () => clearTimeout(timer);
  });
  import { DEFAULT_HOLD_MS } from '../../core/timer/timer-engine';
  import { inspectionPenalty } from '../../core/timer/inspection';
  const inputs = $state<BattleInput[]>(['smart', 'smart']);
  const keys = $state(['A', 'L']);
  const choices = ['SPACE', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].filter(
    (k) => !'SFMGN'.includes(k),
  );
  const confirmed = $state([false, false]);
  const armed = $state([false, false]);
  import { SvelteMap } from 'svelte/reactivity';
  const holds = new SvelteMap<
    number,
    { at: number; timer: ReturnType<typeof setTimeout> }
  >();
  const locked = $derived(
    !!active || confirmed.some(Boolean) || holds.size > 0,
  );
  function cancel(i: number) {
    clearTimeout(holds.get(i)?.timer);
    holds.delete(i);
    armed[i] = false;
  }
  function cancelAll() {
    cancel(0);
    cancel(1);
    touches.fill(null);
  }
  function changeMode(i: number, value: BattleInput) {
    if (locked) return;
    cancelAll();
    inputs[i] = value;
    if (value !== 'smart') void players[i]!.cube.disconnect();
    if (value !== 'timer') void timers[i]!.disconnect();
  }
  function ready(i: number, ms: number) {
    if (active) {
      active.lanes[i]!.readyMs ??= ms;
      return;
    }
    if (
      race &&
      !players.every((p, j) =>
        inputs[j] === 'smart' ? p.cube.ready : confirmed[j],
      )
    )
      return;
    now = ms;
    active = round(ms, inspection, race, i);
  }
  function handleKey(e: KeyboardEvent) {
    const ms = performance.now();
    const key =
      e.key === ' '
        ? 'SPACE'
        : e.type === 'keyup' &&
            /^(Key[A-Z]|Digit[0-9])$/.test(e.code) &&
            e.key.length === 1 &&
            !/[a-z0-9]/i.test(e.key)
          ? e.code.slice(-1)
          : e.key.toUpperCase();
    const i = keys.indexOf(key);
    if (i < 0 || inputs[i] !== 'keyboard') return;
    const hold = holds.get(i);
    if (e.type === 'keyup') cancel(i);
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.isComposing ||
      e.defaultPrevented ||
      blocked() ||
      (e.target instanceof Element &&
        e.target.closest(
          'input,textarea,select,[contenteditable],[role=combobox],[role=menu]',
        ))
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    press(i, e.type === 'keydown', ms, hold);
  }
  function blocked() {
    return !view.current || !!document.querySelector('dialog[open]');
  }
  // One pointer per side, so two players can hold at the same time on one screen.
  const touches: (number | null)[] = [null, null];
  function handlePointer(i: number, e: PointerEvent) {
    const ms = performance.now();
    if (inputs[i] !== 'keyboard') return;
    if (e.type === 'pointerdown') {
      if (
        touches[i] !== null ||
        (e.pointerType === 'mouse' && e.button !== 0) ||
        (e.target instanceof Element &&
          e.target.closest(
            'button,select,input,textarea,a,label,[contenteditable],[role=combobox]',
          )) ||
        blocked()
      )
        return;
      touches[i] = e.pointerId;
      e.preventDefault();
      try {
        if (e.currentTarget instanceof Element)
          e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Pointer already released; pointerup/cancel still reaches this side.
      }
      press(i, true, ms);
      return;
    }
    if (e.pointerId !== touches[i]) return;
    touches[i] = null;
    const hold = holds.get(i);
    cancel(i);
    if (e.type !== 'pointerup' || blocked()) return;
    press(i, false, ms, hold);
  }
  /** Shared press/release handling for timer keys and touch. */
  function press(i: number, down: boolean, ms: number, hold = holds.get(i)) {
    if (active) advance(active, ms);
    const l = active?.lanes[i];
    if (l && l.stopMs !== null) return;
    if (down) {
      if (l && l.startMs !== null) {
        l.stopMs = ms;
        return;
      }
      if (confirmed[i] || hold) return;
      if (!race && inspection && l?.readyMs == null) {
        ready(i, ms);
        return;
      }
      holds.set(i, {
        at: ms,
        timer: setTimeout(() => {
          armed[i] = true;
        }, DEFAULT_HOLD_MS),
      });
      return;
    }
    if (!hold || ms - hold.at < DEFAULT_HOLD_MS) return;
    if (race) {
      confirmed[i] = true;
      ready(i, ms);
      return;
    }
    ready(i, ms);
    const lane = active!.lanes[i]!;
    lane.startMs = ms;
    lane.plus = inspection && inspectionPenalty(ms - lane.readyMs!) === 'PLUS2';
  }
  const unfinished = (i: number) => {
    const lane = active?.lanes[i];
    return !!lane && lane.readyMs !== null && lane.stopMs === null;
  };
  /** First touch: confirms the scramble in Race, starts inspection in Classic. */
  function timerTouch(i: number, ms: number) {
    if (inputs[i] !== 'timer' || !view.current) return;
    if (race) {
      if (active) return;
      confirmed[i] = true;
      ready(i, ms);
    } else if (inspection && (active?.lanes[i]?.readyMs ?? null) === null)
      ready(i, ms);
  }
  function timerRun(i: number, ms: number) {
    if (inputs[i] !== 'timer' || !view.current) return;
    if (race && !active) {
      // Lifted from green before the round exists: touch again to be ready.
      confirmed[i] = false;
      return;
    }
    if (!race) ready(i, ms);
    if (active) timerStart(active, active.lanes[i]!, ms);
  }
  const timers = [0, 1].map(
    (i) =>
      new BluetoothTimerController(
        {
          // The controller only needs to know whether a drop interrupts a player.
          getTimerSnapshot: () => ({
            state: unfinished(i) || confirmed[i] ? 'RUNNING' : 'IDLE',
          }),
          isTimerReady: () => true,
          onHandsOn: (ms) => timerTouch(i, ms),
          onReady: () => {},
          onHandsOff: () => {},
          onStart: (ms) => timerRun(i, ms),
          onStop: (durationMs, ms) => {
            const lane = active?.lanes[i];
            if (lane) timerStop(lane, durationMs, ms);
          },
          onReset: () => {},
          onDisconnect: (ms) => {
            if (unfinished(i)) dnf(active!.lanes[i]!, ms);
            else if (!active) confirmed[i] = false;
          },
        },
        undefined,
        reserved,
      ),
  );
  for (const [index, { cube }] of players.entries()) {
    cube.onBattleEvent = (kind, ms) => {
      if (inputs[index] !== 'smart' || !view.current) return;
      if (!active) {
        if (cube.ready) ready(index, ms);
        return;
      }
      const lane = active.lanes[index]!;
      if (lane.readyMs === null) {
        if (cube.ready) lane.readyMs = ms;
        return;
      }
      if (kind === 'lost') dnf(lane, ms);
      else
        packet(
          active,
          lane,
          ms,
          kind === 'move',
          !!cube.facelets && isSolvedFacelets(cube.facelets),
        );
    };
  }
  $effect(() => {
    if (
      !active ||
      !active.lanes.some((l) => l.readyMs !== null && l.stopMs === null)
    )
      return;
    let frame: number;
    function draw() {
      if (!active) return;
      now = performance.now();
      advance(active, now);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  });
  function next() {
    cancelAll();
    confirmed.fill(false);
    active = null;
    for (const p of players) p.cube.clearHistory();
    void queue.next();
  }
  const bothReady = $derived(players.every(({ cube }) => cube.ready));
  const queue = new ScrambleQueue((next) => {
    view = next;
    for (const { cube } of players) cube.setScramble(next.current ?? '');
  });
  function label(value: Format) {
    if (value === 'endless') return t('Endless');
    if (value === 'target') return t('First to') + ' ' + target;
    return t('Best of') + ' ' + value;
  }

  function reset() {
    if (
      (rows.length || active?.lanes.some((l) => l.stopMs !== null)) &&
      !confirm(t('Reset this match?'))
    )
      return;
    restart(false);
  }
  function restart(fresh: boolean) {
    matchId = crypto.randomUUID();
    number = 1;
    if (fresh) {
      names = ['', ''];
      format = '3';
      target = 3;
      inspection = false;
      race = false;
      swapped = false;
    }
    next();
    settings.close();
    summary.close();
  }
  function disconnectAll() {
    for (const player of players) void player.cube.disconnect();
    for (const timer of timers) void timer.disconnect();
  }
  onMount(() => {
    void load();
    void queue.next();
    if (isWebBluetoothSupported()) void preloadGanBluetooth().catch(() => {});
    return () => {
      cancelAll();
      queue.destroy();
      scrambleAudio.destroy();
      disconnectAll();
    };
  });
</script>

<svelte:window
  onkeydown={handleKey}
  onkeyup={handleKey}
  onblur={cancelAll}
  onfocusin={cancelAll}
  onpagehide={disconnectAll}
/>
<div class="battle">
  <div class="match-bar">
    <h1><Swords size={21} />{t('Local Battle')} <small>1v1</small></h1>
    <div class="scoreboard" aria-live="polite">
      <strong style:color={swapped ? 'var(--orange)' : 'var(--blue)'}>
        {#key totals[sides[0]!.id - 1]!.wins}<span
            class={{ bump: totals[sides[0]!.id - 1]!.wins > 0 }}
          >
            {totals[sides[0]!.id - 1]!.wins}
          </span>{/key}
      </strong>
      <div>
        <b>{t('Round')} {number}</b><span>
          {label(format)}{inspection ? ' · 15s' : ''}
        </span>
      </div>
      <strong style:color={swapped ? 'var(--blue)' : 'var(--orange)'}>
        {#key totals[sides[1]!.id - 1]!.wins}<span
            class={{ bump: totals[sides[1]!.id - 1]!.wins > 0 }}
          >
            {totals[sides[1]!.id - 1]!.wins}
          </span>{/key}
      </strong>
    </div>
    <div class="tools">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('New scramble')}
        title={t('New scramble')}
        disabled={view.status === 'loading' || locked}
        onclick={next}
      >
        <Shuffle />
      </Button>
      <Button
        variant="outline"
        aria-label={t('Match settings')}
        title={t('Match settings')}
        onclick={() => settings.showModal()}
      >
        <SlidersHorizontal /><span>{t('Match settings')}</span>
      </Button>
    </div>
  </div>
  {#if view.status === 'error'}<div role="alert">
      {t('Unable to generate scramble.')}
      <button onclick={() => void queue.next()}>{t('Retry')}</button>
    </div>{/if}
  {#if finished}<div class="both-ready">
      {last ? outcome(last) : t('Round Finished')}
      {#if champion >= 0}<Button onclick={() => summary.showModal()}>
          {t('Match Summary')}
        </Button>{/if}
    </div>
  {:else if active && active.go !== null}<div role="status" class="both-ready">
      {cue(active, now)}
    </div>
  {:else if bothReady}<div class="both-ready" role="status">
      {t('Both Players Ready')}
    </div>{/if}
  {#if race && inputs.some((input) => input !== 'smart')}<p
      style="text-align:center"
    >
      {t('Early turns cannot be detected on a regular cube.')}
    </p>{/if}
  <!-- Reattaching cubing.js scene elements creates an extra camera. Swap visually only. -->
  <div class={['arena', { swapped }]}>
    {#each players as player (player.id)}
      <BattlePlayer
        input={inputs[player.id - 1]!}
        timer={timers[player.id - 1]!}
        {race}
        keyLabel={keys[player.id - 1]!}
        {locked}
        changeMode={(v) => changeMode(player.id - 1, v)}
        onpointer={(e) => handlePointer(player.id - 1, e)}
        armed={armed[player.id - 1]! && !active?.lanes[player.id - 1]?.dnf}
        confirmed={!active && confirmed[player.id - 1]!}
        manualInspection={!race && inspection}
        bind:name={names[player.id - 1]!}
        winner={last?.winner === player.id - 1}
        lane={active?.lanes[player.id - 1]?.readyMs === null
          ? undefined
          : active?.lanes[player.id - 1]}
        inspecting={inspection && !race}
        {now}
        {...player}
        loading={view.status === 'loading'}
        onScrambleCue={(cue, ratio) =>
          playBattleScrambleCue(player.id, cue, ratio)}
      />
    {/each}
  </div>

  {#if failed || pending.length}<p role="alert">
      {t('Battle history unavailable')}
      <button
        onclick={() => {
          if (failed) void load();
          for (const row of pending) void save(row);
        }}
      >
        {t('Retry')}
      </button>
    </p>{/if}
  <details>
    <summary>
      <History size={17} />{t('Match history')}
      <small>{history.length}</small><ChevronDown size={18} />
    </summary>

    {#each history as row (row.id)}
      <details class="entry">
        <summary>
          <b>{t('Round')} {row.round}</b>
          {#each row.results as v, i (i)}<span>
              {row.names[i]} · {time(v)}
            </span>{/each}
          <strong>{outcome(row)}</strong>
        </summary>
        <p>{new Date(row.created).toLocaleString()} · {row.format}</p>
        <code>{row.scramble}</code>
        {#each row.results as v, i (i)}
          <p>
            {row.names[i]} · {time(v)} · {v.method === 'keyboard'
              ? t('Keyboard')
              : v.method === 'timer'
                ? t('Bluetooth Timer')
                : t('Smart Cube')}
            {#if v.moves != null && v.tps != null}
              · {t('Moves')} {v.moves} · TPS {v.tps.toFixed(2)}{/if}
            {v.early ? t('Early start') : ''}
          </p>
        {/each}
      </details>
    {:else}<p>{t('No rounds yet')}</p>{/each}
  </details>
</div>

<dialog bind:this={summary} aria-label={t('Match Summary')}>
  <h2>{t('Match Summary')}</h2>
  <h3>
    ★ {champion >= 0 ? display(champion) : ''} · {totals[0]!.wins} – {totals[1]!
      .wins}
  </h3>
  <div class="results">
    {#each totals as v, i (i)}
      <div>
        <b>{display(i)}</b>
        <p>{t('Best')}: {v.best}</p>
        <p>{t('Mean')}: {v.mean}</p>
        <p>{t('Average TPS')}: {v.tps}</p>
        <p>{t('Average moves')}: {v.moves}</p>
        <p>{t('Win rate')}: {v.rate}%</p>
      </div>
    {/each}
  </div>
  <div class="actions">
    <Button onclick={() => restart(false)}>{t('Rematch')}</Button>
    <Button variant="outline" onclick={() => restart(true)}>
      {t('New Match')}
    </Button>
    <Button variant="ghost" onclick={() => summary.close()}>
      {t('Close')}
    </Button>
  </div>
</dialog>
<dialog bind:this={settings} aria-label={t('Match settings')}>
  <div class="dialog-header">
    <h2>{t('Match settings')}</h2>
    <button
      class="dialog-close"
      aria-label={t('Close')}
      onclick={() => settings.close()}
    >
      <X size={18} />
    </button>
  </div>
  <label>
    {t('Match format')}<select
      disabled={locked || rows.length > 0}
      bind:value={format}
    >
      {#each formats as value (value)}<option {value}>
          {label(value)}
        </option>{/each}
    </select>
  </label>
  {#if format === 'target'}
    <label>
      {t('Target wins')}<input
        type="number"
        disabled={locked || rows.length > 0}
        min="1"
        step="1"
        value={target}
        onchange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (Number.isSafeInteger(n) && n > 0) target = n;
          e.currentTarget.value = String(target);
        }}
      />
    </label>
  {/if}
  <label>
    Inspection 15s<input
      disabled={locked}
      type="checkbox"
      bind:checked={inspection}
    />
  </label><label>
    {t('Race start')}<input
      type="checkbox"
      disabled={locked}
      bind:checked={race}
    />
  </label>

  {#each players as p, i (p.id)}
    <label>
      {t('Timer key')} · {display(i)}
      <select disabled={locked} bind:value={keys[i]}>
        {#each choices as k (k)}<option value={k} disabled={keys[1 - i] === k}>
            {k}
          </option>{/each}
      </select>
    </label>
  {/each}
  <div class="actions">
    <Button
      variant="outline"
      onclick={() => {
        swapped = !swapped;
        settings.close();
      }}
    >
      <ArrowLeftRight />{t('Swap players')}
    </Button>
    <Button variant="ghost" onclick={reset}>
      <RotateCcw />{t('Reset match')}
    </Button>
  </div>
</dialog>

<style>
  .scoreboard strong span {
    font: inherit;
    color: inherit;
  }
  @media (prefers-reduced-motion: no-preference) {
    .bump {
      animation: point 0.35s ease-out;
    }
  }
  @keyframes point {
    50% {
      transform: scale(1.28);
    }
  }
  .entry {
    margin: 0;
    padding: 6px 0;
    overflow-wrap: anywhere;
  }
  .entry summary,
  .actions {
    flex-wrap: wrap;
  }
  .entry summary {
    justify-content: space-between;
  }
  .entry strong,
  h3 {
    color: var(--green);
  }
  h3 {
    font-size: 1.3rem;
    margin-block: 12px;
    overflow-wrap: anywhere;
  }
  .results {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    overflow-wrap: anywhere;
    margin-bottom: 18px;
  }

  :global(
    .app-shell[data-custom-background]:has(.battle-page) .ambient-bg
  )::after {
    content: '';
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--background) 66%, transparent);
    pointer-events: none;
  }
  .both-ready {
    text-align: center;
    color: var(--green);
    font-weight: 650;
    padding-bottom: 6px;
  }
  .arena.swapped :global(.side:first-of-type) {
    order: 1;
  }
  .battle {
    --blue: light-dark(#205ec3, #77b6ff);
    max-width: 1800px;
    margin: auto;
    display: flex;
    flex-direction: column;
    min-height: calc(100dvh - 94px);
  }
  .match-bar {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding: clamp(12px, 2.5vh, 32px) 0;
  }
  h1,
  .tools,
  .scoreboard,
  summary,
  .actions,
  label {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  h1 {
    font-weight: 600;
    font-size: 1.1rem;
  }
  h1 :global(svg) {
    color: var(--accent);
  }
  small {
    background: var(--muted);
    color: var(--muted-foreground);
    padding: 2px 8px;
    border-radius: 8px;
    font: 500 12px var(--mono);
  }
  .tools {
    justify-self: end;
    gap: 4px;
  }
  .scoreboard {
    justify-content: center;
    gap: clamp(18px, 2.6vw, 44px);
    text-align: center;
  }
  .scoreboard strong {
    font: 650 clamp(34px, 5.2vh, 58px)/1 var(--mono);
  }
  .scoreboard b,
  .scoreboard span {
    display: block;
  }
  .scoreboard b {
    font-size: 14px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .scoreboard span,
  p {
    font-size: 13px;
    color: var(--muted-foreground);
  }
  .arena {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    position: relative;
    flex: 1;
    background: linear-gradient(var(--border), var(--border)) center/1px 100%
      no-repeat;
  }
  details {
    border-top: 1px solid var(--border);
    margin-top: 16px;
  }
  summary {
    cursor: pointer;
    min-height: 48px;
    font-weight: 550;
    font-size: 14px;
  }
  summary :global(svg:last-child) {
    margin-left: auto;
    transition: transform var(--fast);
  }
  details[open] summary :global(svg:last-child) {
    transform: rotate(180deg);
  }
  p {
    text-align: center;
    padding: 12px 0;
  }
  label {
    justify-content: space-between;
    margin-top: 18px;
  }
  select,
  input[type='number'] {
    background: var(--muted);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 9px;
    max-width: 55%;
  }
  .actions {
    justify-content: space-between;
    flex-wrap: wrap;
    margin-top: 8px;
  }
  @media (max-width: 1000px) {
    .battle {
      min-height: calc(100dvh - 154px - env(safe-area-inset-bottom));
    }
  }
  @media (max-width: 760px) {
    .tools span,
    h1 small {
      display: none;
    }
    .tools :global(button) {
      padding: 0;
      width: 38px;
    }
    h1 {
      font-size: 0;
      gap: 0;
    }
    .scoreboard {
      gap: 12px;
    }
    .scoreboard span {
      font-size: 11px;
    }
    .scoreboard b {
      font-size: 12px;
    }
    .match-bar {
      padding: 12px 0;
    }
    .tools {
      gap: 0;
    }
    .arena {
      margin-inline: -10px;
    }
  }
  @media (max-width: 480px) {
    h1 {
      display: none;
    }
    .scoreboard {
      grid-column: 2;
    }
    .match-bar {
      position: relative;
    }
    .tools :global(button:first-child) {
      position: absolute;
      left: 0;
    }
  }
  @media (max-height: 680px) {
    .match-bar {
      padding-block: 5px;
    }
    details {
      margin-top: 5px;
    }
    summary {
      min-height: 40px;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .battle {
      position: relative;
      min-height: calc(100dvh - 54px);
    }
    .match-bar {
      padding: 0;
      min-height: 42px;
    }
    .scoreboard strong {
      font-size: clamp(28px, 9vh, 40px);
    }
    .tools span,
    h1 small {
      display: none;
    }
    .tools :global(button) {
      padding: 0;
      width: 38px;
    }
    /* Status pill floats over the arena so it never pushes the two halves down. */
    .both-ready {
      position: absolute;
      top: 44px;
      left: 50%;
      translate: -50% 0;
      z-index: 3;
      padding: 2px 12px;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: color-mix(in srgb, var(--surface) 90%, transparent);
      font-size: 13px;
      white-space: nowrap;
    }
    .arena {
      min-height: 0;
    }
    /* Mirror the visually right-hand player so both cubes sit on the outer edges. */
    .arena:not(.swapped) :global(.side.orange),
    .arena.swapped :global(.side:not(.orange)) {
      --cols: minmax(0, 1.15fr) minmax(0, 1fr);
      --model-col: 2;
      --info-col: 1;
    }
    details {
      margin-top: 0;
    }
    summary {
      min-height: 34px;
      font-size: 13px;
    }
  }
</style>
