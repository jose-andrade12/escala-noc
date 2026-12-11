import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

export default function HelpTip({ title, text }) {
  const [aberto, setAberto] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);

  const atualizarPosicao = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const width = 270;
    let left = rect.left + rect.width / 2 - width / 2;
    if (left < 12) left = 12;
    if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12;
    const top = rect.bottom + 8;
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!aberto) return;
    atualizarPosicao();
    const fechar = (e) => {
      if (btnRef.current && !btnRef.current.contains(e.target)) {
        setAberto(false);
      }
    };
    window.addEventListener('scroll', atualizarPosicao, true);
    window.addEventListener('resize', atualizarPosicao);
    document.addEventListener('mousedown', fechar);
    return () => {
      window.removeEventListener('scroll', atualizarPosicao, true);
      window.removeEventListener('resize', atualizarPosicao);
      document.removeEventListener('mousedown', fechar);
    };
  }, [aberto]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={() => {
          atualizarPosicao();
          setAberto(true);
        }}
        onMouseLeave={() => setAberto(false)}
        onClick={(e) => {
          e.stopPropagation();
          atualizarPosicao();
          setAberto((v) => !v);
        }}
        aria-label={`Ajuda: ${title}`}
        className="inline-flex items-center justify-center text-blue-300/65 hover:text-cyan-300 transition p-0.5 rounded-full focus:outline-none"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {aberto &&
        createPortal(
          <div
            style={{ top: `${coords.top}px`, left: `${coords.left}px`, width: '270px' }}
            className="fixed z-[9999] bg-[#060d1f] border border-cyan-500/50 rounded-xl p-3 shadow-2xl text-left pointer-events-none"
          >
            <div className="text-[11px] font-bold text-cyan-300 mb-1">{title}</div>
            <p className="text-[11px] leading-relaxed text-blue-100/90">{text}</p>
          </div>,
          document.body
        )}
    </>
  );
}