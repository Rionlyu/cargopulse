import assert from 'node:assert/strict';
import test from 'node:test';
import * as handoff from '../src/handoff.ts';

const shipment = {
  id: 'CP-X', origin: 'Nysa', destination: 'Łambinowice', cargo: 'Diagnostic kits', transport: 'Fleet · 5', hub: 'KN-H',
  route: [[16, 50], [17.1234567, 50.7654321], [18.2345678, 51.8765432]], incidentIndex: 1, fixIndex: 2,
  incidentTime: '2026-11-27T08:09:00Z', fixTime: '2026-11-27T08:19:00Z', received: '2026-11-27T08:24:00Z',
  tags: [
    { slot: 1, id: 'DO-NOT-EXPORT', status: 'verified', lastSeen: '08:19' },
    { slot: 7, id: 'RF-exact-0007', status: 'missing', lastSeen: '2026-11-27T07:10:00Z', privateMemo: 'DO-NOT-EXPORT' },
    { slot: 8, id: 'RF-exact-0008', status: 'unverified', lastSeen: '2026-11-27T07:20:00Z' },
  ], events: [{ detail: 'DO-NOT-EXPORT' }], privateMemo: 'DO-NOT-EXPORT',
};
const evidence = {
  scene: { title: 'Dated scene', source: 'https://example.org/scene', credit: 'Scene provider', acquired: '2024-09-19', bounds: [17, 50, 18, 51], url: 'LOCAL-ONLY' },
  flood: { title: 'Mapped flood extent', source: 'https://example.org/flood', credit: 'Flood provider', observed: '2024-09-18', path: 'LOCAL-ONLY' },
};

test('brief exports exact affected reads, two distinct transport fixes and dated evidence references only', () => {
  const brief = handoff.buildBrief(shipment, evidence);
  assert.deepEqual(brief.affectedTags, shipment.tags.slice(1).map(({id, slot, status, lastSeen}) => ({id, slot, status, lastSeen})));
  assert.deepEqual(brief.report.latestFix, {longitude: 18.2345678, latitude: 51.8765432});
  assert.deepEqual(brief.report.incidentFix, {longitude: 17.1234567, latitude: 50.7654321});
  assert.equal(brief.report.observedAt, shipment.fixTime);
  assert.equal(brief.report.incidentAt, shipment.incidentTime);
  assert.equal(brief.report.receivedAt, shipment.received);
  assert.equal(brief.report.hub, shipment.hub);
  assert.match(brief.provenance, /simulated/i);
  assert.match(brief.provenance, /not.*tag position/i);
  assert.deepEqual(brief.evidence.scene.bounds, evidence.scene.bounds);
  assert.equal(brief.evidence.scene.latestFixInFootprint, false);
  assert.equal(brief.evidence.scene.incidentFixInFootprint, true);
  for (const key of ['scene', 'flood']) {
    for (const field of ['source', 'credit', 'title']) assert.equal(brief.evidence[key][field], evidence[key][field]);
  }
  assert.equal(brief.evidence.scene.acquired, evidence.scene.acquired);
  assert.equal(brief.evidence.flood.observed, evidence.flood.observed);
  assert.match(brief.evidence.coverage, /not.*current/i);
  assert.doesNotMatch(JSON.stringify(brief), /DO-NOT-EXPORT|LOCAL-ONLY/);
});

test('missing incident and invalid route indices do not borrow a position or time', () => {
  const brief = handoff.buildBrief({...shipment, incidentIndex: null, incidentTime: null, fixIndex: 42}, evidence);
  assert.equal(brief.report.latestFix, null);
  assert.equal(brief.report.incidentFix, null);
  assert.equal(brief.report.incidentAt, null);
});

test('the addressed email draft contains the same UTF-8 JSON as the standalone packet', () => {
  const brief = handoff.buildBrief(shipment, evidence);
  const selection = {choice: 'local', email: 'duty@example.org', confirmed: true};
  const json = handoff.makeFile(brief, selection, 'packet');
  const draft = handoff.makeFile(brief, selection, 'draft');
  const packet = JSON.parse(json.text);
  assert.equal(packet.recipient.email, selection.email);
  assert.equal(packet.recipient.basis, 'Operator-authorized for this shipment');
  assert.deepEqual(packet.affectedTags, brief.affectedTags);
  assert.match(draft.name, /\.eml$/);
  assert.match(draft.text, /^To: duty@example.org\r$/m);
  assert.match(draft.text, /^X-Unsent: 1\r$/m);
  assert.doesNotMatch(draft.text, /^(?:Bcc|Cc|From|Return-Receipt-To):/mi);
  const boundary = draft.text.match(/multipart\/mixed; boundary="([^"]+)"/)[1];
  const parts = draft.text.split(`--${boundary}`);
  assert.equal(parts.length, 4);
  assert.match(parts[2], /Content-Type: application\/json/);
  assert.ok(parts[2].includes(`filename="${json.name}"`));
  const attachment = parts[2].split('\r\n\r\n')[1].trim();
  assert.ok(attachment.split('\r\n').every(line => line.length <= 76));
  assert.equal(Buffer.from(attachment, 'base64').toString('utf8'), json.text);
  assert.doesNotMatch(json.text, /DO-NOT-EXPORT|LOCAL-ONLY|example\.invalid/);
});

test('exports fail closed with no affected reads, an unknown partner or unconfirmed mailbox', () => {
  const brief = handoff.buildBrief(shipment, evidence);
  for (const kind of ['packet', 'draft']) {
    assert.throws(() => handoff.makeFile({...brief, affectedTags: []}, {choice: 'odra'}, kind));
    assert.throws(() => handoff.makeFile(brief, {choice: 'local', email: 'duty@example.org', confirmed: false}, kind));
    assert.throws(() => handoff.makeFile(brief, {choice: 'nobody', email: 'duty@example.org', confirmed: true}, kind));
  }
});

test('only seeded directory IDs or a specifically confirmed single mailbox are eligible', () => {
  assert.ok(handoff.partners.length >= 2);
  for (const {id, email} of handoff.partners) {
    assert.match(email, /\.invalid$/);
    assert.deepEqual(handoff.resolveRecipient(id, 'other@example.org', true), {
      name: handoff.partners.find(p => p.id === id).name, email, basis: 'Fictional directory entry',
    });
  }
  assert.equal(handoff.resolveRecipient('unknown', 'desk@example.org', true), null);
  assert.equal(handoff.resolveRecipient('local', 'desk@example.org', false), null);
  assert.equal(handoff.resolveRecipient('local', 'desk+night@example.org', true)?.email, 'desk+night@example.org');
  for (const address of ['', 'no-domain', 'x@example.org,y@example.org', 'x@example.org\r\nBcc: y@example.org',
    'x@example.org?cc=y@example.org', 'a..b@example.org', 'x@-example.org']) {
    assert.equal(handoff.resolveRecipient('local', address, true), null, address);
  }
});
