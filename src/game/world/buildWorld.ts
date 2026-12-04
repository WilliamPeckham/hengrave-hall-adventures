import * as THREE from 'three';
import { LANDMARKS } from '../config';
import type { WorldData } from '../types';
import { buildGrounds } from './buildGrounds';
import { buildHengraveHall } from './buildHengraveHall';
import { createWorldMaterials } from './materials';

export function buildWorld(): { world: WorldData; dispose: () => void } {
  const mats = createWorldMaterials();
  const root = new THREE.Group();
  root.name = 'HengraveWorldRoot';

  const hall = buildHengraveHall(mats);
  const grounds = buildGrounds(mats);

  root.add(grounds.group);
  root.add(hall.group);

  const world: WorldData = {
    root,
    aabbs: [...hall.aabbs, ...grounds.aabbs],
    circles: [...hall.circles, ...grounds.circles],
    waterZones: grounds.waterZones,
    landmarks: LANDMARKS,
    animated: {
      waterMesh: grounds.waterMesh,
      fountainStreams: hall.fountainStreams,
      swans: grounds.swans,
      treesToSway: grounds.treesToSway,
      weathervane: hall.weathervane,
    },
    getGroundHeight: grounds.getGroundHeight,
  };

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
    });
    mats.dispose();
  };

  return { world, dispose };
}
