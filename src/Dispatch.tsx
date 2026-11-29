import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Download, Mail, X } from 'lucide-react';
import { scene, flood } from './evidence';
import { buildBrief, isMailbox, makeFile, partners, resolveRecipient } from './handoff';
import type { FileKind } from './handoff';
import type { Shipment } from './types';
import './dispatch.css';

type Props = { shipment: Shipment; onClose: () => void; onHandoff: (description: string) => void };
type Brief = ReturnType<typeof buildBrief>;

function timeText(value: string | null) {
  return value ? value.replace('T', ' ').replace(/(?:\.000)?Z$/, ' UTC') : 'Not reported';
}

function fixText(point: Brief['report']['latestFix']) {
  return point ? `${point.latitude}° lat, ${point.longitude}° lon` : 'Position not reported';
}

function PacketPreview({ brief }: { brief: Brief }) {
  const { report, affectedTags, evidence } = brief;
  return <section className="cpd-preview" aria-label="Packet contents">
    <h3>Affected RFID tags <span>({affectedTags.length})</span></h3>
    {affectedTags.length ? <ul className="cpd-tags">{affectedTags.map(tag =>
      <li key={tag.id}><code>{tag.id}</code><span>{tag.status}</span></li>
    )}</ul> : <p>No RFID exceptions to hand off for this shipment.</p>}
    <details><summary>Transport fixes and report times</summary>
      <dl className="cpd-record">
        <dt>Transport / hub</dt><dd>{brief.shipment.transport} / {report.hub}</dd>
        <dt>Exception fix</dt><dd>{fixText(report.incidentFix)}<small>{timeText(report.incidentAt)}</small></dd>
        <dt>Latest fix</dt><dd>{fixText(report.latestFix)}<small>{timeText(report.observedAt)}</small></dd>
        <dt>Report received</dt><dd>{timeText(report.receivedAt)}</dd>
      </dl>
      <p>{brief.provenance}</p>
    </details>
    <details><summary>Scene and flood evidence</summary>
      <dl className="cpd-record">
        <dt>Scene acquired</dt><dd>{timeText(evidence.scene.acquired)}<small>{evidence.scene.title} · {evidence.scene.credit}</small>
          {evidence.scene.source && <a href={evidence.scene.source} target="_blank" rel="noreferrer">Scene source</a>}</dd>
        <dt>Flood observed</dt><dd>{timeText(evidence.flood.observed)}<small>{evidence.flood.title} · {evidence.flood.credit}</small>
          {evidence.flood.source && <a href={evidence.flood.source} target="_blank" rel="noreferrer">Flood source</a>}</dd>
      </dl>
      <p>{evidence.coverage}</p>
    </details>
  </section>;
}

function DispatchDialog({ shipment, onClose, onHandoff }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const firstPartner = useRef<HTMLInputElement>(null);
  const id = useId();
  const [choice, setChoice] = useState<string>(partners[0].id);
  const [email, setEmail] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const brief = buildBrief(shipment, { scene, flood });
  const recipient = resolveRecipient(choice, email, confirmed);
  const enabled = Boolean(recipient && brief.affectedTags.length);
  const invalid = Boolean(email && !isMailbox(email));

  useLayoutEffect(() => {
    const node = dialog.current!;
    const invoker = document.activeElement;
    node.showModal();
    firstPartner.current?.focus({ preventScroll: true });
    return () => {
      node.close();
      if (invoker instanceof HTMLElement && invoker.isConnected) invoker.focus({ preventScroll: true });
    };
  }, []);

  function download(kind: FileKind) {
    if (!enabled || !recipient || !dialog.current) return;
    try {
      const file = makeFile(brief, { choice, email, confirmed }, kind);
      const url = URL.createObjectURL(new Blob([file.text], { type: file.type }));
      const link = document.createElement('a');
      link.hidden = true;
      link.href = url;
      link.download = file.name;
      try {
        dialog.current.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch {
      setNotice('Could not prepare the local file. No handoff was recorded.');
      return;
    }
    // Browsers expose a download request, not confirmation of disk write or delivery.
    const description = `${kind === 'draft' ? 'Email draft' : 'JSON packet'} download requested for ${recipient.name}. Nothing sent.`;
    setNotice(description);
    onHandoff(description);
  }

  return <dialog className="cpd-dialog" ref={dialog} aria-labelledby={`${id}-title`}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="cpd-header">
      <div><h2 id={`${id}-title`}>Dispatch incident</h2>
        <p><strong>{shipment.id}</strong> · {shipment.origin} → {shipment.destination}</p></div>
      <button type="button" className="cpd-close" aria-label="Close dispatch" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </header>
    <div className="cpd-body">
      <fieldset className="partner-options" aria-describedby={`${id}-directory`}><legend>Response partner</legend>
        {[...partners,{id:'local',name:'Authorized mailbox'}].map((p,index)=><label key={p.id}><input ref={index===0?firstPartner:undefined} type="radio" name={`${id}-partner`} value={p.id} checked={p.id===choice} onChange={()=>{setChoice(p.id);setEmail('');setConfirmed(false);setNotice('')}}/><span>{p.name}</span></label>)}
      </fieldset>
      {choice === 'local' ? <div className="cpd-local">
        <p id={`${id}-directory`}>Authorization is confirmed by you, not verified by CargoPulse.</p>
        <label className="cpd-label" htmlFor={`${id}-email`}>Recipient email</label>
        <input id={`${id}-email`} type="email" autoComplete="off" spellCheck={false} value={email} maxLength={254}
          aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={e => { setEmail(e.target.value); setConfirmed(false); setNotice(''); }} />
        {invalid && <p className="cpd-error" id={`${id}-error`}>Enter one email address, such as desk@example.org.</p>}
        <label className="cpd-confirm"><input type="checkbox" checked={confirmed} disabled={!isMailbox(email)}
          onChange={e => { setConfirmed(e.target.checked); setNotice(''); }} />
          <span>I authorize this recipient to receive the {shipment.id} packet.</span></label>
      </div> : <p className="cpd-directory" id={`${id}-directory`}><strong>{recipient?.email}</strong><br />Seeded partner. Use an authorized mailbox for a real handoff.</p>}
      <PacketPreview brief={brief} />
    </div>
    <footer className="cpd-footer">
      <p>The email draft includes the packet. Review and send it in your mail app.</p>
      <div className="cpd-actions">
        <button type="button" disabled={!enabled} onClick={() => download('packet')}><Download aria-hidden="true" size={15} />Download packet</button>
        <button type="button" className="cpd-primary" disabled={!enabled} onClick={() => download('draft')}><Mail aria-hidden="true" size={15} />Download email draft</button>
      </div>
      <p role="status" className="cpd-notice">{notice}</p>
    </footer>
  </dialog>;
}

export default function Dispatch(props: Props) {
  // Never carry a one-shipment authorization into a new shipment.
  return <DispatchDialog key={props.shipment.id} {...props} />;
}
