import React from 'react';

interface MapaPinVisualProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  alturaClass?: string;
}

export const MapaPinVisual: React.FC<MapaPinVisualProps> = ({
  latitude,
  longitude,
  zoom = 16,
  alturaClass = 'h-40',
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

  return (
    <a
      href={`https://www.google.com/maps?q=${latitude},${longitude}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir localização exata no Google Maps"
      className={`block relative w-full ${alturaClass} overflow-hidden bg-slate-100 select-none`}
    >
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
