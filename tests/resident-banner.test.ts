// The Alerts page previews the residents' home banner. These cases mirror the
// mobile app's alertFromDisaster (smartevac-mobile lib/data/content/alert_status.dart).
import { describe, expect, it } from 'vitest'
import { residentBanner } from '../src/lib/residentBanner.ts'

describe('residentBanner', () => {
  it('is quiet when there is no hazard, whatever the level', () => {
    expect(residentBanner('none', 'normal', null)).toEqual({ headline: 'No active alert', detail: 'No active warning', allowsHelpRequest: false })
  })

  it('is quiet at Normal even with a hazard, but keeps the message', () => {
    expect(residentBanner('typhoon', 'normal', ' All clear. ')).toEqual({ headline: 'No active alert', detail: 'All clear.', allowsHelpRequest: false })
  })

  it('names the hazard and level, with the level advice when there is no message', () => {
    expect(residentBanner('typhoon', 'warning', null)).toEqual({ headline: 'Typhoon warning', detail: 'Get ready to leave', allowsHelpRequest: true })
    expect(residentBanner('fire', 'evacuate', '')).toEqual({ headline: 'Fire evacuation', detail: 'Go to your evacuation center', allowsHelpRequest: false })
  })

  it('offers Request help only for earthquakes and typhoons above Normal', () => {
    expect(residentBanner('earthquake', 'advisory', 'Aftershocks likely.').allowsHelpRequest).toBe(true)
    expect(residentBanner('fire', 'warning', null).allowsHelpRequest).toBe(false)
  })
})
