import { useEffect, useId, useState } from 'react'
import './Navigation.css'

const items = [
  { label: 'Find an event', href: '#find-an-event' },
  { label: 'Write a wish', href: '#write-a-wish' },
  { label: 'About us', href: '#about-us' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Contact', href: '#contact' },
]

const COLLAPSED_QUERY = '(max-width: 1024px)'

function Navigation({ activeHref }) {
  const [open, setOpen] = useState(false)
  const listId = useId()

  useEffect(() => {
    function closeMenu() {
      setOpen(false)
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') closeMenu()
    }

    function onPointerDown(event) {
      if (!open) return
      if (event.target.closest('.brand')) return
      closeMenu()
    }

    function onResize() {
      if (!window.matchMedia(COLLAPSED_QUERY).matches) closeMenu()
    }

    window.addEventListener('hashchange', closeMenu)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('hashchange', closeMenu)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  return (
    <nav
      className={open ? 'navigation is-open' : 'navigation'}
      aria-label="Primary"
    >
      <button
        type="button"
        className="navigation__toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <ul className="navigation__list" id={listId}>
        {items.map((item) => (
          <li key={item.href} className="navigation__item">
            <a
              href={item.href}
              className={item.href === activeHref ? 'is-active' : undefined}
              aria-current={item.href === activeHref ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default Navigation
