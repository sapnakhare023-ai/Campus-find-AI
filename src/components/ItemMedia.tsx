import { useState } from 'react';
import {
  Backpack,
  BookOpen,
  Droplets,
  KeyRound,
  Laptop,
  Watch,
} from 'lucide-react';
import type { ItemCategory } from '../../shared/types';

interface ItemMediaProps {
  imageUrl: string | null;
  name: string;
  category: ItemCategory;
  className?: string;
}

function getCategoryIcon(category: ItemCategory) {
  switch (category) {
    case 'Electronics':
      return Laptop;
    case 'Keys & IDs':
      return KeyRound;
    case 'Bags & Cases':
      return Backpack;
    case 'Books & Notes':
      return BookOpen;
    case 'Personal Gear':
      return Droplets;
    case 'Accessories':
    default:
      return Watch;
  }
}

export function ItemMedia({
  imageUrl,
  name,
  category,
  className = 'aspect-[4/3] w-full',
}: ItemMediaProps) {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  if (imageUrl && !failed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-blue-50 via-slate-50 to-blue-100/70 px-4 text-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200/80 bg-white text-blue-700">
        <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <span className="mt-2.5 text-xs font-medium text-slate-600">
        {category}
      </span>
    </div>
  );
}
