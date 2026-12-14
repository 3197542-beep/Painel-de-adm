import { describe, expect, it } from 'vitest';
import { SiteGeradoArmazenadoSchema, SiteGeradoInputSchema, TEMPLATE_IDS } from '../schema';
import { TEMPLATES_LISTA } from '../templates';

/**
 * Regressão: TEMPLATE_IDS ficou só com os 7 modelos antigos quando os 8
 * novos foram registrados, então "Usar modelo" num modelo novo caía na
 * barbearia (o assistente valida o parâmetro ?template= contra esta lista).
 */
describe('TEMPLATE_IDS cobre todos os modelos registrados', () => {
  it('tem exatamente os ids de TEMPLATES_LISTA, sem sobra nem falta', () => {
    const registrados = TEMPLATES_LISTA.map((tpl) => tpl.id).sort();
    const aceitos = [...TEMPLATE_IDS].sort();
    expect(aceitos).toEqual(registrados);
    expect(TEMPLATE_IDS).toHaveLength(15);
  });

  it('aceita cada modelo registrado no parâmetro ?template= da URL', () => {
    // Mesma validação de isTemplateIdValido em GeradorCriarSitePage.
    const aceitaNaUrl = (valor: string | null) =>
      Boolean(valor && (TEMPLATE_IDS as readonly string[]).includes(valor));

    for (const tpl of TEMPLATES_LISTA) {
      expect(aceitaNaUrl(tpl.id), `modelo ${tpl.id} deveria ser aceito`).toBe(true);
    }
    // Os 8 modelos novos, explicitamente:
    for (const id of [
      'petshop',
      'oficina',
      'confeitaria',
      'floricultura',
      'estetica-automotiva',
      'servicos-residenciais',
      'limpeza',
      'fotografo',
    ]) {
      expect(aceitaNaUrl(id), `modelo novo ${id} deveria ser aceito`).toBe(true);
    }
    expect(aceitaNaUrl('modelo-inexistente')).toBe(false);
    expect(aceitaNaUrl(null)).toBe(false);
    expect(aceitaNaUrl('')).toBe(false);
  });

  it('aceita cada modelo registrado nos schemas de site gerado', () => {
    for (const tpl of TEMPLATES_LISTA) {
      expect(SiteGeradoInputSchema.shape.template_id.safeParse(tpl.id).success).toBe(true);
      expect(SiteGeradoArmazenadoSchema.shape.template_id.safeParse(tpl.id).success).toBe(true);
    }
  });
});
