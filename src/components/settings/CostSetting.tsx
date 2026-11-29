import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import {
  formatDuration,
  formatMoney,
  isHoliday,
  isPeak,
  nextRateChange,
  normalizePricingModel,
  PRICING_TABLE,
  PRICING_URL,
} from '../../services/pricing.js'
import { monthUsage, setBudget, todayUsage, useUsage } from '../../services/usage.js'
import { useSettings } from '../../services/settings.js'
import { SettingCell } from './SettingCell.js'
import styles from './Settings.module.css'

/** 倒计时每 30 秒刷新一次即可，不必跟秒 */
const useNow = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

const ModelRow = ({
  label,
  hit,
  miss,
  output,
}: {
  label: string
  hit: [number, number]
  miss: [number, number]
  output: [number, number]
}) => {
  const t = useTranslate()
  return (
    <div className={styles.priceRow}>
      <div className={styles.priceName}>{label}</div>
      {[hit, miss, output].map((pair, index) => (
        <div key={index} className={styles.priceCell}>
          <b>¥{pair[0]}</b>
          <span>{t('costPricePeak', { price: pair[1] })}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * 价格与花费。
 *
 * 三块：现在是什么时段（带下一次切换的倒计时）、这个月花了多少（预算进度）、
 * 各模型的峰谷单价。所有数字都来自本地账本 + 官方价，不请求任何接口。
 */
export const CostSetting = () => {
  const t = useTranslate()
  const now = useNow()
  const model = useSettings((state) => state.model)
  const budget = useUsage((state) => state.budget)
  const totalCost = useUsage((state) => state.totalCost)
  const today = useUsage((state) => todayUsage(state))
  const month = useUsage((state) => monthUsage(state))
  const [draft, setDraft] = useState(String(budget))
  useEffect(() => setDraft(String(budget)), [budget])

  const peak = isPeak(now)
  const holiday = isHoliday(now)
  const weekend = now.getDay() === 0 || now.getDay() === 6
  const period = holiday ? t('costHoliday') : weekend ? t('costWeekend') : peak ? t('costPeak') : t('costOffPeak')
  const next = nextRateChange(now)
  const current = normalizePricingModel(model)
  const percent = budget > 0 ? Math.min(100, (totalCost / budget) * 100) : 0

  const commit = () => {
    const value = Number(draft)
    if (!Number.isFinite(value) || value <= 0) {
      setDraft(String(budget))
      return
    }
    setBudget(value)
  }

  return (
    <>
      <div className={styles.costHero} data-peak={peak}>
        <div className={styles.costHeroHead}>
          <span className={styles.costDot} data-peak={peak} />
          <span className={styles.costPeriod}>{period}</span>
          <span className={styles.costModel}>{t('costCurrentModel', { model: current.replace('deepseek-', '') })}</span>
        </div>
        <div className={styles.costHeroNote}>
          {t('costNextChange', {
            label: next.toPeak ? t('costEnterPeak') : t('costBackOff'),
            time: formatDuration(next.at - now.getTime()),
          })}
        </div>
        <div className={styles.costHeroRates}>
          <span>{t('costRateHit', { price: PRICING_TABLE[current].hit[peak ? 1 : 0] })}</span>
          <span>{t('costRateMiss', { price: PRICING_TABLE[current].miss[peak ? 1 : 0] })}</span>
          <span>{t('costRateOutput', { price: PRICING_TABLE[current].output[peak ? 1 : 0] })}</span>
        </div>
      </div>

      <div className={styles.costStats}>
        <div className={styles.costStat}>
          <span>{t('costToday')}</span>
          <b>¥{formatMoney(today.cost)}</b>
          <small>{t('costRequests', { count: today.requests })}</small>
        </div>
        <div className={styles.costStat}>
          <span>{t('costMonth')}</span>
          <b>¥{formatMoney(month.cost)}</b>
          <small>{t('costModels', { count: month.models })}</small>
        </div>
        <div className={styles.costStat}>
          <span>{t('costTotal')}</span>
          <b>¥{formatMoney(totalCost)}</b>
          <small>{t('costBudgetLeft', { amount: formatMoney(Math.max(0, budget - totalCost)) })}</small>
        </div>
      </div>

      <div className={styles.costBudget}>
        <div className={styles.costBudgetHead}>
          <span>{t('costBudgetBar', { used: formatMoney(totalCost), budget: formatMoney(budget) })}</span>
          <b>{percent.toFixed(0)}%</b>
        </div>
        <div className={styles.costTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
          <span
            className={clsx(styles.costFill, percent >= 90 && styles.costFillWarn)}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className={styles.priceTable}>
        <div className={clsx(styles.priceRow, styles.priceHead)}>
          <div className={styles.priceName}>{t('costPriceModel')}</div>
          <div className={styles.priceCell}>{t('costRateHitLabel')}</div>
          <div className={styles.priceCell}>{t('costRateMissLabel')}</div>
          <div className={styles.priceCell}>{t('costRateOutputLabel')}</div>
        </div>
        <ModelRow label="V4.1 Flash" hit={PRICING_TABLE['deepseek-flash'].hit} miss={PRICING_TABLE['deepseek-flash'].miss} output={PRICING_TABLE['deepseek-flash'].output} />
        <ModelRow label="V4 Pro" hit={PRICING_TABLE['deepseek-v4-pro'].hit} miss={PRICING_TABLE['deepseek-v4-pro'].miss} output={PRICING_TABLE['deepseek-v4-pro'].output} />
        <div className={styles.priceFoot}>{t('costPriceFoot')}</div>
      </div>

      <SettingCell
        label={t('settingsUsageBudget')}
        description={t('settingsUsageBudgetHint')}
        status={null}
        action={
          <label className={clsx(styles.stepper, styles.budgetStepper)}>
            <span>¥</span>
            <input
              type="number"
              min={1}
              step={10}
              value={draft}
              aria-label={t('settingsUsageBudget')}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur()
                }
              }}
            />
          </label>
        }
      />
      <SettingCell
        label={t('settingsUsagePricing')}
        description={t('settingsUsagePricingHint')}
        status={null}
        action={
          <a className={styles.pricingLink} href={PRICING_URL} target="_blank" rel="noopener noreferrer">
            {t('settingsUsageOpenPricing')}
          </a>
        }
      />
    </>
  )
}
