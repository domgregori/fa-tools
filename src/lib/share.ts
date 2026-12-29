import { encode } from 'uqr'

/** The public address of the app: this origin plus the build base path (for example /fa-tools/). */
export function appUrl(origin: string, base: string): string {
  return new URL(base, origin).href
}

/** The link to one tool: Apps opens with the tool marked ('#/showapp/<id>', see App.svelte). */
export function toolUrl(origin: string, base: string, id: string): string {
  return `${appUrl(origin, base)}#/showapp/${encodeURIComponent(id)}`
}

/**
 * One SVG path for the dark modules of a QR code. Made on the phone, so it shows with no signal.
 * `size` is the module count per side (no quiet zone: add it with padding).
 */
export function qrPath(text: string): { size: number; d: string } {
  const { size, data } = encode(text, { ecc: 'M', border: 0 })
  let d = ''
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) d += `M${x} ${y}h1v1h-1z`
    })
  })
  return { size, d }
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

/**
 * Open the phone share sheet (AirDrop, Messages...). Where there is no share sheet, copy the link.
 * The navigator is a parameter so tests can pass a fake.
 */
export async function shareLink(
  nav: Pick<Navigator, 'share' | 'clipboard'> | Partial<Pick<Navigator, 'share' | 'clipboard'>>,
  url: string,
  text = 'FA Tools: small tools for flight attendants. Open the link, then add it to your Home Screen.',
): Promise<ShareResult> {
  const data = { title: 'FA Tools', text, url }
  if (typeof nav.share === 'function') {
    try {
      await nav.share(data)
      return 'shared'
    } catch (e) {
      // The user closed the share sheet: not an error.
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled'
      // Some browsers refuse share() here; fall through to copying the link.
    }
  }
  try {
    if (!nav.clipboard) return 'failed'
    await nav.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'failed'
  }
}
