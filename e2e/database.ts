import type { Page } from '@playwright/test'

const user = {
  id: '00000000-0000-0000-0000-00000000000a',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'user@example.com',
}

/** A token with a made-up signature. Only the test's stand-in database sees it */
function token() {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp })}.test`
}

export interface FakeData {
  /** Rows for the blocks table, as the database returns them. Undated ones are found by their filter */
  blocks?: { start_date: string | null; parent_id?: string | null }[]
  /** Collects what the app saves */
  saved?: { method: string; path: string; body: unknown }[]
}

/** Answers the app's database requests, for an app that is already set up */
export async function fakeDatabase(page: Page, data: FakeData = {}) {
  await page.routeWebSocket(/supabase\.test/, () => {})
  await page.route('http://supabase.test/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    }
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, json: body })

    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (pathname === '/rest/v1/rpc/is_setup_complete') return json(true)
    if (pathname === '/rest/v1/profiles') return json([{ name: 'Sam', username: 'sam' }])
    // Splitting a series answers with the id of its new part
    if (pathname === '/rest/v1/rpc/split_series' || pathname === '/rest/v1/rpc/shift_series') {
      data.saved?.push({ method: request.method(), path: pathname, body: request.postDataJSON() })
      return json('later-part')
    }
    const saves = ['/rest/v1/blocks', '/rest/v1/occurrences', '/rest/v1/rpc/change_series']
    if (saves.includes(pathname) && request.method() !== 'GET') {
      data.saved?.push({ method: request.method(), path: pathname, body: request.postDataJSON() })
      return json(null, 201)
    }
    if (pathname === '/rest/v1/blocks') {
      const search = new URL(request.url()).search
      // Blocks that can be planned: the undated and repeating ones
      if (search.includes('recurrence_kind.neq.none')) {
        return json((data.blocks ?? []).filter((block) => block.start_date === null))
      }
      if (search.includes('parent_id=not.is.null')) {
        return json((data.blocks ?? []).filter((block) => block.parent_id))
      }
      // None of the made-up blocks repeats without set days
      if (search.includes('recurrence_kind.eq.general')) return json([])
      // The names of all blocks
      if (search.includes('select=id')) return json(data.blocks ?? [])
      const undated = search.includes('start_date=is.null')
      return json((data.blocks ?? []).filter((block) => (block.start_date === null) === undated))
    }
    // Everything else the app lists is empty
    if (pathname.startsWith('/rest/v1/') && request.method() === 'GET') return json([])
    if (pathname === '/auth/v1/user') return json(user)
    if (pathname === '/auth/v1/token') {
      const { password } = request.postDataJSON() as { password?: string }
      if (password !== 'right-password') {
        const error = { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }
        return json(error, 400)
      }
      return json({
        access_token: token(),
        refresh_token: 'test-refresh-token',
        token_type: 'bearer',
        expires_in: 3600,
        user,
      })
    }
    return json({ message: 'Not handled by the test' }, 404)
  })
}

export async function signIn(page: Page, path = '/', data: FakeData = {}) {
  // The fixtures are around a Monday that has to be ahead of today, whatever day it really is
  await page.clock.setFixedTime(new Date(2026, 11, 3, 12))
  await fakeDatabase(page, data)
  await page.goto(path)
  await page.getByLabel('Email or username').fill('user@example.com')
  await page.getByLabel('Password').fill('right-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Sign in' }).waitFor({ state: 'detached' })
}
