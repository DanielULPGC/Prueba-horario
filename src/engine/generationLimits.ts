/** Condición de posición del generador: descarta las aulas marcadas como no utilizables. */
export function excludeRooms(excludedRoomIds: readonly string[]) {
  if (!excludedRoomIds.length) return undefined;
  const excluded = new Set(excludedRoomIds);
  return (_day: string, _slot: string, roomId: string) => !excluded.has(roomId);
}
