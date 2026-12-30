import type { Satellite } from '@/lib/satellite-data';
import { getSpacecraftModel, type SpacecraftModel } from '@/lib/spacecraft-models';

export function describeModel({ match, maker }: SpacecraftModel): string {
  if (match === 'typical') return 'Typical design, not this exact one';
  if (match === 'sister') return 'NASA, near-identical sister craft';
  return maker === 'NASA' ? 'NASA' : 'Built to published size';
}

/** Says whether the 3D model is this spacecraft's design or a stand-in. */
export function ModelSource({ satellite }: { satellite: Satellite }) {
  const model = getSpacecraftModel(satellite);
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">3D_MODEL:</span>
      <span className={model.match === 'typical' ? 'text-[#FFB300]' : 'text-foreground'}>{describeModel(model)}</span>
    </div>
  );
}
