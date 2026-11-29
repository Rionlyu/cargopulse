import {routes} from './routes.ts';
import type {Coord, Entry, Shipment, Tag} from './types';
const seeds = [
 ['CP-0421','Otmuchów','Łambinowice','Medical devices',0,15,7,0],
 ['CP-0418','Paczków','Otmuchów','Machine parts',1,5,-1,3],
 ['CP-0416','Nysa','Głuchołazy','Pharmaceuticals',2,6,-1,7],
 ['CP-0412','Łambinowice','Grodków','Optical instruments',3,6,3,11],
 ['CP-0409','Łambinowice','Nysa','Consumer electronics',4,9,-1,1],
 ['CP-0405','Głuchołazy','Nysa','Diagnostic kits',5,3,-1,9],
] as const;
const tm=(minute:number)=>new Date(Date.UTC(2026,10,27,8,minute)).toISOString();
export const clock=(iso:string)=>iso.slice(11,16);
export function longDate(iso:string){return new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'}).format(new Date(iso))}
export function issues(s:Shipment){return s.tags.filter(t=>t.status!=='verified')}
export const shipments:Shipment[]=seeds.map(([id,origin,destination,cargo,ri,fixIndex,ii,delay],n)=>{
 const route:Coord[]=ri===5?[...routes[2]].reverse():routes[ri]; const fixTime=tm(102-delay),received=tm(106-delay),incidentTime=ii<0?null:tm(89-delay),hub=`KN-${String(18+n*3).padStart(3,'0')}`;
 const tags:Tag[]=Array.from({length:100},(_,i)=>{const slot=i+1,status:Tag['status']=n===0&&slot===37?'missing':((n===0&&slot===72)||(n===3&&slot===54))?'unverified':'verified';return {slot,id:`RF-${id.slice(3)}-${String(slot).padStart(3,'0')}`,status,lastSeen:status==='verified'?fixTime:status==='missing'?tm(77-delay):tm(89-delay)}});
 const num=tags.filter(t=>t.status!=='verified').length;
 const ev=(key:string,at:string,title:string,detail:string,kind:Entry['kind']):Entry=>({id:`${id}:${key}`,at,title,detail,kind});
 const events=[ev('load',tm(18-delay),'Manifest loaded',`100 expected RFID tags assigned to ${hub}.`,'scan'),ev('read',tm(77-delay),'Inventory verified','All 100 expected tags were read by the transport hub.','scan')];
 if(incidentTime)events.push(ev('exception',incidentTime,'RFID exception',`The shared reader recorded an incomplete scan. Its location is a transport fix, not a package position.`,'alert'));
 events.push(ev('fix',fixTime,'Transport located',`The hub observed a new transport fix and read ${100-num} of 100 expected tags.`,'report'),ev('receipt',received,'Report received',`The simulated Kinéis downlink delivered the stored RFID scan and position from ${clock(fixTime)} UTC.`,'report'));
 return {id,origin,destination,cargo,hub,transport:`PL · ONY ${8124+n*31}`,route,fixIndex,incidentIndex:ii<0?null:ii,fixTime,received,incidentTime,tags,events};
});
const fold=(s:string)=>s.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
export function filterShipments(query:string,onlyExceptions:boolean){const q=fold(query);return shipments.filter(s=>(!onlyExceptions||issues(s).length>0)&&(!q||[s.id,s.origin,s.destination,s.hub,s.cargo,s.transport,...s.tags.map(t=>t.id)].some(v=>fold(v).includes(q))))}
export function chronology(s:Shipment,extra:Entry[]=[]){return [...s.events,...extra].sort((a,b)=>a.at.localeCompare(b.at))}
export function coordText(p:Coord){return `${p[1].toFixed(4)}° N, ${p[0].toFixed(4)}° E`}
