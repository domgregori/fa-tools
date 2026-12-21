/**
 * The place an in-app link opened (a contract paragraph, a Settings group) pulses in the tint,
 * so the eye finds it after the scroll. The animation is .flash in app.css.
 */
export function flash(el: Element | null | undefined): void {
  if (!el) return
  el.classList.remove('flash')
  // Read the layout once, so the animation starts again when the same place opens again.
  void (el as HTMLElement).offsetWidth
  el.classList.add('flash')
  el.addEventListener('animationend', () => el.classList.remove('flash'), { once: true })
}
