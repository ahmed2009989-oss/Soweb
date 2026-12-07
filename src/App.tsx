import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Flame,
  Heart,
  LogIn,
  LogOut,
  Map as MapIcon,
  RotateCcw,
  Star,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { ArrowGame } from './components/ArrowGame';
import { AuthModal } from './components/AuthModal';
import { BalloonGame } from './components/BalloonGame';
import { BasketGame } from './components/BasketGame';
import { CarRaceGame } from './components/CarRaceGame';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FishingGame } from './components/FishingGame';
import { LevelStationsView } from './components/LevelStationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RoadMapView } from './components/RoadMapView';
import { RocketGame } from './components/RocketGame';
import { VolleyballGame } from './components/VolleyballGame';
import {
  MAIN_LEVELS,
  MINI_GAME_HINTS,
  MINI_GAME_LABELS,
  STATIONS_PER_LEVEL,
  STATION_NAMES,
} from './data/levels';
import { buildStationQuestions } from './data/questions';
import {
  auth,
  loadUserData,
  logoutUser,
  onAuthStateChanged,
  saveStationProgress,
} from './firebase';
import type {
  AppScreenState,
  AttemptRecord,
  MainLevelConfig,
  ProgressMap,
  SessionQuestion,
  UserProfile,
} from './types';
import { soundEffects } from './utils/soundEffects';

const MAX_HEARTS = 5;
const TEASER_QUESTION_LIMIT = 4; // Questions 1..4 are free teaser; Question 5 (index 4) requires account

function isFreeTeaserStation(levelId: number, stationId: number): boolean {
  return levelId === 1 && stationId === 1;
}

const AppContent: React.FC = () => {
  const [screen, setScreen] = useState<AppScreenState>('ROAD_MAP');
  const [isMuted, setIsMuted] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [stationsProgress, setStationsProgress] = useState<ProgressMap>({});
  const [totalScore, setTotalScore] = useState(0);
  const freshRegisteredProfileRef = useRef<UserProfile | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [activeLevel, setActiveLevel] = useState<MainLevelConfig>(MAIN_LEVELS[0]);
  const [activeStationId, setActiveStationId] = useState<number>(1);

  const [runId, setRunId] = useState(1);
  const [questions, setQuestions] = useState<SessionQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [lastAttempt, setLastAttempt] = useState<AttemptRecord | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        freshRegisteredProfileRef.current = null;
        setUserProfile(null);
        setStationsProgress({});
        setTotalScore(0);
        setAuthReady(true);
        return;
      }

      try {
        const data = await loadUserData(fbUser.uid);
        if (data.profile) {
          setUserProfile(data.profile);
          setStationsProgress(data.stations);
          setTotalScore(data.profile.totalScore);
        } else if (freshRegisteredProfileRef.current?.uid === fbUser.uid) {
          setUserProfile(freshRegisteredProfileRef.current);
          setStationsProgress(data.stations);
        } else {
          setUserProfile({
            uid: fbUser.uid,
            name: fbUser.displayName || 'متعلم صوّب',
            email: fbUser.email || '',
            birthDate: '',
            gender: 'male',
            totalScore: 0,
            completedCount: 0,
          });
          setStationsProgress(data.stations);
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  const nextDestination = useMemo(() => {
    for (const lvl of MAIN_LEVELS) {
      for (let s = 1; s <= STATIONS_PER_LEVEL; s++) {
        if (!stationsProgress[`${lvl.id}-${s}`]?.completed) {
          return { levelId: lvl.id, stationId: s };
        }
      }
    }
    return { levelId: MAIN_LEVELS.length, stationId: STATIONS_PER_LEVEL };
  }, [stationsProgress]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEffects.setMuted(next);
  };

  const openAuthGate = (reason: string, actionAfterAuth: (() => void) | null) => {
    setAuthReason(reason);
    setPendingAction(() => actionAfterAuth);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = async (profile?: UserProfile) => {
    if (profile) {
      freshRegisteredProfileRef.current = profile;
      setUserProfile(profile);
      setTotalScore(profile.totalScore);
    } else if (auth.currentUser) {
      try {
        const data = await loadUserData(auth.currentUser.uid);
        if (data.profile) {
          setUserProfile(data.profile);
          setStationsProgress(data.stations);
          setTotalScore(data.profile.totalScore);
        }
      } catch (err) {
        console.error('Failed loading profile after login:', err);
      }
    }

    setAuthModalOpen(false);
    setAuthReason(undefined);
    const action = pendingAction;
    setPendingAction(null);
    if (action) {
      action();
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setProfileModalOpen(false);
    setScreen('ROAD_MAP');
  };

  const startStationNow = (level: MainLevelConfig, stationId: number) => {
    const sessionQs = buildStationQuestions(level.id, stationId);
    setActiveLevel(level);
    setActiveStationId(stationId);
    setQuestions(sessionQs);
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHearts(MAX_HEARTS);
    setAttempts([]);
    setLastAttempt(null);
    setSaveNotice(null);
    setRunId((r) => r + 1);
    setScreen('PLAYING');
  };

  const handleSelectLevel = (level: MainLevelConfig) => {
    if (!userProfile && level.id !== 1) {
      openAuthGate(
        `سجّل دخولك أو أنشئ حسابًا جديدًا لفتح المستوى ${level.id}: ${level.title} وحفظ تقدمك.`,
        () => {
          setActiveLevel(level);
          setScreen('LEVEL_STATIONS');
        }
      );
      return;
    }
    setActiveLevel(level);
    setScreen('LEVEL_STATIONS');
  };

  const handleStartStation = (level: MainLevelConfig, stationId: number) => {
    if (!userProfile && !isFreeTeaserStation(level.id, stationId)) {
      openAuthGate(
        'التجربة المجانية متاحة في المحطة الأولى من المستوى الأول فقط. سجّل دخولك أو أنشئ حسابًا جديدًا لفتح جميع المحطات وحفظ نتائجك.',
        () => startStationNow(level, stationId)
      );
      return;
    }
    startStationNow(level, stationId);
  };

  const handleQuickPlayNext = () => {
    const targetLevel =
      MAIN_LEVELS.find((l) => l.id === nextDestination.levelId) ?? MAIN_LEVELS[0];
    handleStartStation(targetLevel, nextDestination.stationId);
  };

  const finalizeStationSummary = async (
    finalAttempts: AttemptRecord[],
    finalScore: number,
    finalHearts: number
  ) => {
    soundEffects.playRoundComplete();
    setScreen('STATION_SUMMARY');

    if (!userProfile) return;

    const totalQ = questions.length || 20;
    const correctCount = finalAttempts.filter((a) => a.isCorrect).length;
    const accuracy = Math.round((correctCount / totalQ) * 100);
    const passed = finalHearts > 0 && accuracy >= 50;
    const stars = !passed ? 0 : accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;

    const key = `${activeLevel.id}-${activeStationId}`;
    const prev = stationsProgress[key];
    const updatedRecord = {
      completed: Boolean(prev?.completed) || passed,
      bestScore: Math.max(prev?.bestScore ?? 0, finalScore),
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
      stars: Math.max(prev?.stars ?? 0, stars),
    };

    const nextProgress: ProgressMap = {
      ...stationsProgress,
      [key]: updatedRecord,
    };

    const newTotalScore = Object.values(nextProgress).reduce(
      (sum, item) => sum + (item.bestScore || 0),
      0
    );
    const newCompletedCount = Object.values(nextProgress).filter(
      (item) => item.completed
    ).length;

    setStationsProgress(nextProgress);
    setTotalScore(newTotalScore);
    setUserProfile((prevProf) =>
      prevProf
        ? {
            ...prevProf,
            totalScore: newTotalScore,
            completedCount: newCompletedCount,
          }
        : prevProf
    );

    try {
      await saveStationProgress({
        profile: userProfile,
        levelId: activeLevel.id,
        stationId: activeStationId,
        completed: updatedRecord.completed,
        bestScore: updatedRecord.bestScore,
        bestAccuracy: updatedRecord.bestAccuracy,
        stars: updatedRecord.stars,
        newTotalScore,
        newCompletedCount,
      });
      setSaveNotice(null);
    } catch (err) {
      console.error('Failed saving station progress:', err);
      setSaveNotice('تعذر حفظ النتيجة على السحابة حاليًا؛ تأكد من اتصال الإنترنت.');
    }
  };

  const handleAnswer = (selectedIndex: number) => {
    const currentQuestion = questions[currentIndex];
    if (!currentQuestion || screen !== 'PLAYING') return;

    const isCorrect = selectedIndex === currentQuestion.correctIndex;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const pointsEarned = isCorrect ? 100 + Math.min(streak, 5) * 20 : 0;
    const nextHearts = isCorrect ? hearts : Math.max(0, hearts - 1);
    const nextScore = score + pointsEarned;

    if (isCorrect) {
      soundEffects.playCorrect();
    } else {
      soundEffects.playWrong();
    }

    const record: AttemptRecord = {
      question: currentQuestion,
      selectedIndex,
      isCorrect,
      pointsEarned,
    };

    setScore(nextScore);
    setStreak(nextStreak);
    setBestStreak((prev) => Math.max(prev, nextStreak));
    setHearts(nextHearts);
    setAttempts((prev) => [...prev, record]);
    setLastAttempt(record);
    setScreen('FEEDBACK');
  };

  const handleNextQuestion = () => {
    if (hearts <= 0 || currentIndex + 1 >= questions.length) {
      void finalizeStationSummary(attempts, score, hearts);
      return;
    }

    const nextIndex = currentIndex + 1;

    // 5th-Question Auth Gate in the first teaser station
    if (!userProfile && nextIndex >= TEASER_QUESTION_LIMIT) {
      openAuthGate(
        'أحسنت في الأسئلة التشويقية! سجّل دخولك أو أنشئ حسابًا جديدًا لتكمل من السؤال الخامس وتحفظ تقدمك.',
        () => {
          setCurrentIndex(nextIndex);
          setLastAttempt(null);
          setScreen('PLAYING');
        }
      );
      return;
    }

    setCurrentIndex(nextIndex);
    setLastAttempt(null);
    setScreen('PLAYING');
  };

  const currentQuestion = questions[currentIndex];
  const isPlayState = screen === 'PLAYING' || screen === 'FEEDBACK';
  const showBottomMobileNav = screen === 'ROAD_MAP' || screen === 'LEVEL_STATIONS';

  const summaryCorrect = attempts.filter((a) => a.isCorrect).length;
  const summaryTotal = questions.length || 20;
  const summaryAccuracy = Math.round((summaryCorrect / summaryTotal) * 100);
  const summaryPassed = hearts > 0 && summaryAccuracy >= 50;
  const summaryStars = !summaryPassed
    ? 0
    : summaryAccuracy >= 90
    ? 3
    : summaryAccuracy >= 70
    ? 2
    : 1;

  const firstName = userProfile?.name ? userProfile.name.trim().split(/\s+/)[0] : '';

  return (
    <div dir="rtl" className="min-h-screen bg-[#FAF7F0] text-[#132A24] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6DEC8] bg-[#FAF7F0]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => setScreen('ROAD_MAP')}
            className="flex items-center gap-2.5 text-right focus:outline-none"
          >
            <img
              src="/pwa-192x192.png"
              alt="شعار صوّب"
              className="h-9 w-9 rounded-xl border border-[#E6DEC8] object-cover"
            />
            <div>
              <div className="text-base sm:text-lg font-extrabold leading-none text-[#0F6B50]">
                صوّب
              </div>
              <div className="text-[11px] font-semibold text-[#52655E] hidden sm:block">
                تحديات المعرفة الدينية
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isPlayState && <PWAInstallButton />}

            {screen !== 'ROAD_MAP' && (
              <button
                type="button"
                onClick={() => setScreen('ROAD_MAP')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFD6C3] bg-white px-3 py-1.5 text-xs sm:text-sm font-bold text-[#132A24] transition-colors hover:bg-[#F3EDE0]"
              >
                <MapIcon className="h-4 w-4 text-[#0F6B50]" aria-hidden="true" />
                <span className="hidden sm:inline">الطريق</span>
              </button>
            )}

            {authReady && (
              userProfile ? (
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFD6C3] bg-white px-3 py-1.5 text-xs sm:text-sm font-bold text-[#132A24] transition-colors hover:bg-[#F3EDE0]"
                >
                  <UserIcon className="h-4 w-4 text-[#0F6B50]" aria-hidden="true" />
                  <span className="max-w-[90px] truncate">{firstName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    openAuthGate(
                      'سجّل دخولك أو أنشئ حسابًا جديدًا لحفظ نقاطك وفتح كل المستويات.',
                      null
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F6B50] px-3 py-1.5 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-[#0B5640]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>دخول</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'تشغيل المؤثرات الصوتية' : 'كتم المؤثرات الصوتية'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD6C3] bg-white text-[#3D524B] transition-colors hover:bg-[#F3EDE0]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#0F6B50]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {/* Main Content */}
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 py-4 sm:py-6 ${
          showBottomMobileNav ? 'pb-24 md:pb-8' : 'pb-8'
        }`}
      >
        {screen === 'ROAD_MAP' && (
          <RoadMapView
            progress={stationsProgress}
            totalScore={totalScore}
            nextDestination={nextDestination}
            isAuthenticated={Boolean(userProfile)}
            onSelectLevel={handleSelectLevel}
            onQuickPlayNext={handleQuickPlayNext}
            onOpenAuth={() =>
              openAuthGate(
                'سجّل دخولك بالبريد وكلمة المرور أو أنشئ حسابًا جديدًا للوصول إلى جميع المستويات وحفظ تقدمك.',
                null
              )
            }
          />
        )}

        {screen === 'LEVEL_STATIONS' && (
          <LevelStationsView
            level={activeLevel}
            progress={stationsProgress}
            onBackToRoad={() => setScreen('ROAD_MAP')}
            onStartStation={(stationId) => handleStartStation(activeLevel, stationId)}
          />
        )}

        {isPlayState && currentQuestion && (
          <div className="mx-auto max-w-4xl space-y-3 sm:space-y-4">
            {/* Compact Gameplay HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DEC8] bg-white px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#132A24]">
                <span className="text-[#0F6B50]">
                  المستوى {activeLevel.id} · {STATION_NAMES[activeStationId - 1]}
                </span>
                <span className="text-[#D3C8B2]" aria-hidden="true">
                  |
                </span>
                <span className="tabular-nums text-[#3D524B]">
                  سؤال {currentIndex + 1} / {questions.length}
                </span>
                <span className="text-[#D3C8B2] hidden sm:inline" aria-hidden="true">
                  |
                </span>
                <span className="hidden sm:inline text-[#0D9488]">
                  {MINI_GAME_LABELS[currentQuestion.gameType]}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {streak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C68B2C] tabular-nums">
                    <Flame className="h-4 w-4 fill-[#C68B2C]" aria-hidden="true" />
                    {streak}
                  </span>
                )}

                <div
                  className="flex items-center gap-0.5"
                  aria-label={`${hearts} من ${MAX_HEARTS} محاولات متبقية`}
                >
                  {Array.from({ length: MAX_HEARTS }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`h-4 w-4 ${
                        idx < hearts
                          ? 'fill-[#DC2626] text-[#DC2626]'
                          : 'fill-[#EFE8D8] text-[#D9CEB8]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>

                <div className="rounded-lg bg-[#FAF7F0] border border-[#E6DEC8] px-2.5 py-1 text-xs font-extrabold text-[#0F6B50] tabular-nums">
                  {score} نقطة
                </div>
              </div>
            </div>

            {/* Question Prompt Card */}
            <div className="rounded-2xl border border-[#E6DEC8] bg-white px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#0D9488]">
                <span>
                  {currentQuestion.category} · لعبة {MINI_GAME_LABELS[currentQuestion.gameType]}
                </span>
                {!userProfile && isFreeTeaserStation(activeLevel.id, activeStationId) && (
                  <span className="text-[#C68B2C] tabular-nums">
                    تشويق مجاني ({Math.min(currentIndex + 1, TEASER_QUESTION_LIMIT)} /{' '}
                    {TEASER_QUESTION_LIMIT})
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 font-display-arabic text-xl sm:text-2xl font-bold leading-snug text-[#132A24]">
                {currentQuestion.question}
              </h2>
            </div>

            {/* Interactive Mini-Game Canvas Area */}
            <div className="relative">
              {currentQuestion.gameType === 'archery' && (
                <ArrowGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'volleyball' && (
                <VolleyballGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'basket' && (
                <BasketGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'car_race' && (
                <CarRaceGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'balloon_dart' && (
                <BalloonGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'fishing' && (
                <FishingGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
              {currentQuestion.gameType === 'rocket_sky' && (
                <RocketGame
                  key={`${runId}-${currentQuestion.id}-${currentIndex}`}
                  question={currentQuestion}
                  disabled={screen !== 'PLAYING'}
                  onAnswer={handleAnswer}
                />
              )}
            </div>

            <p className="text-center text-xs sm:text-sm font-medium text-[#52655E]">
              {MINI_GAME_HINTS[currentQuestion.gameType]}
            </p>
          </div>
        )}

        {/* Station Summary */}
        {screen === 'STATION_SUMMARY' && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#E6DEC8] bg-white p-6 sm:p-8">
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#0F6B50]">
                <Trophy className="h-8 w-8" aria-hidden="true" />
              </div>

              <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-[#132A24]">
                {summaryPassed ? 'أحسنت! أتممت المحطة بنجاح' : 'تحتاج لمحاولة جديدة'}
              </h1>
              <p className="mt-1 text-sm text-[#52655E]">
                المستوى {activeLevel.id}: {activeLevel.title} · {STATION_NAMES[activeStationId - 1]}
              </p>

              <div className="mt-4 flex items-center justify-center gap-2">
                {[1, 2, 3].map((sNum) => (
                  <Star
                    key={sNum}
                    className={`h-8 w-8 ${
                      sNum <= summaryStars
                        ? 'fill-[#C68B2C] text-[#C68B2C]'
                        : 'fill-[#EFE8D8] text-[#D9CEB8]'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4 text-center">
              <div>
                <div className="text-xs font-semibold text-[#52655E]">النقاط</div>
                <div className="mt-0.5 text-xl font-extrabold text-[#0F6B50] tabular-nums">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#52655E]">الدقة</div>
                <div className="mt-0.5 text-xl font-extrabold text-[#132A24] tabular-nums">
                  {summaryAccuracy}%
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#52655E]">أطول تتابع</div>
                <div className="mt-0.5 text-xl font-extrabold text-[#C68B2C] tabular-nums">
                  {bestStreak}
                </div>
              </div>
            </div>

            {saveNotice && (
              <div className="mt-4 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-2.5 text-xs font-semibold text-[#92400E]">
                {saveNotice}
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => startStationNow(activeLevel, activeStationId)}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFD6C3] bg-[#FAF7F0] px-5 py-3 text-sm font-bold text-[#132A24] hover:bg-[#EFE8D8]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>إعادة المحطة</span>
              </button>

              {summaryPassed && activeStationId < STATIONS_PER_LEVEL ? (
                <button
                  type="button"
                  onClick={() => handleStartStation(activeLevel, activeStationId + 1)}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B50] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B5640]"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>المحطة التالية</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setScreen('LEVEL_STATIONS')}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B50] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B5640]"
                >
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                  <span>محطات المستوى</span>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Answer Feedback Overlay */}
      {screen === 'FEEDBACK' && lastAttempt && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#132A24]/45 p-3 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start gap-3">
              {lastAttempt.isCorrect ? (
                <CheckCircle2
                  className="h-7 w-7 shrink-0 text-[#059669]"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-7 w-7 shrink-0 text-[#DC2626]"
                  aria-hidden="true"
                />
              )}

              <div>
                <h3
                  className={`text-lg font-extrabold ${
                    lastAttempt.isCorrect ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {lastAttempt.isCorrect
                    ? `إجابة صحيحة! +${lastAttempt.pointsEarned} نقطة`
                    : 'إجابة غير صحيحة'}
                </h3>
                {!lastAttempt.isCorrect && (
                  <p className="mt-1 text-sm font-bold text-[#0F6B50]">
                    الصحيح: {lastAttempt.question.options[lastAttempt.question.correctIndex]}
                  </p>
                )}
                <p className="mt-2 text-sm leading-relaxed text-[#3D524B]">
                  {lastAttempt.question.explanation}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-[#0F6B50] px-5 py-3 text-sm sm:text-base font-bold text-white transition-colors hover:bg-[#0B5640]"
            >
              {hearts <= 0 || currentIndex + 1 >= questions.length
                ? 'عرض النتيجة النهائية'
                : !userProfile && currentIndex + 1 >= TEASER_QUESTION_LIMIT
                ? 'سجّل دخولك لمتابعة السؤال الخامس'
                : 'السؤال التالي'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Android Bottom Navigation Bar (shown on Map & Stations screens) */}
      {showBottomMobileNav && (
        <nav
          aria-label="التنقل السفلي"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E6DEC8] bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-3 h-14">
            <button
              type="button"
              onClick={() => setScreen('ROAD_MAP')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                screen === 'ROAD_MAP' ? 'text-[#0F6B50]' : 'text-[#52655E]'
              }`}
            >
              <MapIcon className="h-5 w-5" aria-hidden="true" />
              <span>الطريق</span>
            </button>

            <button
              type="button"
              onClick={handleQuickPlayNext}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#0F6B50]"
            >
              <Compass className="h-5 w-5" aria-hidden="true" />
              <span>العب الآن</span>
            </button>

            <button
              type="button"
              onClick={() =>
                userProfile
                  ? setProfileModalOpen(true)
                  : openAuthGate(
                      'سجّل دخولك أو أنشئ حسابًا جديدًا لحفظ تقدمك.',
                      null
                    )
              }
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#52655E]"
            >
              <UserIcon className="h-5 w-5" aria-hidden="true" />
              <span>{userProfile ? 'حسابي' : 'دخول'}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Account Profile Modal */}
      {profileModalOpen && userProfile && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132A24]/50 p-3 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#0F6B50]">
                  <UserIcon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#132A24]">
                    {userProfile.name}
                  </h2>
                  <p className="text-xs text-[#52655E]" dir="ltr">
                    {userProfile.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                aria-label="إغلاق"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52655E] hover:bg-[#FAF7F0]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4 text-xs">
              <div>
                <div className="text-[#52655E]">تاريخ الميلاد</div>
                <div className="mt-0.5 font-bold text-[#132A24] tabular-nums">
                  {userProfile.birthDate || 'غير محدد'}
                </div>
              </div>
              <div>
                <div className="text-[#52655E]">الجنس</div>
                <div className="mt-0.5 font-bold text-[#132A24]">
                  {userProfile.gender === 'female' ? 'أنثى' : 'ذكر'}
                </div>
              </div>
              <div>
                <div className="text-[#52655E]">مجموع النقاط</div>
                <div className="mt-0.5 font-extrabold text-[#0F6B50] tabular-nums">
                  {totalScore}
                </div>
              </div>
              <div>
                <div className="text-[#52655E]">المحطات المنجزة</div>
                <div className="mt-0.5 font-extrabold text-[#132A24] tabular-nums">
                  {Object.values(stationsProgress).filter((p) => p.completed).length} / 200
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-sm font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      )}

      {/* Email/Password Login & Register Modal */}
      <AuthModal
        isOpen={authModalOpen}
        reasonMessage={authReason}
        allowDismiss={true}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthReason(undefined);
          setPendingAction(null);
        }}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
