'use client'

import { useState, useRef, useEffect } from 'react'

type Screen = 'launcher' | 'generation' | 'queue'
type AuthState = 'checking' | 'unauthenticated' | 'authenticated'
type Status = 'pending' | 'approved' | 'approved_with_edits' | 'rejected'

interface QueueItem {
  id: string
  workflow: string
  agent: string
  brief: string
  output: string
  status: Status
  createdAt: string
  reviewerNote?: string
  editedOutput?: string
  reviewedAt?: string
}

const DEMO_STAGES = [
  {
    workflow: 'New Feature',
    agent: 'PM',
    brief: 'Advisors need a way to flag incoming ACAT transfers above a configurable dollar threshold for compliance review before the assets settle into the client account. Today this is manual — advisors email the compliance desk and the desk back-fills a ticket. We want the flag to be raised automatically at ACAT initiation, route to a compliance queue, and block settlement until reviewed. Threshold should default to $250K but be configurable per advisory practice.',
    output: `EPIC: ACAT-COMP-001 — Automated Compliance Flagging for High-Value ACAT Transfers

Business Value: Reduce compliance back-fill time from ~48hrs to <4hrs.
Eliminate manual email routing. Establish audit trail for FINRA examiner
reconstruction of high-value transfer reviews.

─────────────────────────────────────────────────────────────

STORY ACAT-COMP-001-A
As an Advisor
I want incoming ACAT transfers above my practice's configured threshold
   to be automatically flagged for compliance
So that I don't have to manually email the compliance desk and risk
   missing high-value transfers.

Acceptance Criteria:
  AC1 — GIVEN an incoming ACAT transfer with total value ≥ threshold
        WHEN the ACAT initiation event is received
        THEN a compliance flag record is created within 30 seconds
        AND the transfer status is set to "Pending Compliance Review"
        AND settlement is blocked until the flag is resolved.

  AC2 — GIVEN a flagged ACAT transfer
        WHEN the advisor views the transfer detail page
        THEN the compliance flag, reason, and review status are visible
        AND the advisor sees the assigned compliance reviewer name.

⚑ AMBIGUITY FLAG — Threshold currency: USD only, or multi-currency support?
   Defaulting to USD pending PM confirmation.

─────────────────────────────────────────────────────────────

STORY ACAT-COMP-001-B
As a Compliance Officer
I want flagged transfers to appear in a prioritized review queue
So that I can review high-value transfers in order of regulatory urgency.

Acceptance Criteria:
  AC1 — GIVEN one or more flagged ACAT transfers exist
        WHEN I open the Compliance Review Queue
        THEN transfers are sorted by transfer value descending by default
        AND I can re-sort by initiation timestamp or advisor practice
        AND each row shows: advisor name, client name (masked per role),
            transfer value, source institution, time-in-queue.

  AC2 — GIVEN I open a flagged transfer
        WHEN I select Approve, Reject, or Request More Info
        THEN my decision is recorded with my reviewer ID and timestamp
        AND the advisor receives an in-app notification within 60 seconds.

─────────────────────────────────────────────────────────────

STORY ACAT-COMP-001-C
As an Operations Manager (Advisory Practice)
I want to configure my practice's flagging threshold
So that the flagging behavior matches my practice's risk posture and
   client mix.

Acceptance Criteria:
  AC1 — GIVEN I have Operations Manager role for my practice
        WHEN I navigate to Practice Settings → Compliance Thresholds
        THEN I can set the ACAT flag threshold between $100K and $5M
        AND changes take effect within 5 minutes of save
        AND prior threshold value is retained in audit history.

─────────────────────────────────────────────────────────────

NFR STORIES (auto-generated)

NFR-001 — Performance: Flag creation < 30s p95 from ACAT event receipt.
NFR-002 — Auditability: All flag state changes (create, assign, decide)
          written to immutable audit log with reviewer ID + timestamp,
          retained per FINRA Rule 4511 (6 years minimum).
NFR-003 — Availability: Compliance Review Queue available 99.9% during
          US market hours (9:30 ET – 4:00 ET, M–F).
NFR-004 — Security: Threshold configuration restricted to Operations
          Manager role; all changes attributed to named LPL identity
          via SSO.

─────────────────────────────────────────────────────────────

OPEN QUESTIONS FOR PM REVIEW
  Q1 — Does threshold apply to gross transfer value or net-of-fees?
  Q2 — Should partial-ACAT transfers aggregate against the threshold
       within a 30-day window?
  Q3 — Confirm: regulated-feature exclusion — does this Phase 1 story
       set need MRM review before pilot, or is it operational-tier only?

Story Quality Score: 4.1 / 5.0  (target ≥ 3.5)
Estimated PM Review Time: ~45 min  (target ≤ 90 min)

Session ID: forge-sess-7a3f9c21 · Agent: bmad-pm-v6 · Model: claude-opus-4.5`,
  },
  {
    workflow: 'Existing App Upgrade',
    agent: 'Architect',
    brief: 'Existing ACAT processing runs in the Advisor Technology product line, Java/Spring on EKS, events on Kafka. Compliance workflows currently live in a separate ServiceNow instance. ARB pattern catalog: use event-sourced state machines for any regulated workflow; reuse the existing Compliance API gateway pattern (ADR-2024-018).',
    output: `ARCHITECTURE CONFORMANCE REPORT
Feature: ACAT-COMP-001 · Compliance Flagging
Workflow: B · Stage: B2 (Design)

═════════════════════════════════════════════════════════════
COMPONENT MAP (C2)
═════════════════════════════════════════════════════════════

[ACAT Event Bus (Kafka)]
       │
       ▼
┌─────────────────────────────┐
│ Compliance Flag Service     │  ← NEW
│ (Java/Spring, EKS)          │
│ - Threshold evaluator       │
│ - Event-sourced state       │
└─────────────────────────────┘
       │                  │
       ▼                  ▼
[Compliance API GW]   [Audit Log (immutable)]
  (ADR-2024-018)        retain 6yr · FINRA 4511
       │
       ▼
┌─────────────────────────────┐
│ Compliance Review Queue UI  │  ← NEW
│ (React, existing shell)     │
└─────────────────────────────┘

═════════════════════════════════════════════════════════════
ARB PATTERN CONFORMANCE
═════════════════════════════════════════════════════════════

✓ Event-sourced state machine            (ADR-2023-007)
      Flag lifecycle: Created → Assigned → Decided
      All transitions emit Kafka events to audit topic.

✓ Compliance API Gateway reuse           (ADR-2024-018)
      New service registers behind existing GW; no new
      ingress path created.

✓ Role-based access via LPL IAM          (ADR-2022-014)
      Operations Manager, Compliance Officer, Advisor
      roles already defined; no new role required.

⚠ DRIFT DETECTED — Threshold configuration storage
      Story ACAT-COMP-001-C implies per-practice config.
      Existing Practice Settings store is DynamoDB
      (ADR-2024-002), but team's initial sketch proposed
      Postgres. Recommend conforming to DynamoDB pattern.
      Severity: MEDIUM · Requires Architect review.

═════════════════════════════════════════════════════════════
INTEGRATION CONTRACTS
═════════════════════════════════════════════════════════════

ACAT Event Consumer
   Topic:    acat.transfer.initiated.v2
   Schema:   confluence://schemas/acat-transfer-v2.avsc
   DLQ:      acat.transfer.initiated.dlq

Compliance Decision Publisher
   Topic:    compliance.flag.decided.v1  (NEW)
   Schema:   to be authored — recommend mirroring
             compliance.review.decided.v1 from
             ServiceNow integration (deprecating).

═════════════════════════════════════════════════════════════
SECURITY & COMPLIANCE NOTES
═════════════════════════════════════════════════════════════

· No customer PII enters the flag service prompt context.
   Flag metadata only (advisor ID, account ID, transfer value).
· Audit log writes are synchronous before status mutation —
   no risk of state change without audit record.
· Threshold changes require Operations Manager role; SoD
   check: same user cannot both configure threshold AND
   decide flags within their practice.

═════════════════════════════════════════════════════════════
OPEN ITEMS FOR ARCHITECT REVIEW
═════════════════════════════════════════════════════════════

Q1 — Confirm DynamoDB for threshold config (drift item).
Q2 — Should the Compliance Flag Service own the block on
      settlement, or publish a "settlement-hold-required"
      event consumed by the existing Settlement Orchestrator?
      Recommendation: publish event (looser coupling).
Q3 — Retention of decision rationale text — Confluence ADR
      silent on free-text reviewer notes; recommend 6yr
      parity with audit log.

Pattern Conformance: 3 of 4 patterns clean · 1 drift flagged
Session ID: forge-sess-7a3f9c21 · Agent: bmad-architect-v6`,
  },
  {
    workflow: 'New Feature',
    agent: 'QA',
    brief: 'Existing test infrastructure: JUnit 5, Testcontainers (Kafka, DynamoDB Local), WireMock for upstream simulation. Functional tests run in CI on every PR. Regression suite tagged @RegressionTier1 (~12 min runtime). LPL test management tool: Xray for Jira; every test case linked to a story key.',
    output: `TEST DESIGN REPORT
Feature: ACAT-COMP-001 · Compliance Flagging
Workflow: B · Stage: B4 (Test)

═════════════════════════════════════════════════════════════
TEST PLAN SUMMARY
═════════════════════════════════════════════════════════════

  Test Cases Generated:  18
       ◦ Unit tests:           9
       ◦ Integration tests:    5
       ◦ Functional/E2E:       4
  Regression Impact:     +6 cases tagged @RegressionTier1
  Coverage Target:       ≥ 85% line · ≥ 75% branch on new code
  Linked to Xray:        ACAT-COMP-001 epic (auto-linked)

═════════════════════════════════════════════════════════════
UNIT TEST CASES · ComplianceFlagServiceTest
═════════════════════════════════════════════════════════════

  TC-UT-001 · shouldFlagWhenValueExceedsThreshold
    Story:    ACAT-COMP-001-A · AC1
    Given:    threshold = $250,000
    When:     ACAT event arrives with value = $300,000
    Then:     flag created with status = PENDING_REVIEW
              settlement-hold event emitted

  TC-UT-002 · shouldFlagWhenValueEqualsThreshold (boundary)
    Story:    ACAT-COMP-001-A · AC1
    Given:    threshold = $250,000
    When:     ACAT event arrives with value = $250,000
    Then:     flag created (≥ inclusive comparison)

  TC-UT-003 · shouldNotFlagWhenValueBelowThreshold
    Story:    ACAT-COMP-001-A · AC1
    Given:    threshold = $250,000
    When:     ACAT event arrives with value = $249,999
    Then:     no flag created · no settlement hold

  TC-UT-004 · shouldRejectThresholdBelowMinimum (boundary)
    Story:    ACAT-COMP-001-C · AC1
    Given:    Operations Manager attempts threshold = $99,000
    When:     ThresholdEvaluator.setThreshold called
    Then:     ValidationException · threshold not persisted

  TC-UT-005 · shouldRejectThresholdAboveMaximum (boundary)
    Story:    ACAT-COMP-001-C · AC1
    Given:    Operations Manager attempts threshold = $5,000,001
    When:     ThresholdEvaluator.setThreshold called
    Then:     ValidationException

  TC-UT-006 · shouldEnforceSoDOnDecision
    Story:    ACAT-COMP-001-C · AC1 (drift item from B3)
    Given:    user U1 configured practice threshold yesterday
    When:     user U1 attempts to decide a flag in same practice
    Then:     AccessDeniedException with SoD-violation reason

  TC-UT-007 · shouldRecordDecisionWithReviewerAndTimestamp
    Story:    ACAT-COMP-001-B · AC2
    Then:     decision record contains reviewerId, decidedAt,
              decision ∈ {APPROVE, REJECT, REQUEST_INFO}

  TC-UT-008 · shouldEmitFlagDecidedEventOnApprove
    Story:    ACAT-COMP-001-B · AC2
    Then:     compliance.flag.decided.v1 event published
              with correlationId = original ACAT transferId

  TC-UT-009 · shouldWriteAuditBeforeStateMutation
    Story:    NFR-002
    Given:    audit log writer fails
    When:     createFlag invoked
    Then:     flag state NOT mutated · exception propagated

═════════════════════════════════════════════════════════════
INTEGRATION TEST CASES · Testcontainers
═════════════════════════════════════════════════════════════

  TC-IT-001 · acatEventConsumer_endToEnd
    Stack:    embedded Kafka + DynamoDB Local
    Story:    ACAT-COMP-001-A · AC1
    Verifies: event consumed → flag persisted → audit written →
              settlement-hold event emitted

  TC-IT-002 · thresholdConfigChange_takesEffectWithin5min
    Story:    ACAT-COMP-001-C · AC1
    Verifies: DynamoDB write → cache invalidation →
              new threshold applied to next event

  TC-IT-003 · dlq_routesOnSchemaValidationFailure
    Story:    NFR-002 (auditability for failures)
    Verifies: malformed ACAT event routed to DLQ with
              audit entry; no flag created

  TC-IT-004 · idempotency_onDuplicateAcatEvent
    Story:    Open Q3 from B3
    Verifies: same transferId arriving twice creates one flag

  TC-IT-005 · auditLog_retains6YearsMinimum (config check)
    Story:    NFR-002
    Verifies: DynamoDB TTL on audit table ≥ 6 years

═════════════════════════════════════════════════════════════
FUNCTIONAL / E2E TEST CASES
═════════════════════════════════════════════════════════════

  TC-FN-001 · advisorViewsFlagOnTransferDetail
    Story:    ACAT-COMP-001-A · AC2
    Tool:     Cypress against staging
    Verifies: flag indicator + reviewer name visible

  TC-FN-002 · complianceQueueSortsByValueDescending
    Story:    ACAT-COMP-001-B · AC1
    Verifies: default sort + re-sort by timestamp/practice

  TC-FN-003 · advisorReceivesNotificationOnDecision
    Story:    ACAT-COMP-001-B · AC2
    Verifies: in-app notification within 60s of decision

  TC-FN-004 · operationsManagerConfiguresThreshold
    Story:    ACAT-COMP-001-C · AC1
    Verifies: UI save → effect within 5min · audit history visible

═════════════════════════════════════════════════════════════
TRACEABILITY MATRIX (Story → AC → Test Cases)
═════════════════════════════════════════════════════════════

  ACAT-COMP-001-A · AC1  →  TC-UT-001, 002, 003 · TC-IT-001
  ACAT-COMP-001-A · AC2  →  TC-FN-001
  ACAT-COMP-001-B · AC1  →  TC-FN-002
  ACAT-COMP-001-B · AC2  →  TC-UT-007, 008 · TC-FN-003
  ACAT-COMP-001-C · AC1  →  TC-UT-004, 005, 006 ·
                            TC-IT-002 · TC-FN-004
  NFR-001 (perf)         →  (load tests · Phase 2)
  NFR-002 (audit)        →  TC-UT-009 · TC-IT-003, 005
  NFR-003 (availability) →  (chaos tests · Phase 2)
  NFR-004 (security)     →  TC-UT-006

  Coverage gap: NFR-001 and NFR-003 deferred

Session ID: forge-sess-7a3f9c21 · Agent: bmad-qa-v6`,
  },
]

const NEXT_AGENT_LABEL: Record<string, string> = {
  PM: 'Architect',
  Architect: 'QA',
  QA: '',
}

const SHIP_DESCRIPTION: Record<string, string> = {
  PM: 'architecture review and conformance check',
  Architect: 'test design and coverage analysis',
  QA: 'the next stage of review',
}

export default function App() {
  const [sessionId, setSessionId] = useState('')
  const [authState, setAuthState] = useState<AuthState>('checking')
  const [apiKey, setApiKey] = useState('')
  const [token, setToken] = useState('')
  const [screen, setScreen] = useState<Screen>('launcher')
  const [demoStage, setDemoStage] = useState(0)
  const [workflow, setWorkflow] = useState(DEMO_STAGES[0].workflow)
  const [agent, setAgent] = useState(DEMO_STAGES[0].agent)
  const [brief, setBrief] = useState(DEMO_STAGES[0].brief)
  const [output, setOutput] = useState('')
  const [generating, setGenerating] = useState(false)
  const [showShipConfirm, setShowShipConfirm] = useState(false)
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [selectedItem, setSelectedItem] = useState<QueueItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [editedOutput, setEditedOutput] = useState('')
  const [modalMode, setModalMode] = useState<'view' | 'edit' | 'reject'>('view')
  const outputRef = useRef<HTMLDivElement>(null)
  const streamAbortRef = useRef(false)

  useEffect(() => {
    setSessionId('forge-sess-' + Math.random().toString(36).slice(2, 10))
    const stored = sessionStorage.getItem('bmad_token')
    if (stored) { setToken(stored); setAuthState('authenticated') }
    else setAuthState('unauthenticated')
  }, [])

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight
  }, [output])

  function login() {
    if (!apiKey.trim()) return
    sessionStorage.setItem('bmad_token', apiKey.trim())
    setToken(apiKey.trim())
    setAuthState('authenticated')
  }

  function logout() {
    sessionStorage.removeItem('bmad_token')
    setToken('')
    setApiKey('')
    setDemoStage(0)
    setWorkflow(DEMO_STAGES[0].workflow)
    setAgent(DEMO_STAGES[0].agent)
    setBrief(DEMO_STAGES[0].brief)
    setOutput('')
    setAuthState('unauthenticated')
    setScreen('launcher')
  }

  function startStream(text: string) {
    streamAbortRef.current = false
    setOutput('')
    setGenerating(true)
    let i = 0
    function tick() {
      if (streamAbortRef.current) return
      if (i >= text.length) { setGenerating(false); return }
      const chunk = text.slice(i, i + 2)
      setOutput(prev => prev + chunk)
      i += 2
      setTimeout(tick, 18)
    }
    tick()
  }

  function generate() {
    const stage = DEMO_STAGES[demoStage]
    setScreen('generation')
    startStream(stage.output)
  }

  function handleSendToQueue() {
    const nextStage = demoStage + 1
    if (nextStage < DEMO_STAGES.length) {
      setShowShipConfirm(true)
    } else {
      const stage = DEMO_STAGES[demoStage]
      postArtifact(stage.workflow, stage.agent, brief, output).then(() => {
        loadQueue()
        setScreen('queue')
      })
    }
  }

  async function postArtifact(wf: string, ag: string, br: string, out: string) {
    await fetch('/api/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ workflow: wf, agent: ag, brief: br, output: out }),
    })
  }

  function confirmShip() {
    const stage = DEMO_STAGES[demoStage]
    postArtifact(stage.workflow, stage.agent, brief, output)
    setShowShipConfirm(false)
    streamAbortRef.current = true
    const next = demoStage + 1
    setDemoStage(next)
    const nextStage = DEMO_STAGES[next]
    setWorkflow(nextStage.workflow)
    setAgent(nextStage.agent)
    setBrief(nextStage.brief)
    setTimeout(() => startStream(nextStage.output), 50)
  }

  async function loadQueue() {
    const res = await fetch('/api/queue', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    setQueue(await res.json())
  }

  async function deleteItem(id: string) {
    await fetch('/api/queue', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ id }),
    })
    loadQueue()
  }

  async function decide(id: string, status: Status, note?: string, edited?: string) {
    await fetch('/api/queue', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ id, status, reviewerNote: note, editedOutput: edited }),
    })
    setSelectedItem(null)
    setModalMode('view')
    setRejectReason('')
    setEditedOutput('')
    loadQueue()
  }

  function openModal(item: QueueItem) {
    setSelectedItem(item)
    setEditedOutput(item.output)
    setModalMode('view')
  }

  const statusBadge = (s: Status) => ({
    pending: 'bg-[#FFF3E8] text-[#B35000] border-[#DE7925]',
    approved: 'bg-[#EBF5E1] text-[#2d6a0a] border-[#68b631]',
    approved_with_edits: 'bg-[#EBF0FB] text-[#1a3a8f] border-[#4a72d4]',
    rejected: 'bg-red-50 text-red-700 border-red-300',
  }[s])

  const hasNextStage = demoStage + 1 < DEMO_STAGES.length

  return (
    <div className="h-screen flex flex-col bg-[#F7F1ED] text-[#06163a]" style={{ fontFamily: 'greycliff-cf, "Helvetica Neue", Arial, sans-serif' }}>

      {authState === 'checking' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-[#B35000] animate-pulse" />
        </div>
      )}

      {authState === 'unauthenticated' && (
        <div className="flex-1 flex items-center justify-center p-6 bg-[#F7F1ED]">
          <div className="w-full max-w-sm">
            <div className="mb-8 text-center">
              <p className="text-[#8a7a6e] text-sm">Enter your API key to continue</p>
            </div>
            <div className="bg-white border border-[#e0d4c8] rounded-xl p-6 space-y-4 shadow-sm">
              <div>
                <label className="block text-xs text-[#5c4d40] font-medium mb-1.5 uppercase tracking-widest">API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && login()}
                  placeholder="sk-ant-..."
                  className="w-full bg-[#F7F1ED] border border-[#d1c4b8] rounded-lg px-3 py-2.5 text-sm text-[#06163a] placeholder-[#b0a090] focus:outline-none focus:border-[#B35000] font-mono"
                />
              </div>
              <button
                onClick={login}
                disabled={!apiKey.trim()}
                className="w-full bg-[#B35000] hover:bg-[#8F3E00] disabled:opacity-40 text-[#F7F1ED] font-semibold py-2.5 rounded-lg transition-colors text-sm"
              >
                Connect
              </button>
            </div>
          </div>
        </div>
      )}

      {authState === 'authenticated' && <>

      <header className="flex-shrink-0 h-12 bg-[#06163a] flex items-center justify-between px-5">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-white font-bold tracking-tight">Forge</span>
          {screen !== 'launcher' && (
            <>
              <span className="text-white/30">/</span>
              <span className="text-white/60">{workflow}</span>
              <span className="text-white/30">/</span>
              <span className="bg-[#B35000] text-[#F7F1ED] text-xs px-2 py-0.5 rounded-full font-semibold">
                {agent} agent
              </span>
            </>
          )}
          {screen === 'queue' && (
            <>
              <span className="text-white/30">/</span>
              <span className="text-white/60">HITL Queue</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] bg-white/10 text-white/50 px-1.5 py-0.5 rounded font-medium uppercase tracking-widest">session</span>
            <span className="text-white/40 text-xs font-mono">{sessionId}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#68b631]" />
            <span className="text-[#68b631] text-xs">Connected</span>
          </div>
          <button
            onClick={logout}
            className="text-xs text-white/40 hover:text-white/80 border border-white/20 hover:border-white/40 px-2 py-1 rounded transition-colors"
          >
            Sign out
          </button>
          <button
            onClick={() => { setScreen('queue'); loadQueue() }}
            className={`text-xs px-2.5 py-1 rounded border transition-colors font-medium ${
              screen === 'queue'
                ? 'bg-[#B35000] border-[#B35000] text-[#F7F1ED]'
                : 'border-white/25 text-white/60 hover:text-white hover:border-white/50'
            }`}
          >
            Queue {screen !== 'queue' && queue.filter(i => i.status === 'pending').length > 0 && (
              <span className="ml-1 bg-[#B35000] text-[#F7F1ED] text-[10px] rounded-full px-1.5">
                {queue.filter(i => i.status === 'pending').length}
              </span>
            )}
          </button>
        </div>
      </header>

      {screen === 'launcher' && (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-lg">
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-[#06163a] mb-1">What do you need?</h1>
              <p className="text-[#8a7a6e] text-sm">Select a workflow and agent, then describe the work.</p>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#5c4d40] font-medium uppercase tracking-widest mb-1.5">Workflow</label>
                  <select
                    value={workflow}
                    onChange={e => setWorkflow(e.target.value)}
                    className="w-full bg-white border border-[#d1c4b8] rounded-lg px-3 py-2.5 text-sm text-[#06163a] focus:outline-none focus:border-[#B35000] appearance-none cursor-pointer"
                  >
                    {DEMO_STAGES.map(s => s.workflow).filter((v, i, a) => a.indexOf(v) === i).map(w => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#5c4d40] font-medium uppercase tracking-widest mb-1.5">BMAD Agent</label>
                  <select
                    value={agent}
                    onChange={e => setAgent(e.target.value)}
                    className="w-full bg-white border border-[#d1c4b8] rounded-lg px-3 py-2.5 text-sm text-[#06163a] focus:outline-none focus:border-[#B35000] appearance-none cursor-pointer"
                  >
                    {DEMO_STAGES.map(s => s.agent).filter((v, i, a) => a.indexOf(v) === i).map(a => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#5c4d40] font-medium uppercase tracking-widest mb-1.5">Feature brief</label>
                <textarea
                  value={brief}
                  onChange={e => setBrief(e.target.value)}
                  rows={7}
                  className="w-full bg-white border border-[#d1c4b8] rounded-lg px-3 py-3 text-sm text-[#06163a] placeholder-[#b0a090] focus:outline-none focus:border-[#B35000] resize-none"
                />
              </div>
              <button
                onClick={generate}
                disabled={!brief.trim()}
                className="w-full bg-[#B35000] hover:bg-[#8F3E00] disabled:bg-[#e0d4c8] disabled:text-[#b0a090] text-[#F7F1ED] font-semibold py-2.5 rounded-lg transition-colors text-sm"
              >
                Generate Artifact
              </button>
            </div>
          </div>
        </main>
      )}

      {screen === 'generation' && (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-72 flex-shrink-0 border-r border-[#e0d4c8] flex flex-col bg-white">
            <div className="px-4 py-3 border-b border-[#e0d4c8]">
              <p className="text-xs text-[#8a7a6e] uppercase tracking-widest font-medium">Context</p>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded-full bg-[#06163a] flex items-center justify-center flex-shrink-0 text-[10px] font-bold text-[#F7F1ED]">
                  {agent.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm text-[#06163a] font-semibold">{agent} agent loaded</p>
                  <p className="text-xs text-[#8a7a6e] mt-0.5">BMAD {agent} v6.8</p>
                </div>
              </div>
              <div className="bg-[#F7F1ED] border border-[#e0d4c8] rounded-lg px-3 py-2.5">
                <p className="text-xs text-[#8a7a6e] mb-1 font-medium uppercase tracking-widest">Brief</p>
                <p className="text-sm text-[#06163a] leading-relaxed">{brief}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="text-xs bg-[#F7F1ED] border border-[#d1c4b8] text-[#5c4d40] px-2 py-0.5 rounded-full">{workflow}</span>
                <span className="text-xs bg-[#FFF3E8] border border-[#DE7925] text-[#B35000] px-2 py-0.5 rounded-full font-medium">{agent}</span>
              </div>
              {generating && (
                <div className="flex items-center gap-2 text-xs text-[#8a7a6e]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B35000] animate-pulse flex-shrink-0" />
                  Generating artifact...
                </div>
              )}
              {!generating && output && (
                <div className="flex items-center gap-2 text-xs text-[#2d6a0a]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#68b631] flex-shrink-0" />
                  Artifact ready
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden bg-[#06163a]">
            <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between flex-shrink-0">
              <p className="text-sm font-semibold text-white">Artifact preview</p>
              {output && !generating && (
                <span className="text-xs bg-[#B35000]/20 border border-[#B35000]/40 text-[#DE7925] px-2 py-0.5 rounded font-medium">Draft</span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-5" ref={outputRef}>
              {generating && !output && (
                <div className="flex items-center gap-2 text-white/40 text-sm">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DE7925] animate-pulse" />
                  Waiting for response...
                </div>
              )}
              {output && (
                <pre className="text-sm text-[#F7F1ED] whitespace-pre-wrap leading-relaxed font-mono">
                  {output}
                  {generating && <span className="text-[#DE7925] animate-pulse">▌</span>}
                </pre>
              )}
            </div>
            <div className="flex-shrink-0 border-t border-white/10 px-5 py-3 flex items-center justify-between bg-[#06163a]">
              <button
                onClick={() => setScreen('launcher')}
                className="text-sm text-white/40 hover:text-white/70 transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={handleSendToQueue}
                disabled={generating || !output}
                className="flex items-center gap-2 bg-[#B35000] hover:bg-[#8F3E00] disabled:bg-white/10 disabled:text-white/20 text-[#F7F1ED] text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"/>
                  <path fillRule="evenodd" d="M8 0a8 8 0 110 16A8 8 0 018 0zM1.5 8a6.5 6.5 0 1113 0 6.5 6.5 0 01-13 0z"/>
                </svg>
                Send to HITL Queue
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'queue' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-shrink-0 px-6 py-4 border-b border-[#e0d4c8] bg-white flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#06163a]">HITL Review Queue</h2>
              <p className="text-xs text-[#8a7a6e] mt-0.5">
                {queue.filter(i => i.status === 'pending').length} pending · {queue.length} total
              </p>
            </div>
            <div className="flex gap-2">
              {output && (
                <button
                  onClick={() => setScreen('generation')}
                  className="text-xs border border-[#d1c4b8] text-[#5c4d40] hover:text-[#06163a] hover:border-[#B35000] px-3 py-1.5 rounded-lg transition-colors"
                >
                  ← Last artifact
                </button>
              )}
              <button
                onClick={() => setScreen('launcher')}
                className="text-xs border border-[#d1c4b8] text-[#5c4d40] hover:text-[#06163a] hover:border-[#B35000] px-3 py-1.5 rounded-lg transition-colors"
              >
                New artifact
              </button>
              <button
                onClick={loadQueue}
                className="text-xs border border-[#d1c4b8] text-[#5c4d40] hover:text-[#06163a] hover:border-[#B35000] px-3 py-1.5 rounded-lg transition-colors"
              >
                Refresh
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {queue.length === 0 && (
              <div className="text-center py-20 text-[#b0a090] text-sm">No artifacts in queue.</div>
            )}
            <div className="max-w-3xl mx-auto space-y-2">
              {queue.map(item => (
                <div
                  key={item.id}
                  onClick={() => openModal(item)}
                  className="border border-[#e0d4c8] rounded-lg p-4 hover:border-[#B35000] bg-white hover:bg-[#FFF9F5] cursor-pointer transition-all shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-xs font-mono text-[#b0a090]">{item.id}</span>
                        <span className="text-xs bg-[#FFF3E8] border border-[#DE7925] text-[#B35000] px-1.5 py-0.5 rounded-full font-medium">{item.agent}</span>
                        <span className="text-xs text-[#8a7a6e]">{item.workflow}</span>
                      </div>
                      <p className="text-sm text-[#06163a] truncate">{item.brief}</p>
                      <p className="text-xs text-[#b0a090] mt-1">{new Date(item.createdAt).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${statusBadge(item.status)}`}>
                        {item.status.replace(/_/g, ' ')}
                      </span>
                      <button
                        onClick={e => { e.stopPropagation(); deleteItem(item.id) }}
                        className="text-[#b0a090] hover:text-red-500 transition-colors p-1 rounded hover:bg-red-50"
                        title="Delete"
                      >
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                          <path d="M11 1.75V3h2.25a.75.75 0 010 1.5H2.75a.75.75 0 010-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75zM4.496 6.675l.66 6.6a.25.25 0 00.249.225h5.19a.25.25 0 00.249-.225l.66-6.6a.75.75 0 011.492.149l-.66 6.6A1.748 1.748 0 0110.595 15h-5.19a1.75 1.75 0 01-1.741-1.575l-.66-6.6a.75.75 0 011.492-.15zM6.5 1.75V3h3V1.75a.25.25 0 00-.25-.25h-2.5a.25.25 0 00-.25.25z"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 bg-[#06163a]/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setSelectedItem(null)}>
          <div
            className="bg-white border border-[#e0d4c8] rounded-xl w-full max-w-2xl flex flex-col shadow-2xl"
            style={{ maxHeight: '85vh' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e0d4c8] flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono text-[#b0a090]">{selectedItem.id}</span>
                <span className="text-sm font-bold text-[#06163a]">{selectedItem.agent} · {selectedItem.workflow}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusBadge(selectedItem.status)}`}>
                  {selectedItem.status.replace(/_/g, ' ')}
                </span>
              </div>
              <button onClick={() => setSelectedItem(null)} className="text-[#8a7a6e] hover:text-[#06163a] text-xl leading-none">×</button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <p className="text-xs text-[#8a7a6e] uppercase tracking-widest font-medium mb-2">Brief</p>
                <p className="text-sm text-[#5c4d40] leading-relaxed">{selectedItem.brief}</p>
              </div>
              <div>
                <p className="text-xs text-[#8a7a6e] uppercase tracking-widest font-medium mb-2">Artifact Output</p>
                {modalMode === 'edit' ? (
                  <textarea
                    value={editedOutput}
                    onChange={e => setEditedOutput(e.target.value)}
                    rows={20}
                    className="w-full bg-[#06163a] border border-[#06163a] rounded-lg px-3 py-2.5 text-sm text-[#F7F1ED] focus:outline-none focus:border-[#B35000] resize-none font-mono"
                  />
                ) : (
                  <pre className="text-sm text-[#F7F1ED] whitespace-pre-wrap leading-relaxed font-mono bg-[#06163a] rounded-lg p-4">
                    {selectedItem.output}
                  </pre>
                )}
              </div>
              {modalMode === 'reject' && (
                <div>
                  <p className="text-xs text-[#8a7a6e] uppercase tracking-widest font-medium mb-2">Rejection reason <span className="text-red-500">*</span></p>
                  <textarea
                    value={rejectReason}
                    onChange={e => setRejectReason(e.target.value)}
                    placeholder="Why is this artifact being rejected?"
                    rows={3}
                    className="w-full bg-[#F7F1ED] border border-red-300 rounded-lg px-3 py-2.5 text-sm text-[#06163a] placeholder-[#b0a090] focus:outline-none focus:border-red-500 resize-none"
                  />
                </div>
              )}
              {selectedItem.status !== 'pending' && selectedItem.reviewerNote && (
                <div className="text-sm text-[#8a7a6e] border-t border-[#e0d4c8] pt-3">
                  Reviewer note: &quot;{selectedItem.reviewerNote}&quot;
                </div>
              )}
            </div>
            {selectedItem.status === 'pending' && (
              <div className="px-5 py-4 border-t border-[#e0d4c8] flex items-center gap-2 flex-shrink-0 bg-[#F7F1ED] rounded-b-xl">
                {modalMode === 'view' && (
                  <>
                    <button onClick={() => decide(selectedItem.id, 'approved')} className="bg-[#B35000] hover:bg-[#8F3E00] text-[#F7F1ED] text-sm font-semibold px-4 py-2 rounded-lg transition-colors">Approve</button>
                    <button onClick={() => setModalMode('edit')} className="bg-white hover:bg-[#FFF3E8] text-[#B35000] border border-[#B35000] text-sm font-semibold px-4 py-2 rounded-lg transition-colors">Approve with Edits</button>
                    <button onClick={() => setModalMode('reject')} className="bg-transparent hover:bg-red-50 text-red-600 border border-red-300 text-sm font-semibold px-4 py-2 rounded-lg transition-colors">Reject</button>
                  </>
                )}
                {modalMode === 'edit' && (
                  <>
                    <button onClick={() => decide(selectedItem.id, 'approved_with_edits', undefined, editedOutput)} className="bg-[#B35000] hover:bg-[#8F3E00] text-[#F7F1ED] text-sm font-semibold px-4 py-2 rounded-lg transition-colors">Save & Approve</button>
                    <button onClick={() => setModalMode('view')} className="text-[#8a7a6e] hover:text-[#06163a] text-sm px-3 py-2">Cancel</button>
                  </>
                )}
                {modalMode === 'reject' && (
                  <>
                    <button
                      onClick={() => { if (rejectReason.trim()) decide(selectedItem.id, 'rejected', rejectReason) }}
                      disabled={!rejectReason.trim()}
                      className="bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
                    >
                      Confirm Reject
                    </button>
                    <button onClick={() => setModalMode('view')} className="text-[#8a7a6e] hover:text-[#06163a] text-sm px-3 py-2">Cancel</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showShipConfirm && (
        <div className="fixed inset-0 bg-[#06163a]/70 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white border border-[#e0d4c8] rounded-xl w-full max-w-md shadow-2xl">
            <div className="px-6 py-5 border-b border-[#e0d4c8]">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-8 h-8 rounded-full bg-[#06163a] flex items-center justify-center text-[11px] font-bold text-[#F7F1ED]">
                  {NEXT_AGENT_LABEL[agent]?.slice(0, 2).toUpperCase() ?? 'AG'}
                </div>
                <p className="text-base font-bold text-[#06163a]">
                  Ship to {NEXT_AGENT_LABEL[agent] ?? 'next'} Agent?
                </p>
              </div>
              <p className="text-sm text-[#8a7a6e] mt-2 leading-relaxed">
                This artifact will be logged to the HITL queue and forwarded to the{' '}
                <span className="text-[#B35000] font-semibold">{NEXT_AGENT_LABEL[agent] ?? 'next'} agent</span> for{' '}
                {SHIP_DESCRIPTION[agent] ?? 'the next stage of review'}.
              </p>
            </div>
            <div className="px-6 py-4 flex items-center justify-end gap-3 bg-[#F7F1ED] rounded-b-xl">
              <button
                onClick={() => setShowShipConfirm(false)}
                className="text-sm text-[#8a7a6e] hover:text-[#06163a] px-4 py-2 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmShip}
                className="flex items-center gap-2 bg-[#B35000] hover:bg-[#8F3E00] text-[#F7F1ED] text-sm font-semibold px-5 py-2 rounded-lg transition-colors"
              >
                Confirm
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                  <path fillRule="evenodd" d="M6.22 3.22a.75.75 0 011.06 0l4.25 4.25a.75.75 0 010 1.06l-4.25 4.25a.75.75 0 01-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 010-1.06z"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      </>}
    </div>
  )
}
