import type {Room} from '../types/schedule';

const strip=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
/** Clave comparable de un aula: «AULA 1.1», «1.1» y «aula 1.1» son la misma. */
export const roomKey=(s:string|undefined)=>strip(s??'').toUpperCase().replace(/\bAULA\b|\bTALLER\b|\bDE\b/g,'').replace(/[\s,]+/g,'');
export function matchRoom(rooms:Room[],text:string|undefined):Room|undefined{
 const k=roomKey(text);
 return k?rooms.find(r=>roomKey(r.name)===k||roomKey(r.shortName)===k):undefined;
}
