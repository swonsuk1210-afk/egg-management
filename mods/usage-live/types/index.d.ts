/** 한 번 읽은 사용량 (패널이 이 값으로 그려집니다) */
export type Snap = {
  /** 대화 기억 공간(컨텍스트 창): 사용률·토큰·전체 크기 */
  context: { percent: number | null; tokens: number | null; window: number } | null
  /** 구독 한도 창들 (five_hour, seven_day, spend_limit). 없으면 빈 목록 */
  limits: { kind: string; percentUsed: number; resetsAt?: string }[]
  /** 이 대화의 추정 비용(달러). 청구서가 아니라 추정치 */
  costUsd: number | null
  hasUnknownPrice: boolean
  /** 대화 시작 시각 (밀리초) */
  startedAt: number
  /** 이 값을 읽은 시각 (밀리초) */
  readAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'usage-live': {
      snap: Shaped<Snap | null>
      /** 남은 시간 표시를 새로 그리려고 30초마다 바꾸는 현재 시각 */
      now: number
    }
  }
}
