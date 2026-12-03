import { describe, expect, it } from 'vitest';
import { changeKinds, diffWords, plainEffect, similarity } from './textDiff';

describe('plainEffect', () => {
  it('quita etiquetas y espacios de más', () => {
    expect(plainEffect('<p>Única.  Puedes destruir</p>')).toBe('Única. Puedes destruir');
    expect(plainEffect(undefined)).toBe('');
  });
});

describe('diffWords', () => {
  it('marca lo quitado y lo agregado', () => {
    const parts = diffWords('Destruye un Aliado de raza Defensor.', 'Destruye un Aliado declarado bloqueador.');
    expect(parts).toEqual([
      { type: 'same', text: 'Destruye un Aliado' },
      { type: 'removed', text: 'de raza Defensor.' },
      { type: 'added', text: 'declarado bloqueador.' },
    ]);
  });

  it('no cuenta tildes ni mayúsculas como cambio', () => {
    expect(diffWords('Unica. Indestructible.', 'Única. indestructible.')).toEqual([
      { type: 'same', text: 'Única. indestructible.' },
    ]);
  });

  it('textos vacíos', () => {
    expect(diffWords('', '')).toEqual([]);
    expect(diffWords('', 'Nuevo texto')).toEqual([{ type: 'added', text: 'Nuevo texto' }]);
  });
});

describe('similarity', () => {
  it('es 1 para textos iguales y baja con los cambios', () => {
    expect(similarity('a b c', 'a b c')).toBe(1);
    expect(similarity('a b c d', 'a b c e')).toBe(0.75);
  });
});

describe('changeKinds', () => {
  it('detecta coste, fuerza y habilidad', () => {
    expect(changeKinds(
      { type: 'ALIADO', cost: 5, attack: 2, effect: '<p>Única. Paga 3 Oros para copiar.</p>' },
      { type: 'ALIADO', cost: 3, attack: 3, effect: '<p>Única. Copia una habilidad.</p>' },
    )).toEqual(['Coste', 'Fuerza', 'Habilidad']);
  });

  it('un cambio mínimo de texto es redacción', () => {
    expect(changeKinds(
      { type: 'ALIADO', cost: 3, attack: 2, effect: 'Cuando entra en juego, elige un Oro en juego para que pierda su habilidad mientras este Aliado esté en juego.' },
      { type: 'ALIADO', cost: 3, attack: 2, effect: 'Cuando entra en juego, elige un Oro en juego para que pierda la habilidad mientras este Aliado esté en juego.' },
    )).toEqual(['Redacción']);
  });

  it('la fuerza solo cuenta en aliados', () => {
    expect(changeKinds({ type: 'TOTEM', cost: 2, attack: 0 }, { type: 'TOTEM', cost: 2, attack: 1 })).toEqual([]);
  });
});
