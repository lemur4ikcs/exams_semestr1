import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  EyeIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';

export function PhysicsCardsTrainer() {
  const { physicsLearned, togglePhysicsLearned, navigateSubject } = useStudy();
  const [section, setSection] = useState<string>('all');
  const [onlyUnlearned, setOnlyUnlearned] = useState<boolean>(false);
  const [queue, setQueue] = useState<number[]>(() => PHYSICS_DATA.tickets.map((t) => t.id));
  const [revealed, setRevealed] = useState<boolean>(false);

  const filteredIds = useMemo(() => {
    return PHYSICS_DATA.tickets
      .filter((t) => (section === 'all' ? true : t.section === section))
      .filter((t) => (onlyUnlearned ? !physicsLearned[t.id] : true))
      .map((t) => t.id);
  }, [section, onlyUnlearned, physicsLearned]);

  useEffect(() => {
    setQueue(filteredIds);
    setRevealed(false);
  }, [section, onlyUnlearned]);

  // Keep queue in sync if learned filter removes items
  const activeQueue = useMemo(() => {
    const allowed = new Set(filteredIds);
    const kept = queue.filter((id) => allowed.has(id));
    if (kept.length > 0) return kept;
    return filteredIds;
  }, [queue, filteredIds]);

  const currentId = activeQueue[0];
  const ticket = PHYSICS_DATA.tickets.find((t) => t.id === currentId);

  const sectionOptions = useMemo(
    () => [
      { value: 'all', label: 'Все разделы (1–58)' },
      ...PHYSICS_DATA.sections.map((s) => ({ value: s.id, label: s.title })),
    ],
    [],
  );

  const handleShuffle = () => {
    const copy = [...activeQueue];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setQueue(copy);
    setRevealed(false);
    toast.info('Колода перемешана');
  };

  const handleKnow = () => {
    if (!ticket) return;
    togglePhysicsLearned(ticket.id, true);
    setQueue((prev) => {
      const rest = prev.filter((id) => id !== ticket.id);
      return rest.length > 0 ? [...rest, ticket.id] : [ticket.id];
    });
    setRevealed(false);
  };

  const handleRepeat = () => {
    if (!ticket) return;
    togglePhysicsLearned(ticket.id, false);
    setQueue((prev) => {
      const rest = prev.filter((id) => id !== ticket.id);
      return [...rest, ticket.id];
    });
    setRevealed(false);
  };

  const learnedInScope = filteredIds.filter((id) => physicsLearned[id]).length;

  return (
    <section className="mx-auto w-full max-w-[820px] space-y-5">
      {/* Controls bar: uniform 48px row since GlassSelect is present */}
      <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassSelect
            label="Раздел физики"
            value={section}
            onValueChange={(v) => setSection(v ?? 'all')}
            options={sectionOptions}
            className="w-full sm:w-[290px]"
          />

          <div className="flex flex-wrap items-center gap-3">
            <Switch
              size="sm"
              label="Только неизученные"
              checked={onlyUnlearned}
              onChange={setOnlyUnlearned}
            />

            <GlassButton
              size="lg"
              iconPosition="start"
              icon={<HugeiconsIcon icon={RefreshIcon} />}
              onClick={handleShuffle}
            >
              Перемешать
            </GlassButton>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
          <span>Карточки по физике</span>
          <span className="tabular font-semibold text-[var(--accent-ink)]">
            В колоде: {activeQueue.length} · Изучено: {learnedInScope}
          </span>
        </div>
      </div>

      {!ticket ? (
        <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-10 text-center shadow-[var(--sheet-shadow)]">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            Все билеты в этом разделе уже изучены
          </p>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
            Выключите фильтр «Только неизученные», чтобы повторить весь раздел.
          </p>
          <div className="mt-5 flex justify-center">
            <GlassButton
              size="md"
              material="tinted"
              className="bg-[#0071e3] text-white"
              onClick={() => setOnlyUnlearned(false)}
            >
              Показать все карточки
            </GlassButton>
          </div>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={ticket.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
              <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                Билет №{ticket.id}
              </span>
              <span className="tabular">{ticket.pages}</span>
            </div>

            <h2 className="type-title mt-3 text-xl font-semibold text-[var(--ink-primary)] sm:text-2xl">
              {ticket.title}
            </h2>

            {ticket.cardQuestionHtml && (
              <div className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
                <div className="mb-2 text-xs font-semibold text-[var(--ink-secondary)]">
                  Что нужно вспомнить
                </div>
                <MathHtml html={ticket.cardQuestionHtml} />
              </div>
            )}

            <AnimatePresence initial={false}>
              {revealed && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
                  className="overflow-hidden"
                >
                  <div className="mt-5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 p-4 sm:p-5">
                    <div className="mb-2 text-xs font-semibold text-[var(--accent-ink)]">
                      Ключевой ответ и формулы
                    </div>
                    <MathHtml html={ticket.cardAnswerHtml} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-5">
              {!revealed ? (
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  icon={<HugeiconsIcon icon={EyeIcon} />}
                  onClick={() => setRevealed(true)}
                >
                  Показать ответ
                </GlassButton>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className="bg-[#248a3d] text-white"
                    icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                    onClick={handleKnow}
                  >
                    Знаю
                  </GlassButton>
                  <GlassButton
                    size="md"
                    icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                    iconPosition="end"
                    onClick={handleRepeat}
                  >
                    Повторить позже
                  </GlassButton>
                </div>
              )}

              <GlassButton
                size="md"
                icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                onClick={() => navigateSubject('physics', ticket.id, 'notes')}
              >
                К конспекту
              </GlassButton>
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </section>
  );
}
