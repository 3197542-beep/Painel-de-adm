import { describe, expect, it } from 'vitest';
import { decidirModoApp } from '../modoApp';

describe('decidirModoApp (fail-closed)', () => {
  it('produção sem variáveis => nao-configurado (nunca local/admin)', () => {
    expect(
      decidirModoApp({ prod: true, modoLocalFlag: false, supabaseConfigurado: false }),
    ).toBe('nao-configurado');
    // Nem com a flag ligada: produção jamais cai em modo local.
    expect(
      decidirModoApp({ prod: true, modoLocalFlag: true, supabaseConfigurado: false }),
    ).toBe('nao-configurado');
  });

  it('produção com variáveis => supabase', () => {
    expect(
      decidirModoApp({ prod: true, modoLocalFlag: false, supabaseConfigurado: true }),
    ).toBe('supabase');
    expect(
      decidirModoApp({ prod: true, modoLocalFlag: true, supabaseConfigurado: true }),
    ).toBe('supabase');
  });

  it('dev sem flag e sem variáveis => nao-configurado', () => {
    expect(
      decidirModoApp({ prod: false, modoLocalFlag: false, supabaseConfigurado: false }),
    ).toBe('nao-configurado');
  });

  it('dev com flag e sem variáveis => local', () => {
    expect(
      decidirModoApp({ prod: false, modoLocalFlag: true, supabaseConfigurado: false }),
    ).toBe('local');
  });

  it('dev com flag e variáveis => supabase', () => {
    expect(
      decidirModoApp({ prod: false, modoLocalFlag: true, supabaseConfigurado: true }),
    ).toBe('supabase');
    expect(
      decidirModoApp({ prod: false, modoLocalFlag: false, supabaseConfigurado: true }),
    ).toBe('supabase');
  });
});
