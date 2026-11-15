import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProfileForm from './ProfileForm'

describe('ProfileForm – Bewerberprofil', () => {
  it('verknüpft alle Labels mit ihren Eingabefeldern', () => {
    render(<ProfileForm role="User" onSubmit={vi.fn()} />)

    for (const label of [
      'Vollständiger Name *', 'Gewünschte Position', 'Ausbildung', 'Skills', 'Sprachen',
      'Standort', 'Gehaltsvorstellung (€ / Jahr)', 'GitHub', 'LinkedIn', 'Portfolio',
      'Lebenslauf (Link)', 'Kurze Bio',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    expect(screen.getByLabelText('Vollständiger Name *')).toBeRequired()
    expect(screen.getByLabelText('GitHub')).toHaveAttribute('type', 'url')
  })

  it('benennt Auswahlgruppen über ihr Label', () => {
    render(<ProfileForm role="User" onSubmit={vi.fn()} />)

    const level = screen.getByRole('group', { name: 'Erfahrungslevel' })
    expect(within(level).getByRole('button', { name: 'Senior' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Remote-Präferenz' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Verfügbarkeit' })).toBeInTheDocument()
  })

  it('verlangt einen Namen, zeigt den Fehler am Feld und fokussiert es', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="User" onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('button', { name: 'Profil erstellen →' }))

    const name = screen.getByLabelText('Vollständiger Name *')
    expect(screen.getByText('Gib deinen Namen ein.')).toBeInTheDocument()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Gib deinen Namen ein.')
    expect(name).toHaveFocus()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('wertet einen Namen nur aus Leerzeichen als leer', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="User" onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('Vollständiger Name *'), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Profil erstellen →' }))

    expect(screen.getByText('Gib deinen Namen ein.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('übergibt beim Speichern die ausgefüllten Felder', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="User" onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('Vollständiger Name *'), 'Anna Schmidt')
    await userEvent.type(screen.getByLabelText('Gewünschte Position'), 'Junior Frontend Developer')
    await userEvent.click(within(screen.getByRole('group', { name: 'Erfahrungslevel' })).getByRole('button', { name: 'Junior' }))
    await userEvent.type(screen.getByLabelText('Skills'), 'React{Enter}')
    await userEvent.type(screen.getByLabelText('Skills'), 'CSS{Enter}')
    await userEvent.type(screen.getByLabelText('Standort'), 'Karlsruhe')
    await userEvent.click(screen.getByRole('button', { name: 'Hybrid' }))
    await userEvent.type(screen.getByLabelText('Gehaltsvorstellung (€ / Jahr)'), '52000')
    await userEvent.type(screen.getByLabelText('Kurze Bio'), 'Lerne gern dazu.')
    await userEvent.click(screen.getByRole('button', { name: 'Profil erstellen →' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Anna Schmidt',
      desiredPosition: 'Junior Frontend Developer',
      experienceLevel: 'Junior',
      skills: ['React', 'CSS'],
      location: 'Karlsruhe',
      remotePreference: 'Hybrid',
      salaryExpectation: '52000',
      bio: 'Lerne gern dazu.',
    }))
  })

  it('übernimmt vorhandene Werte und beschriftet den Button als Speichern', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="User" onSubmit={onSubmit} initialValues={{ name: 'Anna Schmidt', skills: ['React'] }} />)

    expect(screen.getByLabelText('Vollständiger Name *')).toHaveValue('Anna Schmidt')
    expect(screen.getByText('React')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'React entfernen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Profil speichern →' }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Anna Schmidt', skills: [] }))
  })
})

describe('ProfileForm – Unternehmensprofil', () => {
  it('verknüpft alle Labels mit ihren Eingabefeldern', () => {
    render(<ProfileForm role="Company" onSubmit={vi.fn()} />)

    for (const label of [
      'Unternehmensname *', 'Branche', 'Standorte', 'Gesuchte Stelle', 'Gesuchte Skills',
      'Gehalt minimum (€ / Jahr)', 'Gehalt maximum (€ / Jahr)', 'Benefits', 'Unternehmens-Pitch',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('group', { name: 'Unternehmensgröße' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Erforderliche Erfahrung' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Remote-Optionen' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Vollständiger Name *')).not.toBeInTheDocument()
  })

  it('verlangt den Unternehmensnamen', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="Company" onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('button', { name: 'Profil erstellen →' }))

    expect(screen.getByText('Gib den Namen des Unternehmens ein.')).toBeInTheDocument()
    expect(screen.getByLabelText('Unternehmensname *')).toHaveFocus()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('übergibt beim Speichern die Unternehmensfelder inklusive Mehrfachauswahl', async () => {
    const onSubmit = vi.fn()
    render(<ProfileForm role="Company" onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('Unternehmensname *'), 'TechBau GmbH')
    await userEvent.type(screen.getByLabelText('Branche'), 'Software')
    await userEvent.click(within(screen.getByRole('group', { name: 'Unternehmensgröße' })).getByRole('button', { name: '11-50' }))
    await userEvent.type(screen.getByLabelText('Gesuchte Stelle'), 'Frontend Developer')
    await userEvent.type(screen.getByLabelText('Gesuchte Skills'), 'TypeScript{Enter}')
    const remote = screen.getByRole('group', { name: 'Remote-Optionen' })
    await userEvent.click(within(remote).getByRole('button', { name: 'Remote' }))
    await userEvent.click(within(remote).getByRole('button', { name: 'Hybrid' }))
    await userEvent.type(screen.getByLabelText('Gehalt minimum (€ / Jahr)'), '50000')
    await userEvent.type(screen.getByLabelText('Gehalt maximum (€ / Jahr)'), '65000')
    await userEvent.click(screen.getByRole('button', { name: 'Profil erstellen →' }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'TechBau GmbH',
      industry: 'Software',
      companySize: '11-50',
      jobtitle: 'Frontend Developer',
      requiredSkills: ['TypeScript'],
      remoteOptions: ['Remote', 'Hybrid'],
      salaryMin: '50000',
      salaryMax: '65000',
    }))
  })
})
