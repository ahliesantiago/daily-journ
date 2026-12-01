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

/** Answers the app's database requests, for an app that is already set up */
export async function fakeDatabase(page: Page) {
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

export async function signIn(page: Page, path = '/') {
  await fakeDatabase(page)
  await page.goto(path)
  await page.getByLabel('Email or username').fill('user@example.com')
  await page.getByLabel('Password').fill('right-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Sign in' }).waitFor({ state: 'detached' })
}
