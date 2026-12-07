import React, { useState } from 'react';
import { ArrowLeft, Check, Compass, Star } from 'lucide-react';
import {
  LEVEL_MODE_LABELS,
  MAIN_LEVELS,
  STATIONS_PER_LEVEL,
} from '../data/levels';
import type { DifficultyTier, MainLevelConfig, ProgressMap } from '../types';
import { GameModeIcon } from './GameIcons';

interface RoadMapViewProps {
  progress: ProgressMap;
  totalScore: number;
  nextDestination: { levelId: number; stationId: number };
  isAuthenticated?: boolean;
  onSelectLevel: (level: MainLevelConfig) => void;
  onQuickPlayNext: () => void;
  onOpenAuth?: () => void;
}

type TierFilter = 'all' | DifficultyTier;

const TIER_FILTERS: { id: TierFilter; label: string }[] = [
  { id: 'all', label: 'كل الطريق (٢٠)' },
  { id: 'beginner', label: 'مبتدئ (١–٥)' },
  { id: 'intermediate', label: 'متوسط (٦–١٠)' },
  { id: 'advanced', label: 'شاطر (١١–١٥)' },
  { id: 'master', label: 'متقن (١٦–٢٠)' },
];

export const RoadMapView: React.FC<RoadMapViewProps> = ({
  progress,
  totalScore,
  nextDestination,
  isAuthenticated = false,
  onSelectLevel,
  onQuickPlayNext,
  onOpenAuth,
}) => {
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');

  const completedStationsCount = Object.values(progress).filter(
    (p) => p.completed
  ).length;
  const totalStars = Object.values(progress).reduce(
    (sum, p) => sum + (p.stars || 0),
    0
  );

  const nextLevelObj =
    MAIN_LEVELS.find((l) => l.id === nextDestination.levelId) ?? MAIN_LEVELS[0];

  const filteredLevels =
    tierFilter === 'all'
      ? MAIN_LEVELS
      : MAIN_LEVELS.filter((lvl) => lvl.tier === tierFilter);

  const getLevelStats = (levelId: number) => {
    let completed = 0;
    let stars = 0;
    for (let s = 1; s <= STATIONS_PER_LEVEL; s++) {
      const entry = progress[`${levelId}-${s}`];
      if (entry?.completed) completed++;
      if (entry?.stars) stars += entry.stars;
    }
    return { completed, stars };
  };

  return (
    <div className="space-y-6">
      {/* Journey Hero Banner */}
      <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="text-sm font-semibold text-[#0D9488]">
              طريق المعرفة الدينية · ٢٠ مستوى × ١٠ محطات × ٢٠ سؤالًا
            </p>
            <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold leading-tight text-[#132A24] [text-wrap:balance]">
              تعلّم ضروريات دينك عبر طريق من التحديات التفاعلية
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#3D524B] max-w-2xl">
              أسئلة متنوعة تلقائيًا في العقيدة والفقه والسيرة والقرآن والآداب تتدرج بك من مرحلة المبتدئ حتى التمكّن، مع ٧ ألعاب تفاعلية تتغير تلقائيًا في كل محطة دون موسيقى.
            </p>

            {/* Clean unboxed metrics */}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#3D524B]">
              <div>
                <span className="text-[#52655E]">المحطات المنجزة: </span>
                <strong className="font-extrabold text-[#0F6B50] tabular-nums">
                  {completedStationsCount} / {MAIN_LEVELS.length * STATIONS_PER_LEVEL}
                </strong>
              </div>
              <div>
                <span className="text-[#52655E]">مجموع النقاط: </span>
                <strong className="font-extrabold text-[#132A24] tabular-nums">
                  {totalScore}
                </strong>
              </div>
              <div className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-[#C68B2C] text-[#C68B2C]" aria-hidden="true" />
                <strong className="font-extrabold text-[#C68B2C] tabular-nums">
                  {totalStars}
                </strong>
                <span className="text-[#52655E]">نجمة</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-5">
            <div>
              <div className="text-xs font-semibold text-[#0D9488]">
                {isAuthenticated ? 'وجهتك التالية على الطريق' : 'ابدأ رحلتك الآن'}
              </div>
              <div className="mt-1 text-base font-extrabold text-[#132A24]">
                المستوى {nextLevelObj.id}: {nextLevelObj.title}
              </div>
              <div className="mt-1 text-xs text-[#52655E]">
                المحطة {nextDestination.stationId} · {LEVEL_MODE_LABELS[nextLevelObj.gameMode]}
              </div>
              {!isAuthenticated && (
                <p className="mt-2 text-xs font-semibold text-[#0F6B50]">
                  جرّب أول ٤ أسئلة تشويقية مجانًا، ثم سجّل دخولك عند السؤال الخامس لفتح كل المحطات وحفظ تقدمك.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onQuickPlayNext}
              className="mt-4 w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B50] px-5 py-3 text-sm sm:text-base font-bold text-white transition-colors hover:bg-[#0B5640] whitespace-nowrap"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>{isAuthenticated ? 'واصل المسيرة' : 'ابدأ التجربة التشويقية'}</span>
            </button>

            {!isAuthenticated && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="mt-2 w-full min-h-[40px] rounded-xl border border-[#DFD6C3] bg-white px-4 py-2 text-xs font-bold text-[#132A24] transition-colors hover:bg-[#F3EDE0]"
              >
                تسجيل الدخول أو إنشاء حساب
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Tier Filter Segmented Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-[#132A24]">
          خريطة المستويات الرئيسية
        </h2>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white p-1.5">
          {TIER_FILTERS.map((tf) => {
            const active = tierFilter === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTierFilter(tf.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F6B50] text-white'
                    : 'text-[#3D524B] hover:bg-[#F3EDE0] hover:text-[#132A24]'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Winding Road of 20 Main Levels */}
      <div className="relative">
        {/* Central road spine on desktop, right spine on mobile */}
        <div
          className="pointer-events-none absolute top-6 bottom-6 right-7 md:right-1/2 md:translate-x-1/2 w-1 border-r-4 border-dashed border-[#D3C8B2]"
          aria-hidden="true"
        />

        <div className="space-y-4 md:space-y-6">
          {filteredLevels.map((level, index) => {
            const stats = getLevelStats(level.id);
            const isComplete = stats.completed === STATIONS_PER_LEVEL;
            const isCurrent = level.id === nextDestination.levelId;
            const alignLeftOnDesktop = index % 2 === 1;

            return (
              <div
                key={level.id}
                className={`relative flex items-center pr-14 md:pr-0 ${
                  alignLeftOnDesktop ? 'md:justify-end' : 'md:justify-start'
                }`}
              >
                {/* Milestone Node on the road */}
                <div
                  className={`absolute right-2 md:right-1/2 md:translate-x-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-extrabold tabular-nums transition-colors ${
                    isComplete
                      ? 'border-[#059669] bg-[#059669] text-white'
                      : isCurrent
                      ? 'border-[#C68B2C] bg-[#0F6B50] text-white ring-4 ring-[#C68B2C]/20'
                      : 'border-[#D9CEB8] bg-white text-[#132A24]'
                  }`}
                >
                  {isComplete ? (
                    <Check className="h-5 w-5" aria-label="مكتمل" />
                  ) : (
                    level.id
                  )}
                </div>

                {/* Level Card */}
                <div className="w-full md:w-[calc(50%-2.5rem)]">
                  <button
                    type="button"
                    onClick={() => onSelectLevel(level)}
                    className={`w-full text-right rounded-2xl border bg-white p-5 transition-all hover:border-[#0D9488] ${
                      isCurrent
                        ? 'border-[#0F6B50] shadow-sm'
                        : 'border-[#E6DEC8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <GameModeIcon mode={level.gameMode} />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0D9488]">
                            <span>المستوى {level.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{level.tierLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{LEVEL_MODE_LABELS[level.gameMode]}</span>
                          </div>
                          <h3 className="mt-1 text-base sm:text-lg font-extrabold text-[#132A24]">
                            {level.title}
                          </h3>
                          <p className="mt-0.5 text-xs sm:text-sm text-[#52655E]">
                            {level.subtitle}
                          </p>
                        </div>
                      </div>

                      <ArrowLeft
                        className="mt-1 h-5 w-5 shrink-0 text-[#52655E]"
                        aria-hidden="true"
                      />
                    </div>

                    {/* 10 Sub-station Progress */}
                    <div className="mt-4 pt-3 border-t border-[#EFE8D8]">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#52655E]">
                        <span className="tabular-nums">
                          {stats.completed} / {STATIONS_PER_LEVEL} محطات فرعية
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-[#C68B2C]">
                          <Star className="h-3.5 w-3.5 fill-[#C68B2C]" aria-hidden="true" />
                          {stats.stars} / {STATIONS_PER_LEVEL * 3}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-10 gap-1">
                        {Array.from({ length: STATIONS_PER_LEVEL }).map((_, sIdx) => {
                          const sDone = progress[`${level.id}-${sIdx + 1}`]?.completed;
                          return (
                            <div
                              key={sIdx}
                              className={`h-1.5 rounded-full ${
                                sDone ? 'bg-[#0F6B50]' : 'bg-[#EFE8D8]'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
