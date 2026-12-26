<script lang="ts">
  import { tick } from 'svelte';
  let {
    value = $bindable(''),
    label,
    options,
    onchange,
    disabled = false,
    session = false,
  }: {
    value?: string;
    label: string;
    options: readonly { value: string; label: string }[];
    onchange: (value: string) => void;
    disabled?: boolean;
    session?: boolean;
  } = $props();
  const id = $props.id();
  let open = $state(false);
  let current = $state(0);
  let trigger: HTMLButtonElement;
  let wrapper: HTMLDivElement;
  let search = '';
  let searchedAt = 0;
  $effect(() => {
    if (disabled) open = false;
  });
  async function reveal() {
    if (disabled) return;
    current = Math.max(
      0,
      options.findIndex((option) => option.value === value),
    );
    open = true;
    await tick();
    wrapper
      .querySelector(`#${id}-option-${current}`)
      ?.scrollIntoView({ block: 'nearest' });
  }
  function choose(index: number) {
    if (disabled) return;
    const option = options[index];
    if (!option) return;
    value = option.value;
    open = false;
    onchange(option.value);
    trigger.focus();
  }
  async function keydown(e: KeyboardEvent) {
    if (e.key === 'Tab') {
      open = false;
      return;
    }
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      open = false;
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!open) {
        await reveal();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        choose(current);
        return;
      }
      if (e.key === 'Home') current = 0;
      else if (e.key === 'End') current = options.length - 1;
      else
        current =
          (current + (e.key === 'ArrowDown' ? 1 : -1) + options.length) %
          options.length;
      await tick();
      wrapper
        .querySelector(`#${id}-option-${current}`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.stopPropagation();
      const now = performance.now();
      search =
        (now - searchedAt < 600 ? search : '') + e.key.toLocaleLowerCase();
      searchedAt = now;
      if (!open) await reveal();
      const index = options.findIndex((option) =>
        option.label.toLocaleLowerCase().startsWith(search),
      );
      if (index >= 0) current = index;
    }
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (e.target instanceof Node && !wrapper.contains(e.target)) open = false;
  }}
/>
<div
  class={['filter-select', { 'session-picker': session }]}
  bind:this={wrapper}
  onfocusout={(e) => {
    if (
      !(e.relatedTarget instanceof Node) ||
      !wrapper.contains(e.relatedTarget)
    )
      open = false;
  }}
>
  <button
    bind:this={trigger}
    type="button"
    role="combobox"
    aria-label={label}
    {disabled}
    data-value={value}
    aria-expanded={open}
    aria-controls={`${id}-list`}
    aria-haspopup="listbox"
    aria-activedescendant={open ? `${id}-option-${current}` : undefined}
    onclick={() => {
      if (open) open = false;
      else void reveal();
    }}
    onkeydown={keydown}
  >
    <span class="selection-label">
      {options.find((option) => option.value === value)?.label ?? ''}
    </span>
    <span aria-hidden="true">{open ? '▴' : '▾'}</span>
  </button>
  {#if open}
    <div
      class="filter-options"
      id={`${id}-list`}
      role="listbox"
      aria-label={label}
    >
      {#each options as option, index (option.value)}
        <button
          type="button"
          role="option"
          id={`${id}-option-${index}`}
          aria-selected={value === option.value}
          data-value={option.value}
          tabindex="-1"
          class={{ highlighted: current === index }}
          onpointermove={() => (current = index)}
          onpointerdown={(e) => e.preventDefault()}
          onclick={() => choose(index)}
        >
          <span class="option-label">{option.label}</span><span
            class="option-check"
            aria-hidden="true"
          >
            {value === option.value ? '✓' : ''}
          </span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .filter-select {
    position: relative;
  }
  .filter-select > button {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
    border: 1px solid transparent;
    color: var(--muted-foreground);
  }
  .filter-select > button[aria-expanded='true'] {
    border-color: var(--accent);
  }
  .session-picker > button {
    max-width: 26vw;
    min-height: 36px;
    padding: 6px 10px;
    background: var(--surface);
    border-color: var(--border);
    color: var(--foreground);
    white-space: nowrap;
    font-weight: 550;
  }
  .selection-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .filter-select > button > span:last-child {
    flex-shrink: 0;
  }
  .filter-options {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 100;
    min-width: 100%;
    width: max-content;
    max-width: min(280px, 80vw);
    max-height: 280px;
    overflow-y: auto;
    padding: 5px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    box-shadow: var(--shadow);
  }
  .filter-options button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-height: 36px;
    padding: 8px 10px;
    line-height: 1.4;
    text-align: left;
    background: transparent;
    color: var(--foreground);
  }
  .option-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .option-check {
    flex: 0 0 12px;
    text-align: center;
  }
  .filter-options button.highlighted {
    background: var(--muted);
  }
  .filter-options button[aria-selected='true'] {
    color: var(--accent);
    background: var(--wash);
  }
</style>
