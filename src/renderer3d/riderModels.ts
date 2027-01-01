import type { BikeType } from '../shared/types';
import type { BikeAnchors } from './bikeParts';
import { buildBebekRider } from './riders/bebekRider';
import { buildMaticRider } from './riders/maticRider';
import { buildSportRider } from './riders/sportRider';
import { buildVespaRider } from './riders/vespaRider';
import type { LimbRestTransforms, RiderRigParts } from './riders/riderShared';

export type { LimbRestTransforms, RiderRigParts };

/**
 * Clean 1-file-per-rider dispatcher (ZERO raw BoxGeometry constructors).
 */
export function buildRiderForBike(
  bikeType: BikeType,
  anchors: BikeAnchors,
): RiderRigParts {
  if (bikeType === 'bebek') return buildBebekRider(anchors);
  if (bikeType === 'matic') return buildMaticRider(anchors);
  if (bikeType === 'sport') return buildSportRider(anchors);
  return buildVespaRider(anchors);
}
