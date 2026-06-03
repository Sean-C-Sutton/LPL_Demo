import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'

const QUEUE_PATH = path.join(process.cwd(), 'queue.json')

async function readQueue() {
  const raw = await fs.readFile(QUEUE_PATH, 'utf-8')
  return JSON.parse(raw)
}

async function writeQueue(data: unknown[]) {
  await fs.writeFile(QUEUE_PATH, JSON.stringify(data, null, 2))
}

export async function GET() {
  const queue = await readQueue()
  return NextResponse.json(queue)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const queue = await readQueue()
  const item = {
    id: `q-${randomUUID().slice(0, 8)}`,
    workflow: body.workflow,
    agent: body.agent,
    brief: body.brief,
    output: body.output,
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  queue.push(item)
  await writeQueue(queue)
  return NextResponse.json(item, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json()
  const queue = await readQueue()
  const filtered = queue.filter((i: { id: string }) => i.id !== id)
  if (filtered.length === queue.length) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await writeQueue(filtered)
  return new NextResponse(null, { status: 204 })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json()
  const queue = await readQueue()
  const idx = queue.findIndex((i: { id: string }) => i.id === body.id)
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  queue[idx] = {
    ...queue[idx],
    status: body.status,
    reviewerNote: body.reviewerNote ?? null,
    editedOutput: body.editedOutput ?? null,
    reviewedAt: new Date().toISOString(),
  }
  await writeQueue(queue)
  return NextResponse.json(queue[idx])
}
