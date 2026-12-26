import React from 'react';

interface MapaPinVisualProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  alturaClass?: string;
  interativo?: boolean;
  onSelecionarPosicao?: (latitude: number, longitude: number) => void;
  onAlterarZoom?: (novoZoom: number) => void;
}

export const MapaPinVisual: React.FC<MapaPinVisualProps> = ({
  latitude,
  longitude,
  zoom = 16,
  alturaClass = 'h-40',
  interativo = false,
  onSelecionarPosicao,
  onAlterarZoom,
}) => {
  const n = Math.pow(2, zoom);
  const xFloat = ((longitude + 180) / 360) * n;
  const latRad = (latitude * Math.PI) / 180;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tileX = Math.floor(xFloat);
  const tileY = Math.floor(yFloat);
  const offsetX = (xFloat - tileX) * 256;
  const offsetY = (yFloat - tileY) * 256;

  // Desloca o grid 3x3 (768x768) para centralizar exatamente o ponto (lat, lng) no meio do container
  const deslocX = -(256 + offsetX);
  const deslocY = -(256 + offsetY);

  const tiles: { key: string; url: string }[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tx = (((tileX + dx) % n) + n) % n;
      const ty = Math.max(0, Math.min(n - 1, tileY + dy));
      tiles.push({
        key: `${zoom}_${tx}_${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
      });
    }
  }

  const conteudoMapa = (
    <>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: '768px',
          height: '768px',
          transform: `translate(${deslocX}px, ${deslocY}px)`,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 256px)',
          gridTemplateRows: 'repeat(3, 256px)',
          pointerEvents: 'none',
        }}
      >
        {tiles.map((t) => (
          <img
            key={t.key}
            src={t.url}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            style={{ width: '256px', height: '256px', display: 'block' }}
          />
        ))}
      </div>

      {/* Pino centralizado na coordenada exata */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -90%)',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.45))',
        }}
      >
        <div style={{ fontSize: '28px', lineHeight: 1 }}>📍</div>
      </div>
    </>
  );

  if (interativo) {
    const handleClickMapa = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!onSelecionarPosicao) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const dxPx = e.clientX - (rect.left + rect.width / 2);
      const dyPx = e.clientY - (rect.top + rect.height / 2);
      const newX = xFloat + dxPx / 256;
      const newY = Math.max(0, Math.min(n, yFloat + dyPx / 256));
      let newLng = (newX / n) * 360 - 180;
      newLng = Math.max(-180, Math.min(180, newLng));
      const newLatRaw =
        (Math.atan(Math.sinh(Math.PI * (1 - (2 * newY) / n))) * 180) / Math.PI;
      const newLat = Math.max(-85, Math.min(85, newLatRaw));
      onSelecionarPosicao(Number(newLat.toFixed(6)), Number(newLng.toFixed(6)));
    };

    return (
      <div
        onClick={handleClickMapa}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelecionarPosicao?.(Number(latitude.toFixed(6)), Number(longitude.toFixed(6)));
          }
        }}
        title="Toque no mapa para marcar a localização exata da loja"
        className={`block relative w-full ${alturaClass} overflow-hidden bg-slate-100 select-none cursor-crosshair`}
      >
        {conteudoMapa}

        {onAlterarZoom && (
          <div
            className="absolute right-2 top-2 flex flex-col gap-1 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAlterarZoom(Math.min(18, zoom + 1));
              }}
              className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white text-slate-900 border border-slate-300 shadow text-sm font-black flex items-center justify-center cursor-pointer"
              title="Aproximar zoom"
            >
              +
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAlterarZoom(Math.max(3, zoom - 1));
              }}
              className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white text-slate-900 border border-slate-300 shadow text-sm font-black flex items-center justify-center cursor-pointer"
              title="Afastar zoom"
            >
              −
            </button>
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            left: '6px',
            bottom: '6px',
            background: 'rgba(15,23,42,0.85)',
            color: '#ffffff',
            fontSize: '10px',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '6px',
            pointerEvents: 'none',
          }}
        >
          Toque no mapa para marcar o ponto exato
        </div>
      </div>
    );
  }

  return (
    <a
      href={`https://www.google.com/maps?q=${latitude},${longitude}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir localização exata no Google Maps"
      className={`block relative w-full ${alturaClass} overflow-hidden bg-slate-100 select-none`}
    >
      {conteudoMapa}

      <div
        style={{
          position: 'absolute',
          right: '6px',
          bottom: '6px',
          background: 'rgba(255,255,255,0.92)',
          color: '#0f172a',
          fontSize: '10px',
          fontWeight: 800,
          padding: '2px 7px',
          borderRadius: '6px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
        }}
      >
        Abrir no Maps ↗
      </div>
    </a>
  );
};
