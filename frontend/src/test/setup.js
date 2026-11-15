import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  // Standardbreite Desktop; einzelne Tests setzen die Handybreite selbst
  window.innerWidth = 1280
})

window.scrollTo = () => {}
Element.prototype.scrollIntoView = () => {}
