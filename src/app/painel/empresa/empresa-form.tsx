"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Aviso } from "@/components/ui";
import type { DadosEmpresa } from "@/lib/empresa";
import { mascararDocumento, mascararTelefone, type TipoDocumento } from "@/lib/formatos";
import { salvarDadosEmpresa, type EstadoEmpresa } from "./actions";

const estiloInput =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2";

function Campo({
  label,
  erro,
  dica,
  children,
}: {
  label: string;
  erro?: string;
  dica?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {erro ? (
        <span className="mt-1 block text-xs text-red-700">{erro}</span>
      ) : (
        dica && <span className="mt-1 block text-xs text-slate-500">{dica}</span>
      )}
    </label>
  );
}

function classeInput(erro?: string) {
  return `${estiloInput} ${
    erro
      ? "border-red-400 focus:border-red-600 focus:ring-red-600/20"
      : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
  }`;
}

export function EmpresaForm({ dados }: { dados: DadosEmpresa }) {
  const [nomeEmpresa, setNomeEmpresa] = useState(dados.nomeEmpresa);
  const [documentoTipo, setDocumentoTipo] = useState<TipoDocumento>(dados.documentoTipo);
  const [documento, setDocumento] = useState(mascararDocumento(dados.documentoTipo, dados.documento));
  const [instagram, setInstagram] = useState(dados.instagram);
  const [responsavel, setResponsavel] = useState(dados.responsavel);
  const [telefone, setTelefone] = useState(mascararTelefone(dados.telefone));
  const [emailComercial, setEmailComercial] = useState(dados.emailComercial);

  // Logo: a salva no banco, a escolhida agora (ainda não salva) e o pedido de remoção.
  const [logoSalva, setLogoSalva] = useState(dados.logoUrl);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [removerLogo, setRemoverLogo] = useState(false);
  const [erroLogo, setErroLogo] = useState<string>();
  const inputArquivo = useRef<HTMLInputElement>(null);

  const [estado, acao, salvando] = useActionState<EstadoEmpresa, FormData>(async (anterior, fd) => {
    const resultado = await salvarDadosEmpresa(anterior, fd);
    // Depois de salvar com sucesso, a logo enviada passa a ser a "salva".
    if (resultado.sucesso) {
      setLogoSalva(resultado.logoUrl ?? null);
      setArquivo(null);
      setPrevia(null);
      setRemoverLogo(false);
      if (inputArquivo.current) inputArquivo.current.value = "";
      if (resultado.instagram !== undefined) setInstagram(resultado.instagram);
    }
    return resultado;
  }, {});

  // Libera a memória da prévia quando ela muda.
  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa);
  }, [previa]);

  const logoExibida = previa ?? (removerLogo ? null : logoSalva);

  function escolherLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!["image/png", "image/jpeg"].includes(f.type)) {
      setErroLogo("Escolha uma imagem PNG, JPG ou JPEG.");
      e.target.value = "";
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      setErroLogo("A imagem pode ter no máximo 2 MB.");
      e.target.value = "";
      return;
    }
    setErroLogo(undefined);
    setArquivo(f);
    setPrevia(URL.createObjectURL(f));
    setRemoverLogo(false);
  }

  function tirarLogo() {
    setArquivo(null);
    setPrevia(null);
    setRemoverLogo(true);
    setErroLogo(undefined);
    if (inputArquivo.current) inputArquivo.current.value = "";
  }

  function trocarTipo(tipo: TipoDocumento) {
    setDocumentoTipo(tipo);
    setDocumento((atual) => mascararDocumento(tipo, atual));
  }

  // Envia sem o "reset" automático do formulário, para não perder o que foi digitado em caso de erro.
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("logo");
    if (arquivo) fd.set("logo", arquivo);
    fd.set("removerLogo", removerLogo ? "1" : "0");
    startTransition(() => acao(fd));
  }

  const erros = estado.erros ?? {};

  return (
    <form onSubmit={enviar} noValidate className="space-y-6">
      {/* Logo */}
      <div>
        <span className="mb-2 block text-sm font-medium text-slate-700">Logo da empresa</span>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
            {logoExibida ? (
              // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou imagem do Storage
              <img src={logoExibida} alt="Prévia da logo" className="h-full w-full object-contain" />
            ) : (
              <span className="px-2 text-center text-xs text-slate-400">Sem logo</span>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800">
                {logoExibida ? "Trocar logo" : "Enviar logo"}
                <input
                  ref={inputArquivo}
                  type="file"
                  name="logo"
                  accept="image/png,image/jpeg"
                  className="sr-only"
                  onChange={escolherLogo}
                />
              </label>
              {logoExibida && (
                <button
                  type="button"
                  onClick={tirarLogo}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Remover
                </button>
              )}
            </div>
            <p className={`text-xs ${erroLogo || erros.logo ? "text-red-700" : "text-slate-500"}`}>
              {erroLogo ?? erros.logo ?? "PNG, JPG ou JPEG, até 2 MB."}
            </p>
            {(arquivo || removerLogo) && (
              <p className="text-xs text-amber-700">Clique em &quot;Salvar alterações&quot; para confirmar.</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Campo label="Nome da empresa" erro={erros.nomeEmpresa}>
            <input
              name="nomeEmpresa"
              value={nomeEmpresa}
              onChange={(e) => setNomeEmpresa(e.target.value)}
              placeholder="Ex.: Castellani Serviços Elétricos"
              autoComplete="organization"
              className={classeInput(erros.nomeEmpresa)}
            />
          </Campo>
        </div>

        <div className="sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700">Documento</span>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div role="radiogroup" aria-label="Tipo de documento" className="flex shrink-0 rounded-lg bg-slate-100 p-1">
              {(["cnpj", "cpf"] as const).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  role="radio"
                  aria-checked={documentoTipo === tipo}
                  onClick={() => trocarTipo(tipo)}
                  className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${
                    documentoTipo === tipo ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tipo.toUpperCase()}
                </button>
              ))}
            </div>
            <input type="hidden" name="documentoTipo" value={documentoTipo} />
            <input
              name="documento"
              aria-label={documentoTipo.toUpperCase()}
              value={documento}
              onChange={(e) => setDocumento(mascararDocumento(documentoTipo, e.target.value))}
              placeholder={documentoTipo === "cpf" ? "000.000.000-00" : "00.000.000/0000-00"}
              inputMode={documentoTipo === "cpf" ? "numeric" : "text"}
              autoCapitalize="characters"
              className={classeInput(erros.documento)}
            />
          </div>
          {erros.documento && <span className="mt-1 block text-xs text-red-700">{erros.documento}</span>}
        </div>

        <Campo label="Seu nome" erro={erros.responsavel} dica="Responsável pelo orçamento.">
          <input
            name="responsavel"
            value={responsavel}
            onChange={(e) => setResponsavel(e.target.value)}
            autoComplete="name"
            className={classeInput(erros.responsavel)}
          />
        </Campo>

        <Campo label="Seu telefone" erro={erros.telefone} dica="Celular ou fixo, com DDD.">
          <input
            name="telefone"
            type="tel"
            value={telefone}
            onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
            placeholder="(11) 99999-8888"
            inputMode="numeric"
            autoComplete="tel"
            className={classeInput(erros.telefone)}
          />
        </Campo>

        <Campo label="E-mail comercial" erro={erros.emailComercial}>
          <input
            name="emailComercial"
            type="email"
            value={emailComercial}
            onChange={(e) => setEmailComercial(e.target.value)}
            placeholder="contato@suaempresa.com.br"
            autoComplete="email"
            className={classeInput(erros.emailComercial)}
          />
        </Campo>

        <Campo label="Instagram" erro={erros.instagram} dica="O @ do perfil ou o link.">
          <input
            name="instagram"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="@castellanieletrica"
            autoCapitalize="none"
            className={classeInput(erros.instagram)}
          />
        </Campo>
      </div>

      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado.sucesso && !salvando && <Aviso tipo="sucesso">{estado.sucesso}</Aviso>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={salvando}
          className="w-full rounded-lg bg-blue-700 px-6 py-3 text-base font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
        >
          {salvando ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}
