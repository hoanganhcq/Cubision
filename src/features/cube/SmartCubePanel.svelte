<script lang="ts">
  import {
    Battery,
    Bluetooth,
    BluetoothConnected,
    Compass,
    LoaderCircle,
    RefreshCw,
    RotateCcw,
    TriangleAlert,
    Unplug,
    X,
  } from '@lucide/svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import type { SmartCubeController } from './smart-cube.svelte';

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

  export function open(): void {
    cube.preload();
    macInvalid = false;
    dialog.showModal();
  }

  $effect(() => {
    if (cube.macPrompt) {
      macInput = cube.macPrompt.savedMac ?? '';
      macInvalid = false;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    }
  });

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
          ` (${cube.scrambleState.completedMoves}/${cube.scrambleState.moves.length})`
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
      <span class="smart-connect-icon" aria-hidden="true">
        <Bluetooth size={22} />
      </span>
      <h2>{cube.connected ? t('Smart cube') : t('Connect GAN Cube')}</h2>
      <span
        class={[
          'count-badge',
          'smart-status-pill',
          { 'is-online': cube.connected },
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
    <div class="smart-body">
      {#if errorMessage}
        <p class="smart-alert" role="alert">
          <TriangleAlert size={15} /><span>{errorMessage}</span>
        </p>
      {/if}
      {#if cube.disconnectedDuringAttempt && !cube.connected}
        <p class="smart-alert" role="alert">
          <TriangleAlert size={15} /><span>
            {t('Cube disconnected during attempt.')}
          </span>
        </p>
      {/if}
      {#if cube.syncTimedOut && cube.connected}
        <p class="smart-alert" role="status">
          <TriangleAlert size={15} /><span>
            {t('Waiting for cube state… Turn any face or change MAC if stuck.')}
          </span>
        </p>
      {/if}

      {#if cube.connected}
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
      {:else}
        <div class="smart-connect-intro">
          <p class="smart-connect-heading">{t('Your cube, live on screen')}</p>
          <ol class="smart-connect-steps">
            <li><span>1</span>{t('Turn a face to wake your cube')}</li>
            <li>
              <span>2</span>{t('Choose your GAN in the Bluetooth window')}
            </li>
            <li><span>3</span>{t('Select Pair to connect')}</li>
          </ol>
        </div>
        {#if cube.status === 'connecting'}
          <div class="smart-connect-progress" role="status">
            <LoaderCircle size={20} class="spin" aria-hidden="true" />
            <div>
              <strong>{t('Complete Bluetooth pairing')}</strong>
              <p>
                {t(
                  'Choose your cube in the browser window, then wait for sync.',
                )}
              </p>
            </div>
          </div>
        {/if}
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
            onclick={async () => {
              await cube.connect();
            }}
          >
            {#if cube.status === 'connecting'}
              {t('Waiting for pairing…')}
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
