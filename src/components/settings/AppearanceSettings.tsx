import clsx from 'clsx'
import type { CSSProperties } from 'react'
import { useTranslate, type TranslationKey } from '../../i18n/index.js'
import {
  setAnimSpeed,
  setBeamTheme,
  setBot,
  setGlass,
  setLook,
  setUiVersion,
  toggleAnim,
  toggleFx,
  useSettings,
  type AnimSettings,
  type BeamPreset,
  type BotLook,
  type BotShape,
  type FxSettings,
  type GlassPreference,
  type LookPreference,
  type UiVersion,
} from '../../services/settings.js'
import { BEAM_PRESET_ORDER as BEAM_PRESETS } from '../fx/beam.js'
import { AgentBotPreview } from '../fx/AgentBot.js'
import { ToggleCell } from './SettingCell.js'
import styles from './Settings.module.css'

/** 动画速度：缩放所有过渡与关键帧时长 */
export const AnimSpeedSetting = () => {
  const t = useTranslate()
  const speed = useSettings((state) => state.animSpeed)
  const fill = `${((speed - 0.5) / 1.5) * 100}%`
  return (
    <div className={styles.cell}>
      <label className={styles.slider}>
        <span className={styles.sliderHead}>
          <span>{t('settingsAnimSpeed')}</span>
          <b>{speed.toFixed(1)}×</b>
        </span>
        <input
          type="range"
          min={0.5}
          max={2}
          step={0.1}
          value={speed}
          aria-label={t('settingsAnimSpeed')}
          style={{ '--fill': fill } as CSSProperties}
          onChange={(event) => setAnimSpeed(Number(event.target.value))}
        />
      </label>
      <div className={styles.description}>{t('settingsAnimSpeedHint')}</div>
    </div>
  )
}

const TOGGLES: { key: keyof AnimSettings; label: TranslationKey }[] = [
  { key: 'aurora', label: 'settingsAnimAurora' },
  { key: 'shimmer', label: 'settingsAnimShimmer' },
  { key: 'transitions', label: 'settingsAnimTransitions' },
  { key: 'pulse', label: 'settingsAnimPulse' },
]

/** 逐项开关：低配机器上只留必要的反馈 */
export const AnimTogglesSetting = () => {
  const t = useTranslate()
  const anim = useSettings((state) => state.anim)
  return (
    <>
      {TOGGLES.map((item) => (
        <ToggleCell
          key={item.key}
          label={t(item.label)}
          checked={anim[item.key]}
          onChange={() => toggleAnim(item.key)}
        />
      ))}
    </>
  )
}

const LOOKS: { value: LookPreference; label: TranslationKey }[] = [
  { value: 'calm', label: 'settingsLookCalm' },
  { value: 'aurora', label: 'settingsLookAurora' },
]

/** 视觉风格：默认中性克制；原来的极光与彩色渐变保留为可选项 */
export const LookSetting = () => {
  const t = useTranslate()
  const look = useSettings((state) => state.look)
  return (
    <div className={styles.cell}>
      <div className={styles.theme}>
        {t('settingsLook')}
        <div role="radiogroup" aria-label={t('settingsLook')} className={styles.themeOptions}>
          {LOOKS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={look === option.value}
              className={clsx(
                styles.themeOption,
                look === option.value && styles.themeOptionSelected
              )}
              onClick={() => setLook(option.value)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.description}>{t('settingsLookHint')}</div>
    </div>
  )
}

const GLASS: { value: GlassPreference; label: TranslationKey }[] = [
  { value: 'liquid', label: 'settingsGlassRefract' },
  { value: 'frost', label: 'settingsGlassBlur' },
  { value: 'off', label: 'settingsGlassOff' },
]

/** 玻璃强度：折射最像真玻璃，毛玻璃与关闭用来在低配设备上换流畅度 */
export const GlassSetting = () => {
  const t = useTranslate()
  const glass = useSettings((state) => state.glass)
  return (
    <div className={styles.cell}>
      <div className={styles.theme}>
        {t('settingsGlass')}
        <div role="radiogroup" aria-label={t('settingsGlass')} className={styles.themeOptions}>
          {GLASS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={glass === option.value}
              className={clsx(
                styles.themeOption,
                glass === option.value && styles.themeOptionSelected
              )}
              onClick={() => setGlass(option.value)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.description}>{t('settingsGlassHint')}</div>
    </div>
  )
}

/* ---------- v3 ---------- */

const UI_VERSIONS: { value: UiVersion; label: TranslationKey }[] = [
  { value: 'v3', label: 'settingsUiV3' },
  { value: 'v2', label: 'settingsUiV2' },
]

/** 界面版本：v3 用 libraries.dev 的特效组件，v2 是原来的克制版 */
export const UiVersionSetting = () => {
  const t = useTranslate()
  const uiVersion = useSettings((state) => state.uiVersion)
  return (
    <div className={styles.cell}>
      <div className={styles.theme}>
        {t('settingsUiVersion')}
        <div role="radiogroup" aria-label={t('settingsUiVersion')} className={styles.chipGroup}>
          {UI_VERSIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={uiVersion === option.value}
              className={clsx(styles.chip, uiVersion === option.value && styles.chipActive)}
              onClick={() => setUiVersion(option.value)}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.description}>{t('settingsUiVersionHint')}</div>
    </div>
  )
}

const FX_TOGGLES: { key: keyof FxSettings; label: TranslationKey; hint: TranslationKey }[] = [
  { key: 'beam', label: 'settingsFxBeam', hint: 'settingsFxBeamHint' },
  { key: 'orbs', label: 'settingsFxOrbs', hint: 'settingsFxOrbsHint' },
  { key: 'bot', label: 'settingsFxBot', hint: 'settingsFxBotHint' },
  { key: 'gooey', label: 'settingsFxGooey', hint: 'settingsFxGooeyHint' },
  { key: 'voice', label: 'settingsFxVoice', hint: 'settingsFxVoiceHint' },
  { key: 'metal', label: 'settingsFxMetal', hint: 'settingsFxMetalHint' },
]

/** 特效逐项开关：低配机器可以只留下最必要的反馈 */
export const FxTogglesSetting = () => {
  const t = useTranslate()
  const fx = useSettings((state) => state.fx)
  return (
    <>
      <ToggleCell
        label={t('settingsFxEnabled')}
        description={t('settingsFxEnabledHint')}
        checked={fx.enabled}
        onChange={() => toggleFx('enabled')}
      />
      {FX_TOGGLES.map((item) => (
        <ToggleCell
          key={item.key}
          label={t(item.label)}
          description={t(item.hint)}
          checked={fx.enabled && fx[item.key]}
          onChange={() => toggleFx(item.key)}
        />
      ))}
    </>
  )
}

const BEAM_LABELS: Record<BeamPreset, TranslationKey> = {
  'pulse-colorful': 'settingsBeamPulseColorful',
  'pulse-mono': 'settingsBeamPulseMono',
  'pulse-ocean': 'settingsBeamPulseOcean',
  'orbit-colorful': 'settingsBeamOrbitColorful',
  'orbit-ocean': 'settingsBeamOrbitOcean',
  'orbit-forest': 'settingsBeamOrbitForest',
  'line-colorful': 'settingsBeamLineColorful',
  'line-ice': 'settingsBeamLineIce',
  'line-gold': 'settingsBeamLineGold',
}

/** 输入框光束：默认 pulse + colorful */
export const BeamThemeSetting = () => {
  const t = useTranslate()
  const beamTheme = useSettings((state) => state.beamTheme)
  return (
    <div className={styles.cell}>
      <div className={styles.theme}>
        {t('settingsBeamTheme')}
        <div role="radiogroup" aria-label={t('settingsBeamTheme')} className={styles.chipGroup}>
          {BEAM_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              role="radio"
              aria-checked={beamTheme === preset}
              className={clsx(styles.chip, beamTheme === preset && styles.chipActive)}
              onClick={() => setBeamTheme(preset)}
            >
              {t(BEAM_LABELS[preset])}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.description}>{t('settingsBeamThemeHint')}</div>
    </div>
  )
}

const SHAPES: { value: BotShape; label: TranslationKey }[] = [
  { value: 'clover', label: 'settingsBotShapeClover' },
  { value: 'flower', label: 'settingsBotShapeFlower' },
  { value: 'star', label: 'settingsBotShapeStar' },
  { value: 'ghost', label: 'settingsBotShapeGhost' },
  { value: 'mech', label: 'settingsBotShapeMech' },
  { value: 'droid', label: 'settingsBotShapeDroid' },
  { value: 'cat', label: 'settingsBotShapeCat' },
  { value: 'cloud', label: 'settingsBotShapeCloud' },
]

const HATS: { value: BotLook['hat']; label: TranslationKey }[] = [
  { value: 'none', label: 'settingsBotHatNone' },
  { value: 'beret', label: 'settingsBotHatBeret' },
  { value: 'beanie', label: 'settingsBotHatBeanie' },
  { value: 'party', label: 'settingsBotHatParty' },
  { value: 'crown', label: 'settingsBotHatCrown' },
]

const GLASSES: { value: BotLook['glasses']; label: TranslationKey }[] = [
  { value: 'none', label: 'settingsBotGlassesNone' },
  { value: 'round', label: 'settingsBotGlassesRound' },
  { value: 'square', label: 'settingsBotGlassesSquare' },
  { value: 'shades', label: 'settingsBotGlassesShades' },
]

const SHADINGS: { value: BotLook['shading']; label: TranslationKey }[] = [
  { value: 'fabric', label: 'settingsBotShadingFabric' },
  { value: 'plastic', label: 'settingsBotShadingPlastic' },
]

const BOT_COLORS = ['#7b8cff', '#3fddc7', '#ffb86b', '#ff8fa3', '#b79cff', '#9ad46b']

/** 助手头像：造型 / 材质 / 帽子 / 眼镜 / 颜色，都是 bot-avatars 的公开 props */
export const BotLookSetting = () => {
  const t = useTranslate()
  const bot = useSettings((state) => state.bot)
  return (
    <div className={clsx(styles.cell, styles.botCell)}>
      <div className={styles.botPreview}>
        <AgentBotPreview state="default" size={96} />
      </div>
      <div className={styles.botControls}>
        <div className={styles.theme}>
          {t('settingsBotShape')}
          <div role="radiogroup" aria-label={t('settingsBotShape')} className={styles.chipGroup}>
            {SHAPES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={bot.shape === option.value}
                className={clsx(styles.chip, bot.shape === option.value && styles.chipActive)}
                onClick={() => setBot({ ...bot, shape: option.value })}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.theme}>
          {t('settingsBotShading')}
          <div className={styles.chipGroup}>
            {SHADINGS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={bot.shading === option.value}
                className={clsx(styles.chip, bot.shading === option.value && styles.chipActive)}
                onClick={() => setBot({ ...bot, shading: option.value })}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.theme}>
          {t('settingsBotHat')}
          <div className={styles.chipGroup}>
            {HATS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={bot.hat === option.value}
                className={clsx(styles.chip, bot.hat === option.value && styles.chipActive)}
                onClick={() => setBot({ ...bot, hat: option.value })}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.theme}>
          {t('settingsBotGlasses')}
          <div className={styles.chipGroup}>
            {GLASSES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={bot.glasses === option.value}
                className={clsx(styles.chip, bot.glasses === option.value && styles.chipActive)}
                onClick={() => setBot({ ...bot, glasses: option.value })}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.botColors}>
          <span>{t('settingsBotColor')}</span>
          {BOT_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={clsx(styles.botSwatch, bot.color === color && styles.botSwatchActive)}
              style={{ background: color }}
              aria-label={color}
              aria-pressed={bot.color === color}
              onClick={() => setBot({ ...bot, color })}
            />
          ))}
          <button
            type="button"
            className={clsx(styles.chip, bot.color === null && styles.chipActive)}
            onClick={() => setBot({ ...bot, color: null })}
          >
            {t('settingsBotColorAuto')}
          </button>
        </div>
      </div>
    </div>
  )
}
