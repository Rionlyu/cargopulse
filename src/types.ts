export type Coord = [number,number]; // WGS84 longitude, latitude
export type Layer = 'standard'|'satellite'|'hazards';
export type Tag = {slot:number; id:string; status:'verified'|'unverified'|'missing'; lastSeen:string};
export type Entry = {id:string; at:string; title:string; detail:string; kind:'scan'|'report'|'alert'|'handoff'};
export type Shipment = {id:string; origin:string; destination:string; cargo:string; hub:string; transport:string; route:Coord[]; fixIndex:number; incidentIndex:number|null; fixTime:string; received:string; incidentTime:string|null; tags:Tag[]; events:Entry[]};
