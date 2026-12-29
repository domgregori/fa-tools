<script lang="ts">
  import { EMPLOYEE, loginReady, PASSWORD, readLogin, writeLogin } from '../apps/csdial/login'
  import Glyph from './Glyph.svelte'
  import RefText from './RefText.svelte'

  // Settings → CS Quick Dial: what the tool enters after the call connects (src/apps/csdial).
  const saved = readLogin()
  let employee = $state(saved?.employee ?? '')
  let password = $state(saved?.password ?? '')
  let shown = $state(false)

  const ready = $derived(loginReady({ employee, password }))

  function save() {
    employee = employee.replace(/\D/g, '').slice(0, 10)
    password = password.replace(/[^A-Za-z0-9]/g, '').slice(0, 4)
    writeLogin({ employee, password })
  }

  const status = $derived(
    ready
      ? 'Quick dial is ready.'
      : employee === '' && password === ''
        ? 'Not set: You manually dial.'
        : !EMPLOYEE.test(employee)
          ? 'Enter your employee number.'
          : !PASSWORD.test(password)
            ? 'Enter the first 4 characters of DECS password.'
            : '',
  )
</script>

<h2 class="group-title" id="set-cs-dial">CS Quick Dial</h2>
<div class="group" role="group" aria-labelledby="set-cs-dial">
  <label class="row field">
    <span class="label">Employee number</span>
    <input
      type="text"
      inputmode="numeric"
      autocomplete="off"
      maxlength="10"
      placeholder="Required"
      bind:value={employee}
      oninput={save}
    />
  </label>
  <div class="row field">
    <label class="label" for="cs-password">First 4 of DECS</label>
    <input
      id="cs-password"
      class={{ masked: !shown }}
      type="text"
      autocomplete="off"
      autocapitalize="characters"
      autocorrect="off"
      spellcheck="false"
      maxlength="4"
      placeholder="Required"
      bind:value={password}
      oninput={save}
    />
    <button
      type="button"
      class="show"
      aria-pressed={shown}
      aria-label={shown ? 'Hide password' : 'Show password'}
      onclick={() => (shown = !shown)}
    >
      <Glyph name={shown ? 'eyeOff' : 'eye'} size={20} />
    </button>
  </div>
</div>
<p class="group-note">
  <span class="status" role="status">{status}</span>
  <!-- prettier-ignore -->
  <span>Used for <RefText text="[CS Quick Dial](#/cs-dial)" /> to enter "<i>First four of decs and employee number</i>" when calling CS.</span>
</p>

<style>
  .field {
    gap: var(--space-2);
  }

  .label {
    flex: none;
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
    font-variant-numeric: tabular-nums;
    caret-color: var(--tint);
  }

  input::placeholder {
    color: var(--ink-2);
  }

  input:focus-visible,
  .show:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 4px;
  }

  /* Hidden like a password field, without the phone offering to save a password. */
  .masked {
    -webkit-text-security: disc;
  }

  .show {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin: -10px -10px -10px 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }

  .status {
    display: block;
    margin-bottom: 4px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
