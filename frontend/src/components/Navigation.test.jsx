import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Navbar from './Navbar'
import Footer from './Footer'
import SwipeButtons from './SwipeButtons'

function renderNavbar(props = {}) {
  const handlers = { setView: vi.fn(), onAccount: vi.fn(), onLogout: vi.fn(), onHome: vi.fn(), onQuestions: vi.fn() }
  render(<Navbar view="swipe" newMatches={2} userName="Default User" {...handlers} {...props} />)
  return handlers
}

describe('Navbar (Desktop)', () => {
  it('zeigt drei beschriftete Bereiche und markiert die aktive Seite', () => {
    renderNavbar()
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })

    expect(within(nav).getAllByRole('button')).toHaveLength(3)
    expect(within(nav).getByRole('button', { name: /Entdecken/ })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: /Matches/ })).toHaveTextContent('2 neu')
  })

  it('zeigt Unternehmen zusätzlich ihre Stellen und ohne neue Matches keinen Zähler', async () => {
    const { setView } = renderNavbar({ isCompany: true, newMatches: 0 })

    expect(screen.getByRole('button', { name: /Matches/ })).not.toHaveTextContent('neu')
    await userEvent.click(screen.getByRole('button', { name: /Stellen/ }))
    expect(setView).toHaveBeenCalledWith('jobs')
  })

  it('öffnet „Daten und Konto“ über das Kontomenü', async () => {
    const { onAccount } = renderNavbar()

    await userEvent.click(screen.getByRole('button', { name: /Default User/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: /Daten und Konto/ }))

    expect(onAccount).toHaveBeenCalledOnce()
  })

  it('öffnet das Kontomenü, fokussiert den ersten Eintrag und schließt mit Escape', async () => {
    renderNavbar()
    const trigger = screen.getByRole('button', { name: /Default User/ })

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: /Mein Profil/ })).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('meldet über das Kontomenü ab', async () => {
    const { onLogout } = renderNavbar()

    await userEvent.click(screen.getByRole('button', { name: /Default User/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: /Abmelden/ }))

    expect(onLogout).toHaveBeenCalledOnce()
  })
})

describe('Navbar (Handy)', () => {
  it('zeigt eine Tab-Leiste mit vier beschrifteten Tabs', () => {
    window.innerWidth = 375
    renderNavbar({ view: 'profile-card' })
    const tabs = within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getAllByRole('button')

    expect(tabs).toHaveLength(4)
    ;['Entdecken', 'Matches', 'Fragen', 'Profil'].forEach((label, i) => expect(tabs[i]).toHaveTextContent(label))
    expect(tabs[1]).toHaveTextContent('2')
    expect(tabs[3]).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /Kontomenü/ })).toBeInTheDocument()
  })
})

describe('Footer', () => {
  it('öffnet Datenschutz und Impressum und bietet einen Kontakt-Link', async () => {
    const onShowLegal = vi.fn()
    render(<Footer onShowLegal={onShowLegal} />)

    await userEvent.click(screen.getByRole('button', { name: 'Datenschutz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Impressum' }))

    expect(onShowLegal.mock.calls).toEqual([['privacy'], ['imprint']])
    expect(screen.getByRole('link', { name: 'Kontakt' })).toHaveAttribute('href', 'mailto:kontakt@jobmatch.example')
    expect(screen.getByText(/fiktives Beispielprojekt/)).toBeInTheDocument()
  })
})

describe('SwipeButtons', () => {
  it('hat Textlabels, Tastaturkürzel und ruft die Aktionen auf', async () => {
    const onPass = vi.fn()
    const onLike = vi.fn()
    render(<SwipeButtons onPass={onPass} onLike={onLike} />)

    const pass = screen.getByRole('button', { name: /Passen/ })
    const like = screen.getByRole('button', { name: /Interesse zeigen/ })
    expect(pass).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft')
    expect(like).toHaveAttribute('aria-keyshortcuts', 'ArrowRight')

    await userEvent.click(pass)
    await userEvent.click(like)
    expect(onPass).toHaveBeenCalledOnce()
    expect(onLike).toHaveBeenCalledOnce()
  })

  it('bietet keinen irreführenden "Super Like" mehr an', () => {
    render(<SwipeButtons onPass={vi.fn()} onLike={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Super/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})
