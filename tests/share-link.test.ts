import { describe, expect, it } from 'vitest';
import { isDefaultView, parseSharedView, toQuery, type CurrentView } from '@/lib/share-link';

const HOME: CurrentView = { satellite: null, cameraMode: 'globe', simulations: [] };
const ISS = { registryId: 'iss', noradId: 25544 };
const SHENZHOU = { noradId: 101512 };

describe('writing a link', () => {
  it('says nothing about the plain globe', () => {
    expect(toQuery(HOME)).toBe('');
  });

  it('leaves out the view that a selection opens on anyway', () => {
    expect(toQuery({ ...HOME, satellite: ISS, cameraMode: 'orbit' })).toBe('?sat=iss');
    expect(toQuery({ ...HOME, satellite: SHENZHOU, cameraMode: 'orbit' })).toBe('?sat=101512');
    expect(toQuery({ ...HOME, simulations: ['artemis-ii'], cameraMode: 'mission' })).toBe('?sim=artemis-ii');
  });

  it('names any other view, and a moment to the second', () => {
    const when = new Date('2026-12-26T14:30:05.678Z');
    expect(toQuery({ ...HOME, satellite: ISS, cameraMode: 'cupola' }, when)).toBe('?sat=iss&view=cupola&t=20261226T143005Z');
    expect(toQuery({ ...HOME, satellite: ISS, cameraMode: 'globe' })).toBe('?sat=iss&view=globe');
  });

  it('keeps parameters that belong to others and replaces its own', () => {
    expect(toQuery({ ...HOME, cameraMode: 'sky' }, null, '?utm_source=x&sat=iss&view=ride&t=1')).toBe('?utm_source=x&view=sky');
  });
});

describe('reading a link', () => {
  it('gives back what was written', () => {
    const time = new Date('2026-12-26T14:30:05Z');
    const views: CurrentView[] = [
      { ...HOME, satellite: ISS, cameraMode: 'cupola' },
      { ...HOME, satellite: SHENZHOU, cameraMode: 'ride' },
      { ...HOME, satellite: ISS, cameraMode: 'sky' },
      { ...HOME, cameraMode: 'sky', simulations: ['starlink'] },
    ];
    for (const view of views) {
      expect(parseSharedView(toQuery(view, time))).toEqual({
        place: null,
        feature: null,
        satellite: view.satellite && (view.satellite.registryId ?? String(view.satellite.noradId)),
        cameraMode: view.cameraMode,
        simulations: view.simulations,
        time,
      });
    }
  });

  it('accepts names in any case, and catalogue numbers of hand-modelled satellites', () => {
    for (const sat of ['ISS', 'iss', '25544', ' 025544 ']) {
      expect(parseSharedView(`?sat=${encodeURIComponent(sat)}`).satellite).toBe('iss');
    }
  });

  it('drops views that cannot be opened', () => {
    expect(parseSharedView('?view=ride').cameraMode).toBeNull();
    expect(parseSharedView('?view=mission').cameraMode).toBeNull();
    expect(parseSharedView('?sat=hubble&view=cupola').cameraMode).toBeNull();
    expect(parseSharedView('?sat=iss&view=nonsense').cameraMode).toBeNull();
    expect(parseSharedView('?view=cupola')).toMatchObject({ satellite: 'iss', cameraMode: 'cupola' });
  });

  it('leads to worlds and to sites on the ground', () => {
    const time = new Date('2017-09-15T11:55:46Z');
    const saturn = { ...HOME, place: { world: 'solar' as const, id: 'saturn' } };
    const pad = { ...HOME, satellite: ISS, place: { world: 'site' as const, id: 'ksc-lc-39b' } };
    expect(toQuery(saturn, time)).toBe('?world=saturn&t=20170915T115546Z');
    expect(parseSharedView(toQuery(saturn, time))).toMatchObject({ place: saturn.place, time });
    expect(toQuery(pad, null, '?utm_source=x&world=mars')).toBe('?utm_source=x&site=ksc-lc-39b');
    expect(parseSharedView('?site=KSC-LC-39B&sat=iss')).toMatchObject({ place: pad.place, satellite: null });
    expect(parseSharedView('?world=nibiru&site=atlantis&sat=iss')).toMatchObject({ place: null, satellite: 'iss' });
    expect(isDefaultView(parseSharedView('?world=saturn'))).toBe(false);
  });

  it('ignores times that are not real', () => {
    for (const t of ['', 'now', '20261340T000000Z', '20261226T1430Z', '2026-12-26T14:30:00Z']) {
      expect(parseSharedView(`?t=${t}`).time).toBeNull();
    }
    expect(parseSharedView('?sim=artemis-ii&t=20261226T143000Z').time).toBeNull();
  });

  it('knows an ordinary visit from a shared link', () => {
    expect(isDefaultView(parseSharedView(''))).toBe(true);
    expect(isDefaultView(parseSharedView('?utm_source=x&fbclid=y'))).toBe(true);
    expect(isDefaultView(parseSharedView('?sat=iss'))).toBe(false);
  });
});

describe('links to the ride and to tonight’s sky', () => {
  it('open the feature and nothing else', () => {
    expect(toQuery({ ...HOME, feature: 'ride', satellite: ISS }, null, '?utm_source=x')).toBe('?utm_source=x&open=ride');
    expect(parseSharedView('?open=Tonight&sat=iss')).toMatchObject({ feature: 'tonight', satellite: null });
    expect(parseSharedView('?open=nonsense&sat=iss')).toMatchObject({ feature: null, satellite: 'iss' });
  });
});
