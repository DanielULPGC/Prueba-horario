/** Spreadsheet text is intentionally escaped for safe viewing, not a lossless backup. */
export function sanitizeSpreadsheetText(value:unknown):string {
 const s=String(value??'');
 // Ignore leading whitespace, controls and format characters when checking formula prefixes.
 if(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))return "'"+s;
 return s;
}
export function escapeCsvField(value:unknown):string {
 const s=sanitizeSpreadsheetText(value);return /[",;\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;
}
export function escapeHtml(value:unknown):string {
 return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
export function escapeIcsText(value:unknown):string {
 return String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r\n|\r|\n/g,'\\n');
}
/** Fold on code point boundaries, with the continuation space counted. */
export function foldIcsLine(line:string):string {
 const encoder=new TextEncoder();let out='',bytes=0;
 for(const c of line){const n=encoder.encode(c).length;if(bytes+n>75){out+='\r\n ';bytes=1;}out+=c;bytes+=n;}
 return out;
}
