import type { ReactNode } from 'react';
import { safeUrl } from '@/lib/utils';

/** Tiny, safe markdown-ish renderer (no HTML injection): headings, lists, checkboxes, bold, italic, code, links. */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0]; const k = `${key}-${i++}`;
    if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k} className="px-1 py-0.5 rounded bg-sunken text-[12px]">{t.slice(1, -1)}</code>);
    else if (t.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!; const href = safeUrl(mm[2]);
      out.push(href ? <a key={k} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{mm[1]}</a> : mm[1]);
    } else if (t.startsWith('http')) out.push(<a key={k} href={safeUrl(t)} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 break-all">{t}</a>);
    else out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function MiniMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = (k: number) => { if (list.length) { blocks.push(<ul key={`ul${k}`} className="list-disc pl-5 space-y-0.5 my-1.5">{list}</ul>); list = []; } };
  lines.forEach((ln, i) => {
    const k = String(i);
    const li = /^\s*[-*]\s+(\[( |x)\]\s+)?(.*)$/.exec(ln);
    if (li) {
      list.push(li[1]
        ? <li key={k} className="list-none -ml-5 flex gap-2"><input type="checkbox" checked={li[2] === 'x'} readOnly className="mt-1 accent-[rgb(var(--accent))]" /><span className={li[2] === 'x' ? 'line-through text-muted' : ''}>{inline(li[3], k)}</span></li>
        : <li key={k}>{inline(li[3], k)}</li>);
      return;
    }
    flush(i);
    const h = /^(#{1,3})\s+(.*)$/.exec(ln);
    if (h) {
      const cls = h[1].length === 1 ? 'text-lg font-semibold mt-3 mb-1' : h[1].length === 2 ? 'text-[15px] font-semibold mt-3 mb-1' : 'text-[14px] font-semibold mt-2';
      blocks.push(<p key={k} className={cls}>{inline(h[2], k)}</p>);
    } else if (/^\d+\.\s/.test(ln)) blocks.push(<p key={k} className="pl-1">{inline(ln, k)}</p>);
    else if (ln.trim() === '') blocks.push(<div key={k} className="h-2.5" />);
    else if (ln.startsWith('> ')) blocks.push(<blockquote key={k} className="border-l-2 border-line pl-3 text-muted">{inline(ln.slice(2), k)}</blockquote>);
    else blocks.push(<p key={k}>{inline(ln, k)}</p>);
  });
  flush(lines.length);
  return <div className="text-[14px] leading-relaxed break-words">{blocks}</div>;
}
