const norm=(v:string)=>v.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

const PLACEHOLDERS=new Set([
 'por asignar','sin asignar','no asignado','no asignada','pendiente','pendiente de asignar','pendiente de asignacion','pendiente de designar',
 'a designar','por designar','a determinar','por determinar','por definir','sin definir','sin designar','sin docente','sin profesorado','sin profesor',
 'sin nombre','vacante','tbd','tba','n a','na','nn','ninguno','ninguna','profesorado pendiente','docente por asignar','docente pendiente',
]);

/**
 * ¿El texto de una celda de «docente» equivale a «todavía no hay nadie»? Vacío, solo signos («-», «—», «?»)
 * o un marcador habitual («Por asignar», «Pendiente», «A designar»…). Esas celdas no crean docentes ni dan error.
 */
export function isMissingName(value:string):boolean{
 const text=value.trim();
 if(!text||!/[\p{L}\p{N}]/u.test(text))return true;
 return PLACEHOLDERS.has(norm(text));
}
