// AVK-FACE-V2-C03-0 (Track I): TEST DOUBLES ONLY. Imported by *.test.ts files and nothing else (enforced by
// session.test.ts). There is deliberately no production SessionStore in C03-0.
import type { SessionRecord, SessionStore, UpstreamRevocation } from './session.ts'

export class InMemorySessionStore implements SessionStore {
  readonly records = new Map<string, SessionRecord>()
  failing = false
  private check() { if (this.failing) throw new Error('store unavailable') }
  async create(r: SessionRecord) { this.check(); this.records.set(r.sid, r) }
  async get(sid: string) { this.check(); return this.records.get(sid) ?? null }
  async touch(sid: string, now: number) { this.check(); const r = this.records.get(sid); if (r) this.records.set(sid, { ...r, lastSeenAt: now }) }
  async revoke(sid: string) { this.check(); const r = this.records.get(sid); if (r) this.records.set(sid, { ...r, revoked: true }) }
  async revokeAllForSubject(subject: string) {
    this.check()
    let n = 0
    for (const [k, r] of this.records) if (r.subject === subject && !r.revoked) { this.records.set(k, { ...r, revoked: true }); n++ }
    return n
  }
}

export class FakeUpstream implements UpstreamRevocation {
  calls: string[] = []
  private readonly answer: 'ok' | 'failed' | 'throw'
  constructor(answer: 'ok' | 'failed' | 'throw' = 'ok') {
    this.answer = answer
  }
  async revoke(subject: string) {
    this.calls.push(subject)
    if (this.answer === 'throw') throw new Error('network')
    return this.answer
  }
}
