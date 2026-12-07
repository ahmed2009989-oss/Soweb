import React from 'react';
import { ArrowRight, Check, Play, RotateCcw, Star } from 'lucide-react';
import {
  LEVEL_MODE_LABELS,
  QUESTIONS_PER_STATION,
  STATIONS_PER_LEVEL,
  STATION_NAMES,
} from '../data/levels';
import type { MainLevelConfig, ProgressMap } from '../types';
import { GameModeIcon } from './GameIcons';

interface LevelStationsViewProps {
  level: MainLevelConfig;
  progress: ProgressMap;
  onBackToRoad: () => void;
  onStartStation: (stationId: number) => void;
}

export const LevelStationsView: React.FC<LevelStationsViewProps> = ({
  level,
  progress,
  onBackToRoad,
  onStartStation,
}) => {
  const completedInLevel = Array.from({ length: STATIONS_PER_LEVEL }).filter(
    (_, idx) => progress[`${level.id}-${idx + 1}`]?.completed
  ).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Level Header */}
      <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
        <button
          type="button"
          onClick={onBackToRoad}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold text-[#0F6B50] hover:text-[#0B5640]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى خريطة المستويات</span>
        </button>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <GameModeIcon mode={level.gameMode} className="h-12 w-12 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-[#0D9488]">
                <span>المستوى {level.id} من ٢٠</span>
                <span aria-hidden="true">·</span>
                <span>{level.tierLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{LEVEL_MODE_LABELS[level.gameMode]}</span>
              </div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#132A24]">
                {level.title}
              </h1>
              <p className="mt-1 text-sm sm:text-base text-[#52655E]">
                {level.subtitle}
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-3 text-center">
            <div className="text-xs font-semibold text-[#52655E]">تقدم المستوى</div>
            <div className="mt-0.5 text-xl font-extrabold text-[#0F6B50] tabular-nums">
              {completedInLevel} / {STATIONS_PER_LEVEL}
            </div>
          </div>
        </div>
      </section>

      {/* 10 Sub-Stations Path */}
      <section className="relative pr-12 sm:pr-14 space-y-3.5">
        <div
          className="pointer-events-none absolute top-6 bottom-6 right-5 sm:right-6 w-1 border-r-4 border-dashed border-[#D3C8B2]"
          aria-hidden="true"
        />

        {Array.from({ length: STATIONS_PER_LEVEL }).map((_, idx) => {
          const stationId = idx + 1;
          const record = progress[`${level.id}-${stationId}`];
          const isDone = Boolean(record?.completed);
          const stars = record?.stars ?? 0;

          return (
            <div key={stationId} className="relative flex items-center">
              {/* Station Node */}
              <div
                className={`absolute -right-12 sm:-right-14 z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-extrabold tabular-nums ${
                  isDone
                    ? 'border-[#059669] bg-[#059669] text-white'
                    : 'border-[#0F6B50] bg-white text-[#0F6B50]'
                }`}
              >
                {isDone ? (
                  <Check className="h-5 w-5" aria-label="محطة مكتملة" />
                ) : (
                  stationId
                )}
              </div>

              {/* Station Card */}
              <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 transition-colors hover:border-[#0D9488]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#132A24]">
                      {STATION_NAMES[idx]}
                    </h2>
                    <span className="text-xs font-semibold text-[#52655E] tabular-nums">
                      · {QUESTIONS_PER_STATION} سؤالًا متنوعًا
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#52655E]">
                    <div className="flex items-center gap-0.5" aria-label={`${stars} من ٣ نجوم`}>
                      {[1, 2, 3].map((sNum) => (
                        <Star
                          key={sNum}
                          className={`h-4 w-4 ${
                            sNum <= stars
                              ? 'fill-[#C68B2C] text-[#C68B2C]'
                              : 'fill-[#EFE8D8] text-[#D9CEB8]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>

                    {isDone && record && (
                      <>
                        <span className="tabular-nums">
                          أفضل نتيجة: <strong className="text-[#0F6B50]">{record.bestScore}</strong>
                        </span>
                        <span className="tabular-nums">
                          الدقة: <strong className="text-[#132A24]">{record.bestAccuracy}%</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartStation(stationId)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isDone
                      ? 'border border-[#DFD6C3] bg-[#FAF7F0] text-[#132A24] hover:bg-[#EFE8D8]'
                      : 'bg-[#0F6B50] text-white hover:bg-[#0B5640]'
                  }`}
                >
                  {isDone ? (
                    <>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>إعادة المحطة</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>ابدأ المحطة</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
