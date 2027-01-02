<script lang="ts">
  import {
    X,
    SlidersHorizontal,
    Timer,
    Eye,
    Shuffle,
    ChartNoAxesColumn,
    Palette,
    Keyboard,
    Database,
    Cat,
    Info,
  } from '@lucide/svelte';
  import {
    holds,
    initial,
    HEX_COLOR_RE,
    type Preferences,
  } from '../data/database';
  import type { Practice } from '../features/practice.svelte';
  import { t, type Message } from './i18n.svelte';
  import { label } from '../core/statistics';
  import BackgroundSettings from '../features/background/BackgroundSettings.svelte';
  import type { BackgroundLibrary } from '../features/background/library.svelte';
  import CatPetSettings from '../features/cat-pet/CatPetSettings.svelte';
  import type { CatPetPreferences } from '../features/cat-pet/cat-pet.svelte';
  import DataPanel from './DataPanel.svelte';
  import InstallApp from './InstallApp.svelte';
  import ThirdPartyLicenses from './ThirdPartyLicenses.svelte';
  import { revealTheme } from './theme-transition';
  import { supportsWakeLock } from '../adapters/wake-lock';
  const wakeLockSupported = supportsWakeLock();
  let {
    store,
    backgrounds,
    catPet,
    backgroundPreview = $bindable(false),
    panelTransparencyPreview = $bindable<number | null | undefined>(undefined),
    playBackground,
    dimBackground,
    focus,
    navigate,
  }: {
    store: Practice;
    backgrounds: BackgroundLibrary;
    catPet: CatPetPreferences;
    backgroundPreview: boolean;
    panelTransparencyPreview?: number | null | undefined;
    playBackground: boolean;
    dimBackground: boolean;
    focus: () => void;
    navigate: (view: 'timer' | 'history' | 'stats') => void;
  } = $props();
  type ColorKey = 'timerColor' | 'scrambleColor';
  let dialog: HTMLDialogElement;
  let draft = $state<Preferences>({ ...initial });
  let hexText = $state<Record<ColorKey, string>>({
    timerColor: '',
    scrambleColor: '',
  });
  let reset = $state(false);
  let working = $state(false);
  let startExport = $state(false);
  const colorPresets = [
    '#f4f4f5',
    '#a78bfa',
    '#5eead4',
    '#38bdf8',
    '#fbbf24',
    '#fb7185',
    '#a3e635',
    '#172034',
  ] as const;
  const resolveTheme = (theme: Preferences['theme']) =>
    theme === 'system'
      ? matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;
  const draftTheme = $derived(resolveTheme(draft.theme));
  const defaultTextColor = $derived(
    draftTheme === 'light' ? '#172034' : '#f4f4f5',
  );
  const defaultPanelTransparency = $derived(
    backgrounds.active
      ? draftTheme === 'light'
        ? 39
        : 48
      : draftTheme === 'light'
        ? 8
        : 12,
  );
  const shownPanelTransparency = $derived(
    draft.panelTransparency ?? defaultPanelTransparency,
  );
  function setColor(key: ColorKey, color: string | null) {
    draft[key] = color;
    hexText[key] = color ?? '';
  }
  function onHexInput(key: ColorKey, raw: string) {
    hexText[key] = raw;
    const trimmed = raw.trim();
    if (!trimmed) {
      draft[key] = null;
      return;
    }
    const candidate = trimmed.startsWith('#') ? trimmed : '#' + trimmed;
    if (HEX_COLOR_RE.test(candidate)) {
      draft[key] = candidate.toLowerCase();
    }
  }
  function onHexBlur(key: ColorKey) {
    hexText[key] = draft[key] ?? '';
  }
  const tabs = [
    ['General', SlidersHorizontal],
    ['Data & backup', Database],
    ['Timer', Timer],
    ['Inspection', Eye],
    ['Scramble', Shuffle],
    ['Statistics', ChartNoAxesColumn],
    ['Appearance', Palette],
    ['Cat Pet', Cat],
    ['Shortcuts', Keyboard],
    ['About', Info],
  ] as const;
  let section = $state<string>('General');
  $effect(() => {
    const previewing = section === 'Appearance' && !reset;
    backgroundPreview = previewing;
    panelTransparencyPreview = previewing ? draft.panelTransparency : undefined;
  });
  const metrics = [3, 5, 12, 50, 100] as const;
  const modes = ['Full precision', 'Tenths', 'Seconds', 'Hidden'] as const;
  const shortcuts = [
    ['Space', 'Hold and release · stop'],
    ['F', 'Focus Mode'],
    ['N', 'Next scramble'],
    ['M', 'Manual entry'],
    ['S', 'Settings'],
    ['?', 'Shortcuts'],
    ['Esc', 'Close or exit focus'],
  ] as const;
  type Flag = {
    [K in keyof Preferences]: Preferences[K] extends boolean ? K : never;
  }[keyof Preferences];
  function syncDraft() {
    const options = store.options;
    draft = { ...initial };
    for (const k of Object.keys(initial) as (keyof Preferences)[])
      Object.assign(draft, { [k]: options[k] });
    draft.metrics = [...options.metrics];
    hexText = {
      timerColor: options.timerColor ?? '',
      scrambleColor: options.scrambleColor ?? '',
    };
  }
  export function open(help = false, data = false, exportBackup = false) {
    startExport = exportBackup;
    syncDraft();
    reset = false;
    section = help ? 'Shortcuts' : data ? 'Data & backup' : 'General';
    dialog.showModal();
    requestAnimationFrame(() =>
      dialog
        .querySelector('nav [aria-pressed=true]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    );
  }
  function apply(button: HTMLElement, clear = false) {
    const changes: Partial<Preferences> = {};
    const current = store.options;
    const values = $state.snapshot(draft);
    for (const k of Object.keys(initial) as (keyof Preferences)[]) {
      if (
        k === 'metrics'
          ? values.metrics.join() !== current.metrics.join()
          : values[k] !== current[k]
      )
        Object.assign(changes, { [k]: values[k] });
    }
    const next = clear ? initial : values;
    const save = () => store.preferences(clear ? {} : changes, clear);
    const saved =
      resolveTheme(current.theme) === resolveTheme(next.theme)
        ? save()
        : revealTheme(button, current.reduced || next.reduced, save);
    void saved.then(focus);
    dialog.close();
  }
</script>

{#snippet toggle(key: Flag, text: Message | 'Inspection')}
  <label class="setting">
    {text === 'Inspection' ? text : t(text)}<input
      type="checkbox"
      bind:checked={draft[key]}
    />
  </label>
{/snippet}
{#snippet colorPicker(
  key: ColorKey,
  labelText: Message,
  previewLabel: Message,
  previewText: string,
)}
  <div class="setting custom-color-setting">
    <div class="custom-color-row">
      <span>{t(labelText)}</span>
      <div class="custom-color-controls">
        <input
          type="color"
          class="custom-color-picker"
          aria-label={t(labelText)}
          value={draft[key] ?? defaultTextColor}
          oninput={(event) =>
            setColor(key, event.currentTarget.value.toLowerCase())}
        />
        <input
          type="text"
          class="custom-hex-input"
          aria-label={t('Hex color')}
          maxlength="7"
          spellcheck="false"
          placeholder={t('Default')}
          value={hexText[key]}
          oninput={(event) => onHexInput(key, event.currentTarget.value)}
          onblur={() => onHexBlur(key)}
        />
        <button
          type="button"
          class="custom-color-reset"
          disabled={draft[key] === null}
          onclick={() => setColor(key, null)}
        >
          {t('Default')}
        </button>
      </div>
    </div>
    <div
      class="custom-color-presets"
      role="group"
      aria-label={t('Color presets')}
    >
      {#each colorPresets as color (color)}
        <button
          type="button"
          class="color-swatch"
          style:--swatch={color}
          aria-label={color}
          aria-pressed={draft[key] === color}
          title={color}
          onclick={() => setColor(key, color)}
        ></button>
      {/each}
    </div>
    <div
      class={['custom-color-preview', { 'is-timer': key === 'timerColor' }]}
      data-preview-theme={draftTheme}
      data-preview-font={key === 'timerColor' ? draft.font : undefined}
      aria-label={t(previewLabel)}
    >
      <p
        style:font-size={key === 'scrambleColor'
          ? draft.scrambleSize + 'px'
          : undefined}
        style:color={draft[key] ?? undefined}
      >
        {previewText}
      </p>
    </div>
  </div>
{/snippet}
<dialog
  class="settings"
  aria-label={t('Settings')}
  bind:this={dialog}
  oncancel={(e) => {
    if (working || backgrounds.busy) e.preventDefault();
  }}
  onclose={() => (section = 'General')}
>
  <header>
    <h2>{t('Settings')}</h2>
    <button
      disabled={working || backgrounds.busy}
      aria-label={t('Close')}
      onclick={() => dialog.close()}
    >
      <X size={19} />
    </button>
  </header>
  {#if reset}<div class="confirm">
      {t('Restore defaults? Solves and sessions will be kept.')}
    </div>
    <footer>
      <button onclick={() => (reset = false)}>{t('Cancel')}</button><button
        class="primary"
        onclick={(event) => apply(event.currentTarget, true)}
      >
        {t('Reset')}
      </button>
    </footer>
  {:else}
    <div class="settings-content">
      <nav>
        {#each tabs as [name, Icon] (name)}<button
            aria-pressed={section === name}
            disabled={working || backgrounds.busy}
            onclick={() => (section = name)}
          >
            <Icon size={17} />{name === 'Timer' ||
            name === 'Inspection' ||
            name === 'Scramble'
              ? name
              : t(name)}
          </button>{/each}
      </nav>
      <div class="options">
        {#key section}
          <div class="settings-section-body">
            {#if section === 'Data & backup'}
              <DataPanel
                {startExport}
                onImported={(view) => {
                  dialog.close();
                  navigate(view);
                  focus();
                }}
                {store}
                bind:working
                bind:days={draft.reminderDays}
                {syncDraft}
              />
            {:else if section === 'General'}
              <InstallApp />
              <label class="setting">
                {t('Theme')}<select bind:value={draft.theme}>
                  <option value="dark">{t('Dark')}</option><option
                    value="light"
                  >
                    {t('Light')}
                  </option><option value="system">{t('System')}</option>
                </select>
              </label>
              <label class="setting">
                {t('Language')}<select bind:value={draft.language}>
                  <option value="vi">Tiếng Việt</option><option value="en">
                    English
                  </option>
                </select>
              </label>
              {@render toggle('hints', 'Show hints')}{@render toggle(
                'pb',
                'PB notifications',
              )}{@render toggle('reduced', 'Reduce motion')}
              <label class="setting">
                {t('Keep screen awake')}<input
                  type="checkbox"
                  disabled={!wakeLockSupported}
                  title={wakeLockSupported
                    ? undefined
                    : t('Screen Wake Lock is not supported in this browser.')}
                  bind:checked={draft.keepAwake}
                />
              </label>
            {:else if section === 'Timer'}
              <label class="setting">
                {t('Hold duration')}<select bind:value={draft.holdDurationMs}>
                  {#each holds as n (n)}<option value={n}>{n} ms</option>{/each}
                </select>
              </label>
              <label class="setting">
                {t('Precision')}<select bind:value={draft.precision}>
                  <option value={2}>0.01s</option><option value={3}>
                    0.001s
                  </option>
                </select>
              </label>
              <label class="setting">
                {t('Timer scale')} · {draft.scale}%<input
                  type="range"
                  min="70"
                  max="125"
                  step="5"
                  bind:value={draft.scale}
                />
              </label>
              <label class="setting">
                {t('Timer font')}<select bind:value={draft.font}>
                  <option value="mono">Geist Mono</option><option value="sans">
                    Geist
                  </option>
                </select>
              </label>
              {@render colorPicker(
                'timerColor',
                'Timer color',
                'Timer preview',
                draft.precision === 3 ? '12.345' : '12.34',
              )}
              <label class="setting">
                {t('While solving')}<select bind:value={draft.mode}>
                  {#each ['full', 'tenths', 'seconds', 'hidden'] as mode, i (mode)}<option
                      value={mode}
                    >
                      {t(modes[i]!)}
                    </option>{/each}
                </select>
              </label>
              {@render toggle('autoFocus', 'Auto Focus')}{@render toggle(
                'quick',
                'Quick actions',
              )}
              <h3>{t('Smart cube reconstruction')}</h3>
              {@render toggle('reconstruction', 'Save solve reconstructions')}
              <label class="setting">
                {t('Include gyro')}<input
                  type="checkbox"
                  disabled={!draft.reconstruction}
                  bind:checked={draft.reconstructionGyro}
                />
              </label>
              <p class="setting-note">
                {t(
                  'Moves are saved with each smart cube solve. Gyro uses about 2–4 KB more per solve; cubes without gyro are saved without it. A Bluetooth resync during a solve cancels that reconstruction.',
                )}
              </p>
            {:else if section === 'Inspection'}
              {@render toggle(
                'smartInspectionEnabled',
                'Smart cube inspection',
              )}
              {@render toggle(
                'inspectionEnabled',
                'Inspection',
              )}{@render toggle('inspectionSoundEnabled', 'Sound at 8 / 12s')}
              <label class="setting">
                {t('Volume')} · {draft.volume}%<input
                  type="range"
                  min="0"
                  max="100"
                  bind:value={draft.volume}
                />
              </label>
              {@render toggle('visual', 'Visual warnings')}{@render toggle(
                'countdown',
                'Countdown',
              )}
            {:else if section === 'Scramble'}
              <label class="setting">
                {t('Move size')} · {draft.scrambleSize}px<input
                  type="range"
                  min="16"
                  max="32"
                  bind:value={draft.scrambleSize}
                />
              </label>
              {@render colorPicker(
                'scrambleColor',
                'Scramble color',
                'Scramble preview',
                "R U R' U' F2 D' L B2 U2 R'",
              )}
              {@render toggle('scrambleSound', 'Smart cube scramble sound')}
              {@render toggle('preview', 'Cube preview')}{@render toggle(
                'focusScramble',
                'Show scramble in Focus Mode',
              )}
            {:else if section === 'Statistics'}
              <h3>{t('Below the timer')}</h3>
              {#each metrics as n (n)}<label class="setting">
                  {label(n)}<input
                    type="checkbox"
                    value={n}
                    bind:group={draft.metrics}
                  />
                </label>{/each}
              {@render toggle('pb', 'PB notifications')}
            {:else if section === 'Appearance'}
              <label class="setting">
                {t('Accent')}<select bind:value={draft.accent}>
                  <option value="lavender">{t('Lavender')}</option><option
                    value="mint"
                  >
                    {t('Mint')}
                  </option><option value="blue">{t('Blue')}</option>
                </select>
              </label>
              {@render toggle('compact', 'Compact layout')}{@render toggle(
                'left',
                'History panel',
              )}{@render toggle('right', 'Right panel')}
              <div
                class="setting custom-color-setting panel-transparency-setting"
              >
                <div class="custom-color-row">
                  <span>
                    {t('Panel transparency')} · {draft.panelTransparency ===
                    null
                      ? `${t('Default')} (${defaultPanelTransparency}%)`
                      : `${draft.panelTransparency}%`}
                  </span>
                  <div
                    class="custom-color-controls panel-transparency-controls"
                  >
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      aria-label={t('Panel transparency')}
                      value={shownPanelTransparency}
                      oninput={(event) => {
                        draft.panelTransparency =
                          event.currentTarget.valueAsNumber;
                      }}
                    />
                    <button
                      type="button"
                      class="custom-color-reset"
                      disabled={draft.panelTransparency === null}
                      onclick={() => {
                        draft.panelTransparency = null;
                      }}
                    >
                      {t('Default')}
                    </button>
                  </div>
                </div>
                <div
                  class="panel-transparency-preview"
                  data-preview-theme={draftTheme}
                  aria-label={t('Panel transparency preview')}
                  style:--preview-panel-opacity={`${100 - shownPanelTransparency}%`}
                  style:--preview-panel-blur={backgrounds.active
                    ? `${(4 * Math.min(1, (100 - shownPanelTransparency) / 52)).toFixed(2)}px`
                    : '0px'}
                >
                  <div class="panel-transparency-card">
                    <span>Timer</span>
                    <strong>12.34</strong>
                  </div>
                  <div class="panel-transparency-card">
                    <span>{t('History')}</span>
                    <strong>#185</strong>
                  </div>
                  <div class="panel-transparency-card">
                    <span>{t('Statistics')}</span>
                    <strong>Ao12</strong>
                  </div>
                </div>
              </div>
              <BackgroundSettings
                library={backgrounds}
                playing={playBackground}
                dimmed={dimBackground}
              />
            {:else if section === 'Cat Pet'}
              <CatPetSettings prefs={catPet} />
            {:else if section === 'About'}
              <ThirdPartyLicenses />
            {:else}
              {#each shortcuts as [key, action] (key)}<div class="setting">
                  {action === 'Focus Mode' ? action : t(action)}<kbd>{key}</kbd>
                </div>{/each}
            {/if}
          </div>
        {/key}
      </div>
    </div>
    <footer>
      <button
        disabled={working || backgrounds.busy}
        onclick={() => (reset = true)}
      >
        {t('Reset settings')}
      </button><button
        disabled={working || backgrounds.busy}
        class="primary"
        onclick={(event) => apply(event.currentTarget)}
      >
        {t('Save')}
      </button>
    </footer>
  {/if}
</dialog>
