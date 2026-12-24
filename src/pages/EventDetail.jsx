import { ticketsHash } from './findRoute.js'
import './EventDetail.css'

function clean(value) {
  return String(value || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatDateParts(iso) {
  const [year, month, day] = String(iso).split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  return {
    weekday: date.toLocaleDateString('en-US', {
      weekday: 'long',
      timeZone: 'UTC',
    }),
    monthDay: date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
  }
}

function eventDates(event) {
  const seen = new Set()
  const dates = []
  for (const item of event.dates || []) {
    if (!item?.date || seen.has(item.date)) continue
    seen.add(item.date)
    dates.push(item)
  }
  return dates
}

function formatScheduleTime(time) {
  return time
    .replace(/\s*[-–—]\s*/g, ' – ')
    .replace(/\b(\d{1,2}:\d{2})(?!\s*(?:AM|PM)\b)/gi, '$1 PM')
}

function uniqueSchedule(event) {
  const seen = new Set()
  const items = []
  for (const item of event.schedule || []) {
    const time = clean(item?.time)
    const activity = clean(item?.activity)
    if (!time || !activity) continue
    const key = `${time.toLowerCase()}|${activity.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    items.push({
      time: formatScheduleTime(time),
      activity,
    })
  }
  return items
}

function uniqueCommaParts(value, skipValue = null) {
  const skip = skipValue ? clean(skipValue).toLowerCase() : null
  const seen = new Set()
  const unique = []
  for (const part of clean(value).split(',')) {
    const item = part.trim()
    if (!item) continue
    const key = item.toLowerCase()
    if (skip && key === skip) continue
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(item)
  }
  return unique
}

function uniqueAddress(address, venue) {
  return uniqueCommaParts(address, venue).join(', ')
}

function addressLines(address, venue) {
  const parts = uniqueCommaParts(address, venue)
  if (parts.length >= 3) {
    return [`${parts.slice(0, -2).join(', ')},`, parts.slice(-2).join(', ')]
  }
  return parts.length ? [parts.join(', ')] : []
}

function mapsQuery(event) {
  const venue = clean(event.venue)
  const address = uniqueAddress(event.address, venue)
  return [venue, address].filter(Boolean).join(', ')
}

function bracketHeading(label) {
  return `[\u00A0\u00A0${label}\u00A0\u00A0]`
}

export default function EventDetail({ event, onBack }) {
  const dates = eventDates(event)
  const schedule = uniqueSchedule(event)
  const venue = clean(event.venue)
  const address = uniqueAddress(event.address, venue)
  const lines = addressLines(event.address, venue)
  const query = mapsQuery(event)
  const mapsUrl = query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : null
  const hasLocation = Boolean(venue || address)
  const city = clean(event.city)
  const state = clean(event.state)
  const place = [city, state].filter(Boolean).join(', ')

  return (
    <div className="event-detail">
      <button
        type="button"
        className="event-detail__back"
        onClick={onBack}
        aria-label={place ? `Back to locations list, ${place}` : 'Back to locations list'}
      >
        <span className="event-detail__back-arrow" aria-hidden="true">
          ←
        </span>
        <span className="event-detail__back-text">
          {city || state ? (
            <>
              {city ? <span>{city}{state ? ',' : ''}</span> : null}
              {state ? <span>{state}</span> : null}
            </>
          ) : (
            'Back'
          )}
        </span>
      </button>

      <h1 className="event-detail__title">{place || 'Event details'}</h1>

      <section className="event-detail__section event-detail__section--tickets" aria-labelledby="event-tickets-heading">
        <h2 id="event-tickets-heading" className="event-detail__heading">
          {bracketHeading('Tickets')}
        </h2>
        <p className="event-detail__lede">Select a date to buy ticket(s)</p>
        {dates.length ? (
          <div className="event-detail__dates">
            {dates.map((item) => {
              const parts = formatDateParts(item.date)
              if (!parts) return null
              const label = [parts.weekday, parts.monthDay, item.startTime]
                .filter(Boolean)
                .join(', ')
              return (
                <button
                  key={item.date}
                  type="button"
                  className="event-detail__date"
                  onClick={() => {
                    window.location.hash = ticketsHash(event.id, item.date)
                  }}
                  aria-label={`Buy tickets for ${label}`}
                >
                  <span className="event-detail__date-day">{parts.weekday}</span>
                  <span className="event-detail__date-meta">{parts.monthDay}</span>
                  {item.startTime ? (
                    <span className="event-detail__date-meta">{item.startTime}</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="event-detail__fallback">Dates coming soon</p>
        )}
      </section>

      {hasLocation ? (
        <section className="event-detail__section" aria-labelledby="event-location-heading">
          <h2 id="event-location-heading" className="event-detail__heading">
            {bracketHeading('Location')}
          </h2>
          <p className="event-detail__address">
            {venue ? (
              <>
                {venue}
                {lines.length ? <br /> : null}
              </>
            ) : null}
            {lines.map((line, index) => (
              <span key={`${line}-${index}`}>
                {line}
                {index < lines.length - 1 ? <br /> : null}
              </span>
            ))}
          </p>
          {mapsUrl ? (
            <a
              className="event-detail__maps"
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="event-detail__maps-text">Open in maps</span>
              {' →'}
            </a>
          ) : null}
        </section>
      ) : null}

      <section className="event-detail__section" aria-labelledby="event-schedule-heading">
        <h2 id="event-schedule-heading" className="event-detail__heading">
          {bracketHeading('Event schedule')}
        </h2>
        {schedule.length ? (
          <ul className="event-detail__schedule">
            {schedule.map((item) => (
              <li key={`${item.time}|${item.activity}`}>
                <span>{item.time}</span>
                <span aria-hidden="true">|</span>
                <span>{item.activity}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="event-detail__fallback">Schedule coming soon</p>
        )}
      </section>
    </div>
  )
}
