import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/engine/game';
import { playSlot, startSeason } from '../src/engine/season';
import { BACKUP_KEY, checksum, deserialize, migrate, SAVE_KEY, SaveManager, serialize } from '../src/save/save';
import { fresh, MemStore } from './helpers';

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const s = fresh(3);
    startSeason(s); playSlot(s); playSlot(s);
    const back = deserialize(serialize(s));
    expect(back).toEqual(s);
  });
  it('détecte une sauvegarde corrompue', () => {
    const text = serialize(fresh());
    const env = JSON.parse(text);
    env.data = env.data.replace('"saison":1', '"saison":9');
    expect(() => deserialize(JSON.stringify(env))).toThrow(/corrompue/);
    expect(() => deserialize('{"magic":"AUTRE"}')).toThrow(/reconnu/);
  });
  it('bascule sur la copie de secours si la principale est abîmée', () => {
    const store = new MemStore();
    const mgr = new SaveManager(store);
    const s = fresh(4);
    mgr.save(s);
    s.slot = 0; s.manager = 'Deuxième';
    mgr.save(s);
    expect(store.getItem(BACKUP_KEY)).not.toBeNull();
    store.setItem(SAVE_KEY, store.getItem(SAVE_KEY)!.slice(0, 200));
    const loaded = mgr.load()!;
    expect(loaded.fromBackup).toBe(true);
    expect(loaded.state.manager).toBe('Testeur');
  });
  it('renvoie null sans sauvegarde et efface proprement', () => {
    const mgr = new SaveManager(new MemStore());
    expect(mgr.load()).toBeNull();
    mgr.save(fresh());
    expect(mgr.hasSave()).toBe(true);
    mgr.clear();
    expect(mgr.hasSave()).toBe(false);
  });
  it('migre une sauvegarde v1 vers la version courante', () => {
    const s = fresh() as unknown as Record<string, unknown>;
    const v1 = { ...s, version: 1 } as Record<string, unknown>;
    delete v1.trophees; delete v1.offers; delete v1.entrainement;
    const m = migrate(v1);
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.trophees).toEqual([]);
    expect(m.offers).toEqual([]);
    expect(m.entrainement).toBe('equilibre');
  });
  it('refuse une sauvegarde du futur ou incomplète', () => {
    expect(() => migrate({ version: 99 })).toThrow(/récente/);
    expect(() => migrate({ version: SAVE_VERSION })).toThrow(/incomplète/);
  });
  it('checksum stable', () => {
    expect(checksum('abc')).toBe(checksum('abc'));
    expect(checksum('abc')).not.toBe(checksum('abd'));
  });
});
