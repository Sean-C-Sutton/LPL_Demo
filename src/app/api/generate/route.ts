import { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const authHeader = req.headers.get('authorization') ?? ''
  const backendUrl = process.env.BACKEND_URL

  if (!backendUrl) {
    return new Response('No BACKEND_URL configured.', { status: 503 })
  }

  const upstream = await fetch(`${backendUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: JSON.stringify(body),
  })

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
