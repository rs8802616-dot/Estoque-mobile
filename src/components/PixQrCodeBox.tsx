import React, { useMemo, useState } from 'react';
import { gerarPayloadPix, gerarQrCodeSvgDataUrl } from '../utils/pixUtils';

interface PixQrCodeBoxProps {
  chavePix?: string;
  nomeLoja?: string;
  cidadeLoja?: string;
  valor: number;
  txid?: string;
  compacto?: boolean;
}

export const PixQrCodeBox: React.FC<PixQrCodeBoxProps> = ({
  chavePix,
  nomeLoja,
  cidadeLoja,
  valor,
  txid,
  compacto = false,
}) => {
  const [copiado, setCopiado] = useState(false);

  const payload = useMemo(() => {
    if (!chavePix || !chavePix.trim()) return '';
    return gerarPayloadPix({
      chavePix: chavePix.trim(),
      nomeRecebedor: nomeLoja || 'ESTABELECIMENTO',
      cidadeRecebedor: cidadeLoja || 'SAO PAULO',
      valor: Number(valor || 0),
      txid: txid || '***',
    });
  }, [chavePix, nomeLoja, cidadeLoja, valor, txid]);

  const qrDataUrl = useMemo(() => {
    if (!payload) return '';
    return gerarQrCodeSvgDataUrl(payload, compacto ? 132 : 164);
  }, [payload, compacto]);

  if (!chavePix || !chavePix.trim()) {
    return (
      <div
        style={{
          background: '#fffbeb',
          border: '1px solid #fcd34d',
          borderRadius: '10px',
          padding: '10px 12px',
          fontSize: '0.76rem',
          color: '#92400e',
          marginTop: '8px',
        }}
      >
        <b>ℹ️ Chave PIX não cadastrada:</b> para gerar o QR Code automático na venda, cadastre a Chave PIX em{' '}
        <b>Configurações &amp; Equipe → Chave PIX da Loja</b> (ou nas Configurações do Delivery).
      </div>
    );
  }

  const handleCopiar = () => {
    if (!payload) return;
    navigator.clipboard?.writeText(payload).catch(() => {});
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2200);
  };

  return (
    <div
      style={{
        background: '#f0fdf4',
        border: '1.5px solid #86efac',
        borderRadius: '12px',
        padding: compacto ? '10px' : '12px',
        marginTop: '8px',
        display: 'flex',
        flexDirection: compacto ? 'row' : 'column',
        alignItems: 'center',
        gap: '10px',
      }}
    >
      {qrDataUrl && (
        <img
          src={qrDataUrl}
          alt="QR Code PIX"
          style={{
            width: compacto ? '112px' : '156px',
            height: compacto ? '112px' : '156px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            padding: '4px',
            flexShrink: 0,
          }}
        />
      )}
      <div style={{ flex: 1, minWidth: 0, width: '100%', textAlign: compacto ? 'left' : 'center' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#166534' }}>
          💠 QR Code PIX • R$ {Number(valor || 0).toFixed(2).replace('.', ',')}
        </div>
        <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '2px', wordBreak: 'break-all' }}>
          Chave: <b>{chavePix}</b>
        </div>
        <button
          type="button"
          onClick={handleCopiar}
          style={{
            marginTop: '6px',
            width: compacto ? 'auto' : '100%',
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #16a34a',
            background: copiado ? '#16a34a' : '#ffffff',
            color: copiado ? '#ffffff' : '#15803d',
            fontSize: '0.74rem',
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          {copiado ? '✅ Código PIX Copiado!' : '📋 Copiar PIX Copia e Cola'}
        </button>
      </div>
    </div>
  );
};
