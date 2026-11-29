import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Snap } from '../types'

/* =========================================================
   usage-live — Claude 사용량 실시간 패널
   · 패널: 컨텍스트 창, 5시간 한도, 주간 한도, 추정 비용, 대화 시간
   · 상태줄: 한 줄 요약
   · 알림: 80%, 95%를 넘을 때 한 번씩
   · /usage-live : 패널 다시 열기
   갱신 시점: 대화 한 턴이 끝날 때, 한도 사용률이 1%씩 움직일 때, 그리고 남은 시간은 30초마다
   ========================================================= */

const PANE = 'usage-live'

// 타입 계약(types/index.d.ts)에 적은 값과 같은 이름. 모양이 바뀌면 shape 꼬리표를 올립니다.
const snap = atom({ plugin: 'usage-live', key: 'snap' } as const, null, {
  shape: 'snap-1',
})
const now = atom({ plugin: 'usage-live', key: 'now' } as const, 0)

/* ---------- 작은 도우미들 ---------- */

const KST = 9 * 3600 * 1000 // 한국 시간

const pad = (n: number) => String(n).padStart(2, '0')

function clock(ms: number): string {
  const d = new Date(ms + KST)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}

function hm(ms: number): string {
  const d = new Date(ms + KST)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

function span(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  const d = Math.floor(min / 1440)
  const h = Math.floor((min % 1440) / 60)
  const m = min % 60
  if (d > 0) return `${d}일 ${h}시간`
  if (h > 0) return `${h}시간 ${m}분`
  return `${m}분`
}

function tokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function bar(percent: number, cells = 20): string {
  const p = Math.max(0, Math.min(100, percent))
  const full = Math.round((p / 100) * cells)
  return '█'.repeat(full) + '░'.repeat(cells - full)
}

function tone(percent: number): string {
  if (percent >= 85) return 'red'
  if (percent >= 60) return 'yellow'
  return 'green'
}

const KIND: Record<string, string> = {
  five_hour: '5시간 사용 한도',
  seven_day: '주간(7일) 사용 한도',
  spend_limit: '지출 한도(추정)',
}
const SHORT: Record<string, string> = {
  five_hour: '5시간',
  seven_day: '주간',
  spend_limit: '지출',
}

/** 엔진이 알려 준 값을 패널용 모양으로 */
function toSnap(
  u: {
    startedAt: number
    context: { percent?: number; tokens?: number; window: number }
    rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
    cost?: { usd: number; hasUnknownPrice?: true }
  },
  readAt: number,
): Snap {
  return {
    context: {
      percent: u.context.percent ?? null,
      tokens: u.context.tokens ?? null,
      window: u.context.window,
    },
    limits: u.rateLimits.map(l => ({
      kind: l.kind,
      percentUsed: l.percentUsed,
      resetsAt: l.resetsAt,
    })),
    costUsd: u.cost ? u.cost.usd : null,
    hasUnknownPrice: Boolean(u.cost?.hasUnknownPrice),
    startedAt: u.startedAt,
    readAt,
  }
}

/** 상태줄 한 줄 */
function line(s: Snap): string {
  const parts: string[] = []
  if (s.context && s.context.percent !== null) {
    parts.push(`컨텍스트 ${Math.round(s.context.percent)}%`)
  }
  for (const l of s.limits) {
    parts.push(`${SHORT[l.kind] ?? l.kind} ${Math.round(l.percentUsed)}%`)
  }
  return parts.length ? `📊 ${parts.join(' · ')}` : '📊 사용량 측정 전'
}

// 이미 알려 준 단계(80, 95)를 기억해서 같은 알림을 되풀이하지 않게 (다시 불러오면 처음부터)
const warned: Record<string, number> = {}

async function take($: EngineInterface) {
  const u = await $.session.usage()
  const t = await $.clock.now()
  const s = toSnap(u, t)
  await update($, snap, () => s)
  await update($, now, () => t)
  $.ui.status(line(s))
  return s
}

function warn($: EngineInterface, s: Snap) {
  const items: [string, string, number][] = []
  if (s.context && s.context.percent !== null) {
    items.push(['context', '컨텍스트(대화 기억 공간)', s.context.percent])
  }
  for (const l of s.limits) {
    items.push([l.kind, KIND[l.kind] ?? l.kind, l.percentUsed])
  }
  for (const [key, name, pct] of items) {
    const level = pct >= 95 ? 95 : pct >= 80 ? 80 : 0
    if (level === 0) {
      if (pct < 70) delete warned[key] // 한도가 새로 시작되면 다시 알릴 수 있게
      continue
    }
    if ((warned[key] ?? 0) >= level) continue
    warned[key] = level
    $.ui.toast(`⚠️ ${name} ${Math.round(pct)}% 사용했어요${level === 95 ? ' (거의 다 찼어요!)' : ''}`)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'usage-live',
      description: 'Claude 사용량 실시간 패널 열기',
    })
    void $.ui.open({ id: PANE, title: '📊 사용량' })

    try {
      await take($)
    } catch {
      // 첫 측정이 아직 안 되면 다음 측정 때 채워집니다
    }

    // 남은 시간 표시가 멈춰 보이지 않게 30초마다 현재 시각만 갱신
    $.clock.every(30_000, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })

    return next(e)
  })

  on('command.run', { command: 'usage-live' }, async $ => {
    await $.ui.open({ id: PANE, title: '📊 사용량' })
    try {
      await take($)
    } catch {
      // 측정 전이면 패널이 안내 문구를 보여 줍니다
    }

    return { text: '사용량 패널을 열었어요.' }
  })

  // 한 턴이 끝났을 때와 한도 사용률이 1% 움직였을 때 엔진이 알려 줍니다
  on('session.measure', async ($, e, next) => {
    try {
      const s = await take($)
      warn($, s)
    } catch {
      // 읽기에 실패해도 대화는 계속
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = (await read($, snap)) as Snap | null
    const tick = (await read($, now)) as number
    const t = tick || s?.readAt || 0

    if (s === null) {
      return (
        <Box flexDirection="column">
          <Text bold>📊 Claude 사용량</Text>
          <Text dimColor>아직 측정 전이에요. 한 번 대화하면 숫자가 나와요.</Text>
        </Box>
      )
    }

    // 작게 줄인 위젯(데스크톱 앱): 한눈에 볼 한 줄씩만
    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column">
          <Text bold>{line(s)}</Text>
        </Box>
      )
    }

    const ctx = s.context
    const ctxPct = ctx && ctx.percent !== null ? ctx.percent : null

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold>📊 Claude 사용량 (실시간)</Text>
          <Text dimColor>
            갱신 {clock(s.readAt)} · 대화가 한 턴 끝날 때와 한도가 움직일 때 바뀌어요
          </Text>
        </Box>

        <Box flexDirection="column">
          <Text bold>🧠 컨텍스트 (대화 기억 공간)</Text>
          {ctxPct === null ? (
            <Text dimColor>아직 측정 전</Text>
          ) : (
            <Box flexDirection="column">
              <Text color={tone(ctxPct)}>
                {bar(ctxPct)} {Math.round(ctxPct)}%
              </Text>
              <Text dimColor>
                {ctx && ctx.tokens !== null
                  ? `${tokens(ctx.tokens)} / ${tokens(ctx.window)} 토큰`
                  : `창 크기 ${tokens(ctx?.window ?? 0)} 토큰`}
                {ctxPct >= 80 ? ' · 곧 자동으로 요약돼요' : ''}
              </Text>
            </Box>
          )}
        </Box>

        {s.limits.length === 0 ? (
          <Box flexDirection="column">
            <Text bold>⏱️ 사용 한도</Text>
            <Text dimColor>
              구독 한도 정보가 아직 없어요. (API 키로 쓰는 중이거나, 첫 응답 전이에요)
            </Text>
          </Box>
        ) : (
          s.limits.map(l => {
            const resets = l.resetsAt ? Date.parse(l.resetsAt) : NaN
            return (
              <Box flexDirection="column">
                <Text bold>⏱️ {KIND[l.kind] ?? l.kind}</Text>
                <Text color={tone(l.percentUsed)}>
                  {bar(l.percentUsed)} {Math.round(l.percentUsed * 10) / 10}%
                </Text>
                {Number.isFinite(resets) && (
                  <Text dimColor>
                    {resets - t > 0
                      ? `${span(resets - t)} 뒤 초기화 (${hm(resets)})`
                      : '곧 초기화돼요'}
                  </Text>
                )}
              </Box>
            )
          })
        )}

        <Box flexDirection="column">
          <Text bold>💵 이번 대화 추정 비용</Text>
          <Text>
            {s.costUsd === null ? '집계 없음' : `$${s.costUsd.toFixed(2)}`}
          </Text>
          <Text dimColor>
            추정치예요 (청구서가 아니에요).
            {s.hasUnknownPrice ? ' 가격을 모르는 모델이 섞여 있어요.' : ''}
            {' '}구독 요금제는 한도 안에서 달러로 청구되지 않아요.
          </Text>
        </Box>

        <Text dimColor>🕐 대화 시작 후 {span(Math.max(0, t - s.startedAt))}</Text>
      </Box>
    )
  })
}
