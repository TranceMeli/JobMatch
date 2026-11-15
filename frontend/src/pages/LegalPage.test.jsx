import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LegalPage from './LegalPage'

describe('LegalPage', () => {
  it('Datenschutzerklärung nennt Cookie, Matching-Logik, Rechte und den fiktiven Anbieter', () => {
    render(<LegalPage page="privacy" onBack={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toHaveFocus()
    expect(screen.getByText(/Beispielprojekt: Alle Anbieterangaben sind fiktiv/)).toBeInTheDocument()
    for (const section of ['6. Cookies', '4. Matching und Profiling', '8. Deine Rechte']) {
      expect(screen.getByRole('heading', { level: 2, name: section })).toBeInTheDocument()
    }
    expect(screen.getByText(/nur ein technisch notwendiges Cookie/)).toBeInTheDocument()
    expect(screen.getByText(/ohne KI-Dienst und ohne/)).toBeInTheDocument()
  })

  it('Impressum enthält die Angaben nach § 5 DDG', () => {
    render(<LegalPage page="imprint" onBack={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Impressum' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Angaben gemäß § 5 DDG' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'kontakt@jobmatch.example' })).toHaveAttribute('href', 'mailto:kontakt@jobmatch.example')
  })

  it('führt mit "Zurück" zur vorherigen Seite', async () => {
    const onBack = vi.fn()
    render(<LegalPage page="imprint" onBack={onBack} />)

    await userEvent.click(screen.getByRole('button', { name: /Zurück/ }))
    expect(onBack).toHaveBeenCalledOnce()
  })
})
