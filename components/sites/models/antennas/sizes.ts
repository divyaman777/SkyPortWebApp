/** Published sizes of one antenna, in metres. What is not published follows the design's photographs. */
export interface AntennaSizes {
  diameter: number;
  focal?: number;
  /** Diameter of the second mirror. */
  subreflector?: number;
  /** Height of the axle that the dish tips around. */
  axle?: number;
  /** Diameter of the rail. */
  track?: number;
  overallHeight?: number;
  /** Of the wheel that tips the dish. */
  gearRadius?: number;
  towerHeight?: number;
  /** Height of the dish's lowest point when it looks straight up. */
  dishHeight?: number;
  /** Legs that hold the second mirror. */
  legs?: 3 | 4;
  slewRing?: number;
}
