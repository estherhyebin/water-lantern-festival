import { useEffect, useRef } from 'react'

const TILE = 256

function parseHexColor(hex) {
  const value = hex.trim().replace('#', '')
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  }
}

function readGrainSettings() {
  const styles = getComputedStyle(document.documentElement)
  const density = Number.parseFloat(styles.getPropertyValue('--grain-density'))
  return {
    color: styles.getPropertyValue('--grain-color').trim() || '#c8c2b4',
    density: Number.isFinite(density) ? Math.min(1, Math.max(0, density)) : 0.82,
  }
}

function noiseDataUrl(hex, density) {
  const { r, g, b } = parseHexColor(hex)
  const canvas = document.createElement('canvas')
  canvas.width = TILE
  canvas.height = TILE
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(TILE, TILE)

  for (let i = 0; i < image.data.length; i += 4) {
    if (Math.random() > density) {
      image.data[i + 3] = 0
      continue
    }

    // Mid-gray film grain, lightly tinted so overlay can lighten and darken.
    const gray = Math.random() * 255
    image.data[i] = gray * 0.72 + r * 0.28
    image.data[i + 1] = gray * 0.72 + g * 0.28
    image.data[i + 2] = gray * 0.72 + b * 0.28
    image.data[i + 3] = 255
  }

  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}

export default function GrainOverlay() {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const { color, density } = readGrainSettings()
    node.style.setProperty('--grain-image', `url(${noiseDataUrl(color, density)})`)
    return undefined
  }, [])

  return <div ref={ref} className="page-grain" aria-hidden="true" />
}
