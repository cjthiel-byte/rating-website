import React, { useEffect } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';

interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
  duration?: number;
}

export default function Toast({ message, type, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  return (
    <div className="fixed top-6 right-6 z-[100] animate-slideIn">
      <div className={`
                flex items-center space-x-3 px-6 py-4 rounded-xl shadow-2xl backdrop-blur-lg border
        ${type === 'success'
          ? 'bg-green-500/20 border-green-500/50 text-green-200'
          : 'bg-red-500/20 border-red-500/50 text-red-200'
        }
        min-w-[300px] max-w-md
      `}>
        {type === 'success' ? (
          <CheckCircle className="w-6 h-6 flex-shrink-0" />
        ) : (
          <XCircle className="w-6 h-6 flex-shrink-0" />
        )}
        <p className="flex-1 font-medium">{message}</p>
        <button
          onClick={onClose}
          className="text-white/60 hover:text-white transition flex-shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}