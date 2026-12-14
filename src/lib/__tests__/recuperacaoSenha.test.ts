import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_RECUPERACAO_GENERICA,
  SENHA_ADMIN_MIN,
  validarNovaSenha,
} from '../recuperacaoSenha';

describe('validarNovaSenha', () => {
  it('exige pelo menos 12 caracteres (mesma regra do admin)', () => {
    expect(SENHA_ADMIN_MIN).toBe(12);
    expect(validarNovaSenha('curta123', 'curta123')).toContain('12');
    expect(validarNovaSenha('12345678901', '12345678901')).toContain('12');
  });

  it('aceita senha com 12+ caracteres e confirmação igual', () => {
    expect(validarNovaSenha('123456789012', '123456789012')).toBeNull();
  });

  it('rejeita confirmação diferente e campos vazios', () => {
    expect(validarNovaSenha('123456789012', '123456789013')).toContain('não conferem');
    expect(validarNovaSenha('', '')).not.toBeNull();
    expect(validarNovaSenha('123456789012', '')).not.toBeNull();
  });
});

describe('MENSAGEM_RECUPERACAO_GENERICA', () => {
  it('não revela se a conta existe', () => {
    expect(MENSAGEM_RECUPERACAO_GENERICA).toContain('Se o e-mail estiver cadastrado');
  });
});
