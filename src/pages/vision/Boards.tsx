import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, Plus } from 'lucide-react';
import { useData } from '@/store/data';
import { Button, Empty, Segmented } from '@/components/ui';
import { BoardCard } from '@/components/vision/cards';
import { BoardEditor } from '@/components/vision/BoardEditor';
import { VisionHeader } from '@/components/vision/parts';

export default function VisionBoards() {
  const boards = useData((s) => s.boards);
  const [show, setShow] = useState<'active' | 'archived'>('active');
  const [editor, setEditor] = useState(false);
  const nav = useNavigate();
  const list = boards.filter((b) => (show === 'archived' ? b.archived : !b.archived)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const archived = boards.filter((b) => b.archived).length;
  return (
    <div>
      <VisionHeader title="Vision Boards" subtitle="The big picture — images, words and the goals that make them real."
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditor(true)}>New board</Button>} />
      {boards.length === 0 ? (
        <div className="card"><Empty icon={LayoutGrid} title="Create your first vision board" body="Collect images, affirmations and goals for one part of your life. No uploads needed — there’s a built-in gallery." action={<Button variant="primary" icon={Plus} onClick={() => setEditor(true)}>New board</Button>} /></div>
      ) : (
        <>
          {archived > 0 && <Segmented size="sm" className="mb-4" value={show} onChange={setShow} options={[{ value: 'active', label: 'Boards' }, { value: 'archived', label: `Archived ${archived}` }]} />}
          {list.length === 0 ? <div className="card"><Empty compact icon={LayoutGrid} title="No archived boards" /></div> : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{list.map((b) => <BoardCard key={b.id} b={b} />)}</div>
          )}
        </>
      )}
      <BoardEditor open={editor} onClose={() => setEditor(false)} onSaved={(b) => nav(`/vision/boards/${b.id}`)} />
    </div>
  );
}
