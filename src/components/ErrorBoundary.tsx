import { Component, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { exportBackup } from '@/lib/backup';

interface State { error: Error | null }

/** Catches render errors in a page so one broken view never takes down the whole app or risks data. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="max-w-md mx-auto text-center py-20 animate-fade-in" role="alert">
        <div className="h-11 w-11 mx-auto rounded-[10px] border border-line bg-surface text-warn flex items-center justify-center mb-4"><AlertTriangle size={19} strokeWidth={1.6} /></div>
        <h1 className="text-[15px] font-semibold">Something went wrong on this page</h1>
        <p className="text-[13px] text-muted mt-1.5 leading-relaxed">Your data is safe — it’s stored on this device. Try reloading, or download a backup first if you’re worried.</p>
        <p className="text-2xs text-muted/80 mt-3 font-mono break-all">{this.state.error.message}</p>
        <div className="flex justify-center gap-2 mt-5">
          <button className="h-8 px-3 rounded-md border border-line bg-surface text-[13px] font-medium hover:bg-sunken" onClick={() => void exportBackup()}>Download backup</button>
          <button className="h-8 px-3 rounded-md bg-primary text-primary-fg text-[13px] font-medium hover:bg-primary-hover" onClick={() => location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}
