<script lang="ts">
  /**
   * Large time entry for the number pad (it has no colon key): digits only, and the colon is
   * put in before the last two digits. "0600" shows "06:00", "310" shows "3:10".
   */
  let {
    id,
    value = $bindable(''),
    placeholder,
    describedby,
    invalid = false,
  }: {
    id: string
    value?: string
    placeholder: string
    describedby?: string
    invalid?: boolean
  } = $props()

  function format(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 4)
    return digits.length >= 3 ? `${digits.slice(0, -2)}:${digits.slice(-2)}` : digits
  }

  function oninput(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    value = format(input.value)
    input.value = value
  }
</script>

<input
  {id}
  class={['time', { invalid }]}
  type="text"
  inputmode="numeric"
  autocomplete="off"
  enterkeyhint="next"
  maxlength="5"
  {placeholder}
  {value}
  {oninput}
  aria-describedby={describedby}
  aria-invalid={invalid}
/>

<style>
  .time {
    width: 100%;
    min-height: 88px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    color: var(--ink);
    font-family: var(--font);
    font-size: var(--fs-hero-input, 3.5rem);
    font-weight: 300;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    text-align: center;
    caret-color: var(--tint);
  }

  .time::placeholder {
    color: var(--ink-2);
    opacity: 0.45;
  }

  .time:focus {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .time.invalid {
    outline: 2px solid var(--illegal);
    outline-offset: 2px;
  }
</style>
