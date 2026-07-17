import { getUser } from '@netlify/identity'
import { apiError } from './http'

export async function requireAdmin() {
  const user = await getUser()
  if (!user) {
    return {
      user: null,
      error: apiError(401, 'unauthorized', 'Administrator sign-in is required.'),
    }
  }
  return { user, error: null }
}
