// Recuperação de senha do administrador.
//
// Regras puras (testáveis) compartilhadas pela LoginPage ("Esqueci minha
// senha") e pela página /redefinir-senha. O mínimo de 12 caracteres é a
// mesma regra do login do admin (AuthContext/LoginPage).

export const SENHA_ADMIN_MIN = 12;

/**
 * Mensagem sempre exibida ao pedir o link de recuperação, exista ou não a
 * conta — nunca revelar se um e-mail está cadastrado.
 */
export const MENSAGEM_RECUPERACAO_GENERICA =
  'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.';

/** Valida a nova senha e a confirmação. Retorna a mensagem de erro ou null. */
export function validarNovaSenha(senha: string, confirmacao: string): string | null {
  if (!senha || !confirmacao) {
    return 'Informe a nova senha e a confirmação.';
  }
  if (senha.length < SENHA_ADMIN_MIN) {
    return `A nova senha precisa ter pelo menos ${SENHA_ADMIN_MIN} caracteres.`;
  }
  if (senha !== confirmacao) {
    return 'As senhas não conferem. Digite a mesma senha nos dois campos.';
  }
  return null;
}
