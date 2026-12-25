import type { ThreeEvent } from '@react-three/fiber';

const TAP_SLOP_PX = 6;

/** A press that stayed put. Turning the camera also ends in a click event. */
export const isTap = (event: ThreeEvent<MouseEvent>): boolean => event.delta <= TAP_SLOP_PX;
