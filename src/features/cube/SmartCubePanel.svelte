<script lang="ts">
  import {
    Battery,
    Bluetooth,
    BluetoothConnected,
    Check,
    ChevronDown,
    Compass,
    Copy,
    LoaderCircle,
    RefreshCw,
    RotateCcw,
    TriangleAlert,
    Unplug,
    X,
  } from '@lucide/svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  import { scrambleProgress } from '../../core/cube/scramble-feedback';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import type { SmartCubeController } from './smart-cube.svelte';

  const BT_INTERNALS_URL = 'chrome://bluetooth-internals/#devices';

  type StepIndex = 1 | 2 | 3;
  type StepState = 'pending' | 'active' | 'done' | 'error';

  let {
    cube,
    active,
    focus,
  }: {
    cube: SmartCubeController;
    active: boolean;
    focus: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let macInput = $state('');
  let macInvalid = $state(false);
  let openStep = $state<StepIndex | null>(1);
  let copiedUrl = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  export function open(): void {
    cube.preload();
    macInvalid = false;
    copiedUrl = false;
    openStep = 1;
    dialog.showModal();
  }

  async function copyInternalsUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(BT_INTERNALS_URL);
      copiedUrl = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedUrl = false;
      }, 2200);
    } catch {
      copiedUrl = false;
    }
  }

  $effect(() => {
    return () => clearTimeout(copyTimer);
  });

  $effect(() => {
    if (cube.macPrompt) {
      macInput = cube.macPrompt.savedMac ?? '';
      macInvalid = false;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    }
  });

  const failedStep = $derived.by((): StepIndex | null => {
    switch (cube.errorCode) {
      case 'UNSUPPORTED':
      case 'UNSUPPORTED_DEVICE':
      case 'CONNECTION_FAILED':
        return 2;
      case 'MAC_REQUIRED':
        return 3;
      default:
        return null;
    }
  });

  $effect(() => {
    if (cube.status === 'connecting') {
      openStep =
        cube.connectStage === 'pairing' || cube.connectStage === 'mac' ? 3 : 2;
    } else if (failedStep !== null) {
      openStep = failedStep;
    }
  });

  function stepState(step: StepIndex): StepState {
    if (cube.status === 'connecting') {
      if (step === 1) return 'done';
      if (step === 2) {
        return cube.connectStage === 'pairing' || cube.connectStage === 'mac'
          ? 'done'
          : 'active';
      }
      return cube.connectStage === 'pairing' || cube.connectStage === 'mac'
        ? 'active'
        : 'pending';
    }
    if (failedStep !== null) {
      if (step < failedStep) return 'done';
      if (step === failedStep) return 'error';
      return 'pending';
    }
    return 'pending';
  }

  function toggleStep(step: StepIndex): void {
    openStep = openStep === step ? null : step;
  }

  const stepperItems = $derived(
    ([1, 2, 3] as const).map((step) => ({
      step,
      state: stepState(step),
      expanded: openStep === step,
    })),
  );

  const errorMessage = $derived.by(() => {
    switch (cube.errorCode) {
      case 'UNSUPPORTED':
        return t(
          'Web Bluetooth is not available. Use Chrome or Edge over HTTPS or localhost (or Bluefy on iOS).',
        );
      case 'MAC_REQUIRED':
        return t('Could not determine cube MAC address. Connection cancelled.');
      case 'UNSUPPORTED_DEVICE':
        return t('Unsupported Bluetooth cube model.');
      case 'CONNECTION_FAILED':
        return t(
          'Bluetooth connection failed. Wake the cube by turning a face and retry.',
        );
      default:
        return '';
    }
  });

  const phaseLabel = $derived.by(() => {
    if (!cube.connected) return t('Disconnected');
    switch (cube.scrambleState.phase) {
      case 'SYNCING':
        return t('Syncing cube…');
      case 'UNSOLVED':
        return t('Solve or reset cube to follow scramble');
      case 'SCRAMBLING':
        return (
          t('Follow scramble on cube') +
          ` (${scrambleProgress(cube.scrambleState).completed}/${cube.scrambleState.moves.length})`
        );
      case 'READY':
        return t('Scrambled · Turn cube to start');
    }
  });
</script>

<dialog
  bind:this={dialog}
  class="panel solve-dialog smart-cube-dialog"
  aria-label={t('Smart cube')}
  onclose={() => {
    if (cube.macPrompt) cube.cancelMacPrompt();
    focus();
  }}
  onclick={(e) => {
    if (e.target === e.currentTarget && !cube.macPrompt) dialog.close();
  }}
>
  <div class="dialog-header">
    <div class="dialog-title-group">
      <span
        class={[
          'smart-connect-icon',
          {
            'is-connecting': cube.status === 'connecting',
            'is-online': cube.connected,
          },
        ]}
        aria-hidden="true"
      >
        {#if cube.connected}
          <BluetoothConnected size={21} />
        {:else}
          <Bluetooth size={21} />
        {/if}
      </span>
      <h2>{cube.connected ? t('Smart cube') : t('Connect GAN Cube')}</h2>
      <span
        class={[
          'count-badge',
          'smart-status-pill',
          {
            'is-online': cube.connected,
            'is-connecting': cube.status === 'connecting',
          },
        ]}
      >
        {cube.status === 'connecting'
          ? t('Connecting…')
          : cube.connected
            ? t('Connected')
            : t('Disconnected')}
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

  {#if cube.connected}
    <div class="smart-body">
      {#if cube.syncTimedOut}
        <p class="smart-alert" role="status">
          <TriangleAlert size={15} /><span>
            {t('Waiting for cube state… Turn any face or change MAC if stuck.')}
          </span>
        </p>
      {/if}

      <div class="detail-meta smart-meta">
        <div class="detail-meta-item">
          <span>GAN</span>
          <b>
            {cube.deviceName}{cube.hardwareName &&
            cube.hardwareName !== cube.deviceName
              ? ` (${cube.hardwareName})`
              : ''}
          </b>
        </div>
        <div class="detail-meta-item">
          <span>{t('Battery')}</span>
          <b class="smart-battery">
            <Battery size={14} />{cube.batteryLevel !== null
              ? `${cube.batteryLevel}%`
              : '—'}
          </b>
        </div>
        <div class="detail-meta-item">
          <span>{t('MAC address')}</span>
          <b class="smart-mono">{cube.deviceMac || '—'}</b>
        </div>
        <div class="detail-meta-item">
          <span>{t('Firmware')}</span>
          <b class="smart-mono">
            {cube.hardwareVersion || cube.softwareVersion
              ? `HW ${cube.hardwareVersion || '?'} · SW ${cube.softwareVersion || '?'}`
              : '—'}
          </b>
        </div>
        <div class="detail-meta-item">
          <span>{t('Last move')}</span>
          <b class="smart-mono">
            {cube.lastMoveText || '—'}{cube.packetCount > 0
              ? ` (${cube.packetCount} pkt)`
              : ''}
          </b>
        </div>
      </div>

      <p class="smart-phase-note" role="status">
        <BluetoothConnected size={15} />
        <span>{phaseLabel}</span>
      </p>

      <div class="smart-actions-row">
        <Button
          variant="outline"
          disabled={active}
          onclick={() => void cube.resetSolved()}
        >
          <RotateCcw size={14} />{t('Reset cube')}
        </Button>
        <Button variant="outline" onclick={() => cube.resetGyro()}>
          <Compass size={14} />{t('Reset gyro')}
        </Button>
        <Button
          variant="outline"
          disabled={active}
          onclick={() => void cube.refreshState()}
        >
          <RefreshCw size={14} />{t('Sync state')}
        </Button>
        <Button
          variant="ghost"
          disabled={active}
          onclick={() => void cube.forgetMacAndDisconnect()}
        >
          {t('Change MAC')}
        </Button>
      </div>

      <label class="inspect-toggle smart-gyro-toggle">
        <input
          type="checkbox"
          checked={cube.gyroEnabled}
          onchange={(e) => cube.setGyroEnabled(e.currentTarget.checked)}
        />
        <span>
          {t('Gyro tracking')}{cube.gyroActive ? ' · Live' : ''}
        </span>
      </label>

      <div class="dialog-footer">
        <button
          type="button"
          class="btn-danger-ghost"
          disabled={active}
          onclick={() => void cube.disconnect()}
        >
          <Unplug size={14} />{t('Disconnect')}
        </button>
        <button type="button" onclick={() => dialog.close()}>
          {t('Close')}
        </button>
      </div>
    </div>
  {:else}
    <div class="smart-body">
      {#if errorMessage}
        <p class="smart-alert" role="alert">
          <TriangleAlert size={15} /><span>{errorMessage}</span>
        </p>
      {/if}
      {#if cube.disconnectedDuringAttempt}
        <p class="smart-alert" role="alert">
          <TriangleAlert size={15} /><span>
            {t('Cube disconnected during attempt.')}
          </span>
        </p>
      {/if}

      <div class="smart-connect-intro">
        <p class="smart-connect-heading">{t('Your cube, live on screen')}</p>

        <ol class="smart-stepper" data-testid="smart-live-stepper">
          {#each stepperItems as { step, state, expanded } (step)}
            <li
              class={['smart-step', `is-${state}`, { 'is-open': expanded }]}
              data-step={step}
              data-step-state={state}
            >
              <button
                type="button"
                class="smart-step-trigger"
                aria-expanded={expanded}
                onclick={() => toggleStep(step)}
              >
                <span class="smart-step-badge" aria-hidden="true">
                  {#if state === 'done'}
                    <Check size={14} strokeWidth={2.5} />
                  {:else if state === 'active'}
                    <LoaderCircle size={14} class="spin" />
                  {:else if state === 'error'}
                    <TriangleAlert size={13} />
                  {:else}
                    {step}
                  {/if}
                </span>

                <span class="smart-step-label">
                  {#if step === 1}
                    {t('Turn a face to wake your cube')}
                  {:else if step === 2}
                    {t('Choose your GAN in the Bluetooth window')}
                  {:else}
                    {t('Select Pair to connect')}
                  {/if}
                </span>

                {#if step === 2 && cube.pendingDeviceName}
                  <span class="smart-step-device">
                    {cube.pendingDeviceName}
                  </span>
                {/if}

                <ChevronDown
                  size={14}
                  class="smart-step-chevron"
                  aria-hidden="true"
                />
              </button>

              {#if expanded && !(step === 3 && cube.macPrompt)}
                <div class="smart-step-detail">
                  {#if step === 1}
                    <p>
                      {t(
                        'BLE wakes on any turn. Close CubeStation on your phone if the cube does not appear.',
                      )}
                    </p>
                  {:else if step === 2}
                    <p>
                      {state === 'active'
                        ? t(
                            'Waiting for you to pick a GAN cube in the browser popup…',
                          )
                        : t(
                            'Works in Chrome or Edge (desktop/Android), or Bluefy on iPhone/iPad.',
                          )}
                    </p>
                    {#if state === 'error' && cube.errorCode !== 'UNSUPPORTED'}
                      <button
                        type="button"
                        class="smart-inline-btn"
                        disabled={active || cube.status === 'connecting'}
                        onclick={() => void cube.connect()}
                      >
                        <RefreshCw size={12} />{t('Retry')}
                      </button>
                    {/if}
                  {:else if state === 'active'}
                    <p role="status">
                      {t(
                        'Establishing encrypted BLE link and syncing 54 facelets…',
                      )}
                    </p>
                  {:else}
                    <p>
                      {t(
                        'If prompted for a MAC address, open this in Chrome to inspect your cube:',
                      )}
                    </p>
                    <div class="smart-url-chip">
                      <code>{BT_INTERNALS_URL}</code>
                      <button
                        type="button"
                        class="smart-copy-chip"
                        onclick={() => void copyInternalsUrl()}
                      >
                        {#if copiedUrl}
                          <Check size={12} />{t('Copied')}
                        {:else}
                          <Copy size={12} />{t('Copy URL')}
                        {/if}
                      </button>
                    </div>
                    {#if state === 'error'}
                      <button
                        type="button"
                        class="smart-inline-btn"
                        disabled={active || cube.status === 'connecting'}
                        onclick={() => void cube.connect()}
                      >
                        <RefreshCw size={12} />{t('Retry')}
                      </button>
                    {/if}
                  {/if}
                </div>
              {/if}
            </li>
          {/each}
        </ol>
      </div>

      {#if cube.macPrompt}
        <form
          class="smart-mac-form"
          onsubmit={(e) => {
            e.preventDefault();
            if (!normalizeMacAddress(macInput)) {
              macInvalid = true;
              return;
            }
            macInvalid = false;
            cube.submitMacPrompt(macInput);
          }}
        >
          <p class="smart-mac-title">
            <strong>{cube.macPrompt.deviceName}</strong> · {t(
              'Enter cube MAC address',
            )}
          </p>
          <p class="detail-note">
            {t(
              'Browser could not read the MAC address automatically. Enter the 6-byte MAC (e.g. AA:BB:CC:DD:EE:FF) shown in CubeStation or chrome://bluetooth-internals/#devices.',
            )}
          </p>
          <div class="smart-url-chip">
            <code>{BT_INTERNALS_URL}</code>
            <button
              type="button"
              class="smart-copy-chip"
              onclick={() => void copyInternalsUrl()}
            >
              {#if copiedUrl}
                <Check size={13} />{t('Copied')}
              {:else}
                <Copy size={13} />{t('Copy URL')}
              {/if}
            </button>
          </div>
          <label class="detail-field">
            {t('MAC address')}
            <input
              type="text"
              placeholder="AA:BB:CC:DD:EE:FF"
              autocomplete="off"
              spellcheck="false"
              bind:value={macInput}
              oninput={() => {
                if (macInvalid) macInvalid = false;
              }}
            />
          </label>
          {#if macInvalid}
            <p class="smart-alert" role="alert">
              <TriangleAlert size={14} />{t('Invalid MAC address format.')}
            </p>
          {/if}
          <div class="dialog-footer">
            <button type="button" onclick={() => cube.cancelMacPrompt()}>
              {t('Cancel')}
            </button>
            <button type="submit" class="primary">{t('Confirm')}</button>
          </div>
        </form>
      {:else}
        <details class="smart-supported-models">
          <summary>{t('Supported GAN models')}</summary>
          <p class="detail-note">
            GAN Gen2 / Gen3 / Gen4 (GAN i4, i Carry, GAN12 ui, GAN14 ui, 356
            i3…) · Web Bluetooth BLE
          </p>
        </details>

        <div class="dialog-footer">
          <button type="button" onclick={() => dialog.close()}>
            {t('Close')}
          </button>
          <button
            type="button"
            class="primary smart-connect-btn"
            disabled={cube.status === 'connecting' || active}
            onpointerenter={() => cube.preload()}
            onclick={async () => {
              await cube.connect();
            }}
          >
            {#if cube.status === 'connecting'}
              <LoaderCircle size={15} class="spin" />{t('Waiting for pairing…')}
            {:else}
              <Bluetooth size={15} />{errorMessage
                ? t('Retry connection')
                : t('Connect GAN Cube')}
            {/if}
          </button>
        </div>
      {/if}
    </div>
  {/if}
</dialog>
