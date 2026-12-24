import { useEffect, useRef } from 'react'
import p5 from 'p5'
import { drawRipple } from './rippleDraw.js'

const NAV_PADDING = 56
const DRAG_SPACING = 38
const LISTENER_OPTS = { capture: true }

const CURSOR_WAVE = {
  lifetime: 2,
  scale: 0.75,
  fadeStart: 0.12,
  opacity: 190,
  flatten: 0.19,
  ringCount: 3,
  ringSpacingFactor: 0.44,
  ringOpacities: [1, 0.58, 0.28],
}

export default function CursorRipple() {
  const containerRef = useRef(null)

  useEffect(() => {
    const host = containerRef.current
    if (!host) return undefined

    const ripples = []
    let lastPos = null
    let p5Instance = null
    let pointerHandled = false

    const sketch = (p) => {
      p5Instance = p

      p.setup = () => {
        const canvas = p.createCanvas(p.windowWidth, p.windowHeight)
        canvas.style('background', 'transparent')
        p.colorMode(p.RGB, 255, 255, 255, 255)
        p.textFont('serif')
        p.textSize(7)
        p.textAlign(p.CENTER, p.CENTER)
        p.noStroke()
        p.smooth()
      }

      p.draw = () => {
        p.clear()
        const now = p.millis()
        const active = []

        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const ripple = ripples[i]
          const age = (now - ripple.birth) / 1000
          if (age > ripple.lifetime) {
            ripples.splice(i, 1)
            continue
          }
          const t = age / ripple.lifetime
          active.push({
            ...ripple,
            t,
            radius: Math.max(8, t * ripple.maxRadius),
          })
        }

        for (const wave of active) {
          drawRipple(p, wave, active)
        }
      }

      p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight)
      }
    }

    const instance = new p5(sketch, host)

    function lanternBaseWidth() {
      const img = document.querySelector('.lantern--back .lantern__glow img')
      if (!img) return 160
      return img.getBoundingClientRect().width || 160
    }

    function spawnAt(x, y, fromMove) {
      if (isNearNavigation(x, y)) return

      if (fromMove && lastPos) {
        const dx = x - lastPos.x
        const dy = y - lastPos.y
        if (Math.hypot(dx, dy) < DRAG_SPACING) return
      }

      const p = p5Instance
      const now =
        p && typeof p.millis === 'function'
          ? p.millis()
          : performance.now()

      ripples.push({
        x,
        y,
        birth: now,
        lifetime: CURSOR_WAVE.lifetime,
        maxRadius: lanternBaseWidth() * 2.6 * CURSOR_WAVE.scale,
        flatten: CURSOR_WAVE.flatten,
        fadeStart: CURSOR_WAVE.fadeStart,
        opacity: CURSOR_WAVE.opacity,
        ringCount: CURSOR_WAVE.ringCount,
        ringSpacingFactor: CURSOR_WAVE.ringSpacingFactor,
        ringOpacities: CURSOR_WAVE.ringOpacities,
        seed: Math.random() * 1000,
      })

      lastPos = { x, y }
    }

    function shouldSkipTarget(event) {
      return Boolean(event.target?.closest?.('a, button, nav, .navigation'))
    }

    function onMove(event) {
      if (shouldSkipTarget(event)) return
      const { x, y } = pointFromEvent(event)
      spawnAt(x, y, true)
    }

    function onPointerMove(event) {
      pointerHandled = true
      onMove(event)
    }

    function onMouseMove(event) {
      if (pointerHandled) return
      onMove(event)
    }

    window.addEventListener('pointermove', onPointerMove, LISTENER_OPTS)
    window.addEventListener('mousemove', onMouseMove, LISTENER_OPTS)

    return () => {
      window.removeEventListener('pointermove', onPointerMove, LISTENER_OPTS)
      window.removeEventListener('mousemove', onMouseMove, LISTENER_OPTS)
      instance.remove()
      host.replaceChildren()
    }
  }, [])

  return <div ref={containerRef} className="cursor-ripple" aria-hidden="true" />
}

function pointFromEvent(event) {
  return { x: event.clientX, y: event.clientY }
}

function isNearNavigation(x, y) {
  const nav = document.querySelector('.navigation')
  if (!nav) return false
  const r = nav.getBoundingClientRect()
  return (
    x >= r.left - NAV_PADDING &&
    x <= r.right + NAV_PADDING &&
    y >= r.top - NAV_PADDING &&
    y <= r.bottom + NAV_PADDING
  )
}
