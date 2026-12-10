/**
 * Scene-graph node names the renderer binds materials to.
 *
 * The procedural placeholder car uses exactly these names (matching the
 * hierarchy in the product brief §12). When a production GLB arrives, its
 * nodes must be exported with the same names — or mapped here — so the
 * material bindings keep working without touching the configuration or
 * pricing code.
 */
export const PART = {
  vehicle: 'Vehicle',
  body: 'Body',
  mainPaint: 'Main_Paint',
  roof: 'Roof',
  bumpers: 'Bumpers',
  glass: 'Glass',
  wheels: 'Wheels',
  wheel: {
    frontLeft: 'Front_Left',
    frontRight: 'Front_Right',
    rearLeft: 'Rear_Left',
    rearRight: 'Rear_Right',
  },
  mirrors: 'Mirrors',
  leftMirror: 'Left_Mirror',
  rightMirror: 'Right_Mirror',
  interior: 'Interior',
  seats: 'Seats',
  dashboard: 'Dashboard',
  steering: 'Steering',
  /** Performance-modification components split out of the shared GLB materials. */
  frontSplitter: 'Front_Splitter',
  rearWing: 'Rear_Wing',
  rearWingStands: 'Rear_Wing_Stands',
  sideSkirts: 'Side_Skirts',
  rearDiffuser: 'Rear_Diffuser',
  exhaustTips: 'Exhaust_Tips',
  calipers: 'Calipers',
  brakeDiscs: 'Brake_Discs',
  /** Groups used for ride height and per-corner brake scaling. */
  bodyGroup: 'Body_Ride_Height',
  brakeCorner: 'Brake_Corner',
  modifications: 'Modifications',
} as const;
