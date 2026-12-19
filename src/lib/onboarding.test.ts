import { describe, expect, it } from 'vitest'
import { parseNews } from './news'
import { pickPopup } from './onboarding'

const entries = parseNews("# What's New\n\n## Two\n\nNewer.\n\n## One\n\nOlder.\n")
const top = entries[0].key

describe('pickPopup', () => {
  it('shows Welcome on a first launch', () => {
    expect(pickPopup(entries, { welcomeSeen: false, newsSeen: null, returning: false })).toEqual({
      kind: 'welcome',
    })
  })

  it('shows the top entry, not Welcome, to a user from before the Welcome', () => {
    const popup = pickPopup(entries, { welcomeSeen: false, newsSeen: null, returning: true })
    expect(popup).toEqual({ kind: 'news', entry: entries[0] })
  })

  it('shows nothing when the top entry was seen', () => {
    expect(pickPopup(entries, { welcomeSeen: true, newsSeen: top, returning: true })).toBeNull()
  })

  it('shows the top entry when a newer one is published', () => {
    const popup = pickPopup(entries, {
      welcomeSeen: true,
      newsSeen: entries[1].key,
      returning: true,
    })
    expect(popup?.kind).toBe('news')
  })

  it('shows nothing when the file has no entries', () => {
    expect(pickPopup([], { welcomeSeen: true, newsSeen: null, returning: true })).toBeNull()
  })
})
