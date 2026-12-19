<script lang="ts">
  import { apps } from '../apps/registry'
  import { DONATE_URL, ISSUE_MAILTO } from '../lib/links'
  import SectionPage from './SectionPage.svelte'
  import ShareApp from './ShareApp.svelte'
</script>

<SectionPage title="About">
  <section class="note" aria-label="From the maker">
    <p>
      Hey, I'm Dom. I created this app to make our crazy lives easier. Made this in my spare time
      and it will always be free. But if you are feeling generous, you can donate below.
    </p>
    <a class="donate" href={DONATE_URL} target="_blank" rel="noopener noreferrer">
      Donate on Ko-fi
    </a>
  </section>

  <p class="issue">
    Found an issue? <a href={ISSUE_MAILTO}>Contact me here</a>.
  </p>

  <ShareApp />

  <h2 class="group-title">This app</h2>
  <ul class="group">
    <li class="row"><span>Tools</span><span class="value">{apps.length}</span></li>
    <li class="row"><span>Updated</span><span class="value">{__BUILD_DATE__}</span></li>
  </ul>
  <p class="group-note">
    The app checks for an update only when you have a connection, and asks before it reloads.
  </p>

  <h2 class="group-title">Sources</h2>
  <ul class="group">
    <li class="row source">
      <span>2024 AA–APFA Collective Bargaining Agreement</span>
      <span class="sub">Section 11, Hours of Service, and Section 14, International Flying</span>
    </li>
    <li class="row source">
      <span>APFA “When Do I Go Illegal?” method</span>
      <span class="sub">apfa.org legalities page</span>
    </li>
  </ul>
  <p class="group-note">Each answer cites the contract section it comes from.</p>

  <h2 class="group-title">Important</h2>
  <ul class="group">
    <li class="row">
      <span>
        FA Tools is not an official American Airlines or APFA tool. Check important answers with
        Crew Scheduling.
      </span>
    </li>
  </ul>
</SectionPage>

<style>
  .note {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    font-size: var(--fs-body);
    line-height: 1.45;
  }

  /* Filled button with the early-iOS top light and a real shadow. */
  .donate {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-weight: 600;
    text-decoration: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .donate:active {
    transform: scale(0.97);
  }

  .issue {
    margin: var(--space-3) var(--space-4) 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .issue a {
    color: var(--tint);
    font-weight: 600;
    text-decoration: none;
  }

  /* beat SectionPage's shared .row rule (align-items: center) */
  :global(.page) .row.source {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .sub {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }
</style>
