import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { applyTheme } from '@/theme/theme'
import { install, watchInstall } from './install'
import { InstallSection } from './InstallSection'
import { PwaGate } from './PwaGate'

const worker = vi.hoisted(() => ({ needRefresh: false, update: vi.fn(), dismiss: vi.fn() }))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [worker.needRefresh, worker.dismiss],
    updateServiceWorker: worker.update,
  }),
}))

function connection(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')))
}

afterEach(() => {
  worker.needRefresh = false
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

test('waits for a connection when opened without one', () => {
  connection(false)
  render(<PwaGate>The app</PwaGate>)

  expect(screen.getByRole('heading', { name: "You're offline" })).toBeInTheDocument()
  expect(screen.queryByText('The app')).not.toBeInTheDocument()

  connection(true)
  expect(screen.getByText('The app')).toBeInTheDocument()
})

test('keeps the app on screen when the connection drops', () => {
  render(<PwaGate>The app</PwaGate>)
  connection(false)

  expect(screen.getByText('The app')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent("You're offline")

  connection(true)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('reloads for a new version only when asked', () => {
  worker.needRefresh = true
  render(<PwaGate>The app</PwaGate>)

  expect(screen.getByRole('status')).toHaveTextContent('New version available')
  expect(worker.update).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Later' }))
  expect(worker.dismiss).toHaveBeenCalledWith(false)
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(worker.update).toHaveBeenCalled()
})

test('offers to install when the browser allows it', async () => {
  watchInstall()
  render(<InstallSection />)
  expect(screen.getByText(/browser's menu/)).toBeInTheDocument()

  const offer = Object.assign(new Event('beforeinstallprompt'), { prompt: vi.fn() })
  act(() => void window.dispatchEvent(offer))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Install' })))

  expect(offer.prompt).toHaveBeenCalled()
  await act(() => install())
  expect(offer.prompt).toHaveBeenCalledTimes(1)

  act(() => void window.dispatchEvent(new Event('appinstalled')))
  expect(screen.getByText("You're using the installed app.")).toBeInTheDocument()
})

test("colors the phone's status bar to match", () => {
  const meta = document.createElement('meta')
  meta.name = 'theme-color'
  document.head.append(meta)

  applyTheme('dark')
  expect(meta.content).toBe('#0d141f')
  applyTheme('light')
  expect(meta.content).toBe('#f8fafd')
  meta.remove()
})
