const number = new Intl.NumberFormat('de-DE')

/** „42.000–48.000 € / Jahr“, „ab 42.000 € / Jahr“ … oder null ohne Angabe */
export function formatSalary(min, max) {
  if (min && max) return `${number.format(min)}–${number.format(max)} € / Jahr`
  if (min) return `ab ${number.format(min)} € / Jahr`
  if (max) return `bis ${number.format(max)} € / Jahr`
  return null
}

/** Standort · Arbeitsmodell · Erfahrung · Gehalt, ohne leere Teile */
export function jobFacts({ location, workModel, experienceLevel, salaryMin, salaryMax }) {
  return [location, workModel, experienceLevel, formatSalary(salaryMin, salaryMax)].filter(Boolean).join(' · ')
}
