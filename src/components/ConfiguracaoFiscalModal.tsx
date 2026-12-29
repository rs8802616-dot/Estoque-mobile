import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ConfigFiscalLoja, Supermercado } from '../types';
import { testarConexaoFocusNfe, validarProntidaoFiscal } from '../lib/focusNfeService';
import { mascaraCep } from '../lib/mascaras';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';

interface ConfiguracaoFiscalModalProps {
  visivel: boolean;
  onFechar: () => void;
  loja: Supermercado | null;
  onSalvarConfigFiscal: (config: ConfigFiscalLoja, cnpjAtualizado?: string) => Promise<void> | void;
}

const UFS_BR = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
  'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
  'SP', 'SE', 'TO',
];

const CONFIG_INICIAL: ConfigFiscalLoja = {
  habilitado: false,
  provedorFiscal: 'focus_nfe',
  ambiente: 'homologacao',
  tokenFocusNfe: '',
  nuvemFiscalClientId: '',
  nuvemFiscalClientSecret: '',
  fiscalContoraToken: '',
  fiscalContoraEmpresaId: '',
  fiscalContoraBaseUrl: '',
  razaoSocial: '',
  nomeFantasia: '',
  inscricaoEstadual: '',
  regimeTributario: '1',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  municipio: '',
  codigoMunicipioIbge: '',
  uf: 'SP',
  serieNfce: 1,
  proximoNumeroNfce: 1,
  idCsc: '000001',
  codigoCsc: '',
  emitirAutomaticoNoPdv: false,
  ncmPadrao: '22021000',
  cfopPadrao: '5405',
  csosnPadrao: '500',
  unidadePadrao: 'UN',
  certificadoA1ConfiguradoNaFocus: false,
};

export const ConfiguracaoFiscalModal: React.FC<ConfiguracaoFiscalModalProps> = ({
  visivel,
  onFechar,
  loja,
  onSalvarConfigFiscal,
}) => {
  const [form, setForm] = useState<ConfigFiscalLoja>(CONFIG_INICIAL);
  const [cnpjEditavel, setCnpjEditavel] = useState<string>('');
  const [mostrarToken, setMostrarToken] = useState<boolean>(false);
  const [ajudaAberta, setAjudaAberta] = useState<boolean>(false);
  const [salvando, setSalvando] = useState<boolean>(false);
  const [testandoConexao, setTestandoConexao] = useState<boolean>(false);
  const [resultadoTeste, setResultadoTeste] = useState<{ tipo: 'ok' | 'aviso' | 'erro'; texto: string } | null>(null);

  useEffect(() => {
    if (visivel && loja) {
      const cfg = loja.configFiscal;
      setForm({
        ...CONFIG_INICIAL,
        ...cfg,
        razaoSocial: cfg?.razaoSocial || loja.nome || '',
        nomeFantasia: cfg?.nomeFantasia || loja.nome || '',
        logradouro: cfg?.logradouro || loja.endereco || '',
        municipio: cfg?.municipio || loja.cidade || '',
      });
      setCnpjEditavel(loja.cnpj || '');
      setResultadoTeste(null);
    }
  }, [visivel, loja]);

  const prontidao = useMemo(() => {
    if (!loja) return { pronto: false, habilitado: false, pendencias: [] as string[] };
    return validarProntidaoFiscal({
      ...loja,
      cnpj: cnpjEditavel,
      configFiscal: form,
    });
  }, [loja, cnpjEditavel, form]);

  useVoltarHierarquico(visivel && Boolean(loja), onFechar);

  if (!visivel || !loja) return null;

  const atualizarCampo = <K extends keyof ConfigFiscalLoja>(campo: K, valor: ConfigFiscalLoja[K]) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const nomeProvedorAtual =
    form.provedorFiscal === 'nuvem_fiscal'
      ? 'Nuvem Fiscal'
      : form.provedorFiscal === 'fiscal_contora'
        ? 'Fiscal Contora'
        : 'Focus NFe';

  const handleTestarConexao = async () => {
    setTestandoConexao(true);
    setResultadoTeste(null);
    try {
      const res = await testarConexaoFocusNfe(cnpjEditavel, form, loja.id);
      if (res.sucesso && res.aviso) {
        setResultadoTeste({ tipo: 'aviso', texto: res.aviso });
      } else if (res.sucesso) {
        setResultadoTeste({
          tipo: 'ok',
          texto: res.mensagem || `Conexão validada com sucesso na ${nomeProvedorAtual}!`,
        });
      } else {
        setResultadoTeste({
          tipo: 'erro',
          texto: res.erro || `Não foi possível validar as credenciais na ${nomeProvedorAtual}.`,
        });
      }
    } catch (err: any) {
      setResultadoTeste({
        tipo: 'erro',
        texto: err?.message || 'Erro de comunicação com a rota /api/nfce.',
      });
    } finally {
      setTestandoConexao(false);
    }
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      await onSalvarConfigFiscal(form, cnpjEditavel);
      onFechar();
    } finally {
      setSalvando(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 11px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '0.86rem',
    fontWeight: 500,
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#334155',
    marginBottom: '4px',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        zIndex: 100100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '10px 10px 44px 10px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1080px',
          maxHeight: '92dvh',
          backgroundColor: '#e6ecf4',
          borderRadius: '20px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
            color: '#ffffff',
            padding: '16px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🧾</span>
              <span>Configuração Fiscal (NFC-e • Focus NFe / Nuvem Fiscal)</span>
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.76rem', color: '#cbd5e1' }}>
              Loja ativa: <b style={{ color: '#ffffff' }}>{loja.nome}</b> • Emissão direta no ato da venda
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setAjudaAberta((v) => !v)}
              style={{
                height: '34px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: ajudaAberta ? '#ffffff' : 'rgba(255,255,255,0.14)',
                color: ajudaAberta ? '#0f172a' : '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>❓</span>
              <span>{ajudaAberta ? 'Fechar Ajuda' : 'Ajuda / Passo a Passo'}</span>
            </button>
            <button
              type="button"
              onClick={onFechar}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.25)',
                background: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* FORMULÁRIO COM SCROLL */}
        <form onSubmit={handleSalvar} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {ajudaAberta && (
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '2px solid #0284c7',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: '0 8px 24px rgba(2, 132, 199, 0.12)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
                    📘 Guia Completo: Como Cadastrar e Emitir NFC-e
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAjudaAberta(false)}
                    style={{
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      color: '#334155',
                    }}
                  >
                    Fechar Guia
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px', fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontWeight: 800, color: '#0369a1', marginBottom: '4px' }}>1️⃣ O que você precisa antes</div>
                    <div>• <b>CNPJ</b> com <b>Inscrição Estadual (IE)</b> ativa no seu estado.</div>
                    <div>• <b>Certificado Digital A1</b> (arquivo <code>.pfx</code> + senha).</div>
                    <div>• <b>ID do CSC e Código CSC</b> (gerados no site da SEFAZ do seu estado).</div>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontWeight: 800, color: '#15803d', marginBottom: '4px' }}>2️⃣ Se usar Focus NFe</div>
                    <div>• Entre no painel da <b>Focus NFe</b>, cadastre o CNPJ da loja e envie o <b>Certificado A1</b>.</div>
                    <div>• Ative a <b>NFC-e</b> e informe o <b>ID + Token CSC</b> lá no painel deles.</div>
                    <div>• Copie o <b>Token da API</b> (Homologação ou Produção), cole aqui e clique em <b>Testar Conexão</b>.</div>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontWeight: 800, color: '#0284c7', marginBottom: '4px' }}>3️⃣ Se usar Nuvem Fiscal</div>
                    <div>• Entre no painel da <b>Nuvem Fiscal</b>, cadastre a empresa, suba o <b>Certificado A1</b> e configure a NFC-e + CSC.</div>
                    <div>• Em <b>Credenciais / API</b>, crie um app e copie o <b>Client ID</b> e o <b>Client Secret</b>.</div>
                    <div>• Selecione <b>Nuvem Fiscal</b> aqui, cole as duas chaves e clique em <b>Testar Conexão</b>.</div>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontWeight: 800, color: '#7c3aed', marginBottom: '4px' }}>4️⃣ Como funciona na venda (Balcão e Delivery)</div>
                    <div>• <b>Homologação:</b> faça testes à vontade sem validade fiscal. Quando estiver tudo certo, mude para <b>Produção</b>.</div>
                    <div>• <b>Balcão (PDV):</b> emite automaticamente como venda presencial.</div>
                    <div>• <b>Delivery:</b> emite automaticamente como entrega em domicílio e inclui a taxa de entrega na nota.</div>
                    <div>• <b>Impostos padrão:</b> <code>CFOP 5405 / CSOSN 500</code> para bebidas com ST (ou <code>5102 / 102</code> sem ST).</div>
                  </div>
                </div>
              </div>
            )}

            {/* STATUS DE PRONTIDÃO FISCAL */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: prontidao.pronto ? '#ecfdf5' : '#fffbeb',
                border: `1px solid ${prontidao.pronto ? '#6ee7b7' : '#fcd34d'}`,
                color: prontidao.pronto ? '#065f46' : '#92400e',
                fontSize: '0.82rem',
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: '4px' }}>
                {prontidao.pronto
                  ? `✅ Tudo pronto para emitir NFC-e (${form.ambiente === 'producao' ? 'PRODUÇÃO' : 'HOMOLOGAÇÃO / TESTES'})!`
                  : form.habilitado
                    ? '⚠️ Faltam alguns dados para concluir a habilitação fiscal:'
                    : 'ℹ️ Emissão Fiscal (NFC-e) ainda está desativada para esta loja.'}
              </div>
              {prontidao.pendencias.length > 0 && (
                <div style={{ fontSize: '0.77rem', lineHeight: 1.45 }}>
                  Pendências: <b>{prontidao.pendencias.join(' • ')}</b>
                </div>
              )}
              <div style={{ marginTop: '6px', fontSize: '0.74rem', opacity: 0.9 }}>
                💡 No painel da <b>{nomeProvedorAtual}</b>, lembre-se de subir o <b>Certificado Digital A1</b> da loja e ativar a emissão de <b>NFC-e</b>.
              </div>
            </div>

            {/* PROVEDOR FISCAL (FOCUS NFE, NUVEM FISCAL OU FISCAL CONTORA) + ATIVAÇÃO */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '14px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => atualizarCampo('provedorFiscal', 'focus_nfe')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: (form.provedorFiscal || 'focus_nfe') === 'focus_nfe' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    backgroundColor: (form.provedorFiscal || 'focus_nfe') === 'focus_nfe' ? '#eff6ff' : '#f8fafc',
                    color: '#0f172a',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>🟢 Focus NFe (API v2)</div>
                  <div style={{ fontSize: '0.74rem', color: '#475569' }}>Autenticação via Token da Loja/Revenda</div>
                </button>
                <button
                  type="button"
                  onClick={() => atualizarCampo('provedorFiscal', 'nuvem_fiscal')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: form.provedorFiscal === 'nuvem_fiscal' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    backgroundColor: form.provedorFiscal === 'nuvem_fiscal' ? '#f0f9ff' : '#f8fafc',
                    color: '#0f172a',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>☁️ Nuvem Fiscal (OAuth2)</div>
                  <div style={{ fontSize: '0.74rem', color: '#475569' }}>Autenticação via Client ID + Client Secret</div>
                </button>
                <button
                  type="button"
                  onClick={() => atualizarCampo('provedorFiscal', 'fiscal_contora')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: form.provedorFiscal === 'fiscal_contora' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                    backgroundColor: form.provedorFiscal === 'fiscal_contora' ? '#f5f3ff' : '#f8fafc',
                    color: '#0f172a',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>🧾 Fiscal Contora</div>
                  <div style={{ fontSize: '0.74rem', color: '#475569' }}>API Key / Token (fiscal.contora.com.br)</div>
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  <input
                    type="checkbox"
                    checked={form.habilitado}
                    onChange={(e) => atualizarCampo('habilitado', e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: '#2563eb' }}
                  />
                  <span>Habilitar emissão de Cupom Fiscal (NFC-e) no PDV</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', color: '#334155' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.emitirAutomaticoNoPdv)}
                    onChange={(e) => atualizarCampo('emitirAutomaticoNoPdv', e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#059669' }}
                  />
                  <span>Marcar "Emitir NFC-e" automaticamente no caixa</span>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>
                    Ambiente ({nomeProvedorAtual}):
                  </label>
                  <select
                    value={form.ambiente}
                    onChange={(e) => atualizarCampo('ambiente', e.target.value as 'homologacao' | 'producao')}
                    style={{
                      ...inputStyle,
                      fontWeight: 700,
                      backgroundColor: form.ambiente === 'producao' ? '#ecfdf5' : '#fffbeb',
                      color: form.ambiente === 'producao' ? '#065f46' : '#92400e',
                    }}
                  >
                    <option value="homologacao">🟡 Homologação (Testes sem validade fiscal)</option>
                    <option value="producao">🟢 Produção (Validade fiscal real na SEFAZ)</option>
                  </select>
                </div>

                {form.provedorFiscal === 'nuvem_fiscal' ? (
                  <>
                    <div>
                      <label style={labelStyle}>Client ID (Nuvem Fiscal):</label>
                      <input
                        type="text"
                        value={form.nuvemFiscalClientId || ''}
                        onChange={(e) => atualizarCampo('nuvemFiscalClientId', e.target.value)}
                        placeholder="Cole o Client ID da Nuvem Fiscal..."
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Client Secret (Nuvem Fiscal):</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type={mostrarToken ? 'text' : 'password'}
                          value={form.nuvemFiscalClientSecret || ''}
                          onChange={(e) => atualizarCampo('nuvemFiscalClientSecret', e.target.value)}
                          placeholder="Cole o Client Secret da Nuvem Fiscal..."
                          style={{ ...inputStyle, flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarToken((v) => !v)}
                          style={{
                            padding: '0 10px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#f1f5f9',
                            cursor: 'pointer',
                          }}
                          title={mostrarToken ? 'Ocultar segredo' : 'Mostrar segredo'}
                        >
                          {mostrarToken ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </>
                ) : form.provedorFiscal === 'fiscal_contora' ? (
                  <>
                    <div>
                      <label style={labelStyle}>Token / API Key (Fiscal Contora):</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type={mostrarToken ? 'text' : 'password'}
                          value={form.fiscalContoraToken || ''}
                          onChange={(e) => atualizarCampo('fiscalContoraToken', e.target.value)}
                          placeholder="Cole o Token / API Key da Fiscal Contora..."
                          style={{ ...inputStyle, flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarToken((v) => !v)}
                          style={{
                            padding: '0 10px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#f1f5f9',
                            cursor: 'pointer',
                          }}
                          title={mostrarToken ? 'Ocultar token' : 'Mostrar token'}
                        >
                          {mostrarToken ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>ID da Empresa na Fiscal Contora (opcional):</label>
                      <input
                        type="text"
                        value={form.fiscalContoraEmpresaId || ''}
                        onChange={(e) => atualizarCampo('fiscalContoraEmpresaId', e.target.value)}
                        placeholder="Ex: uuid ou id da empresa no painel Contora"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>URL Base da API Contora (opcional):</label>
                      <input
                        type="url"
                        value={form.fiscalContoraBaseUrl || ''}
                        onChange={(e) => atualizarCampo('fiscalContoraBaseUrl', e.target.value)}
                        placeholder="https://fiscal.contora.com.br"
                        style={inputStyle}
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label style={labelStyle}>Token da API Focus NFe (da Loja ou Revenda):</label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type={mostrarToken ? 'text' : 'password'}
                        value={form.tokenFocusNfe || ''}
                        onChange={(e) => atualizarCampo('tokenFocusNfe', e.target.value)}
                        placeholder="Cole o token da Focus NFe..."
                        style={{ ...inputStyle, flex: 1 }}
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarToken((v) => !v)}
                        style={{
                          padding: '0 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#f1f5f9',
                          cursor: 'pointer',
                        }}
                        title={mostrarToken ? 'Ocultar token' : 'Mostrar token'}
                      >
                        {mostrarToken ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleTestarConexao}
                  disabled={testandoConexao}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid #0284c7',
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: testandoConexao ? 'wait' : 'pointer',
                  }}
                >
                  {testandoConexao
                    ? `⏳ Testando na ${nomeProvedorAtual}...`
                    : `🔌 Testar Conexão ${nomeProvedorAtual}`}
                </button>
                {resultadoTeste && (
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color:
                        resultadoTeste.tipo === 'ok'
                          ? '#047857'
                          : resultadoTeste.tipo === 'aviso'
                            ? '#b45309'
                            : '#dc2626',
                    }}
                  >
                    {resultadoTeste.texto}
                  </span>
                )}
              </div>
            </div>

            {/* DADOS DO EMITENTE */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px',
              }}
            >
              <h3 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>
                🏢 Dados Fiscais da Loja / Adega (Emitente)
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>CNPJ:</label>
                  <input
                    type="text"
                    value={cnpjEditavel}
                    onChange={(e) => setCnpjEditavel(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Inscrição Estadual (IE):</label>
                  <input
                    type="text"
                    value={form.inscricaoEstadual || ''}
                    onChange={(e) => atualizarCampo('inscricaoEstadual', e.target.value)}
                    placeholder="Ex: 123456789"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Regime Tributário (CRT):</label>
                  <select
                    value={form.regimeTributario || '1'}
                    onChange={(e) => {
                      const novoRegime = e.target.value as ConfigFiscalLoja['regimeTributario'];
                      const csosnAtual = String(form.csosnPadrao || '').trim();
                      const cstValidos = ['00', '20', '40', '41', '60', '90'];
                      const csosnValidos = ['102', '103', '300', '400', '500', '900'];
                      let novoCsosn = csosnAtual;
                      if (novoRegime === '3' && !cstValidos.includes(csosnAtual)) {
                        novoCsosn = '00';
                      } else if (novoRegime !== '3' && !csosnValidos.includes(csosnAtual)) {
                        novoCsosn = '500';
                      }
                      setForm((prev) => ({
                        ...prev,
                        regimeTributario: novoRegime,
                        csosnPadrao: novoCsosn,
                      }));
                    }}
                    style={inputStyle}
                  >
                    <option value="1">1 - Simples Nacional</option>
                    <option value="4">4 - MEI (Microempreendedor)</option>
                    <option value="2">2 - Simples Nacional (Excesso)</option>
                    <option value="3">3 - Regime Normal (Lucro Pres./Real)</option>
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Razão Social:</label>
                    <input
                      type="text"
                      value={form.razaoSocial || ''}
                      onChange={(e) => atualizarCampo('razaoSocial', e.target.value)}
                      placeholder="Nome empresarial oficial"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Nome Fantasia:</label>
                    <input
                      type="text"
                      value={form.nomeFantasia || ''}
                      onChange={(e) => atualizarCampo('nomeFantasia', e.target.value)}
                      placeholder="Nome da adega ou loja"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              {/* ENDEREÇO FISCAL */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginTop: '10px' }}>
                <div>
                  <label style={labelStyle}>CEP:</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    value={form.cep || ''}
                    onChange={(e) => atualizarCampo('cep', mascaraCep(e.target.value))}
                    placeholder="00000-000"
                    style={inputStyle}
                  />
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={labelStyle}>Logradouro (Rua / Av.):</label>
                  <input
                    type="text"
                    value={form.logradouro || ''}
                    onChange={(e) => atualizarCampo('logradouro', e.target.value)}
                    placeholder="Av. Brasil"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Número:</label>
                  <input
                    type="text"
                    value={form.numero || ''}
                    onChange={(e) => atualizarCampo('numero', e.target.value)}
                    placeholder="100 ou S/N"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Bairro:</label>
                  <input
                    type="text"
                    value={form.bairro || ''}
                    onChange={(e) => atualizarCampo('bairro', e.target.value)}
                    placeholder="Centro"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Município:</label>
                  <input
                    type="text"
                    value={form.municipio || ''}
                    onChange={(e) => atualizarCampo('municipio', e.target.value)}
                    placeholder="São Paulo"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>UF:</label>
                  <select
                    value={form.uf || 'SP'}
                    onChange={(e) => atualizarCampo('uf', e.target.value)}
                    style={inputStyle}
                  >
                    {UFS_BR.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
                {form.provedorFiscal === 'nuvem_fiscal' && (
                  <div>
                    <label style={labelStyle}>Código IBGE Município (7 dígitos):</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={7}
                      value={(form as any).codigoMunicipioIbge || ''}
                      onChange={(e) =>
                        atualizarCampo(
                          'codigoMunicipioIbge' as keyof ConfigFiscalLoja,
                          e.target.value.replace(/\D/g, '').slice(0, 7)
                        )
                      }
                      placeholder="Ex: 3550308"
                      style={inputStyle}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* PARÂMETROS NFC-E (CSC E SÉRIE) & PADRÕES TRIBUTÁRIOS */}
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '14px',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 10px 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                  🔐 Parâmetros NFC-e (SEFAZ)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={labelStyle}>Série NFC-e:</label>
                    <input
                      type="number"
                      min={1}
                      value={form.serieNfce ?? 1}
                      onChange={(e) => atualizarCampo('serieNfce', Number(e.target.value) || 1)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Próximo Nº:</label>
                    <input
                      type="number"
                      min={1}
                      value={form.proximoNumeroNfce ?? 1}
                      onChange={(e) => atualizarCampo('proximoNumeroNfce', Number(e.target.value) || 1)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>ID do CSC:</label>
                    <input
                      type="text"
                      value={form.idCsc || ''}
                      onChange={(e) => atualizarCampo('idCsc', e.target.value)}
                      placeholder="Ex: 000001"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Código CSC:</label>
                    <input
                      type="text"
                      value={form.codigoCsc || ''}
                      onChange={(e) => atualizarCampo('codigoCsc', e.target.value)}
                      placeholder="Token CSC da SEFAZ"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 style={{ margin: '0 0 10px 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                  📦 Padrão Tributário de Produtos (Fallback)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={labelStyle}>NCM Padrão (8 díg.):</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={form.ncmPadrao || ''}
                      onChange={(e) => atualizarCampo('ncmPadrao', e.target.value.replace(/\D/g, ''))}
                      placeholder="22021000"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>CFOP Padrão:</label>
                    <select
                      value={form.cfopPadrao || '5405'}
                      onChange={(e) => atualizarCampo('cfopPadrao', e.target.value)}
                      style={inputStyle}
                    >
                      <option value="5102">5102 - Venda Mercadoria</option>
                      <option value="5405">5405 - Venda c/ ST (Bebidas/Adega)</option>
                      <option value="5101">5101 - Produção Própria</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>CSOSN / CST Padrão:</label>
                    <select
                      value={form.csosnPadrao || (form.regimeTributario === '3' ? '00' : '500')}
                      onChange={(e) => atualizarCampo('csosnPadrao', e.target.value)}
                      style={inputStyle}
                    >
                      {form.regimeTributario === '3' ? (
                        <>
                          <option value="00">00 - Tributada Integralmente (Regime Normal)</option>
                          <option value="40">40 - Isenta</option>
                          <option value="60">60 - ICMS Cobrado Anteriormente por ST</option>
                          <option value="90">90 - Outras</option>
                        </>
                      ) : (
                        <>
                          <option value="102">102 - Tributada Simples Nac.</option>
                          <option value="500">500 - ICMS Cobrado por ST (Adega)</option>
                          <option value="400">400 - Não Tributada</option>
                          <option value="900">900 - Outros</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Unidade Padrão:</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={form.unidadePadrao || 'UN'}
                      onChange={(e) => atualizarCampo('unidadePadrao', e.target.value.toUpperCase())}
                      placeholder="UN"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RODAPÉ FIXO */}
          <div
            style={{
              padding: '12px 16px',
              backgroundColor: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
            }}
          >
            <button
              type="button"
              onClick={onFechar}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#475569',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontWeight: 800,
                cursor: salvando ? 'wait' : 'pointer',
                boxShadow: '0 2px 8px rgba(37, 99, 235, 0.3)',
              }}
            >
              {salvando ? '⏳ Salvando...' : '💾 Salvar Configurações Fiscais'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
