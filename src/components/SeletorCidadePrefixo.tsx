import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buscarMunicipioLocal,
  buscarMunicipiosPorPrefixo,
  carregarMunicipiosBrasil,
  municipiosBrasilCarregados,
  type MunicipioBr,
} from '../data/municipiosBr';
import { MAX_CIDADE_LEN } from '../lib/metricas';

interface SeletorCidadePrefixoProps {
  value: string;
  uf?: string;
  placeholder?: string;
  ariaLabel?: string;
  onSelectMunicipio: (municipio: MunicipioBr) => void;
  onChangeTexto: (cidade: string) => void;
  className?: string;
}

export function SeletorCidadePrefixo({
  value,
  uf,
  placeholder = 'Digite as iniciais da cidade (ex: Jequeri)',
  ariaLabel = 'Cidade',
  onSelectMunicipio,
  onChangeTexto,
  className = '',
}: SeletorCidadePrefixoProps) {
  const [aberto, setAberto] = useState(false);
  const [carregado, setCarregado] = useState(() => municipiosBrasilCarregados());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (carregado) return;
    let ativo = true;
    void carregarMunicipiosBrasil().then(() => {
      if (ativo) setCarregado(true);
    });
    return () => {
      ativo = false;
    };
  }, [carregado]);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const sugestoes = useMemo(
    () => buscarMunicipiosPorPrefixo(value, uf, 30),
    [value, uf, carregado],
  );

  const handleInputChange = (texto: string) => {
    onChangeTexto(texto);
    setAberto(true);
  };

  const handleBlur = () => {
    if (!value.trim()) return;
    const exato = buscarMunicipioLocal(value, uf);
    if (exato) {
      onSelectMunicipio(exato);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        maxLength={MAX_CIDADE_LEN}
        value={value}
        onFocus={() => setAberto(true)}
        onBlur={handleBlur}
        onChange={(e) => handleInputChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setAberto(false);
          } else if (e.key === 'Enter' && aberto && sugestoes.length > 0) {
            const exato = buscarMunicipioLocal(value, uf);
            const escolhido = exato ?? sugestoes[0];
            if (escolhido) {
              e.preventDefault();
              onSelectMunicipio(escolhido);
              setAberto(false);
            }
          }
        }}
        placeholder={carregado ? placeholder : 'Carregando municípios...'}
        aria-label={ariaLabel}
        autoComplete="off"
        className={
          className ||
          'w-full rounded-xl border border-sky-400/20 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none'
        }
      />

      {aberto && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-sky-400/25 bg-[#071129]/95 p-1 shadow-2xl backdrop-blur-xl">
          {sugestoes.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">
              {carregado
                ? 'Nenhuma cidade encontrada com esse prefixo.'
                : 'Carregando base de municípios...'}
            </p>
          ) : (
            <>
              <ul role="listbox" aria-label="Sugestões de cidades">
                {sugestoes.map((m) => (
                  <li key={`${m.cidade}-${m.uf}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectMunicipio(m);
                        setAberto(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-slate-100 hover:bg-sky-500/20"
                    >
                      <span className="truncate font-medium">{m.cidade}</span>
                      <span className="font-mono-tabular ml-2 shrink-0 text-[11px] text-sky-300">
                        {m.uf}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {sugestoes.length === 30 && (
                <p className="border-t border-white/10 px-3 py-1.5 text-[10px] text-slate-400">
                  Exibindo até 30 resultados — digite mais letras para refinar.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
