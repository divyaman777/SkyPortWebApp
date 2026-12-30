/** Where the view of a world lies: between the bars and beside its panel. On a phone it has the whole screen. */
export const worldFrame = (hasPanel: boolean): string =>
  `fixed inset-0 z-[36] bg-black transition-[padding] duration-300 pt-14 pb-10 ${hasPanel ? 'pr-[380px]' : ''} phone:!p-0`;
