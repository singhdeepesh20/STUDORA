import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CheckItem } from '@/lib/types';
import { cn, uid } from '@/lib/utils';
import { Button, Checkbox } from './ui';

export function CheckList({ items, onChange, placeholder }: { items: CheckItem[]; onChange: (items: CheckItem[]) => void; placeholder: string }) {
  const [v, setV] = useState('');
  return (
    <div>
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-2.5 group py-1">
            <Checkbox size={16} checked={it.done} label={it.text} onChange={() => onChange(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))} />
            <span className={cn('flex-1 text-[13px] min-w-0 break-words', it.done && 'line-through text-muted')}>{it.text}</span>
            <Button size="icon-sm" variant="ghost" icon={X} aria-label="Remove" className="sm:opacity-0 group-hover:opacity-100" onClick={() => onChange(items.filter((x) => x.id !== it.id))} />
          </li>
        ))}
      </ul>
      <form className="flex gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onChange([...items, { id: uid(), text: v.trim(), done: false }]); setV(''); } }}>
        <input className="input h-8 flex-1" placeholder={placeholder} aria-label={placeholder} value={v} onChange={(e) => setV(e.target.value)} maxLength={200} />
        <Button size="sm" type="submit" icon={Plus}>Add</Button>
      </form>
    </div>
  );
}
