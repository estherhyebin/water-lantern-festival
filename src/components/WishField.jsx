import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  fetchApprovedWishes,
  subscribeToApprovedWishes,
} from '../lib/wishesApi.js'
import {
  ACTIVE_WISH_COUNT,
  WISH_GAP,
  fittingLaneCount,
  makeSlot,
  mergeWish,
  normalizeWishText,
  pickNextWish,
  seedSlots,
  topsForLanes,
} from '../lib/wishPool.js'
import Wish from './Wish.jsx'
import './WishField.css'

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function measureMaxWishHeight(field, wishes) {
  if (!field || !wishes.length) return 0
  const probe = document.createElement('p')
  probe.className = 'wish'
  probe.setAttribute('aria-hidden', 'true')
  probe.style.visibility = 'hidden'
  probe.style.pointerEvents = 'none'
  probe.style.transform = 'none'
  document.body.appendChild(probe)
  let maxHeight = 0
  for (const wish of wishes) {
    probe.textContent = wish.text
    maxHeight = Math.max(maxHeight, probe.scrollHeight)
  }
  probe.remove()
  return maxHeight
}

export default function WishField({ incomingWish = null, onStatus }) {
  const [slots, setSlots] = useState([])
  const [reducedMotion, setReducedMotion] = useState(false)
  const fieldRef = useRef(null)
  const poolRef = useRef([])
  const slotsRef = useRef([])
  const pendingRef = useRef([])
  const ignoreRealtimeRef = useRef(new Set())
  const shownIdsRef = useRef(new Set())
  const shownTextsRef = useRef(new Set())
  const laidOutHeightRef = useRef(0)
  const reservedHeightRef = useRef(0)
  const laneCountRef = useRef(ACTIVE_WISH_COUNT)
  const [laneCount, setLaneCount] = useState(ACTIVE_WISH_COUNT)
  const [laneLayout, setLaneLayout] = useState({
    tops: topsForLanes(480),
  })

  function markShown(wish) {
    if (!wish) return
    shownIdsRef.current.add(wish.id)
    shownTextsRef.current.add(normalizeWishText(wish.text))
  }

  const updateLaneLayout = useCallback(({ force = false } = {}) => {
    const field = fieldRef.current
    if (!field) return
    const height = field.clientHeight
    if (height <= 0) return
    const reservedHeight = measureMaxWishHeight(field, poolRef.current)
    if (reservedHeight <= 0) return
    const nextCount = fittingLaneCount(height, reservedHeight)
    const layoutUnchanged =
      !force &&
      laidOutHeightRef.current === height &&
      reservedHeightRef.current === reservedHeight &&
      laneCountRef.current === nextCount
    if (!layoutUnchanged) {
      const laneHeights = Array.from({ length: nextCount }, () => reservedHeight)
      laidOutHeightRef.current = height
      reservedHeightRef.current = reservedHeight
      laneCountRef.current = nextCount
      setLaneCount(nextCount)
      setLaneLayout({
        tops: topsForLanes(height, nextCount, WISH_GAP, laneHeights),
      })
    }
    setSlots((current) => {
      const kept = current.filter((slot) => slot.lane < nextCount)
      if (kept.length === current.length && kept.length === nextCount) {
        return current
      }
      if (!kept.length && poolRef.current.length) {
        const seeded = seedSlots(poolRef.current, nextCount)
        for (const slot of seeded) markShown(slot.wish)
        return seeded
      }
      const usedLanes = new Set(kept.map((slot) => slot.lane))
      const next = [...kept]
      for (let lane = 0; lane < nextCount; lane += 1) {
        if (usedLanes.has(lane)) continue
        const showingTexts = new Set(
          next.map((slot) => normalizeWishText(slot.wish.text)),
        )
        const nextWish =
          pickNextWish(poolRef.current, shownIdsRef.current, shownTextsRef.current) ||
          poolRef.current.find(
            (wish) => !showingTexts.has(normalizeWishText(wish.text)),
          )
        if (!nextWish) break
        markShown(nextWish)
        next.push(makeSlot(nextWish, lane))
      }
      return next
    })
  }, [])

  useEffect(() => {
    const field = fieldRef.current
    const label = document.getElementById('wish-label')
    if (!field || !label) return undefined

    function keepWishesAboveLabel() {
      const host = field.offsetParent
      if (!host) return
      const hostBox = host.getBoundingClientRect()
      const labelBox = label.getBoundingClientRect()
      const gap = 20
      field.style.bottom = `${Math.max(0, hostBox.bottom - labelBox.top + gap)}px`
      updateLaneLayout()
    }

    keepWishesAboveLabel()
    const observer = new ResizeObserver(keepWishesAboveLabel)
    observer.observe(label)
    observer.observe(field)
    window.addEventListener('resize', keepWishesAboveLabel)
    let cancelled = false
    document.fonts?.ready?.then(() => {
      if (!cancelled) updateLaneLayout({ force: true })
    })
    return () => {
      cancelled = true
      observer.disconnect()
      window.removeEventListener('resize', keepWishesAboveLabel)
    }
  }, [updateLaneLayout])

  useLayoutEffect(() => {
    updateLaneLayout()
  }, [slots, updateLaneLayout])

  useEffect(() => {
    slotsRef.current = slots
  }, [slots])

  const recycleLane = useCallback((lane) => {
    setSlots((current) => {
      let nextWish = null
      while (!nextWish && pendingRef.current.length) {
        const candidate = pendingRef.current.shift()
        if (
          candidate &&
          !shownIdsRef.current.has(candidate.id) &&
          !shownTextsRef.current.has(normalizeWishText(candidate.text))
        ) {
          nextWish = candidate
        }
      }
      if (!nextWish) {
        nextWish = pickNextWish(
          poolRef.current,
          shownIdsRef.current,
          shownTextsRef.current,
        )
      }
      if (!nextWish) {
        const showingTexts = new Set(
          current.map((slot) => normalizeWishText(slot.wish.text)),
        )
        const reusable = poolRef.current.filter(
          (wish) => !showingTexts.has(normalizeWishText(wish.text)),
        )
        if (reusable.length) {
          nextWish = reusable[Math.floor(Math.random() * reusable.length)]
        }
      }

      if (!nextWish || lane >= laneCountRef.current) {
        return current.filter((slot) => slot.lane !== lane)
      }

      markShown(nextWish)
      const extraDuration = Math.round(Math.random() * 16000)
      const nextSlot = makeSlot(nextWish, lane, { extraDuration })
      return current
        .filter((slot) => slot.lane !== lane)
        .concat(nextSlot)
    })
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    function syncMotion() {
      setReducedMotion(media.matches)
    }
    syncMotion()
    media.addEventListener('change', syncMotion)
    return () => media.removeEventListener('change', syncMotion)
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchApprovedWishes().then((result) => {
      if (cancelled) return
      poolRef.current = result.wishes
      const field = fieldRef.current
      const reservedHeight = measureMaxWishHeight(field, result.wishes)
      const nextCount = fittingLaneCount(
        field?.clientHeight || 0,
        reservedHeight,
      )
      laneCountRef.current = nextCount
      const nextSlots = seedSlots(result.wishes, nextCount)
      shownIdsRef.current = new Set(nextSlots.map((slot) => slot.wish.id))
      shownTextsRef.current = new Set(
        nextSlots.map((slot) => normalizeWishText(slot.wish.text)),
      )
      setSlots(nextSlots)
      updateLaneLayout({ force: true })
      onStatus?.(result)
    })

    const unsubscribe = subscribeToApprovedWishes((wish) => {
      if (ignoreRealtimeRef.current.has(wish.id)) return
      poolRef.current = mergeWish(poolRef.current, wish)
      updateLaneLayout()
      const showing = new Set(slotsRef.current.map((slot) => slot.wish.id))
      if (
        showing.has(wish.id) ||
        shownIdsRef.current.has(wish.id) ||
        pendingRef.current.some((item) => item.id === wish.id)
      ) {
        return
      }
      pendingRef.current.push(wish)
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [onStatus, updateLaneLayout])

  useEffect(() => {
    if (!incomingWish) return
    ignoreRealtimeRef.current.add(incomingWish.id)
    poolRef.current = mergeWish(poolRef.current, incomingWish)
    pendingRef.current = pendingRef.current.filter((item) => item.id !== incomingWish.id)
    updateLaneLayout()

    setSlots((current) => {
      const showing = current.some((slot) => slot.wish.id === incomingWish.id)
      if (showing) return current
      if (shownIdsRef.current.has(incomingWish.id)) return current
      if (pendingRef.current.some((item) => item.id === incomingWish.id)) return current

      if (current.length < laneCountRef.current) {
        markShown(incomingWish)
        const usedLanes = new Set(current.map((slot) => slot.lane))
        const lane = [...Array(laneCountRef.current).keys()].find((index) => !usedLanes.has(index)) ?? 0
        return current.concat(makeSlot(incomingWish, lane))
      }

      pendingRef.current.push(incomingWish)
      return current
    })
  }, [incomingWish, updateLaneLayout])

  return (
    <div
      ref={fieldRef}
      className="wish-field"
      aria-hidden={prefersReducedMotion() ? undefined : true}
    >
      {slots
        .filter((slot) => slot.lane < laneCount)
        .map((slot) => (
          <Wish
            key={slot.key}
            slot={slot}
            top={laneLayout.tops[slot.lane] ?? 0}
            reducedMotion={reducedMotion}
            onFinished={recycleLane}
          />
        ))}
    </div>
  )
}
