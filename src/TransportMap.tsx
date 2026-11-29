import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { ChevronDown, ChevronUp, Crosshair, Focus, Minus, Plus, Route, TriangleAlert, Truck } from 'lucide-react';
import type { Coord, Layer, Shipment } from './types';
import { scene, flood } from './evidence';
import atlas from './assets/map/nysa-atlas.json';
import sources from './assets/map/nysa-atlas-sources.json';
import relief from './assets/map/nysa-relief-light.webp';
import './transport-map.css';

type Props = { shipments: Shipment[]; selected: Shipment; layer: Layer; onSelect: (id: string) => void; onIncident: () => void; focusKey: number };
type Size = { w: number; h: number };
type Camera = { x: number; y: number; s: number };
type Box = { x: number; y: number; w: number; h: number };
const [west, , , north] = atlas.bounds;
const [dx, dy] = atlas.unitsPerDegree;
const project = ([lon, lat]: Coord): Coord => [(lon - west) * dx, (north - lat) * dy];
const clamp = (n: number, l: number, h: number) => Math.min(Math.max(l, n), h);
const screen = ([x, y]: Coord, c: Camera, v: Size): Coord => [(x - c.x) * c.s + v.w / 2, (y - c.y) * c.s + v.h / 2];
const overlap = (a: Box, b: Box, gap = 0) => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
const visible = ([x, y]: Coord, v: Size, margin = 0) => x >= margin && y >= margin && x <= v.w - margin && y <= v.h - margin;
const minScale = (v: Size) => Math.min(v.w / atlas.width, v.h / atlas.height);
function constrain(c: Camera, v: Size): Camera {
  const s = clamp(c.s, minScale(v), 2.2);
  const halfW = Math.min(atlas.width / 2, v.w / (2 * s)), halfH = Math.min(atlas.height / 2, v.h / (2 * s));
  return { x: clamp(c.x, halfW, atlas.width - halfW), y: clamp(c.y, halfH, atlas.height - halfH), s };
}
function frame(points: Coord[], v: Size, span = 1300): Camera {
  if (!points.length) return { x: atlas.width / 2, y: atlas.height / 2, s: minScale(v) };
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min(v.w / span, Math.max(80, v.w - 140) / Math.max(1, x1 - x0), Math.max(80, v.h - 180) / Math.max(1, y1 - y0));
  return constrain({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, s }, v);
}
function line(points: Coord[]) { return points.length > 1 ? 'M' + points.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ') : ''; }
function clock(value: string | null) {
  if (!value) return '';
  const iso = /^\d{2}:\d{2}(?:\s*UTC|Z)?$/.test(value) ? value.slice(0, 5) : Number.isFinite(Date.parse(value)) ? new Date(value).toISOString().slice(11, 16) : '';
  return iso ? iso + ' UTC' : '';
}
function archiveDate(value: string | null) {
  if (!value) return 'Date unavailable';
  const d = new Date(value);
  return Number.isFinite(+d) ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d) : value;
}

const fills = ['field','wood','scrub','urban','industry'] as const;
const lines = ['contour','indexContour','stream','river','minor','street','tertiary','rail','secondary','major'] as const;
const BaseMap = memo(function BaseMap({ detail }: { detail: boolean }) {
  return <g className="cp-atlas-base" aria-hidden="true">
    <rect width={atlas.width} height={atlas.height} fill="#f4f4ed" />
    <image className="cp-relief" href={relief} width={atlas.width} height={atlas.height} preserveAspectRatio="none" />
    {fills.map(k => <path key={k} className={'cp-geo-' + k} d={atlas.paths[k]} fillRule="evenodd" />)}
    <path className="cp-geo-water" d={atlas.paths.water} fillRule="evenodd" vectorEffect="non-scaling-stroke" />
    {detail && <path className="cp-geo-building" d={atlas.paths.building} />}
    {lines.map(k => <g key={k}>
      {(k === 'major' || k === 'secondary') && <path className={'cp-road-case cp-case-' + k} d={atlas.paths[k]} vectorEffect="non-scaling-stroke" />}
      <path className={'cp-stroke cp-geo-' + k} d={atlas.paths[k]} vectorEffect="non-scaling-stroke" />
    </g>)}
  </g>;
});

// Labels and switches live in screen space: they keep their size through zoom and
// are placed *after* the two operational positions, which always get first choice.
const candidates = [...atlas.labels].sort((a, b) => a.rank - b.rank || a.text.localeCompare(b.text));
function mapLabels(v: Size, c: Camera, reserved: Box[]) {
  const taken = [...reserved], result: ReactNode[] = [], seen = new Map<string, Coord>();
  for (const label of candidates) {
    const { kind, rank, text } = label;
    if ((c.s < 0.17 && rank > 6) || (c.s < 0.45 && rank >= 8) || (c.s < 0.65 && kind === 'station')) continue;
    const [x, y] = screen(label.point as Coord, c, v);
    if (!visible([x,y], v, 5)) continue;
    const size = kind === 'town' ? (text === 'Nysa' ? 23 : 16) : kind === 'lake' ? 13 : kind === 'road' || kind === 'elevation' ? 10 : 11;
    const w = text.length * size * 0.58 + 6, h = size + 5;
    const repeat = seen.get(text); if (repeat && Math.hypot(x-repeat[0], y-repeat[1]) < 245) continue;
    const offsets = kind === 'town' ? [[0,-12],[0,17],[w/2+8,0],[-w/2-8,0],[0,34],[0,-34],[w/2+12,25],[-w/2-12,25],[0,52],[0,-52],[w/2+20,40]] : [[0,0]];
    for (const [ox, oy] of offsets) {
      const px=x+ox, py=y+oy, box = { x:px-w/2, y:py-h/2, w,h };
      if (box.x < 3 || box.y < 3 || box.x+w > v.w-3 || box.y+h > v.h-3) continue;
      if (taken.some(b => overlap(b,box, kind === 'village' ? (c.s < 0.25 ? 21 : 9) : 4))) continue;
      taken.push(box); seen.set(text,[px,py]);
      result.push(<g key={kind+':'+text+':'+label.point.join(',')} className={'cp-label cp-label-' + kind}>
        {kind === 'road' && <rect x={px-w/2} y={py-7} width={w} height="14" rx="2" />}
        <text x={px} y={py} textAnchor="middle" dominantBaseline="central" fontSize={size}>{text}</text>
      </g>); break;
    }
  }
  return result;
}
function placePin(p: Coord, v: Size, w: number, h: number, below: boolean, blocked: Box[]): Box {
  const [x, y] = p;
  const raw = [below ? y+15 : y-16-h, below ? y-16-h : y+15, y-h/2, y-32-h, y+31];
  const boxes=raw.flatMap(yy => [x-w/2, x+14, x-w-14].map(xx => ({ x:clamp(xx,5,Math.max(5,v.w-w-5)), y:clamp(yy,5,Math.max(5,v.h-h-5)), w,h })));
  return boxes.find(b => blocked.every(r => !overlap(r,b,4))) ?? boxes[0];
}
const pinBlock = (p: Coord): Box => ({x:p[0]-6, y:p[1]-6, w:12, h:12});
function PinLead({p, box, danger}: {p:Coord; box:Box; danger:boolean}) {
  const x = clamp(p[0], box.x+3, box.x+box.w-3), y = clamp(p[1],box.y,box.y+box.h);
  return <g className={danger ? 'cp-lead cp-incident' : 'cp-lead'}><path d={`M${p}L${x},${y}`} /><circle cx={p[0]} cy={p[1]} r="4.5" /></g>;
}
// The geographic dot and its callout activate the same native button.
function DotTarget({p,box}: {p:Coord;box:Box}) {
  return <i aria-hidden="true" className="cp-dot-target" style={{left:p[0]-box.x-1,top:p[1]-box.y-1}}/>;
}
function Control({ label, action, disabled, children }: { label: string; action: () => void; disabled?: boolean; children: ReactNode }) {
  return <button type="button" className="cp-map-control" title={label} aria-label={label} onClick={action} disabled={disabled}>{children}</button>;
}

export default function TransportMap({ shipments, selected, layer, onSelect, onIncident, focusKey }: Props) {
  const root = useRef<HTMLDivElement>(null), surface = useRef<HTMLDivElement>(null), legendButton = useRef<HTMLButtonElement>(null);
  const help = useId(), keyId = useId(), hatchId = useId();
  const [v,setSize] = useState<Size>({ w:700,h:560 });
  useLayoutEffect(() => {
    const el=root.current; if (!el) return;
    const measure=() => { const w=el.clientWidth,h=el.clientHeight; if (w && h) setSize(prev => prev.w===w && prev.h===h ? prev : {w,h}); };
    measure(); const observer=new ResizeObserver(measure); observer.observe(el); return () => observer.disconnect();
  },[]);
  const points = useMemo(() => selected.route.map(project), [selected.route]);
  const fix = points[selected.fixIndex], incident = selected.incidentIndex == null ? undefined : points[selected.incidentIndex];
  const defaultView = useMemo(() => {
    const anchors = [fix,incident].filter((p):p is Coord => !!p);
    // Frame the evidence pair, not the whole administrative region. Keep enough
    // road either side of a lonely fix for operators to recognise the corridor.
    return frame(anchors,v, Math.max(1450, Math.min(2200,v.w*2.6)));
  },[fix,incident,v]);
  const token = `${selected.id}:${focusKey}:${selected.fixIndex}:${selected.incidentIndex}:${v.w}:${v.h}`;
  const [manual,setManual] = useState<{token:string;cam:Camera}|null>(null);
  const c=manual?.token===token ? manual.cam : defaultView;
  const move = useCallback((fn:(from:Camera)=>Camera) => setManual(old => ({token,cam:constrain(fn(old?.token===token ? old.cam : defaultView),v)})),[token,defaultView,v]);
  const zoom=useCallback((factor:number,x=v.w/2,y=v.h/2) => move(from=>{
    const s=clamp(from.s*factor,minScale(v),2.2);
    return {x:from.x+(x-v.w/2)*(1/from.s-1/s), y:from.y+(y-v.h/2)*(1/from.s-1/s), s};
  }),[v,move]);
  const reset=() => setManual(null), fitRoute=() => move(()=>frame(points,v)), fitRegion=() => move(()=>frame([],v));
  useEffect(() => {
    const el=surface.current; if (!el) return;
    const wheel=(e:WheelEvent) => { e.preventDefault(); const b=el.getBoundingClientRect(); const step=e.deltaMode===1?16:e.deltaMode===2?v.h:1; zoom(Math.exp(-clamp(e.deltaY*step,-150,150)*0.0025),e.clientX-b.left,e.clientY-b.top); };
    el.addEventListener('wheel',wheel,{passive:false}); return () => el.removeEventListener('wheel',wheel);
  },[zoom,v.h]);
  const pointers=useRef(new Map<number,Coord>());
  const position=(e:PointerEvent<HTMLDivElement>):Coord => { const b=e.currentTarget.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; };
  function down(e:PointerEvent<HTMLDivElement>) {
    if (e.button!==0) return;
    pointers.current.set(e.pointerId,position(e)); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({preventScroll:true});
  }
  function drag(e:PointerEvent<HTMLDivElement>) {
    const active=pointers.current, old=active.get(e.pointerId); if (!old) return;
    const next=position(e), other=[...active].find(([id])=>id!==e.pointerId)?.[1]; active.set(e.pointerId,next);
    if (!other) { move(from=>({...from,x:from.x+(old[0]-next[0])/from.s,y:from.y+(old[1]-next[1])/from.s})); return; }
    const ratio=Math.hypot(next[0]-other[0],next[1]-other[1])/Math.max(1,Math.hypot(old[0]-other[0],old[1]-other[1]));
    move(from=>{ const s=clamp(from.s*ratio,minScale(v),2.2); return {s,x:from.x+((old[0]+other[0]-v.w)/2)/from.s-((next[0]+other[0]-v.w)/2)/s,y:from.y+((old[1]+other[1]-v.h)/2)/from.s-((next[1]+other[1]-v.h)/2)/s}; });
  }
  const [keyOpen, setKeyOpen] = useState(false);
  function keys(e:KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const shift=e.shiftKey?130:58, pan=(x:number,y:number)=>move(from=>({...from,x:from.x+x/from.s,y:from.y+y/from.s}));
    switch(e.key){case 'ArrowLeft':pan(-shift,0);break;case 'ArrowRight':pan(shift,0);break;case 'ArrowUp':pan(0,-shift);break;case 'ArrowDown':pan(0,shift);break;case '+':case '=':zoom(1.4);break;case '-':zoom(1/1.4);break;case 'Home':reset();break;case 'f':case 'F':fitRoute();break;case 'r':case 'R':fitRegion();break;default:return;} e.preventDefault();
  }
  const [failedScene,setFailedScene] = useState<string|null>(null), [loadedScene,setLoadedScene]=useState<string|null>(null);
  const imagery=layer==='satellite', hazards=layer==='hazards';
  const [sw,ss,se,sn] = scene.bounds;
  const tl=project([sw,sn]), br=project([se,ss]);
  const sceneOK=!!scene.url && failedScene!==scene.url && [sw,ss,se,sn].every(Number.isFinite) && se>sw && sn>ss;
  const sceneScreen=screen(tl,c,v), sceneEnd=screen(br,c,v);
  const sceneVisible=overlap({x:sceneScreen[0],y:sceneScreen[1],w:sceneEnd[0]-sceneScreen[0],h:sceneEnd[1]-sceneScreen[1]}, {x:0,y:0,...v});
  const px=fix&&screen(fix,c,v), ix=incident&&screen(incident,c,v);
  const showFix=!!px&&visible(px,v), showIncident=!!ix&&visible(ix,v);
  const reserved:Box[]=[{x:v.w-56,y:8,w:52,h:168},{x:8,y:6,w:32,h:43},{x:7,y:v.h-69,w:205,h:64},{x:v.w-170,y:v.h-18,w:170,h:18}];
  if (layer!=='standard') reserved.push({x:8,y:8,w:Math.min(v.w-80,282),h:76});
  if (keyOpen) reserved.push({x:10,y:v.h-257,w:214,h:248});
  if (showFix) reserved.push({x:px[0]-12,y:px[1]-12,w:24,h:24}); if (showIncident) reserved.push(pinBlock(ix));
  const fBox=showFix ? placePin(px,v,Math.min(156,Math.max(111,selected.id.length*8+34)),44,false,reserved) : null;
  if (fBox) reserved.push(fBox);
  const iBox=showIncident ? placePin(ix,v,125,37,true,reserved) : null;
  if (iBox) reserved.push(iBox);
  const dest = points.at(-1), dp=dest&&screen(dest,c,v);
  const dw=Math.min(172,Math.max(70,selected.destination.length*6.6+15));
  const db=dp&&visible(dp,v,4)?placePin(dp,v,dw,20,true,reserved):null;
  if(db && dp)reserved.push(db,pinBlock(dp));
  const others = shipments.flatMap(s => {
    if (s.id===selected.id || !s.route[s.fixIndex]) return [];
    const p=screen(project(s.route[s.fixIndex]),c,v); if (!visible(p,v,12)) return [];
    // Coincident fixes are valid. Displace only their clickable symbols.
    const options:Coord[]=[p];
    for(const r of [29,47,66]) for(let i=0;i<8;i++) options.push([p[0]+r*Math.cos(i*Math.PI/4),p[1]+r*Math.sin(i*Math.PI/4)]);
    const glyph=options.find(([x,y])=>visible([x,y],v,13)&&!reserved.some(b=>overlap({x:x-13,y:y-13,w:26,h:26},b,2)))??p;
    reserved.push({x:glyph[0]-13,y:glyph[1]-13,w:26,h:26}); return [{id:s.id,p,glyph}];
  });
  const reported=line(points.slice(0,selected.fixIndex+1)), remaining=line(points.slice(Math.max(0,selected.fixIndex)));
  const kmSteps=[.1,.2,.5,1,2,5,10,20,50], km=kmSteps.filter(k => k*100*c.s<=82).pop() ?? .1;
  const time=clock(selected.fixTime), incidentTime=clock(selected.incidentTime);
  return <div ref={root} className="cp-map" role="region" aria-label="Transport map" onKeyDown={e=>{ if (e.key==='Escape' && keyOpen) {setKeyOpen(false);legendButton.current?.focus();e.stopPropagation();} }}>
    <span className="cp-map-sr" id={help}>Use arrow keys to pan and plus or minus to zoom. Home returns to the selected transport; F fits its route; R fits the region.</span>
    <div ref={surface} className="cp-map-surface" role="group" aria-label="Geographic map" aria-describedby={help} tabIndex={0} onKeyDown={keys} onPointerDown={down} onPointerMove={drag} onLostPointerCapture={e=>pointers.current.delete(e.pointerId)} onPointerUp={e=>pointers.current.delete(e.pointerId)} onPointerCancel={e=>pointers.current.delete(e.pointerId)} onDoubleClick={e=>{const b=e.currentTarget.getBoundingClientRect();zoom(1.5,e.clientX-b.left,e.clientY-b.top);}}>
      <svg width="100%" height="100%" viewBox={`0 0 ${v.w} ${v.h}`} aria-hidden="true" focusable="false">
        <defs><pattern id={hatchId} width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1L1-1M0 7L7 0M6 8L8 6" fill="none" stroke="#c7d3d5" strokeWidth=".65" /></pattern></defs>
        <rect width={v.w} height={v.h} fill={`url(#${hatchId})`} />
        <g transform={`translate(${v.w/2-c.x*c.s},${v.h/2-c.y*c.s}) scale(${c.s})`}>
          <BaseMap detail={c.s>=.32} />
          {imagery && sceneOK && scene.url && <image href={scene.url} x={tl[0]} y={tl[1]} width={br[0]-tl[0]} height={br[1]-tl[1]} preserveAspectRatio="none" onLoad={()=>setLoadedScene(scene.url)} onError={()=>setFailedScene(scene.url)} />}
          {hazards && flood.path && <path className="cp-flood" d={flood.path} fillRule="evenodd" vectorEffect="non-scaling-stroke" />}
          {remaining && <><path d={remaining} className="cp-route cp-route-casing" /><path d={remaining} className="cp-route cp-route-remaining" /></>}
          {reported && <><path d={reported} className="cp-route cp-route-casing" /><path d={reported} className="cp-route cp-route-reported" /></>}
        </g>
        {points.length>1 && [points[0],points[points.length-1]].map((p,i)=>{const [x,y]=screen(p,c,v);return <circle key={i} className="cp-terminal" cx={x} cy={y} r="3.8" />;})}
        {db&&dp&&<g className="cp-destination"><title>{`Destination: ${selected.destination}`}</title><path d={`M${dp[0]},${dp[1]-5}l5,5 -5,5 -5,-5Z`} /><line x1={dp[0]} y1={dp[1]} x2={clamp(dp[0],db.x+3,db.x+db.w-3)} y2={clamp(dp[1],db.y,db.y+db.h)}/><rect x={db.x} y={db.y} width={db.w} height={db.h} rx="2"/><text x={db.x+db.w/2} y={db.y+db.h/2} dominantBaseline="central" textAnchor="middle">{selected.destination}</text></g>}
        {mapLabels(v,c,reserved)}
        {others.map(({id,p,glyph})=>glyph!==p&&<g className="cp-other-lead" key={id}><path d={`M${p}L${glyph}`} /><circle cx={p[0]} cy={p[1]} r="2.8" /></g>)}
        {fBox && px && <><PinLead p={px} box={fBox} danger={false} /><g className="cp-at-fix" transform={`translate(${px[0]},${px[1]})`}><circle r="11.5"/><Truck x={-7.5} y={-7.5} size={15} color="white" strokeWidth={1.9}/></g></>}
        {iBox && ix && <PinLead p={ix} box={iBox} danger />}
      </svg>
    </div>
    {others.map(({id,glyph})=><button type="button" className="cp-other" key={id} style={{left:glyph[0],top:glyph[1]}} aria-label={`Select ${id}`} title={`Select ${id}`} onClick={()=>onSelect(id)}><i aria-hidden="true"/><span>{id}</span></button>)}
    {fBox && px && <button className="cp-fix-pin" type="button" style={{left:fBox.x,top:fBox.y,width:fBox.w,height:fBox.h}} aria-label={`${selected.id}, last transport fix`} title={`${selected.id} · Last transport fix${time?' · '+time:''}`} onClick={()=>{onSelect(selected.id);reset();}}><DotTarget p={px} box={fBox}/><span><strong>{selected.id}</strong><small>Last fix{time?' · '+time:''}</small></span></button>}
    {iBox && ix && <button className="cp-incident-pin" type="button" style={{left:iBox.x,top:iBox.y,width:iBox.w,height:iBox.h}} aria-label="View earlier incident" title="View earlier incident" onClick={onIncident}><DotTarget p={ix} box={iBox}/><TriangleAlert size={17} strokeWidth={2}/><span><strong>RFID exception</strong>{incidentTime && <small>{incidentTime}</small>}</span></button>}
    {layer==='standard' ? <div className="cp-north" aria-label="North is up"><b>N</b><svg viewBox="0 0 16 23" aria-hidden="true"><path fill="currentColor" d="M8 1 15 21 8 16Z"/><path d="M8 1 1 21l7-5Z" fill="#fafcfb" stroke="currentColor" strokeWidth="1" /></svg></div> : <div className="cp-evidence" role="status" title={imagery ? `${scene.title} · ${scene.source} · ${scene.credit}` : `${flood.title} · ${flood.source} · ${flood.credit}`}>
      <strong>{imagery ? sceneOK ? 'Sentinel-2 archive' : 'Imagery unavailable' : flood.path ? 'Copernicus flood archive' : 'Flood extent unavailable'}</strong>
      <span>{imagery ? sceneOK ? `Acquired ${archiveDate(scene.acquired)}${scene.acquired?.includes('T')?' · '+clock(scene.acquired):''}` : 'Showing the topographic map.' : flood.path ? `Observed ${archiveDate(flood.observed)}${flood.observed.includes('T')?' · '+clock(flood.observed):''}` : 'No observation is available.'}</span>
      {imagery && sceneOK && (!sceneVisible ? <button type="button" onClick={()=>move(()=>frame([tl,br],v))}>Show imagery footprint</button> : loadedScene!==scene.url ? <span>Loading image…</span>:null)}
    </div>}
    <div className="cp-navigation" aria-label="Map navigation"><div><Control label="Zoom in" action={()=>zoom(1.4)} disabled={c.s>=2.2}><Plus/></Control><Control label="Zoom out" action={()=>zoom(1/1.4)} disabled={c.s<=minScale(v)}><Minus/></Control></div><div><Control label="Recenter transport" action={reset}><Crosshair/></Control><Control label="Fit region" action={fitRegion}><Focus/></Control></div></div>
    <div className="cp-key">
      {keyOpen && <div className="cp-key-body" id={keyId}><strong>Map legend</strong><button type="button" onClick={()=>{reset();setKeyOpen(false);onSelect(selected.id);legendButton.current?.focus();}}><Truck size={16}/>Last transport fix</button>{incident && <button type="button" onClick={()=>{setKeyOpen(false);legendButton.current?.focus();onIncident();}}><TriangleAlert size={16}/>Earlier incident</button>}<button type="button" onClick={()=>{fitRoute();setKeyOpen(false);legendButton.current?.focus();}}><Route size={16}/>Fit selected route</button>{hazards && flood.path && <p><i/>Dated flood observation</p>}<p className="cp-credit" title={sources.terrain.attribution}>Terrain: Mapzen · EU-DEM · USGS</p>{layer!=='standard' && <p className="cp-credit">{imagery?scene.credit:flood.credit}</p>}</div>}
      <button ref={legendButton} type="button" className="cp-key-toggle" aria-label="Map legend" aria-expanded={keyOpen} aria-controls={keyOpen?keyId:undefined} onClick={()=>setKeyOpen(!keyOpen)}><span><i/>Reported</span><span><i/>Remaining</span>{keyOpen?<ChevronDown size={13}/>:<ChevronUp size={13}/>}</button>
    </div>
    <div className="cp-scale" aria-label={`Map scale: ${km<1?Math.round(km*1000)+' metres':km+' kilometres'}`}><span style={{width:km*100*c.s}}/>{km<1?Math.round(km*1000)+' m':km+' km'}</div>
    <a className="cp-osm" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank" title="OpenStreetMap contributors · ODbL 1.0 · January 2024 atlas">© OpenStreetMap contributors</a>
  </div>;
}
