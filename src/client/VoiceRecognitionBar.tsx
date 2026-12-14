import { useEffect, useRef, useState } from 'react'
import { IconLoadingOutlineRegular, IconStopFillRegular, IconTrashOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { fallbackTranslate, type Translate } from './settings-locale.js'
import { recognitionBarAction, useVoiceInputSession, type VoiceInputSession } from './voice-session.js'
import { statusLabel } from './voice-error.js'
import styles from './VoiceRecognitionBar.module.css'

type VoiceRecognitionBarProps = {
  readonly voiceSession: VoiceInputSession
  readonly t?: Translate
  readonly earsT?: Translate
}

type PresentationPhase = 'hidden' | 'visible' | 'exiting'

type DisplayState = {
  readonly state: 'starting' | 'recording' | 'transcribing' | 'polishing' | 'error' | 'polish-error' | 'upstream-error'
  readonly levels: readonly number[]
  readonly detail: string
  readonly detailCode?: string
  readonly detailParams?: Readonly<Record<string, string | number>>
}

const EXIT_DURATION_MS = 180

export function VoiceRecognitionBar({ voiceSession, t: slotT, earsT }: VoiceRecognitionBarProps) {
  const t = slotT ?? earsT ?? fallbackTranslate
  const { state, levels, detail, detailCode, detailParams } = useVoiceInputSession(voiceSession)
  const active = isVisibleState(state)
  const [phase, setPhase] = useState<PresentationPhase>(active ? 'visible' : 'hidden')
  const rootRef = useRef<HTMLDivElement>(null)
  const hasShownRef = useRef(active)
  const lastDisplayRef = useRef<DisplayState>({ state: 'recording', levels: [], detail: '' })

  useEffect(() => {
    if (active) lastDisplayRef.current = { state, levels, detail, ...(detailCode === undefined ? {} : { detailCode }), ...(detailParams === undefined ? {} : { detailParams }) }
  }, [active, state, levels, detail, detailCode, detailParams])

  useEffect(() => {
    if (active) {
      hasShownRef.current = true
      setPhase('visible')
      return
    }
    if (!hasShownRef.current) return

    setPhase('exiting')
    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && rootRef.current?.contains(activeElement)) activeElement.blur()
    const timer = window.setTimeout(() => {
      hasShownRef.current = false
      setPhase('hidden')
    }, EXIT_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [active])

  if (phase === 'hidden') return null

  const display = active ? { state, levels, detail, ...(detailCode === undefined ? {} : { detailCode }), ...(detailParams === undefined ? {} : { detailParams }) } : lastDisplayRef.current
  const processing = display.state === 'transcribing' || display.state === 'polishing'
  const label = statusLabel(display, t)
  const notice = display.state === 'error' || display.state === 'polish-error' || display.state === 'upstream-error'
  const action = recognitionBarAction(display.state)
  const stopLabel = t('voiceStop')
  const discardLabel = t('voiceDiscard')

  return (
    <div ref={rootRef} className={styles.root} data-phase={phase} data-state={display.state} aria-hidden={phase === 'exiting'}>
      <div className={styles.collapse}>
        <div className={styles.inner}>
          <div className={styles.status} role="status" aria-live="polite">
            <span className={styles.indicator} aria-hidden="true" />
            <span className={styles.label} title={label}>{label}</span>
            {processing ? <IconLoadingOutlineRegular className={styles.spinner} size={16} /> : notice ? null : <Waveform levels={display.levels} />}
          </div>
          <div className={styles.controls}>
            {action === 'stop' ? (
              <Tooltip label={stopLabel} side="top" delayMs={200} portal>
                <button
                  type="button"
                  className={styles.stop}
                  aria-label={stopLabel}
                  onClick={() => voiceSession.requestStop()}
                >
                  <IconStopFillRegular size={16} />
                </button>
              </Tooltip>
            ) : null}
            <Tooltip label={discardLabel} side="top" delayMs={200} portal>
              <button
                type="button"
                className={styles.stop}
                aria-label={discardLabel}
                onClick={() => voiceSession.requestCancel()}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  )
}

const WAVEFORM_LINES = 80

function Waveform({ levels }: { readonly levels: readonly number[] }) {
  const visible = levels.slice(-WAVEFORM_LINES)
  const padded = [...Array.from({ length: Math.max(0, WAVEFORM_LINES - visible.length) }, () => 0), ...visible]
  return (
    <svg className={styles.waveform} viewBox="0 0 640 40" preserveAspectRatio="none" aria-hidden="true">
      {padded.map((level, index) => {
        const height = 1 + Math.min(1, level * 5) * 17
        const x = index * 8 + 4
        return <line key={index} x1={x} x2={x} y1={20 - height} y2={20 + height} />
      })}
    </svg>
  )
}

function isVisibleState(state: string): state is DisplayState['state'] {
  return state === 'starting' || state === 'recording' || state === 'transcribing' || state === 'polishing' || state === 'error' || state === 'polish-error' || state === 'upstream-error'
}
