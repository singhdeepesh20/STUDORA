import { ArrowUpRight, Github, Linkedin, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Founder profile shown in the "Meet the Founder" section.
 * To change the portrait, replace `public/founder.webp` (square, ~960px) or point `portrait` at another file.
 * Set `portrait` to '' to show the initials placeholder instead.
 */
export const FOUNDER = {
  name: 'Deepesh Singh',
  role: 'Founder & Builder of STUDORA',
  background: 'Robotics and Automation Engineering student · AI engineer · Product builder',
  portrait: '/founder.webp',
  portraitAlt: 'Illustrated portrait of Deepesh Singh, founder of STUDORA',
  story: [
    'Hi, I’m Deepesh — a Robotics and Automation Engineering student, AI engineer and the founder of STUDORA.',
    'I started STUDORA with a simple belief: students shouldn’t need expensive subscriptions or a handful of disconnected apps to organize their lives. Assignments, study schedules, personal goals and everyday responsibilities pile up quickly. I wanted one calm workspace that brings them together.',
    'STUDORA is my attempt to make genuinely useful productivity tools available to every student, with no essential features behind a paywall. I’m building it around simplicity, thoughtful design and real usefulness — a product that helps you make progress, one day at a time.',
  ],
  email: ['mr.deepesh.singh00', 'gmail.com'].join('@'),
  quote: 'Great tools shouldn’t be a privilege. Every student deserves the ability to plan, focus and grow.',
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/contactdeepesh/', icon: Linkedin },
    { label: 'GitHub', href: 'https://github.com/singhdeepesh20', icon: Github },
  ],
};

/**
 * "Email" button that opens the visitor's mail app. The address is assembled only on click,
 * so it never appears on the page or in the markup (and is harder for scrapers to harvest).
 */
export function FounderEmailButton({ className, variant = 'outline' }: { className?: string; variant?: 'outline' | 'primary' }) {
  const open = () => {
    const [user, domain] = FOUNDER.email.split('@');
    window.location.href = `mailto:${user}@${domain}?subject=${encodeURIComponent('Hello from a STUDORA user')}`;
  };
  return (
    <button type="button" onClick={open} aria-label={`Email ${FOUNDER.name}`}
      className={cn('group inline-flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-md text-[13.5px] font-medium transition-colors',
        variant === 'primary' ? 'bg-primary text-primary-fg hover:bg-primary-hover' : 'border border-line bg-surface text-ink hover:border-primary/40 hover:bg-soft/50', className)}>
      <Mail size={15} strokeWidth={1.8} className={variant === 'primary' ? '' : 'text-muted group-hover:text-primary transition-colors'} />
      Email
    </button>
  );
}

function FounderPortrait() {
  const initials = FOUNDER.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
  return (
    <figure className="relative mx-auto w-full max-w-[400px] lg:max-w-none">
      {/* Soft brand backdrop, offset for depth */}
      <div aria-hidden="true" className="absolute -inset-3 sm:-inset-4 rounded-[22px] bg-soft dark:bg-soft/60 -rotate-[1.5deg]" />
      <div className="relative rounded-2xl border border-line bg-surface p-2 shadow-frame">
        {FOUNDER.portrait ? (
          <img
            src={FOUNDER.portrait} alt={FOUNDER.portraitAlt} width={960} height={960}
            loading="lazy" decoding="async"
            className="w-full aspect-square object-cover rounded-xl bg-sunken"
          />
        ) : (
          <div className="w-full aspect-square rounded-xl bg-primary flex items-center justify-center" role="img" aria-label={`${FOUNDER.name} — portrait coming soon`}>
            <span className="text-white/90 text-[64px] font-semibold tracking-[-0.04em]">{initials}</span>
          </div>
        )}
        <figcaption className="flex items-center justify-between gap-3 px-2 pt-3 pb-1">
          <span className="text-[13px] font-medium">{FOUNDER.name}</span>
          <span className="inline-flex items-center gap-1.5 text-2xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />Building STUDORA</span>
        </figcaption>
      </div>
    </figure>
  );
}

export function MeetTheFounder({ className }: { className?: string }) {
  return (
    <section id="founder" aria-labelledby="founder-heading" className={cn('scroll-mt-20', className ?? 'max-w-[1120px] mx-auto px-5 mt-28 sm:mt-36')}>
      <div className="grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-14 lg:gap-20 items-center">
        <FounderPortrait />
        <div className="min-w-0">
          <p className="eyebrow text-primary tracking-[0.16em]">The person behind STUDORA</p>
          <h2 id="founder-heading" className="mt-3 text-[32px] leading-[1.1] sm:text-[40px] font-semibold tracking-[-0.03em]">Meet the Founder.</h2>

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-[17px] font-semibold tracking-[-0.01em]">{FOUNDER.name}</p>
            <p className="text-[14px] text-primary font-medium">{FOUNDER.role}</p>
          </div>
          <p className="mt-1 text-[13px] text-muted">{FOUNDER.background}</p>

          <div className="mt-6 space-y-4 text-[15px] leading-[1.7] text-ink/80 max-w-[580px]">
            {FOUNDER.story.map((p) => <p key={p}>{p}</p>)}
          </div>

          <figure className="mt-8 max-w-[580px] border-l-2 border-accent pl-5">
            <blockquote className="text-[19px] sm:text-[21px] leading-snug font-medium tracking-[-0.015em] text-ink">
              “{FOUNDER.quote}”
            </blockquote>
            <figcaption className="mt-3 text-[13px] text-muted">— {FOUNDER.name}, Founder of STUDORA</figcaption>
          </figure>

          <p className="eyebrow mt-8 mb-3">Get in touch</p>
          <ul className="flex flex-wrap gap-2" aria-label={`Contact ${FOUNDER.name}`}>
            <li><FounderEmailButton /></li>
            {FOUNDER.links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-md border border-line bg-surface text-[13.5px] font-medium text-ink hover:border-primary/40 hover:bg-soft/50 transition-colors">
                  <l.icon size={15} strokeWidth={1.8} className="text-muted group-hover:text-primary transition-colors" />
                  {l.label}
                  <ArrowUpRight size={13} className="text-muted/70 group-hover:text-primary transition-colors" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

