<script lang="ts">
  import { onMount } from 'svelte'
  import { digitsToHM } from '../lib/time'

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
    size = 'hero',
    label,
    enterkeyhint = 'next',
    pad = false,
    unit = 'clock',
  }: {
    id: string
    value?: string
    placeholder: string
    describedby?: string
    invalid?: boolean
    /** 'hero': the 88px card of a one-question screen; 'row': a value at the right of a list row. */
    size?: 'hero' | 'row'
    /** Accessible name when no <label for> points at the field. */
    label?: string
    enterkeyhint?: 'next' | 'done'
    /** A clock time: "9:10" becomes "09:10" when the field is left (not for a duration). */
    pad?: boolean
    /** 'clock': "06:00"; 'hm': a duration as "1h 20m" (the digits as typed, units put in). */
    unit?: 'clock' | 'hm'
  } = $props()

  /** "9:10" → "09:10"; anything else stays as it is. */
  function padHour(text: string): string {
    return /^\d:\d\d$/.test(text) ? `0${text}` : text
  }

  onMount(() => {
    if (pad) value = padHour(value)
  })

  function onblur() {
    if (pad) value = padHour(value)
  }

  function format(digits: string): string {
    if (unit === 'hm') return digitsToHM(digits)
    return digits.length >= 3 ? `${digits.slice(0, -2)}:${digits.slice(-2)}` : digits
  }

  const digitsOf = (text: string) => text.replace(/\D/g, '').slice(0, 4)

  function oninput(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    let digits = digitsOf(input.value)
    // Backspace over a unit letter ("1h 20m" → "1h 20") takes away no digit: take the last one.
    if ((e as InputEvent).inputType?.startsWith('delete') && digits === digitsOf(value)) {
      digits = digits.slice(0, -1)
    }
    value = format(digits)
    input.value = value
  }
</script>

<input
  {id}
  class={['time', size, unit, { invalid }]}
  type="text"
  inputmode="numeric"
  autocomplete="off"
  {enterkeyhint}
  aria-label={label}
  maxlength={unit === 'hm' ? 7 : 5}
  {placeholder}
  {value}
  {oninput}
  {onblur}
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

  /* Row size: a value box at the right of an inset grouped row. Focus shows inside the box
     (tint fill and an inset ring), because the group clips anything drawn outside its edge. */
  .time.row {
    box-sizing: border-box;
    width: calc(5ch + 20px);
    min-height: 44px;
    padding: 0 10px;
    border-radius: 10px;
    background: none;
    box-shadow: none;
    color: var(--tint);
    font-size: var(--fs-title);
    font-weight: 500;
    letter-spacing: 0;
    text-align: right;
  }

  .time.row.hm {
    width: calc(7ch + 20px);
  }

  .time.row:focus {
    outline: none;
    background: color-mix(in srgb, var(--tint) 14%, transparent);
    box-shadow: inset 0 0 0 2px var(--focus);
  }

  .time.row.invalid {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--illegal);
  }
</style>
