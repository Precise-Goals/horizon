import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}

/** Native dialog: the browser keeps focus inside, closes on Escape and returns focus afterwards. */
export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, className }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (isOpen) ref.current?.showModal();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        'm-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#E5D7C5] bg-white p-0 text-[#1A1A1A] shadow-2xl backdrop:bg-black/50',
        className
      )}
    >
      <div className="p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#EADCC9] pb-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-lg text-[#5A4E44] hover:bg-[#F4EBE0]"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </dialog>
  );
};
