/** The clock of the Starship film: the same as the ride's, for another length. */

import { RidePlayer } from '../ride/ride-player';
import { FILM_SECONDS } from './film';

export type FlightPlayer = RidePlayer;
export const newFlightPlayer = (): FlightPlayer => new RidePlayer(FILM_SECONDS);
