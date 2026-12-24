import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  // Standardbreite Desktop; einzelne Tests setzen die Handybreite selbst
  window.innerWidth = 1280
})

// jsdom kennt showModal/close von <dialog> nicht in allen Versionen
HTMLDialogElement.prototype.showModal ??= function showModal() { this.setAttribute('open', '') }
HTMLDialogElement.prototype.close ??= function close() { this.removeAttribute('open') }

window.scrollTo = () => {}
Element.prototype.scrollIntoView = () => {}
