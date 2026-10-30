// Tous les mécanismes d'une tour dessinés avec des InstancedMesh : un appel de rendu par couple
// (géométrie, matériau), quel que soit le nombre de mécanismes. Les matrices des instances sont
// recalculées seulement quand l'avancement d'un mécanisme change.
import * as THREE from 'three';
import type { MechanismId } from '../data/mechanisms.ts';
import { modelParts, type PartDef } from './models.ts';

export interface PlacedItem {
  /** Clé « étage,x,y ». */
  key: string;
  floor: number;
  id: MechanismId;
  mirror: boolean;
  /** Matrice du monde de la case (position et rotation autour de y). */
  base: THREE.Matrix4;
}

interface Slot {
  mesh: THREE.InstancedMesh;
  index: number;
  part: PartDef;
}

export class MechanismInstances {
  readonly group = new THREE.Group();
  private readonly slots: Slot[][] = [];
  private readonly lastPose: number[] = [];
  private readonly dirty = new Set<THREE.InstancedMesh>();
  private readonly local = new THREE.Matrix4();
  private readonly world = new THREE.Matrix4();

  constructor(private readonly items: readonly PlacedItem[]) {
    // Regroupe les pièces par (géométrie, matériau).
    const groups = new Map<
      string,
      {
        geometry: THREE.BufferGeometry;
        material: THREE.Material;
        entries: { item: number; part: PartDef }[];
      }
    >();
    items.forEach((item, i) => {
      for (const part of modelParts(item.id, item.mirror)) {
        const key = `${part.geometry.uuid}/${part.material.uuid}`;
        let g = groups.get(key);
        if (g === undefined) {
          g = { geometry: part.geometry, material: part.material, entries: [] };
          groups.set(key, g);
        }
        g.entries.push({ item: i, part });
      }
    });
    items.forEach(() => {
      this.slots.push([]);
      this.lastPose.push(Number.NaN);
    });
    for (const g of groups.values()) {
      const mesh = new THREE.InstancedMesh(g.geometry, g.material, g.entries.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // Étage de chaque instance (clic sur un étage, voir floorOfHit dans tower.ts).
      mesh.userData.instanceFloors = g.entries.map((e) => (items[e.item] as PlacedItem).floor);
      g.entries.forEach((e, index) =>
        (this.slots[e.item] as Slot[]).push({ mesh, index, part: e.part }),
      );
      this.group.add(mesh);
    }
    items.forEach((_, i) => this.setPose(i, 0));
    this.flush();
    for (const child of this.group.children) (child as THREE.InstancedMesh).computeBoundingSphere();
  }

  get count(): number {
    return this.items.length;
  }

  keyAt(i: number): string {
    return (this.items[i] as PlacedItem).key;
  }

  /** Met à jour les instances du mécanisme i pour l'avancement p ; sans effet si p n'a pas changé. */
  setPose(i: number, p: number): void {
    if (this.lastPose[i] === p) return;
    this.lastPose[i] = p;
    const item = this.items[i] as PlacedItem;
    for (const slot of this.slots[i] as Slot[]) {
      slot.part.pose(p, this.local);
      this.world.multiplyMatrices(item.base, this.local);
      slot.mesh.setMatrixAt(slot.index, this.world);
      this.dirty.add(slot.mesh);
    }
  }

  /** Envoie au GPU les matrices modifiées depuis le dernier appel. */
  flush(): void {
    for (const mesh of this.dirty) mesh.instanceMatrix.needsUpdate = true;
    this.dirty.clear();
  }

  dispose(): void {
    for (const child of this.group.children) (child as THREE.InstancedMesh).dispose();
  }
}
