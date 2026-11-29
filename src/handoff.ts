import type { Shipment } from './types';

type Reference = { title: string; source: string; credit: string };
type Evidence = {
  scene: Reference & { acquired: string | null; bounds: readonly number[] };
  flood: Reference & { observed: string };
};

function fixAt(shipment: Shipment, index: number | null) {
  const point = index === null ? undefined : shipment.route[index];
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
  return { longitude: point[0], latitude: point[1] };
}

// Explicit projection: never serialize a whole shipment, its route, event log or all reads.
export function buildBrief(shipment: Shipment, {scene, flood}: Evidence) {
  const latestFix = fixAt(shipment, shipment.fixIndex);
  const incidentFix = fixAt(shipment, shipment.incidentIndex);
  const [west, south, east, north] = scene.bounds;
  const inFootprint = (p: typeof latestFix) => p && scene.bounds.length === 4 && scene.bounds.every(Number.isFinite) && east >= west && north >= south
    ? p.longitude >= west && p.longitude <= east && p.latitude >= south && p.latitude <= north : null;
  return {
    shipment: { id: shipment.id, origin: shipment.origin, destination: shipment.destination,
      transport: shipment.transport, cargo: shipment.cargo },
    affectedTags: shipment.tags.filter(t => t.status === 'missing' || t.status === 'unverified')
      .map(({id, slot, status, lastSeen}) => ({id, slot, status, lastSeen})),
    report: { hub: shipment.hub, coordinateSystem: 'WGS84', latestFix,
      observedAt: shipment.fixTime, receivedAt: shipment.received,
      incidentFix, incidentAt: shipment.incidentTime },
    provenance: 'Simulated Kinéis report from the shared transport hub. Coordinates describe the transport, not individual tag positions. A missed read is not proof of loss or theft.',
    evidence: {
      scene: { title: scene.title, acquired: scene.acquired, bounds: [...scene.bounds], boundsOrder: 'west, south, east, north (WGS84)',
        latestFixInFootprint: inFootprint(latestFix), incidentFixInFootprint: inFootprint(incidentFix), source: scene.source, credit: scene.credit },
      flood: { title: flood.title, observed: flood.observed, source: flood.source, credit: flood.credit },
      coverage: 'Historical references, not current conditions. Imagery is limited to the scene footprint; flood mapping is limited to the surveyed area and observation date. Neither establishes flooding at a transport fix. Unmapped areas cannot be assumed dry.',
    },
  };
}

export const partners = [
  { id: 'odra', name: 'Odra Response Desk', email: 'response@odra.example.invalid' },
  { id: 'sudety', name: 'Sudety Logistics Support', email: 'support@sudety.example.invalid' },
] as const;

type Recipient = { name: string; email: string; basis: 'Fictional directory entry' | 'Operator-authorized for this shipment' };

// Deliberately accepts one plain mailbox, not a display name, list or mailto URI.
export function isMailbox(email: string): boolean {
  const [local, domain, ...extra] = email.split('@');
  if (email.length > 254 || !local || local.length > 64 || !domain || extra.length || /\s/.test(email)) return false;
  const labels = domain.split('.');
  return local.split('.').every(part => /^[A-Za-z0-9_+%-]+$/.test(part)) && labels.length > 1 &&
    labels.every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

export function resolveRecipient(choice: string, email: string, confirmed: boolean): Recipient | null {
  const partner = partners.find(entry => entry.id === choice);
  if (partner) return { name: partner.name, email: partner.email, basis: 'Fictional directory entry' };
  if (choice === 'local' && confirmed && isMailbox(email)) {
    return { name: 'Local response partner', email, basis: 'Operator-authorized for this shipment' };
  }
  return null;
}

export type FileKind = 'packet' | 'draft';
type Selection = { choice: string; email: string; confirmed: boolean };

function mimeBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).match(/.{1,76}/g)?.join('\r\n') ?? '';
}

export function makeFile(brief: ReturnType<typeof buildBrief>, selection: Selection, kind: FileKind) {
  const recipient = resolveRecipient(selection.choice, selection.email, selection.confirmed);
  if (!recipient) throw new Error('Choose a directory partner or confirm one local recipient.');
  if (!brief.affectedTags.length) throw new Error('No affected RFID tags in this shipment.');
  const packet = JSON.stringify({ format: 'cargopulse.dispatch.v1', recipient, ...brief }, null, 2) + '\n';
  const id = brief.shipment.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60) || 'shipment';
  const stem = `${id}-dispatch`;
  if (kind === 'packet') return { name: `${stem}.json`, type: 'application/json', text: packet };

  // Neither base64 part can contain a boundary line. Keep user data out of MIME headers.
  const boundary = '=_CargoPulse_dispatch';
  const message = [
    `To: ${recipient.email}`, `Subject: CargoPulse RFID exceptions - ${id}`, 'X-Unsent: 1', 'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`, '', `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    mimeBase64(`Please review the attached RFID exception packet for ${brief.shipment.id} (${brief.shipment.origin} to ${brief.shipment.destination}).\r\n\r\n${brief.provenance}\r\n`),
    `--${boundary}`, 'Content-Type: application/json', `Content-Disposition: attachment; filename="${stem}.json"`,
    'Content-Transfer-Encoding: base64', '', mimeBase64(packet), `--${boundary}--`, '',
  ].join('\r\n');
  return { name: `${stem}.eml`, type: 'message/rfc822', text: message };
}
