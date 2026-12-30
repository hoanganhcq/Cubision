<script lang="ts">
  import {
    Bluetooth,
    BluetoothConnected,
    Check,
    Copy,
    LoaderCircle,
    RefreshCw,
    TriangleAlert,
    Unplug,
    X,
  } from '@lucide/svelte';
  import { normalizeMacAddress } from '../../adapters/bluetooth/gan-cube';
  import { formatDuration } from '../../core/timer/format-duration';
  import Button from '../../ui/button/Button.svelte';
  import { t } from '../../ui/i18n.svelte';
  import type { BluetoothTimerController } from './bt-timer.svelte';

  const BT_INTERNALS_URL = 'chrome://bluetooth-internals/#devices';

  let {
    btTimer,
    active,
    onBeforeConnect,
    focus,
  }: {
    btTimer: BluetoothTimerController;
    active: boolean;
    onBeforeConnect?: () => Promise<void> | void;
    focus: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let macInput = $state('');
  let macInvalid = $state(false);
  let editMacInput = $state('');
  let editMacInvalid = $state(false);
  let resending = $state(false);
  let copiedUrl = $state(false);
  let copiedHex = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  export function open(): void {
    macInvalid = false;
    editMacInvalid = false;
    copiedUrl = false;
    copiedHex = false;
    editMacInput = btTimer.deviceMac;
    dialog.showModal();
  }

  $effect(() => {
    return () => clearTimeout(copyTimer);
  });

  $effect(() => {
    if (btTimer.macPrompt) {
      macInput = btTimer.macPrompt.savedMac ?? '';
      macInvalid = false;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    }
  });

  $effect(() => {
    if (btTimer.connected && btTimer.deviceMac) {
      editMacInput = btTimer.deviceMac;
    }
  });

  async function handleConnect(): Promise<void> {
    await onBeforeConnect?.();
    const ok = await btTimer.connect();
    if (ok && dialog.open) {
      // Keep dialog open briefly if QiYi hasn't replied yet? Close smoothly so timer is visible.
      dialog.close();
      focus();
    }
  }

  function submitMac(event: SubmitEvent): void {
    event.preventDefault();
    if (!normalizeMacAddress(macInput)) {
      macInvalid = true;
      return;
    }
    macInvalid = false;
    btTimer.submitMacAddress(macInput);
  }

  async function resendHello(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!normalizeMacAddress(editMacInput)) {
      editMacInvalid = true;
      return;
    }
    editMacInvalid = false;
    resending = true;
    await btTimer.updateMacAndResendHello(editMacInput, 'auto');
    resending = false;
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

  async function copyHex(): Promise<void> {
    if (!btTimer.lastUnknownHex) return;
    try {
      await navigator.clipboard.writeText(btTimer.lastUnknownHex);
      copiedHex = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedHex = false;
      }, 2000);
    } catch {
      copiedHex = false;
    }
  }

  const padLabel = $derived.by(() => {
    switch (btTimer.padState) {
      case 'hands_on':
        return t('Holding');
      case 'ready':
        return t('Release to start');
      case 'running':
        return t('Solving');
      case 'stopped':
        return t('Stopped');
      default:
        return t('Ready');
    }
  });

  const errorMessage = $derived.by(() => {
    switch (btTimer.errorCode) {
      case 'UNSUPPORTED':
        return t(
          'Web Bluetooth is not available. Use Chrome or Edge over HTTPS or localhost (or Bluefy on iOS).',
        );
      case 'MAC_REQUIRED':
        return t(
          'Could not determine timer MAC address. Connection cancelled.',
        );
      case 'UNSUPPORTED_DEVICE':
        return t(
          'This device does not expose a supported Bluetooth timer service (QiYi FD50 or GAN FFF0).',
        );
      case 'CONNECTION_FAILED':
        return t(
          'Could not connect to the Bluetooth timer. Make sure it is powered on, Bluetooth is enabled, and no other app is connected.',
        );
      default:
        return '';
    }
  });
</script>

<dialog
  bind:this={dialog}
  class="bt-timer-dialog"
  aria-label={t('Bluetooth Timer')}
  onclose={() => {
    if (btTimer.macPrompt) btTimer.cancelMacPrompt();
    focus();
  }}
>
  <header class="bt-head">
    <div class="bt-title">
      {#if btTimer.connected}
        <BluetoothConnected size={18} />
      {:else}
        <Bluetooth size={18} />
      {/if}
      <h2>{t('Bluetooth Timer')}</h2>
    </div>
    <button
      type="button"
      class="bt-close"
      aria-label={t('Close')}
      onclick={() => dialog.close()}
    >
      <X size={16} />
    </button>
  </header>

  <div class="bt-body">
    {#if btTimer.macPrompt}
      <form class="bt-mac-form" onsubmit={submitMac}>
        <p class="bt-desc">
          {t(
            'QiYi Smart Timer requires its Bluetooth MAC address for the handshake. Open the Chrome Bluetooth Internals page to copy the exact Address of your timer (saved locally on this browser only).',
          )}
        </p>

        <div class="bt-internals-row">
          <code>{BT_INTERNALS_URL}</code>
          <button
            type="button"
            class="bt-copy"
            onclick={() => void copyInternalsUrl()}
            aria-label={t('Copy')}
          >
            {#if copiedUrl}
              <Check size={14} />
            {:else}
              <Copy size={14} />
            {/if}
          </button>
        </div>

        <label class="bt-field">
          <span class="bt-label">
            {t('Timer MAC address')} ({btTimer.macPrompt.deviceName})
          </span>
          <input
            type="text"
            class="bt-input"
            bind:value={macInput}
            placeholder={btTimer.macPrompt.suggestedMac}
            autocomplete="off"
            spellcheck="false"
            oninput={() => {
              macInvalid = false;
            }}
          />
        </label>

        {#if macInvalid}
          <p class="bt-field-err">
            {t('Enter a valid MAC address (e.g. CC:A1:12:34:EC:B2).')}
          </p>
        {/if}

        <div class="bt-actions">
          <Button
            type="button"
            variant="ghost"
            onclick={() => btTimer.cancelMacPrompt()}
          >
            {t('Cancel')}
          </Button>
          <Button type="submit">{t('Continue')}</Button>
        </div>
      </form>
    {:else if btTimer.connected}
      <div class="bt-card">
        <div class="bt-row">
          <span class="bt-label">{t('Device')}</span>
          <strong class="bt-val">{btTimer.deviceName}</strong>
        </div>
        {#if btTimer.deviceMac}
          <div class="bt-row">
            <span class="bt-label">MAC</span>
            <span class="bt-mono">{btTimer.deviceMac}</span>
          </div>
        {/if}
        <div class="bt-row">
          <span class="bt-label">{t('Timer status')}</span>
          <span class="bt-pill" data-pad={btTimer.padState}>{padLabel}</span>
        </div>
        {#if btTimer.lastHardwareDurationMs !== null}
          <div class="bt-row">
            <span class="bt-label">{t('Last hardware time')}</span>
            <span class="bt-mono">
              {formatDuration(btTimer.lastHardwareDurationMs)}
            </span>
          </div>
        {/if}
        <div class="bt-row">
          <span class="bt-label">{t('Packets received')}</span>
          <span class="bt-mono">{btTimer.packetCount}</span>
        </div>
      </div>

      {#if btTimer.protocol === 'qiyi' && btTimer.packetCount === 0}
        <form class="bt-alert is-warn bt-mac-retry" onsubmit={resendHello}>
          <div class="bt-alert-head">
            <TriangleAlert size={16} />
            <span>
              {t(
                'No response from the QiYi timer yet. Check its exact MAC address at chrome://bluetooth-internals/#devices and resend the handshake:',
              )}
            </span>
          </div>
          {#if btTimer.errorDetail}
            <code class="bt-error-detail">{btTimer.errorDetail}</code>
          {/if}
          <div class="bt-internals-row">
            <code>{BT_INTERNALS_URL}</code>
            <button
              type="button"
              class="bt-copy"
              onclick={() => void copyInternalsUrl()}
              aria-label={t('Copy')}
            >
              {#if copiedUrl}
                <Check size={14} />
              {:else}
                <Copy size={14} />
              {/if}
            </button>
          </div>
          <div class="bt-retry-row">
            <input
              type="text"
              class="bt-input"
              bind:value={editMacInput}
              placeholder="CC:A1:XX:XX:EC:B2"
              autocomplete="off"
              spellcheck="false"
              oninput={() => {
                editMacInvalid = false;
              }}
            />
            <Button type="submit" disabled={resending || active}>
              <RefreshCw size={14} />
              {t('Send')}
            </Button>
          </div>
          {#if editMacInvalid}
            <p class="bt-field-err">
              {t('Enter a valid MAC address (e.g. CC:A1:12:34:EC:B2).')}
            </p>
          {/if}
        </form>
      {/if}

      {#if btTimer.lastUnknownHex}
        <div class="bt-alert is-warn">
          <TriangleAlert size={16} />
          <div class="bt-alert-content">
            <p>
              {t('Received an unrecognized packet format from this timer:')}
            </p>
            <div class="bt-hex-row">
              <code>{btTimer.lastUnknownHex}</code>
              <button
                type="button"
                class="bt-copy"
                onclick={() => void copyHex()}
                aria-label={t('Copy')}
              >
                {#if copiedHex}
                  <Check size={14} />
                {:else}
                  <Copy size={14} />
                {/if}
              </button>
            </div>
          </div>
        </div>
      {/if}

      {#if btTimer.recentEvents.length > 0}
        <details class="bt-log">
          <summary>Event log ({btTimer.recentEvents.length})</summary>
          <pre>{btTimer.recentEvents.join('\n')}</pre>
        </details>
      {/if}

      <p class="bt-note">
        {t(
          'Solve times are recorded directly from the timer hardware clock. Keyboard and touch start/stop are paused while connected.',
        )}
      </p>

      <div class="bt-actions">
        {#if btTimer.protocol === 'qiyi'}
          <Button
            variant="ghost"
            disabled={active}
            onclick={() => void btTimer.forgetMacAndDisconnect()}
          >
            {t('Forget MAC')}
          </Button>
        {/if}
        <Button
          variant="outline"
          disabled={active}
          onclick={() => void btTimer.disconnect()}
        >
          <Unplug size={15} />
          {t('Disconnect')}
        </Button>
      </div>
    {:else}
      <p class="bt-desc">
        {t(
          'Connect a QiYi Smart Timer (QY-Timer / V2) or GAN Smart Timer via Web Bluetooth to record hardware-accurate times directly into Cubision.',
        )}
      </p>

      {#if !btTimer.supported}
        <div class="bt-alert is-error">
          <TriangleAlert size={16} />
          <span>
            {t(
              'Web Bluetooth is not available. Use Chrome or Edge over HTTPS or localhost (or Bluefy on iOS).',
            )}
          </span>
        </div>
      {:else if errorMessage}
        <div class="bt-alert is-error">
          <TriangleAlert size={16} />
          <div class="bt-alert-content">
            <span>{errorMessage}</span>
            {#if btTimer.errorDetail}
              <code class="bt-error-detail">{btTimer.errorDetail}</code>
            {/if}
          </div>
        </div>
      {/if}

      {#if btTimer.disconnectedDuringAttempt}
        <div class="bt-alert is-warn">
          <TriangleAlert size={16} />
          <span>
            {t(
              'The Bluetooth timer disconnected during a solve. Review or discard the interrupted attempt.',
            )}
          </span>
        </div>
      {/if}

      <ul class="bt-steps">
        <li>
          {t('Turn on your QiYi or GAN timer and enable Bluetooth on it.')}
        </li>
        <li>
          {t(
            'Disconnect the timer from other apps (such as QiYi Smart or CubeStation).',
          )}
        </li>
        <li>
          {t('Click Connect and choose your timer in the browser dialog.')}
        </li>
      </ul>

      <div class="bt-actions">
        <Button
          disabled={!btTimer.supported ||
            btTimer.status === 'connecting' ||
            active}
          onclick={() => void handleConnect()}
        >
          {#if btTimer.status === 'connecting'}
            <LoaderCircle size={15} class="spin" />
            {t('Connecting…')}
          {:else}
            <Bluetooth size={15} />
            {t('Connect Bluetooth Timer')}
          {/if}
        </Button>
      </div>
    {/if}
  </div>
</dialog>

<style>
  .bt-timer-dialog {
    width: min(460px, calc(100vw - 24px));
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--surface);
    color: var(--foreground);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
  }
  .bt-timer-dialog::backdrop {
    background: rgba(8, 9, 14, 0.6);
    backdrop-filter: blur(4px);
  }
  .bt-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 18px;
    border-bottom: 1px solid var(--border);
  }
  .bt-title {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--foreground);
  }
  .bt-title h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
  }
  .bt-close {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--muted-foreground);
    cursor: pointer;
  }
  .bt-close:hover {
    background: var(--muted);
    color: var(--foreground);
  }
  .bt-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px;
  }
  .bt-desc,
  .bt-note {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: var(--muted-foreground);
  }
  .bt-steps {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 0.85rem;
    line-height: 1.45;
    color: var(--foreground);
  }
  .bt-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--muted);
  }
  .bt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 0.88rem;
  }
  .bt-label {
    color: var(--muted-foreground);
    font-size: 0.84rem;
  }
  .bt-val {
    font-weight: 600;
    color: var(--foreground);
  }
  .bt-mono {
    font-family: var(--mono, monospace);
    font-variant-numeric: tabular-nums;
  }
  .bt-mac-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .bt-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bt-input {
    width: 100%;
    padding: 9px 11px;
    border: 1px solid var(--border);
    border-radius: 9px;
    background: var(--background);
    color: var(--foreground);
    font-family: var(--mono, monospace);
    font-size: 0.88rem;
  }
  .bt-input:focus {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .bt-field-err {
    margin: 0;
    font-size: 0.82rem;
    color: var(--red, #ff8585);
  }
  .bt-internals-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .bt-internals-row code {
    flex: 1;
    overflow-x: auto;
    padding: 6px 10px;
    border-radius: 8px;
    background: var(--background);
    border: 1px solid var(--border);
    color: var(--foreground);
    font-family: var(--mono, monospace);
    font-size: 0.78rem;
  }
  .bt-mac-retry {
    flex-direction: column;
    gap: 10px;
  }
  .bt-alert-head {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }
  .bt-retry-row {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .bt-error-detail {
    font-family: var(--mono, monospace);
    font-size: 0.76rem;
    opacity: 0.85;
    word-break: break-word;
  }
  .bt-pill {
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 600;
    background: rgba(167, 139, 250, 0.14);
    color: var(--accent);
  }
  .bt-pill[data-pad='ready'] {
    background: rgba(52, 211, 153, 0.18);
    color: #34d399;
  }
  .bt-pill[data-pad='hands_on'] {
    background: rgba(251, 191, 36, 0.18);
    color: #fbbf24;
  }
  .bt-alert {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    font-size: 0.84rem;
    line-height: 1.45;
  }
  .bt-alert.is-error {
    background: rgba(248, 113, 113, 0.12);
    border: 1px solid rgba(248, 113, 113, 0.3);
    color: #fca5a5;
  }
  .bt-alert.is-warn {
    background: rgba(251, 191, 36, 0.12);
    border: 1px solid rgba(251, 191, 36, 0.3);
    color: #fcd34d;
  }
  .bt-alert-content {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .bt-alert-content p {
    margin: 0;
  }
  .bt-hex-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .bt-hex-row code {
    flex: 1;
    overflow-x: auto;
    padding: 4px 8px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.25);
    font-family: var(--mono, monospace);
    font-size: 0.78rem;
  }
  .bt-copy {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    flex-shrink: 0;
  }
  .bt-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 4px;
  }
  .bt-log {
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 8px 10px;
    background: var(--background);
    font-size: 0.78rem;
    color: var(--muted-foreground);
  }
  .bt-log summary {
    cursor: pointer;
    user-select: none;
  }
  .bt-log pre {
    margin: 8px 0 0;
    max-height: 140px;
    overflow: auto;
    font-family: var(--mono, monospace);
    font-size: 0.74rem;
    line-height: 1.4;
    color: var(--foreground);
  }
  :global(.bt-timer-dialog .spin) {
    animation: bt-spin 1s linear infinite;
  }
  @keyframes bt-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
