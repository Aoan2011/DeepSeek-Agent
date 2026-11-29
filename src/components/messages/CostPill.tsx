import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import type { AssistantMessage } from '../../services/chat/types.js'
import { contextWindowFor } from '../../services/chat/contextUsage.js'
import {
  estimateCost,
  isHoliday,
  isPeak,
  normalizePricingModel,
  PRICING_URL,
  beijingParts,
} from '../../services/pricing.js'
import { useAnchoredPosition } from '../base/anchored.js'
import { LiquidSurface } from '../fx/LiquidSurface.js'
import { useFx } from '../fx/useFx.js'
import styles from './CostPill.module.css'

/** 金额：小于一分钱时保留 6 位，才看得清一次问答到底花了多少 */
const money = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) {
    return '0.000000'
  }
  return value < 0.01 ? value.toFixed(6) : value.toFixed(2)
}

const tokens = (value: number): string => Math.round(value).toLocaleString('en-US')

const IconStack = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
    <ellipse cx="8" cy="4.2" rx="5.2" ry="2.2" stroke="currentColor" strokeWidth="1.3" />
    <path
      d="M2.8 4.2v3.6c0 1.2 2.3 2.2 5.2 2.2s5.2-1 5.2-2.2V4.2"
      stroke="currentColor"
      strokeWidth="1.3"
    />
    <path
      d="M2.8 7.8v3.6c0 1.2 2.3 2.2 5.2 2.2s5.2-1 5.2-2.2V7.8"
      stroke="currentColor"
      strokeWidth="1.3"
    />
  </svg>
)

/**
 * 每条回答底部的花费胶囊。
 *
 * 数字全部来自本条消息的 usage 与官方价：命中 / 未命中 / 输出三档分开算，
 * 时段按消息创建时间判定（峰谷价差一倍，回看历史时不能按「现在」算）。
 * 点开是明细：单价、用量、金额，以及这一轮结束时上下文占了多少。
 */
export const CostPill = ({ message }: { message: AssistantMessage }) => {
  const t = useTranslate()
  const fx = useFx()
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const { anchorRef, floatingRef, position } = useAnchoredPosition<HTMLSpanElement, HTMLDivElement>(
    open,
    { side: 'top', align: 'start', offset: 8 }
  )

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (wrapRef.current?.contains(target) || floatingRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, floatingRef])

  const usage = message.usage
  if (!usage || usage.output_tokens + usage.input_tokens + usage.cache_read_input_tokens <= 0) {
    return null
  }

  const model = normalizePricingModel(message.model ?? undefined)
  const at = new Date(message.createdAt)
  const cacheHit = usage.cache_read_input_tokens
  const cacheMiss = usage.input_tokens + usage.cache_creation_input_tokens
  const output = usage.output_tokens
  const cost = estimateCost(model, { cacheHit, cacheMiss, output }, at)
  const peak = isPeak(at)
  const period = isHoliday(at)
    ? t('costHoliday')
    : peak
      ? t('costPeak')
      : beijingParts(at).weekday === 0 || beijingParts(at).weekday === 6
        ? t('costWeekend')
        : t('costOffPeak')
  // 同一档价格：命中 / 未命中 / 输出，峰谷各一套
  const unit = (base: number, peakBase: number) => (peak ? peakBase : base)
  const rates =
    model === 'deepseek-v4-pro'
      ? { hit: unit(0.15, 0.3), miss: unit(4.5, 9), output: unit(13.5, 27) }
      : { hit: unit(0.02, 0.04), miss: unit(1, 2), output: unit(4, 8) }
  const contextTokens = cacheHit + cacheMiss + output
  const contextPercent = Math.min(100, (contextTokens / contextWindowFor(model)) * 100)

  const rows = [
    { key: 'costRowHit', label: t('costRowHit'), note: t('costRowHitNote'), price: rates.hit, count: cacheHit },
    { key: 'costRowMiss', label: t('costRowMiss'), note: t('costRowMissNote'), price: rates.miss, count: cacheMiss },
    { key: 'costRowOutput', label: t('costRowOutput'), note: '', price: rates.output, count: output },
  ]

  const pill = (
    <span
      className={clsx(styles.pill, open && styles.pillOpen)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <button
        type="button"
        className={styles.pillButton}
        aria-expanded={open}
        aria-label={t('costPillLabel', { amount: money(cost) })}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.pillIcon}>
          <IconStack />
        </span>
        <span className={styles.pillAmount}>¥{money(cost)}</span>
        <span className={styles.pillPeriod}>{period}</span>
      </button>
    </span>
  )

  return (
    <>
      <span ref={wrapRef} className={styles.wrap}>
        <span ref={anchorRef} className={styles.anchor}>
          {fx.gooey ? (
            <LiquidSurface
              radius={999}
              active={hover || open}
              fill="var(--dsw-alias-interactive-bg-hover)"
              shadow="inset 0 0 0 1px var(--dsw-alias-border-l1)"
              waviness={0.6}
            >
              {pill}
            </LiquidSurface>
          ) : (
            pill
          )}
        </span>
      </span>
      {open
        ? createPortal(
            <div
              ref={floatingRef}
              className={styles.panel}
              role="dialog"
              aria-label={t('costTitle')}
              style={{
                // 首帧还没量到位置：先挂载但不可见，量完再显形（定位 hook 需要节点存在）
                top: position?.top,
                left: position?.left,
                right: position?.right,
                maxHeight: position?.maxHeight,
                visibility: position ? 'visible' : 'hidden',
              }}
            >
              <div className={styles.head}>
                <span className={styles.headTitle}>
                  <IconStack />
                  {t('costTitle')}
                  <span className={styles.badge}>{period}</span>
                </span>
                <b className={styles.headAmount}>{money(cost)} 元</b>
              </div>
              <div className={styles.headNote}>{t('costEstimateHint', { period })}</div>

              <div className={styles.rows}>
                {rows.map((row) => (
                  <div key={row.key} className={styles.group}>
                    <div className={styles.groupHead}>
                      <span>{row.label}</span>
                      {row.note ? <small>{row.note}</small> : null}
                    </div>
                    <dl className={styles.groupRows}>
                      <div>
                        <dt>{t('costKeyPrice')}</dt>
                        <dd>¥{row.price} / 百万 tokens</dd>
                      </div>
                      <div>
                        <dt>{t('costKeyTokens')}</dt>
                        <dd>{tokens(row.count)} tokens</dd>
                      </div>
                      <div>
                        <dt>{t('costKeyAmount')}</dt>
                        <dd>{((row.count * row.price) / 1_000_000).toFixed(6)} 元</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>

              <div className={styles.foot}>
                <span className={styles.footDot} aria-hidden />
                {t('costContextLine', { percent: contextPercent.toFixed(2) })}
              </div>
              <a className={styles.link} href={PRICING_URL} target="_blank" rel="noreferrer">
                {t('costPricingLink')}
              </a>
            </div>,
            document.body
          )
        : null}
    </>
  )
}
