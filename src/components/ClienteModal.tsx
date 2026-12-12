import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  UFS_BRASIL,
  buscarMunicipioLocal,
  listarMunicipiosPorUf,
  normalizarUf,
  validarUf,
} from '../data/municipiosBr';
import {
  MAX_CIDADE_LEN,
  MAX_ENDERECO_LEN,
  MAX_NOME_LEN,
  MAX_SITE_LEN,
  MAX_VALOR_MENSAL,
  aplicarMascaraMoedaInput,
  aplicarMascaraWhatsApp,
  formatarValorParaInput,
  normalizarSiteUrl,
  parseMoedaInput,
  validarSiteUrl,
  validarValorMensal,
  validarWhatsApp,
} from '../lib/metricas';
import type { Cliente, ClienteInput, ClienteStatus } from '../types/cliente';

interface ClienteModalProps {
  open: boolean;
  initialData?: Cliente | null;
  onClose: () => void;
  onSubmit: (data: ClienteInput) => Promise<void>;
}

export function ClienteModal({
  open,
  initialData,
  onClose,
  onSubmit,
}: ClienteModalProps) {
  const [nome, setNome] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [endereco, setEndereco] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [valorInput, setValorInput] = useState('');
  const [status, setStatus] = useState<ClienteStatus>('ativo');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const municipiosSugestoes = useMemo(() => listarMunicipiosPorUf(uf), [uf]);

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      setNome(initialData.nome);
      setSiteUrl(initialData.site_url);
      setWhatsapp(aplicarMascaraWhatsApp(initialData.whatsapp));
      setEndereco(initialData.endereco ?? '');
      setCidade(initialData.cidade ?? '');
      setUf(normalizarUf(initialData.uf));
      setLatitude(initialData.latitude ?? null);
      setLongitude(initialData.longitude ?? null);
      setValorInput(formatarValorParaInput(initialData.valor_mensal));
      setStatus(initialData.status);
    } else {
      setNome('');
      setSiteUrl('');
      setWhatsapp('');
      setEndereco('');
      setCidade('');
      setUf('');
      setLatitude(null);
      setLongitude(null);
      setValorInput('');
      setStatus('ativo');
    }
    setError(null);
  }, [initialData, open]);

  if (!open) return null;

  const handleSiteBlur = () => {
    if (siteUrl.trim()) {
      setSiteUrl(normalizarSiteUrl(siteUrl));
    }
  };

  const handleValorBlur = () => {
    const parsed = parseMoedaInput(valorInput);
    if (parsed > 0) {
      setValorInput(parsed.toFixed(2).replace('.', ','));
    }
  };

  const handleUfChange = (novaUf: string) => {
    setUf(novaUf);
    setCidade('');
    setLatitude(null);
    setLongitude(null);
  };

  const handleCidadeChange = (valor: string) => {
    setCidade(valor);
    if (!valor.trim()) {
      setLatitude(null);
      setLongitude(null);
      return;
    }
    const match = buscarMunicipioLocal(valor, uf);
    if (match) {
      setUf(match.uf);
      setLatitude(match.lat);
      setLongitude(match.lon);
    } else {
      setLatitude(null);
      setLongitude(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nomeTrim = nome.trim();
    if (!nomeTrim || nomeTrim.length > MAX_NOME_LEN) {
      setError(`Informe o nome do cliente (1 a ${MAX_NOME_LEN} caracteres).`);
      return;
    }

    if (!validarSiteUrl(siteUrl)) {
      setError('Informe um site HTTP/HTTPS válido (ex: barbeariacastro.com.br).');
      return;
    }

    if (!validarWhatsApp(whatsapp)) {
      setError('Informe um WhatsApp válido com DDD (10 ou 11 dígitos).');
      return;
    }

    const enderecoTrim = endereco.trim();
    if (enderecoTrim.length > MAX_ENDERECO_LEN) {
      setError(`O endereço deve ter no máximo ${MAX_ENDERECO_LEN} caracteres.`);
      return;
    }

    const cidadeTrim = cidade.trim();
    if (cidadeTrim.length > MAX_CIDADE_LEN) {
      setError(`A cidade deve ter no máximo ${MAX_CIDADE_LEN} caracteres.`);
      return;
    }

    const ufLimpa = normalizarUf(uf);
    if (!validarUf(uf)) {
      setError('Selecione uma UF válida.');
      return;
    }

    const valorMensal = parseMoedaInput(valorInput);
    if (!validarValorMensal(valorMensal) || valorMensal <= 0 || valorMensal > MAX_VALOR_MENSAL) {
      setError('Informe um valor mensal entre R$ 0,01 e R$ 1.000.000,00 (máximo 2 casas).');
      return;
    }

    const matchFinal = cidadeTrim ? buscarMunicipioLocal(cidadeTrim, ufLimpa) : null;
    const latFinal = latitude ?? matchFinal?.lat ?? null;
    const lonFinal = longitude ?? matchFinal?.lon ?? null;

    setSaving(true);
    try {
      await onSubmit({
        nome: nomeTrim,
        site_url: normalizarSiteUrl(siteUrl),
        whatsapp: whatsapp.trim(),
        endereco: enderecoTrim,
        cidade: cidadeTrim || null,
        uf: ufLimpa || null,
        latitude: latFinal,
        longitude: lonFinal,
        valor_mensal: valorMensal,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="vw-glass-card max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              {initialData ? 'Editar cliente' : 'Adicionar cliente'}
            </h2>
            <p className="text-xs text-slate-400">
              Preencha os dados do site e o valor da mensalidade.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nome do cliente *
            </label>
            <input
              type="text"
              maxLength={MAX_NOME_LEN}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Barbearia Castro"
              className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Site do cliente *
            </label>
            <input
              type="text"
              maxLength={MAX_SITE_LEN}
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              onBlur={handleSiteBlur}
              placeholder="exemplo.com.br"
              className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Somente HTTP/HTTPS — completamos https:// e normalizamos automaticamente.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                WhatsApp *
              </label>
              <input
                type="tel"
                maxLength={15}
                inputMode="numeric"
                value={whatsapp}
                onChange={(e) => setWhatsapp(aplicarMascaraWhatsApp(e.target.value))}
                placeholder="(00) 00000-0000"
                className="font-mono-tabular w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Valor mensal (R$) *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  R$
                </span>
                <input
                  type="text"
                  maxLength={12}
                  inputMode="decimal"
                  value={valorInput}
                  onChange={(e) => setValorInput(aplicarMascaraMoedaInput(e.target.value))}
                  onBlur={handleValorBlur}
                  placeholder="0,00"
                  className="font-mono-tabular w-full rounded-xl border border-sky-400/20 bg-slate-950/70 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Estado (UF)
              </label>
              <select
                value={uf}
                onChange={(e) => handleUfChange(e.target.value)}
                aria-label="Estado do cliente"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {UFS_BRASIL.map((item) => (
                  <option key={item.uf} value={item.uf}>
                    {item.uf} — {item.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Cidade
              </label>
              <select
                value={cidade}
                onChange={(e) => handleCidadeChange(e.target.value)}
                aria-label="Cidade do cliente"
                className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="">
                  {uf ? 'Selecione a cidade...' : 'Selecione o estado ou escolha a cidade...'}
                </option>
                {cidade &&
                  !municipiosSugestoes.some(
                    (m) => m.cidade.toLowerCase() === cidade.toLowerCase(),
                  ) && <option value={cidade}>{cidade}</option>}
                {municipiosSugestoes.map((m) => (
                  <option key={`${m.cidade}-${m.uf}`} value={m.cidade}>
                    {m.cidade} ({m.uf})
                  </option>
                ))}
              </select>
              {latitude !== null && longitude !== null && (
                <p className="font-mono-tabular mt-1 text-[11px] text-sky-300/80">
                  Coordenadas da cidade: {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Endereço (opcional)
            </label>
            <input
              type="text"
              maxLength={MAX_ENDERECO_LEN}
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, número, bairro"
              className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Status do site
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClienteStatus)}
              className="w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="ativo">Ativo</option>
              <option value="suspenso">Suspenso</option>
            </select>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="vw-btn-primary min-h-[40px] rounded-xl px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Salvando...' : initialData ? 'Salvar alterações' : 'Salvar cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
