/** Links aus E-Mails: „#email-bestaetigen?uid=…&token=…“, „#passwort-zuruecksetzen?…“ und „#matches“ */
export function readHashRoute(hash = window.location.hash) {
  const [page, query = ''] = hash.replace(/^#/, '').split('?')
  if (!['email-bestaetigen', 'passwort-zuruecksetzen', 'matches'].includes(page)) return null

  const params = new URLSearchParams(query)
  return { page, userId: params.get('uid') ?? '', token: params.get('token') ?? '' }
}

/** Token nicht in Adresszeile und Verlauf stehen lassen */
export function clearHashRoute() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}
