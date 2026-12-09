import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const DemoBanner: React.FC = () => {
  return (
    <div className="w-full bg-amber-500/10 border-b border-amber-500/20 px-3 sm:px-4 py-1.5 text-center text-[11px] sm:text-xs text-amber-400 font-medium flex items-center justify-center gap-2">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse text-amber-500" />
      <span>SYNTHETIC DEMO DATA — All customers, transactions, and metrics are simulated.</span>
    </div>
  );
};
