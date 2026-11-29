import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'usage-live',
  component: 'Pane',
  requestId: 'usage-live',
  props: {
    title: '📊 사용량',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const USAGE = {
  startedAt: 1_000_000,
  context: { tokens: 86_000, window: 200_000, percent: 43 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 23.5, resetsAt: '2026-11-29T08:00:00Z' },
    { kind: 'seven_day', percentUsed: 82, resetsAt: '2026-12-03T00:00:00Z' },
  ],
  cost: { usd: 1.234 },
}

test('측정하면 패널에 컨텍스트와 두 한도가 보인다 (모든 화면에서)', async ($, on) => {
  on('command.register', () => ({ value: { command: 'usage-live' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))
  on('clock.now', () => ({ value: 1_900_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /43%/ }))?.text).toContain('43%')
    expect((await ui.find({ type: 'Text', text: /23\.5%/ }))?.text).toContain('23.5%')
    expect((await ui.find({ type: 'Text', text: /82%/ }))?.text).toContain('82%')
    expect(await ui.find({ type: 'Text', text: /추정치예요/ })).toBeTruthy()
    await ui.unmount()
  }
})

test('측정 전에는 안내 문구를 보여 준다', async ($, on) => {
  // 아무것도 저장돼 있지 않은 상태 (다른 꼬리표의 값은 처음 값으로 읽힙니다)
  on('state.get', () => ({ value: { value: null, version: 1 } }))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /아직 측정 전/ })).toBeTruthy()
  await ui.unmount()
})

test('80%를 넘으면 알림을 한 번만 띄운다', async ($, on) => {
  const toasts: string[] = []
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.usage', () => ({ value: USAGE }))
  on('clock.now', () => ({ value: 1_900_000 }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text ?? ''))
    return { value: undefined }
  })

  const input = {
    context: { window: 200_000, tokens: 86_000, percent: 43 },
    rateLimits: USAGE.rateLimits,
    cost: USAGE.cost,
    changed: ['rateLimits' as const],
  }
  await $.session.measure(input)
  await $.session.measure(input)

  const weekly = toasts.filter(t => t.includes('주간'))
  expect(weekly.length).toBe(1)
})
