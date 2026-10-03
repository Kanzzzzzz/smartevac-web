// Whether a center is a designated evacuation shelter, in words. Used by the
// Centers badge and the Log tab, so the two always say the same thing.

export function shelterLabel(isShelter: boolean): string {
  return isShelter ? 'Shelter' : 'Not a designated shelter'
}
