export const ACTIVE_WISH_COUNT = 7
export const WISH_GAP = 16

export function durationForLane(_lane, extra = 0) {
  return 22000 + extra
}

function shuffle(items) {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

export function normalizeWishText(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[.!?…]+$/g, '')
    .trim()
}

export function pickNextWish(pool, usedIds, usedTexts = new Set()) {
  if (!pool.length) return null
  const source = pool.filter((wish) => {
    if (usedIds.has(wish.id)) return false
    return !usedTexts.has(normalizeWishText(wish.text))
  })
  if (!source.length) return null
  return source[Math.floor(Math.random() * source.length)]
}

export function makeSlot(wish, lane, { progress = 0, extraDuration = 0, delay = 0 } = {}) {
  const duration = durationForLane(lane, extraDuration)
  return {
    key: `${wish.id}-${lane}-${Math.round(progress * 1000)}-${duration}-${Math.round(delay)}`,
    wish,
    lane,
    duration,
    progress,
    startedAt: performance.now() + delay - progress * duration,
  }
}

export function seedSlots(pool) {
  const count = Math.min(ACTIVE_WISH_COUNT, Math.max(pool.length, 0))
  const slots = []
  const usedIds = new Set()
  const usedTexts = new Set()
  const preferred = [
    ...pool.filter((wish) => wish.sample),
    ...pool.filter((wish) => !wish.sample),
  ]
  for (let lane = 0; lane < count; lane += 1) {
    const wish =
      preferred.find(
        (item) =>
          !usedIds.has(item.id) && !usedTexts.has(normalizeWishText(item.text)),
      ) || pickNextWish(pool, usedIds, usedTexts)
    if (!wish) break
    usedIds.add(wish.id)
    usedTexts.add(normalizeWishText(wish.text))
    slots.push({ wish, lane })
  }

  const placed = shuffle(slots)
  const progresses = shuffle(
    placed.map((_, index) => {
      const span = placed.length === 1 ? 0 : index / (placed.length - 1)
      const jitter = (Math.random() - 0.5) * 0.1
      return Math.min(0.58, Math.max(0.12, 0.14 + span * 0.4 + jitter))
    }),
  )

  return placed.map((slot, index) =>
    makeSlot(slot.wish, slot.lane, {
      progress: progresses[index],
      extraDuration: Math.round(Math.random() * 16000),
    }),
  )
}

export function mergeWish(pool, wish) {
  if (!wish?.id) return pool
  const without = pool.filter((item) => item.id !== wish.id)
  return [wish, ...without]
}

export function topsForLanes(
  fieldHeight,
  laneCount = ACTIVE_WISH_COUNT,
  gap = WISH_GAP,
  laneHeights = null,
) {
  const count = Math.max(1, laneCount)
  if (!laneHeights) {
    const usable = Math.max(0, fieldHeight - gap)
    const band = usable / count
    return Array.from({ length: count }, (_, lane) => gap + lane * band)
  }

  const heights = Array.from({ length: count }, (_, lane) =>
    Math.max(0, Number(laneHeights[lane]) || 0),
  )
  const used = heights.reduce((sum, height) => sum + height, 0)
  const minGap = 4
  let spacing = gap
  let extra = 0
  const packed = used + gap * (count + 1)

  if (packed <= fieldHeight) {
    extra = (fieldHeight - packed) / (count + 1)
  } else if (used + minGap * (count + 1) <= fieldHeight) {
    spacing = (fieldHeight - used) / (count + 1)
  } else {
    spacing = minGap
  }

  const tops = []
  let y = spacing + extra
  for (let lane = 0; lane < count; lane += 1) {
    tops.push(y)
    y += heights[lane] + spacing + extra
  }

  const lastBottom = tops[count - 1] + heights[count - 1]
  if (lastBottom > fieldHeight) {
    const shift = lastBottom - fieldHeight
    return tops.map((top) => Math.max(0, top - shift))
  }
  return tops
}

export const WISH_BASE_OPACITY = 0.62

export function opacityForProgress(progress) {
  const fade = progress <= 0.58 ? 1 : Math.max(0, 1 - (progress - 0.58) / 0.42)
  return fade * WISH_BASE_OPACITY
}

export function overlapCover(wish, zone) {
  if (!zone) return 0
  const overlapX = Math.min(wish.right, zone.right) - Math.max(wish.left, zone.left)
  const overlapY = Math.min(wish.bottom, zone.bottom) - Math.max(wish.top, zone.top)
  if (overlapX <= 0 || overlapY <= 0) return 0
  return Math.min(1, overlapX / Math.max(wish.width, 1))
}
