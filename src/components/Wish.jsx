import { useEffect, useRef } from 'react'
import { opacityForProgress, overlapCover } from '../lib/wishPool.js'

let brandZone = null
let brandZoneFresh = false

function readBrandZone() {
  if (brandZoneFresh) return brandZone
  brandZoneFresh = true
  requestAnimationFrame(() => {
    brandZoneFresh = false
  })
  const brand = document.querySelector('.write-wish .brand')
  if (!brand) {
    brandZone = null
    return null
  }
  const box = brand.getBoundingClientRect()
  brandZone = {
    left: 0,
    right: box.right + 28,
    top: 0,
    bottom: box.bottom + 24,
  }
  return brandZone
}

const TYPE_SPEEDS = [78, 96, 118, 142, 168]
const TYPE_MS_MIN = 70
const TYPE_MAX_DURATION = 9800
const TYPE_START_DELAY_MAX = 900
const TYPE_OPACITY_RATIO = 0.8

function wishChars(text) {
  return Array.from(String(text || ''))
}

function hashString(value) {
  let hash = 2166136261
  for (const char of String(value || '')) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function typeTimingForSlot(slot) {
  const hash = hashString(
    `${slot.key}:${slot.lane}:${slot.wish?.id || ''}:${slot.wish?.text || ''}`,
  )
  const length = Math.max(wishChars(slot.wish?.text).length, 1)
  const chosen = TYPE_SPEEDS[(hash + slot.lane) % TYPE_SPEEDS.length]
  const maxForLength = Math.max(
    TYPE_MS_MIN,
    Math.floor(TYPE_MAX_DURATION / length),
  )
  return {
    msPerChar: Math.min(chosen, maxForLength),
    startDelay: (hash >>> 8) % (TYPE_START_DELAY_MAX + 1),
  }
}

function buildTypeSchedule(chars, msPerChar) {
  const delays = chars.map((char, index) => {
    const previous = chars[index - 1]
    let delay = msPerChar * (0.72 + Math.random() * 0.7)
    if (previous === ' ') delay += 50 + Math.random() * 140
    if (previous && /[.,!?;:]/.test(previous)) delay += 140 + Math.random() * 240
    if (Math.random() < 0.14) delay += 180 + Math.random() * 360
    return delay
  })
  const total = delays.reduce((sum, delay) => sum + delay, 0)
  if (total <= TYPE_MAX_DURATION || total <= 0) return delays
  const scale = TYPE_MAX_DURATION / total
  return delays.map((delay) => delay * scale)
}

function typedCountForElapsed(schedule, elapsed) {
  if (!schedule.length) return 0
  let spent = 0
  let count = 1
  for (let index = 1; index < schedule.length; index += 1) {
    spent += schedule[index]
    if (elapsed < spent) break
    count += 1
  }
  return count
}

function wishBox(node, fullHeight) {
  const rect = node.getBoundingClientRect()
  const height = Math.max(rect.height, fullHeight || 0)
  return {
    left: rect.left,
    right: rect.right,
    top: rect.top,
    bottom: rect.top + height,
    width: rect.width,
    height,
  }
}

function measureFullHeight(node, textNode, text) {
  if (!textNode) return node.offsetHeight
  const current = textNode.textContent
  textNode.textContent = text
  const height = node.offsetHeight
  textNode.textContent = current
  return height
}

export default function Wish({ slot, top, reducedMotion, onFinished }) {
  const nodeRef = useRef(null)
  const textRef = useRef(null)
  const slotRef = useRef(slot)
  const chars = wishChars(slot.wish.text)
  const typedCountRef = useRef(reducedMotion ? chars.length : 0)

  useEffect(() => {
    slotRef.current = slot
  }, [slot])

  useEffect(() => {
    const node = nodeRef.current
    if (!node) return undefined

    function writeTypedText(count) {
      typedCountRef.current = count
      if (textRef.current) {
        textRef.current.textContent = wishChars(slotRef.current.wish.text)
          .slice(0, count)
          .join('')
      }
    }

    let fullHeight = 0
    function place(progress) {
      const width = window.innerWidth
      const travel = width + 288
      const x = progress * travel - 144
      node.style.transform = `translate3d(${x}px, 0, 0)`
      if (fullHeight <= 0) {
        fullHeight = measureFullHeight(
          node,
          textRef.current,
          slotRef.current.wish.text,
        )
      }
      const zone = readBrandZone()
      const cover = overlapCover(wishBox(node, fullHeight), zone)
      const unfaded = opacityForProgress(progress)
      const opacity = unfaded * (1 - cover * 0.72)
      node.style.setProperty('--wish-opacity', String(Math.max(0, opacity)))
      node.style.setProperty('--wish-blur', `${(cover * 7).toFixed(2)}px`)
      return { opacity, unfaded, cover, zone }
    }

    if (reducedMotion) {
      writeTypedText(wishChars(slot.wish.text).length)
      place(slot.progress > 0 ? slot.progress : 0.2 + Math.random() * 0.45)
      return undefined
    }

    const startsOnScreen =
      slot.progress * (window.innerWidth + 288) - 144 >= 0
    const { msPerChar, startDelay } = typeTimingForSlot(slot)
    writeTypedText(0)

    let frame = 0
    let finished = false
    let typeReadyAt = null
    let typeStartedAt = null
    let typeSchedule = null
    let minOpacity = Infinity
    let lastOpacity = null
    let stableSince = null
    function tick(now) {
      const current = slotRef.current
      const progress = Math.min(1, Math.max(0, (now - current.startedAt) / current.duration))
      const { opacity, unfaded, cover, zone } = place(progress)

      const textChars = wishChars(current.wish.text)
      if (typeStartedAt == null) {
        const rect = node.getBoundingClientRect()
        const textOnScreen = startsOnScreen || rect.left >= 0
        if (!textOnScreen) {
          writeTypedText(0)
        } else {
          minOpacity = Math.min(minOpacity, opacity)
          if (lastOpacity != null && Math.abs(opacity - lastOpacity) < 0.008) {
            if (stableSince == null) stableSince = now
          } else {
            stableSince = now
          }
          lastOpacity = opacity

          const readable =
            unfaded <= 0 || opacity >= unfaded * TYPE_OPACITY_RATIO
          const opacityRising = opacity >= minOpacity + 0.03
          const settled = stableSince != null && now - stableSince >= 240
          const canClearAhead = Boolean(zone && zone.right < window.innerWidth - 24)
          const waitingToClear = cover > 0.2 && canClearAhead
          if (readable || opacityRising || (settled && !waitingToClear)) {
            if (typeReadyAt == null) typeReadyAt = now
            if (now - typeReadyAt >= startDelay) {
              typeStartedAt = now
              typeSchedule = buildTypeSchedule(textChars, msPerChar)
            } else {
              writeTypedText(0)
            }
          } else {
            writeTypedText(0)
          }
        }
      }
      if (typeStartedAt != null && typeSchedule) {
        writeTypedText(typedCountForElapsed(typeSchedule, now - typeStartedAt))
      }

      const leftViewport = node.getBoundingClientRect().left >= window.innerWidth
      if (progress >= 1 || leftViewport) {
        if (!finished) {
          finished = true
          onFinished(current.lane)
        }
        return
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [slot.key, reducedMotion, onFinished, slot.lane, slot.progress, slot.wish.text])

  return (
    <p
      ref={nodeRef}
      className="wish"
      tabIndex={0}
      data-lane={slot.lane}
      aria-label={slot.wish.text}
      style={{ top }}
    >
      <span ref={textRef}>
        {chars.slice(0, typedCountRef.current).join('')}
      </span>
    </p>
  )
}
