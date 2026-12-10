import React from 'react';
import { DreadmazeLogo } from '../MainMenu/DreadmazeLogo';

export const LoadingOverlay: React.FC<{ message?: string }> = ({
  message = 'Generating Procedural Palace Graph & Initializing Physics...',
}) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080809] p-6 text-center">
      <DreadmazeLogo compact />
      <div className="mt-8 w-64 h-1 rounded-full bg-[#151518] overflow-hidden border border-[#B89B65]/25">
        <div className="h-full w-1/2 bg-gradient-to-r from-[#650810] via-[#A11220] to-[#B89B65] animate-pulse" />
      </div>
      <p className="mt-3 text-xs tracking-widest uppercase text-[#77777D]">{message}</p>
    </div>
  );
};
