import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { addMonths, format, subMonths, getDaysInMonth } from 'date-fns';
import { Wallet, Plus, ArrowDownLeft, ArrowUpRight, PiggyBank, Trash2, ChevronLeft, ChevronRight, Pencil, Search, Target } from 'lucide-react';
import type { SavingsGoal, Transaction } from '@/lib/types';
import { useData } from '@/store/data';
import { toast, confirm } from '@/store/ui';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/meta';
import { cn, fmtMoney, fromDateStr, pct, relDay, sumMoney, todayStr, toCents, uid, PALETTE, daysUntil } from '@/lib/utils';
import { Button, Card, Empty, Field, Input, Modal, PageHeader, Progress, Segmented, Select } from '@/components/ui';

const Donut = lazy(() => import('@/components/charts').then((m) => ({ default: m.Donut })));
const Bars = lazy(() => import('@/components/charts').then((m) => ({ default: m.Bars })));
// Category colours come from the active theme's chart palette.
const CAT_COLORS = [1, 2, 3, 4, 5, 6, 1, 2, 3].map((i, k) => `rgb(var(--chart-${i}) / ${k < 6 ? 1 : 0.55})`);

function parseAmount(s: string): number | null {
  const n = Number(s.replace(/,/g, '').trim());
  if (!isFinite(n) || n <= 0 || n > 1e9) return null;
  return Math.round(n * 100) / 100;
}

function TxModal({ open, onClose, tx, defaultType }: { open: boolean; onClose: () => void; tx?: Transaction; defaultType: 'income' | 'expense' }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const [d, setD] = useState({ type: defaultType, amount: '', category: EXPENSE_CATEGORIES[0], date: todayStr(), note: '' });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setD(tx ? { type: tx.type, amount: String(tx.amount), category: tx.category, date: tx.date, note: tx.note } : { type: defaultType, amount: '', category: defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0], date: todayStr(), note: '' });
    setErr('');
  }, [open, tx, defaultType]);
  const cats = d.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const save = () => {
    const amount = parseAmount(d.amount);
    if (amount === null) return setErr('Enter an amount greater than 0.');
    if (!d.date) return setErr('Pick a date.');
    const t = { type: d.type, amount, category: d.category, date: d.date, note: d.note.trim() };
    if (tx) update('transactions', tx.id, t); else add('transactions', { id: uid(), ...t });
    toast(tx ? 'Transaction updated' : d.type === 'income' ? 'Income added' : 'Expense recorded', { tone: 'success' });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={tx ? 'Edit transaction' : d.type === 'income' ? 'Add income' : 'Add expense'} size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Segmented className="w-full [&>button]:flex-1 [&>button]:justify-center" value={d.type} onChange={(type) => setD({ ...d, type, category: (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)[0] })} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
        <Field label="Amount" error={err}>{(id) => <Input id={id} data-autofocus inputMode="decimal" value={d.amount} onChange={(e) => { setD({ ...d, amount: e.target.value }); setErr(''); }} placeholder="0.00" className="text-lg h-11 num" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">{(id) => <Select id={id} value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Field label="Date">{(id) => <Input id={id} type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />}</Field>
        </div>
        <Field label="Note">{(id) => <Input id={id} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="Optional" maxLength={100} />}</Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function BudgetModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const budget = useData((s) => s.budget);
  const setBudget = useData((s) => s.setBudget);
  const [monthly, setMonthly] = useState('');
  const [cats, setCats] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setMonthly(budget.monthly ? String(budget.monthly) : '');
    setCats(Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, budget.categories[c] ? String(budget.categories[c]) : ''])));
    setErr('');
  }, [open, budget]);
  const save = () => {
    const m = monthly.trim() === '' ? 0 : parseAmount(monthly);
    if (m === null) return setErr('Monthly budget must be a positive number.');
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(cats)) {
      if (!v.trim()) continue;
      const n = parseAmount(v);
      if (n === null) return setErr(`Invalid amount for ${k}.`);
      out[k] = n;
    }
    setBudget({ monthly: m, categories: out });
    toast('Budget saved', { tone: 'success' });
    onClose();
  };
  const catSum = sumMoney(Object.values(cats).map((v) => parseAmount(v) ?? 0));
  return (
    <Modal open={open} onClose={onClose} title="Monthly budget" description="Applies to every month. Leave a category blank for no limit."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save budget</Button></>}>
      <div className="space-y-4">
        <Field label="Total monthly budget" error={err}>{(id) => <Input id={id} inputMode="decimal" value={monthly} onChange={(e) => { setMonthly(e.target.value); setErr(''); }} placeholder="e.g. 7000" className="num" />}</Field>
        <div>
          <p className="label">Category limits <span className="font-normal">(sum: <span className="num">{catSum}</span>)</span></p>
          <div className="grid grid-cols-2 gap-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <label key={c} className="flex items-center gap-2 text-[13px]">
                <span className="w-28 truncate text-muted">{c}</span>
                <input className="input h-8 num" inputMode="decimal" value={cats[c] ?? ''} onChange={(e) => setCats({ ...cats, [c]: e.target.value })} placeholder="—" aria-label={`${c} limit`} />
              </label>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function SavingsModal({ open, onClose, goal }: { open: boolean; onClose: () => void; goal?: SavingsGoal }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const [d, setD] = useState({ name: '', target: '', saved: '', deadline: '' });
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setD(goal ? { name: goal.name, target: String(goal.target), saved: String(goal.saved), deadline: goal.deadline ?? '' } : { name: '', target: '', saved: '0', deadline: '' }); setErr(''); } }, [open, goal]);
  const save = () => {
    const target = parseAmount(d.target);
    const saved = d.saved.trim() === '' || Number(d.saved) === 0 ? 0 : parseAmount(d.saved);
    if (!d.name.trim()) return setErr('Name your goal.');
    if (target === null) return setErr('Target must be greater than 0.');
    if (saved === null) return setErr('Saved amount must be 0 or more.');
    const g = { name: d.name.trim(), target, saved, deadline: d.deadline || null };
    if (goal) update('savings', goal.id, g); else add('savings', { id: uid(), ...g });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={goal ? 'Edit savings goal' : 'New savings goal'} size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Goal" error={err}>{(id) => <Input id={id} data-autofocus value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. New laptop" maxLength={60} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target">{(id) => <Input id={id} inputMode="decimal" value={d.target} onChange={(e) => setD({ ...d, target: e.target.value })} className="num" />}</Field>
          <Field label="Saved so far">{(id) => <Input id={id} inputMode="decimal" value={d.saved} onChange={(e) => setD({ ...d, saved: e.target.value })} className="num" />}</Field>
        </div>
        <Field label="Target date">{(id) => <Input id={id} type="date" value={d.deadline} onChange={(e) => setD({ ...d, deadline: e.target.value })} />}</Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function Contribute({ goal, currency }: { goal: SavingsGoal; currency: string }) {
  const update = useData((s) => s.update);
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2 mt-3" onSubmit={(e) => {
      e.preventDefault();
      const n = parseAmount(v.replace('-', ''));
      if (n === null) return;
      const sign = v.trim().startsWith('-') ? -1 : 1;
      const saved = Math.max(0, (toCents(goal.saved) + sign * toCents(n)) / 100);
      update('savings', goal.id, { saved });
      toast(`${sign > 0 ? 'Added' : 'Withdrew'} ${fmtMoney(n, currency)}`, { tone: 'success' });
      setV('');
    }}>
      <input className="input h-8 num" inputMode="decimal" placeholder="Add amount (use - to withdraw)" aria-label={`Contribute to ${goal.name}`} value={v} onChange={(e) => setV(e.target.value)} />
      <Button size="sm" type="submit" disabled={!v.trim()}>Update</Button>
    </form>
  );
}

export default function Finance() {
  const txs = useData((s) => s.transactions);
  const budget = useData((s) => s.budget);
  const savings = useData((s) => s.savings);
  const currency = useData((s) => s.profile.currency);
  const remove = useData((s) => s.remove);
  const restore = useData((s) => s.restore);
  const [month, setMonth] = useState(new Date());
  const [txModal, setTxModal] = useState<{ open: boolean; tx?: Transaction; type: 'income' | 'expense' }>({ open: false, type: 'expense' });
  const [budgetModal, setBudgetModal] = useState(false);
  const [savingsModal, setSavingsModal] = useState<{ open: boolean; goal?: SavingsGoal }>({ open: false });
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [q, setQ] = useState('');
  const money = (n: number) => fmtMoney(n, currency);
  const mKey = format(month, 'yyyy-MM');
  const isCurrent = mKey === format(new Date(), 'yyyy-MM');

  const monthTx = useMemo(() => txs.filter((t) => t.date.startsWith(mKey)), [txs, mKey]);
  const income = sumMoney(monthTx.filter((t) => t.type === 'income').map((t) => t.amount));
  const expense = sumMoney(monthTx.filter((t) => t.type === 'expense').map((t) => t.amount));
  const net = (toCents(income) - toCents(expense)) / 100;
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    monthTx.filter((t) => t.type === 'expense').forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + toCents(t.amount)));
    return [...m.entries()].map(([name, c]) => ({ name, value: c / 100 })).sort((a, b) => b.value - a.value)
      .map((x) => ({ ...x, color: CAT_COLORS[EXPENSE_CATEGORIES.indexOf(x.name) % CAT_COLORS.length] ?? PALETTE[0] }));
  }, [monthTx]);
  const trend = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = subMonths(month, 5 - i); const k = format(m, 'yyyy-MM');
    const mt = txs.filter((t) => t.date.startsWith(k));
    return { m: format(m, 'MMM'), income: sumMoney(mt.filter((t) => t.type === 'income').map((t) => t.amount)), expense: sumMoney(mt.filter((t) => t.type === 'expense').map((t) => t.amount)) };
  }), [txs, month]);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return monthTx.filter((t) => (filter === 'all' || t.type === filter) && (!ql || t.note.toLowerCase().includes(ql) || t.category.toLowerCase().includes(ql)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [monthTx, filter, q]);
  const left = budget.monthly ? (toCents(budget.monthly) - toCents(expense)) / 100 : null;
  const daysLeft = isCurrent ? getDaysInMonth(month) - new Date().getDate() + 1 : 0;
  const totalSaved = sumMoney(savings.map((s) => s.saved));

  return (
    <div>
      <PageHeader title="Finance" subtitle="A simple budget for student life"
        actions={<>
          <Button icon={Target} onClick={() => setBudgetModal(true)}>Budget</Button>
          <Button icon={ArrowDownLeft} onClick={() => setTxModal({ open: true, type: 'income' })}>Income</Button>
          <Button variant="primary" icon={Plus} onClick={() => setTxModal({ open: true, type: 'expense' })}>Expense</Button>
        </>} />

      <div className="flex items-center gap-2 mb-4">
        <Button size="icon-sm" icon={ChevronLeft} aria-label="Previous month" onClick={() => setMonth((m) => subMonths(m, 1))} />
        <Button size="icon-sm" icon={ChevronRight} aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))} />
        <h2 className="text-[15px] font-semibold ml-1">{format(month, 'MMMM yyyy')}</h2>
        {!isCurrent && <Button size="sm" variant="ghost" onClick={() => setMonth(new Date())}>This month</Button>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <div className="card p-4"><p className="text-xs text-muted flex items-center gap-1.5"><ArrowDownLeft size={13} className="text-accent" />Income</p><p className="text-xl font-semibold num mt-1 truncate">{money(income)}</p></div>
        <div className="card p-4"><p className="text-xs text-muted flex items-center gap-1.5"><ArrowUpRight size={13} className="text-danger" />Spent</p><p className="text-xl font-semibold num mt-1 truncate">{money(expense)}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">Net</p><p className={cn('text-xl font-semibold num mt-1 truncate', net < 0 ? 'text-danger' : 'text-primary')}>{net < 0 ? '−' : ''}{money(Math.abs(net))}</p></div>
        <div className="card p-4">
          <p className="text-xs text-muted">Budget left</p>
          {left === null ? <button className="text-[13px] text-primary font-medium mt-1.5 hover:underline" onClick={() => setBudgetModal(true)}>Set a budget</button> : (
            <>
              <p className={cn('text-xl font-semibold num mt-1 truncate', left < 0 && 'text-danger')}>{left < 0 ? '−' : ''}{money(Math.abs(left))}</p>
              <Progress value={pct(expense, budget.monthly)} size="sm" className="mt-2" color={expense > budget.monthly ? 'rgb(var(--danger))' : undefined} />
              {isCurrent && left > 0 && daysLeft > 0 && <p className="text-2xs text-muted mt-1">≈ {money(Math.floor((left / daysLeft) * 100) / 100)}/day for {daysLeft} days</p>}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Card title="Spending by category">
          {byCat.length === 0 ? <Empty compact icon={Wallet} title="No expenses this month" /> : (
            <>
              <Suspense fallback={<div className="skeleton h-[180px]" />}>
                <Donut data={byCat} height={180} fmt={money} center={<div className="text-center"><p className="text-2xs text-muted">Spent</p><p className="text-sm font-semibold num">{money(expense)}</p></div>} />
              </Suspense>
              <ul className="mt-3 space-y-2">
                {byCat.map((c) => {
                  const lim = budget.categories[c.name];
                  return (
                    <li key={c.name} className="text-[13px]">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-sm" style={{ background: c.color }} />
                        <span className="flex-1 truncate">{c.name}</span>
                        <span className="num text-muted text-xs">{pct(c.value, expense)}%</span>
                        <span className="num font-medium w-24 text-right">{money(c.value)}</span>
                      </div>
                      {lim ? <div className="flex items-center gap-2 mt-1 pl-4"><Progress size="sm" value={pct(c.value, lim)} color={c.value > lim ? 'rgb(var(--danger))' : c.color} /><span className={cn('text-2xs num whitespace-nowrap', c.value > lim ? 'text-danger' : 'text-muted')}>of {money(lim)}</span></div> : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
        <Card title="Last 6 months" className="lg:col-span-2">
          {trend.every((t) => !t.income && !t.expense) ? <Empty compact icon={Wallet} title="No history yet" /> : (
            <Suspense fallback={<div className="skeleton h-[260px]" />}>
              <Bars data={trend} x="m" height={260} yFmt={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))} series={[
                { key: 'income', label: 'Income', color: 'rgb(var(--accent))', fmt: money },
                { key: 'expense', label: 'Spent', color: 'rgb(var(--chart-6))', fmt: money },
              ]} />
            </Suspense>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Transactions" className="lg:col-span-2" bodyClass="px-0" action={
          <Segmented size="sm" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'expense', label: 'Spent' }, { value: 'income', label: 'Income' }]} />
        }>
          <div className="px-4 pb-2">
            <div className="relative max-w-xs"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input h-8 pl-8" placeholder="Search notes or categories" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search transactions" /></div>
          </div>
          {list.length === 0 ? <Empty compact icon={Wallet} title="No transactions" body="Record income and expenses to see where your money goes." /> : (
            <ul className="divide-y divide-line/70">
              {list.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 group hover:bg-sunken/40">
                  <span className={cn('h-8 w-8 rounded-md flex items-center justify-center shrink-0', t.type === 'income' ? 'bg-soft text-primary' : 'bg-sunken text-muted')}>
                    {t.type === 'income' ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium truncate">{t.note || t.category}</p>
                    <p className="text-2xs text-muted">{t.category} · {relDay(t.date)}</p>
                  </div>
                  <span className={cn('num text-[13px] font-semibold', t.type === 'income' && 'text-primary')}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</span>
                  <div className="flex sm:opacity-0 group-hover:opacity-100">
                    <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Edit" onClick={() => setTxModal({ open: true, tx: t, type: t.type })} />
                    <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete" onClick={() => {
                      const idx = useData.getState().transactions.findIndex((x) => x.id === t.id);
                      const r = remove('transactions', t.id);
                      if (r) toast('Transaction deleted', { action: { label: 'Undo', run: () => restore('transactions', r, idx) } });
                    }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Savings goals" icon={PiggyBank} action={<Button size="sm" variant="soft" icon={Plus} onClick={() => setSavingsModal({ open: true })}>Goal</Button>}>
          {savings.length === 0 ? <Empty compact icon={PiggyBank} title="No savings goals" body="Save towards a laptop, a trip or an emergency fund." /> : (
            <>
              <p className="text-xs text-muted mb-3">Total saved <b className="text-ink num">{money(totalSaved)}</b></p>
              <ul className="space-y-5">
                {savings.map((g) => {
                  const p = pct(g.saved, g.target);
                  const remaining = Math.max(0, (toCents(g.target) - toCents(g.saved)) / 100);
                  const dl = g.deadline ? daysUntil(g.deadline) : null;
                  const months = dl !== null && dl > 0 ? Math.max(1, Math.ceil(dl / 30)) : null;
                  return (
                    <li key={g.id}>
                      <div className="flex items-center gap-2">
                        <p className="text-[13.5px] font-medium flex-1 truncate">{g.name}</p>
                        <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Edit goal" onClick={() => setSavingsModal({ open: true, goal: g })} />
                        <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete goal" onClick={async () => { if (await confirm({ title: `Delete “${g.name}”?`, confirmLabel: 'Delete', danger: true })) remove('savings', g.id); }} />
                      </div>
                      <div className="flex justify-between text-xs mt-1"><span className="num">{money(g.saved)} <span className="text-muted">of {money(g.target)}</span></span><span className="num font-medium">{p}%</span></div>
                      <Progress value={p} className="mt-1.5" />
                      <p className="text-2xs text-muted mt-1">
                        {remaining === 0 ? 'Goal reached — well done' : `${money(remaining)} to go`}
                        {g.deadline && remaining > 0 && ` · by ${format(fromDateStr(g.deadline), 'd MMM yyyy')}`}
                        {months && remaining > 0 && ` · ≈ ${money(Math.ceil((remaining / months) * 100) / 100)}/month`}
                      </p>
                      <Contribute goal={g} currency={currency} />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
      </div>

      <TxModal open={txModal.open} tx={txModal.tx} defaultType={txModal.type} onClose={() => setTxModal({ open: false, type: 'expense' })} />
      <BudgetModal open={budgetModal} onClose={() => setBudgetModal(false)} />
      <SavingsModal open={savingsModal.open} goal={savingsModal.goal} onClose={() => setSavingsModal({ open: false })} />
    </div>
  );
}
