import React, { useState, useEffect, useRef, createContext, useContext, useMemo } from 'react';
import {
  Home,
  CheckSquare,
  Users,
  Trophy,
  Wallet as WalletIcon,
  Play,
  Copy,
  Check,
  Share2,
  ExternalLink,
  Clock,
  Sparkles,
  ShieldCheck,
  X,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Terminal,
  FileText,
  UserCheck,
  ArrowUpRight,
  Lock,
  Grid,
  Pickaxe
} from 'lucide-react';

// ============================================================================
// 1. CENTRALIZED CONFIGURATION (config/appConfig.ts)
// ============================================================================
export const APP_CONFIG = {
  appName: 'FrogMint',
  pointLabel: 'PTS',
  tagline: 'Demo points · no cash value',
  dailyAdLimit: 100,
  adRewardAmount: 100,
  adDurationSeconds: 4,
  miningSessionDurationMs: 24 * 60 * 60 * 1000, // 24 hours
  miningSessionReward: 1000,
  withdrawalMinPoints: 50000,
  withdrawalMinLifetimeAds: 30,
  playerProfile: {
    displayName: 'Alex Frog',
    levelLabel: 'Lv 1',
    rankTitle: 'Miner',
    avatarInitials: 'AF'
  },
  channels: {
    community: {
      id: 'community' as const,
      title: 'Join Community Channel',
      shortTitle: 'FrogMint Community',
      handle: '@FrogMintCommunity',
      subscribers: '48.2K members',
      reward: 500,
      description: 'Official FrogMint community lounge for daily drops, mining strategies, and patch notes.',
      pinnedMessage: 'Welcome to FrogMint! Season 1 Demo is live. Join our channels to unlock instant PTS bonuses.'
    },
    updates: {
      id: 'updates' as const,
      title: 'Join Updates Channel',
      shortTitle: 'FrogMint Updates',
      handle: '@FrogMintUpdates',
      subscribers: '62.9K subscribers',
      reward: 500,
      description: 'Verified product announcements, partner campaigns, and ecosystem milestones.',
      pinnedMessage: 'FrogMint v2.5 Mini App released with gold-tier mining rings and instant demo payouts.'
    }
  },
  activityTasks: {
    watch10Ads: {
      id: 'watch10Ads' as const,
      title: 'Complete 10 demo ads',
      target: 10,
      reward: 300
    },
    claimMining: {
      id: 'claimMining' as const,
      title: 'Claim 1 completed mining session',
      target: 1,
      reward: 500
    }
  },
  referral: {
    defaultCode: 'FROG-8492',
    telegramBotUsername: 'FrogMintDemoBot',
    miniAppShortName: 'app',
    demoInvitesCount: 4,
    demoReferralEarnings: 1200,
    bonusPerInvite: 300
  },
  sampleReceivingAccount: {
    id: 'acct-demo-01',
    label: 'Demo Vault · @alex_frog (#FM-9042)',
    provider: 'Simulated Rewards Vault'
  },
  leaderboardSeed: [
    { id: 'u-1', name: 'GoldToad', handle: '@goldtoad', points: 25000, badgeColor: '#FFDF18' },
    { id: 'u-2', name: 'LilyPad_Pro', handle: '@lilypad', points: 18500, badgeColor: '#E2E8F0' },
    { id: 'u-3', name: 'AmberHopper', handle: '@amberhop', points: 12300, badgeColor: '#D97706' }
  ]
};

// ============================================================================
// 2. STORAGE SERVICE INTERFACE & STATE TYPES
// ============================================================================
export type TabId = 'home' | 'tasks' | 'invite' | 'top' | 'wallet';
export type TaskStatus = 'locked' | 'claimable' | 'claimed';

export interface WithdrawalEntry {
  id: string;
  amount: number;
  accountLabel: string;
  timestamp: string;
  status: 'Demo request';
}

export interface AppState {
  balance: number;
  todayEarnings: number;
  todayAds: number;
  lifetimeAds: number;
  taskRewardsTotal: number;
  lastUtcDayKey: string;

  miningEndTimestamp: number | null;
  miningReadyToClaim: boolean;
  totalMiningSessionsClaimed: number;

  channelJoinedSimulated: {
    community: boolean;
    updates: boolean;
  };
  tasksClaimed: {
    community: boolean;
    updates: boolean;
    watch10Ads: boolean;
    claimMining: boolean;
  };

  withdrawals: WithdrawalEntry[];
  activePresetName: string;
  hasSeenWelcome: boolean;
}

export interface RewardsStorageService {
  loadState(): AppState;
  saveState(state: AppState): void;
  resetToPreset(preset: 'original' | 'mining_ready' | 'wallet_eligible'): AppState;
}

function getUtcDayKey(date = new Date()): string {
  return date.toISOString().split('T')[0];
}

function getTimeUntilNextUtcMidnight(): string {
  const now = new Date();
  const nextMidnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  );
  const diff = Math.max(0, nextMidnight.getTime() - now.getTime());
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${hrs}h ${mins}m`;
}

export function createPresetState(
  preset: 'original' | 'mining_ready' | 'wallet_eligible',
  preserveWelcome = true
): AppState {
  const now = Date.now();
  const todayKey = getUtcDayKey();

  if (preset === 'mining_ready') {
    return {
      balance: 6000,
      todayEarnings: 200,
      todayAds: 2,
      lifetimeAds: 8,
      taskRewardsTotal: 0,
      lastUtcDayKey: todayKey,
      miningEndTimestamp: now - 1000,
      miningReadyToClaim: true,
      totalMiningSessionsClaimed: 0,
      channelJoinedSimulated: { community: false, updates: false },
      tasksClaimed: {
        community: false,
        updates: false,
        watch10Ads: false,
        claimMining: false
      },
      withdrawals: [],
      activePresetName: 'Original walkthrough',
      hasSeenWelcome: true
    };
  }

  if (preset === 'wallet_eligible') {
    return {
      balance: 52000,
      todayEarnings: 500,
      todayAds: 5,
      lifetimeAds: 30,
      taskRewardsTotal: 1300,
      lastUtcDayKey: todayKey,
      miningEndTimestamp: now + 18 * 60 * 60 * 1000,
      miningReadyToClaim: false,
      totalMiningSessionsClaimed: 1,
      channelJoinedSimulated: { community: true, updates: true },
      tasksClaimed: {
        community: true,
        updates: true,
        watch10Ads: true,
        claimMining: false
      },
      withdrawals: [],
      activePresetName: 'Wallet eligible',
      hasSeenWelcome: preserveWelcome
    };
  }

  return {
    balance: 5100,
    todayEarnings: 100,
    todayAds: 1,
    lifetimeAds: 1,
    taskRewardsTotal: 0,
    lastUtcDayKey: todayKey,
    miningEndTimestamp: now + 23 * 60 * 60 * 1000,
    miningReadyToClaim: false,
    totalMiningSessionsClaimed: 0,
    channelJoinedSimulated: { community: false, updates: false },
    tasksClaimed: {
      community: false,
      updates: false,
      watch10Ads: false,
      claimMining: false
    },
    withdrawals: [],
    activePresetName: 'Original walkthrough',
    hasSeenWelcome: preserveWelcome
  };
}

const STORAGE_KEY = 'frogmint_gold_edition_v1';

class LocalDemoStorageService implements RewardsStorageService {
  loadState(): AppState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createPresetState('original', false);
        this.saveState(initial);
        return initial;
      }
      const parsed = JSON.parse(raw) as AppState;
      const currentUtcDay = getUtcDayKey();

      if (parsed.lastUtcDayKey !== currentUtcDay) {
        parsed.todayAds = 0;
        parsed.todayEarnings = 0;
        parsed.lastUtcDayKey = currentUtcDay;
      }

      if (
        parsed.miningEndTimestamp &&
        !parsed.miningReadyToClaim &&
        Date.now() >= parsed.miningEndTimestamp
      ) {
        parsed.miningReadyToClaim = true;
      }

      return parsed;
    } catch {
      return createPresetState('original', false);
    }
  }

  saveState(state: AppState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to persist state:', e);
    }
  }

  resetToPreset(preset: 'original' | 'mining_ready' | 'wallet_eligible'): AppState {
    const fresh = createPresetState(preset, true);
    this.saveState(fresh);
    return fresh;
  }
}

const storageService: RewardsStorageService = new LocalDemoStorageService();

// ============================================================================
// 3. ORIGINAL MINER FROG COIN ILLUSTRATION (Hero, Wallet & Badge Sizes)
// ============================================================================
interface FrogMinerCoinProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

const FrogMinerCoin: React.FC<FrogMinerCoinProps> = ({
  size = 180,
  animated = false,
  className = ''
}) => {
  // Unique gradient IDs per instance so multiple coins on screen never conflict
  const uid = useMemo(() => `fm-${Math.random().toString(36).slice(2, 8)}`, []);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="FrogMint Golden Miner Coin"
    >
      <defs>
        {/* Outer Gold Coin Rim Bevel */}
        <linearGradient id={`${uid}-rim`} x1="18%" y1="10%" x2="82%" y2="90%">
          <stop offset="0%" stopColor="#FFF3A1" />
          <stop offset="32%" stopColor="#FFDF18" />
          <stop offset="72%" stopColor="#D99100" />
          <stop offset="100%" stopColor="#8C5300" />
        </linearGradient>

        {/* Recessed Inner Coin Face */}
        <radialGradient id={`${uid}-face`} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFEA54" />
          <stop offset="55%" stopColor="#F5BD00" />
          <stop offset="100%" stopColor="#C47D00" />
        </radialGradient>

        {/* Inner Bevel Shadow Ring */}
        <linearGradient id={`${uid}-innerBevel`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#8A5000" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#FFDF18" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#FFF7BA" stopOpacity="0.7" />
        </linearGradient>

        {/* Frog Skin Gradient */}
        <radialGradient id={`${uid}-frogSkin`} cx="40%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#5BE37D" />
          <stop offset="60%" stopColor="#26A653" />
          <stop offset="100%" stopColor="#146933" />
        </radialGradient>

        {/* Frog Belly / Snout Highlight */}
        <linearGradient id={`${uid}-snout`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#A7F3B8" />
          <stop offset="100%" stopColor="#48C76A" />
        </linearGradient>

        {/* Miner Helmet Gradient */}
        <linearGradient id={`${uid}-helmet`} x1="25%" y1="10%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="45%" stopColor="#FFCE1B" />
          <stop offset="100%" stopColor="#B86E00" />
        </linearGradient>

        {/* Headlamp Beam */}
        <radialGradient id={`${uid}-lampGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#FFF394" />
          <stop offset="100%" stopColor="#FFDF18" stopOpacity="0" />
        </radialGradient>

        {/* Polished Specular Sweep */}
        <linearGradient id={`${uid}-sheen`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter id={`${uid}-shadow`} x="-12%" y="-12%" width="124%" height="128%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#090502" floodOpacity="0.65" />
        </filter>
      </defs>

      {/* Coin Base & Embossed Rim */}
      <g filter={`url(#${uid}-shadow)`}>
        {/* Outer Rim */}
        <circle cx="110" cy="110" r="100" fill={`url(#${uid}-rim)`} />
        {/* Top Rim Crisp Specular Edge */}
        <path
          d="M 32 68 A 96 96 0 0 1 188 68"
          stroke="#FFF9CC"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Recessed Inner Coin Disk */}
        <circle
          cx="110"
          cy="110"
          r="84"
          fill={`url(#${uid}-face)`}
          stroke={`url(#${uid}-innerBevel)`}
          strokeWidth="3.5"
        />
        {/* Subtle Embossed Coin Pips */}
        <circle cx="52" cy="145" r="4" fill="#B87300" opacity="0.45" />
        <circle cx="168" cy="142" r="3.5" fill="#B87300" opacity="0.4" />
        <circle cx="158" cy="70" r="3" fill="#FFF3A1" opacity="0.65" />
      </g>

      {/* Illustrated Miner Frog Character (With Optional Idle Breathing & Blink) */}
      <g className={animated ? 'frog-breathe-group' : undefined}>
        {/* Cast Shadow on Coin Face */}
        <ellipse cx="110" cy="166" rx="44" ry="10" fill="#8C5300" opacity="0.45" />

        {/* Frog Shoulders / Collar */}
        <path
          d="M 72 154 C 72 140 88 134 110 134 C 132 134 148 140 148 154 C 148 162 132 166 110 166 C 88 166 72 162 72 154 Z"
          fill="#1B7A3D"
          stroke="#0F4723"
          strokeWidth="3"
        />
        {/* Bandana / Scarf Accent */}
        <path
          d="M 79 144 Q 110 154 141 144 L 137 152 Q 110 161 83 152 Z"
          fill="#D9481E"
          stroke="#7A2209"
          strokeWidth="2"
        />

        {/* Frog Head Main Dome */}
        <path
          d="M 62 114 C 62 86 82 72 110 72 C 138 72 158 86 158 114 C 158 136 138 148 110 148 C 82 148 62 136 62 114 Z"
          fill={`url(#${uid}-frogSkin)`}
          stroke="#0F4723"
          strokeWidth="3.5"
        />

        {/* Lower Snout / Cheek Warmth */}
        <path
          d="M 70 118 C 70 106 88 100 110 100 C 132 100 150 106 150 118 C 150 134 132 144 110 144 C 88 144 70 134 70 118 Z"
          fill={`url(#${uid}-snout)`}
          opacity="0.65"
        />

        {/* Left & Right Eye Bumps */}
        <circle
          cx="84"
          cy="82"
          r="17"
          fill={`url(#${uid}-frogSkin)`}
          stroke="#0F4723"
          strokeWidth="3.5"
        />
        <circle
          cx="136"
          cy="82"
          r="17"
          fill={`url(#${uid}-frogSkin)`}
          stroke="#0F4723"
          strokeWidth="3.5"
        />

        {/* Eyes (Blinking Group) */}
        <g className={animated ? 'frog-eyes-group' : undefined}>
          {/* Left Eye Sclera & Pupil */}
          <circle cx="84" cy="82" r="11.5" fill="#FFFDF5" stroke="#0F4723" strokeWidth="2" />
          <circle cx="86" cy="82" r="6" fill="#16110A" />
          <circle cx="83.5" cy="79.5" r="2.4" fill="#FFFFFF" />

          {/* Right Eye Sclera & Pupil */}
          <circle cx="136" cy="82" r="11.5" fill="#FFFDF5" stroke="#0F4723" strokeWidth="2" />
          <circle cx="134" cy="82" r="6" fill="#16110A" />
          <circle cx="131.5" cy="79.5" r="2.4" fill="#FFFFFF" />
        </g>

        {/* Rosy Cheeks */}
        <ellipse cx="77" cy="116" rx="7" ry="4" fill="#FF8A65" opacity="0.55" />
        <ellipse cx="143" cy="116" rx="7" ry="4" fill="#FF8A65" opacity="0.55" />

        {/* Nostrils */}
        <circle cx="104" cy="107" r="2" fill="#0F4723" />
        <circle cx="116" cy="107" r="2" fill="#0F4723" />

        {/* Expressive Confident Smirk */}
        <path
          d="M 88 122 Q 110 135 132 121"
          stroke="#0F4723"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />

        {/* Small Miner's Helmet Perched Above Eyes */}
        <g>
          {/* Helmet Dome */}
          <path
            d="M 82 67 C 82 47 94 38 110 38 C 126 38 138 47 138 67 Z"
            fill={`url(#${uid}-helmet)`}
            stroke="#593200"
            strokeWidth="3"
          />
          {/* Helmet Center Ridge */}
          <path
            d="M 105 39 L 103 65 M 115 39 L 117 65"
            stroke="#8C5300"
            strokeWidth="2"
            opacity="0.55"
          />
          {/* Helmet Brim */}
          <path
            d="M 75 66 Q 110 73 145 66"
            stroke="#593200"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M 77 65 Q 110 71 143 65"
            stroke="#FFE566"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Headlamp Housing & Luminous Lens */}
          <circle cx="110" cy="54" r="11" fill={`url(#${uid}-lampGlow)`} />
          <circle
            cx="110"
            cy="54"
            r="7.5"
            fill="#FFFDF0"
            stroke="#593200"
            strokeWidth="2.5"
          />
          <circle cx="108" cy="52" r="2.2" fill="#FFDF18" />
        </g>
      </g>

      {/* Polished Diagonal Coin Glass Highlight */}
      <path
        d="M 46 62 A 84 84 0 0 1 158 42 L 130 92 A 40 40 0 0 0 68 96 Z"
        fill={`url(#${uid}-sheen)`}
        pointerEvents="none"
      />
    </svg>
  );
};

// ============================================================================
// 4. SHARED STATE STORE & REWARD CHOREOGRAPHY CONTEXT
// ============================================================================
interface RewardBurstEvent {
  id: number;
  amount: number;
}

interface AppContextValue {
  state: AppState;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  nowMs: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Reward particle & count-up trigger
  rewardBurst: RewardBurstEvent | null;
  displayBalance: number;
  recentGainBadge: number | null;

  // Actions
  completeDemoAd: () => boolean;
  claimMiningSession: () => boolean;
  startNextMiningSession: () => void;
  simulateChannelJoin: (channelKey: 'community' | 'updates') => void;
  claimTaskReward: (taskId: 'community' | 'updates' | 'watch10Ads' | 'claimMining') => boolean;
  submitDemoWithdrawal: (amount: number) => boolean;
  loadDemoPreset: (preset: 'original' | 'mining_ready' | 'wallet_eligible') => void;
  dismissWelcomeScreen: () => void;

  // Modals
  isAdModalOpen: boolean;
  openAdModal: () => void;
  closeAdModal: () => void;
  activeChannelModal: 'community' | 'updates' | null;
  setActiveChannelModal: (ch: 'community' | 'updates' | null) => void;
  isProfileSheetOpen: boolean;
  setIsProfileSheetOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useAppStore = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
};

function formatPoints(num: number): string {
  return num.toLocaleString('en-US');
}

function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0')
  ].join(':');
}

// ============================================================================
// 5. OPENING EXPERIENCE (First-Launch Splash & Channel Welcome)
// ============================================================================

// 5A. First-Launch Animated Splash Screen
const SplashLaunchScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 900;

    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete();
    };

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(intervalId);
        window.setTimeout(finish, 120);
      }
    }, 30);

    const failsafeId = window.setTimeout(finish, 1400);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(failsafeId);
    };
  }, [onComplete]);

  const rimRadius = 104;
  const rimCircumference = 2 * Math.PI * rimRadius;
  const dashOffset = rimCircumference * (1 - progress / 100);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#120D07] text-[#FFF4D9] px-6 select-none">
      {/* Ambient Amber Spotlight */}
      <div
        className="pointer-events-none absolute w-[320px] h-[320px] rounded-full bg-[#FFDF18]/18 blur-[72px]"
        aria-hidden="true"
      />

      {/* Centered Mascot Coin with Traveling Rim Light */}
      <div className="relative flex items-center justify-center mb-6">
        <svg className="w-[228px] h-[228px] -rotate-90" viewBox="0 0 228 228">
          <circle
            cx="114"
            cy="114"
            r={rimRadius}
            stroke="#3B2912"
            strokeWidth="3"
            fill="none"
          />
          <circle
            cx="114"
            cy="114"
            r={rimRadius}
            stroke="#FFDF18"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={rimCircumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute">
          <FrogMinerCoin size={184} animated={false} />
        </div>
      </div>

      {/* Wordmark Reveal */}
      <h1
        className="text-3xl font-black tracking-tight text-[#FFF4D9] mb-1.5"
        style={{ fontFamily: "'Nunito', sans-serif" }}
      >
        FROGMINT
      </h1>
      <p className="text-xs text-[#D5C4A4] mb-6">Warming up the vault...</p>

      {/* Progress Bar */}
      <div className="w-48 h-2 rounded-full bg-[#281C10] border border-[#59401D] overflow-hidden mb-2">
        <div
          className="h-full bg-gradient-to-r from-[#E09F14] to-[#FFDF18] transition-all duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>
      <span className="text-xs font-extrabold text-[#FFDF18] tabular-nums">{progress}%</span>

      <div className="absolute bottom-8 text-[11px] tracking-[0.22em] uppercase text-[#9E8A68] font-semibold">
        MINE · INVITE · EARN PTS
      </div>
    </div>
  );
};

// 5B. First-Time Channel Welcome Screen
const ChannelWelcomeScreen: React.FC = () => {
  const { state, setActiveChannelModal, dismissWelcomeScreen } = useAppStore();

  const communityJoined = state.channelJoinedSimulated.community;
  const updatesJoined = state.channelJoinedSimulated.updates;

  return (
    <div className="min-h-screen w-full bg-[#120D07] text-[#FFF4D9] flex flex-col justify-between px-4 py-6 relative overflow-hidden">
      {/* Ambient Amber Spotlight */}
      <div
        className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 w-[300px] h-[300px] rounded-full bg-[#FFDF18]/14 blur-[70px]"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center text-center pt-2">
        {/* Mascot Above Heading */}
        <FrogMinerCoin size={136} animated />

        <h1
          className="text-2xl font-black text-[#FFF4D9] mt-4 tracking-tight"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          Welcome to FrogMint
        </h1>
        <p className="text-sm text-[#D5C4A4] mt-1.5 max-w-[300px] leading-relaxed">
          Join our official channels for +500 PTS each, or jump straight into the interactive client demo.
        </p>

        {/* Two Horizontal Community Rows */}
        <div className="w-full space-y-3 mt-6 text-left">
          {/* Channel 1 */}
          <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
                <FrogMinerCoin size={34} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#FFF4D9] truncate">
                  {APP_CONFIG.channels.community.shortTitle}
                </div>
                <div className="text-xs font-semibold text-[#FFDF18] mt-0.5">
                  +{APP_CONFIG.channels.community.reward} {APP_CONFIG.pointLabel}
                </div>
              </div>
            </div>

            {communityJoined ? (
              <span className="min-h-[40px] px-3.5 rounded-xl bg-[#1A120A] border border-[#59401D] text-[#FFDF18] text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                <Check className="w-4 h-4" />
                Joined
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setActiveChannelModal('community')}
                className="btn-gold-3d min-h-[40px] px-4 rounded-xl text-xs font-black shrink-0"
              >
                Join
              </button>
            )}
          </div>

          {/* Channel 2 */}
          <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
                <FrogMinerCoin size={34} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#FFF4D9] truncate">
                  {APP_CONFIG.channels.updates.shortTitle}
                </div>
                <div className="text-xs font-semibold text-[#FFDF18] mt-0.5">
                  +{APP_CONFIG.channels.updates.reward} {APP_CONFIG.pointLabel}
                </div>
              </div>
            </div>

            {updatesJoined ? (
              <span className="min-h-[40px] px-3.5 rounded-xl bg-[#1A120A] border border-[#59401D] text-[#FFDF18] text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                <Check className="w-4 h-4" />
                Joined
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setActiveChannelModal('updates')}
                className="btn-gold-3d min-h-[40px] px-4 rounded-xl text-xs font-black shrink-0"
              >
                Join
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Actions: Wide Continue + Explore Demo */}
      <div className="relative z-10 space-y-2.5 pt-6">
        <button
          type="button"
          onClick={dismissWelcomeScreen}
          className="btn-gold-3d w-full min-h-[50px] rounded-2xl text-base font-black flex items-center justify-center"
        >
          Continue
        </button>

        <button
          type="button"
          onClick={dismissWelcomeScreen}
          className="w-full min-h-[44px] rounded-2xl bg-[#281C10]/80 border border-[#59401D] text-[#D5C4A4] hover:text-[#FFF4D9] text-xs font-bold transition-colors"
        >
          Explore demo
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 6. MODALS & OVERLAYS (Ad Simulation, Channel Preview, Profile & Presets)
// ============================================================================

// 6A. Demo Ad Simulation Modal
const AdSimulationModal: React.FC = () => {
  const { isAdModalOpen, closeAdModal, completeDemoAd, showToast } = useAppStore();
  const [secondsLeft, setSecondsLeft] = useState(APP_CONFIG.adDurationSeconds);
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    if (!isAdModalOpen) {
      setSecondsLeft(APP_CONFIG.adDurationSeconds);
      setIsCompleting(false);
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isAdModalOpen]);

  if (!isAdModalOpen) return null;

  const isFinished = secondsLeft === 0;
  const progressPct =
    ((APP_CONFIG.adDurationSeconds - secondsLeft) / APP_CONFIG.adDurationSeconds) * 100;

  const handleClaimAndClose = () => {
    if (isCompleting || !isFinished) return;
    setIsCompleting(true);
    const success = completeDemoAd();
    if (success) {
      showToast(`+${APP_CONFIG.adRewardAmount} ${APP_CONFIG.pointLabel} added`);
    }
    closeAdModal();
  };

  const handleEarlyClose = () => {
    closeAdModal();
    showToast('Ad closed early · 0 PTS awarded');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-modal-title"
    >
      <div className="w-full max-w-[360px] rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14),0_20px_40px_rgba(0,0,0,0.75)] p-5 text-[#FFF4D9]">
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1A120A] text-[#FFDF18] border border-[#59401D]">
            <Sparkles className="w-3.5 h-3.5" />
            Sponsored Ad Simulation
          </span>
          <button
            type="button"
            onClick={handleEarlyClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#D5C4A4] hover:text-[#FFF4D9] hover:bg-[#1A120A]"
            aria-label="Close ad early"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-[20px] bg-[#1A120A] border border-[#59401D] p-5 mb-4 text-center">
          <div className="mx-auto mb-3 flex justify-center">
            <FrogMinerCoin size={84} animated />
          </div>
          <h3
            id="ad-modal-title"
            className="text-lg font-black text-[#FFF4D9] mb-1"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            FrogMint Vault Boost
          </h3>
          <p className="text-xs text-[#D5C4A4] leading-relaxed mb-4">
            Demo sponsor placement. Finish the short countdown to credit{' '}
            <span className="text-[#FFDF18] font-bold">
              +{APP_CONFIG.adRewardAmount} {APP_CONFIG.pointLabel}
            </span>
            .
          </p>

          <div className="w-full h-2.5 rounded-full bg-[#120D07] border border-[#3E2C14] overflow-hidden mb-2">
            <div
              className="h-full bg-gradient-to-r from-[#E09F14] to-[#FFDF18] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#D5C4A4] tabular-nums">
            <span>{isFinished ? 'Reward ready' : 'Watching sponsor spot...'}</span>
            <span className="font-bold text-[#FFDF18]">
              {isFinished ? '00:00' : `00:0${secondsLeft}`}
            </span>
          </div>
        </div>

        {isFinished ? (
          <button
            type="button"
            disabled={isCompleting}
            onClick={handleClaimAndClose}
            className="btn-gold-3d w-full min-h-[48px] rounded-2xl text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CheckCircle2 className="w-5 h-5" />
            Claim +{APP_CONFIG.adRewardAmount} {APP_CONFIG.pointLabel}
          </button>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded-2xl bg-[#1A120A] border border-[#59401D] text-[#A89474] font-bold text-sm flex items-center justify-center gap-2 cursor-not-allowed tabular-nums"
            >
              <Clock className="w-4 h-4 text-[#FFDF18]" />
              Reward unlocks in {secondsLeft}s...
            </button>
            <p className="text-[11px] text-center text-[#A89474]">
              Closing early grants 0 {APP_CONFIG.pointLabel}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// 6B. Local Channel Preview Modal
const ChannelPreviewModal: React.FC = () => {
  const { activeChannelModal, setActiveChannelModal, state, simulateChannelJoin, showToast } =
    useAppStore();

  if (!activeChannelModal) return null;

  const channel = APP_CONFIG.channels[activeChannelModal];
  const alreadyJoined = state.channelJoinedSimulated[activeChannelModal];

  const handleSimulateJoin = () => {
    simulateChannelJoin(activeChannelModal);
    setActiveChannelModal(null);
    showToast(`Joined ${channel.handle} · +${channel.reward} ${APP_CONFIG.pointLabel} unlocked!`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-modal-title"
    >
      <div className="w-full max-w-[380px] rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14),0_20px_40px_rgba(0,0,0,0.75)] p-5 text-[#FFF4D9]">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold uppercase tracking-wider text-[#D5C4A4]">
            Channel Preview
          </span>
          <button
            type="button"
            onClick={() => setActiveChannelModal(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#D5C4A4] hover:text-[#FFF4D9] hover:bg-[#1A120A]"
            aria-label="Close channel preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#1A120A] border border-[#59401D] mb-4">
          <FrogMinerCoin size={48} />
          <div className="min-w-0">
            <h3
              id="channel-modal-title"
              className="text-base font-black text-[#FFF4D9] truncate"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              {channel.handle}
            </h3>
            <p className="text-xs text-[#D5C4A4]">{channel.subscribers}</p>
          </div>
        </div>

        <p className="text-sm text-[#FFF4D9]/90 leading-relaxed mb-3">{channel.description}</p>

        <div className="rounded-2xl bg-[#120D07] border border-[#3E2C14] p-3.5 mb-5">
          <div className="text-[11px] font-extrabold text-[#FFDF18] uppercase tracking-wider mb-1">
            Pinned Post
          </div>
          <p className="text-xs text-[#D5C4A4] leading-relaxed">{channel.pinnedMessage}</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleSimulateJoin}
            className="btn-gold-3d w-full min-h-[48px] rounded-2xl text-sm font-black flex items-center justify-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            {alreadyJoined ? 'Joined · Return' : 'Simulate join'}
          </button>
          <button
            type="button"
            onClick={() => setActiveChannelModal(null)}
            className="w-full min-h-[44px] rounded-2xl bg-[#1A120A] border border-[#59401D] text-[#D5C4A4] font-bold text-sm hover:text-[#FFF4D9]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// 6C. Profile & Demo Scenarios Sheet (Plus Bot & Handoff Instructions)
const ProfileAndPresetsSheet: React.FC = () => {
  const { isProfileSheetOpen, setIsProfileSheetOpen, state, loadDemoPreset } = useAppStore();
  const [pendingPreset, setPendingPreset] = useState<
    'original' | 'mining_ready' | 'wallet_eligible' | null
  >(null);
  const [activeDocTab, setActiveDocTab] = useState<'presets' | 'bot' | 'handoff'>('presets');

  if (!isProfileSheetOpen) return null;

  const presets: Array<{
    id: 'original' | 'mining_ready' | 'wallet_eligible';
    title: string;
    subtitle: string;
    badge: string;
  }> = [
    {
      id: 'original',
      title: 'Original walkthrough',
      subtitle: '5,100 PTS, 1 ad watched today and ~23h remaining on mining.',
      badge: 'Default'
    },
    {
      id: 'mining_ready',
      title: 'Mining ready',
      subtitle: 'Completed session with 1,000 PTS ready to claim.',
      badge: 'Claim Demo'
    },
    {
      id: 'wallet_eligible',
      title: 'Wallet eligible',
      subtitle: '52,000 PTS, 30 lifetime ads and sample receiving account.',
      badge: 'Payout Demo'
    }
  ];

  const handleConfirmPreset = () => {
    if (!pendingPreset) return;
    loadDemoPreset(pendingPreset);
    setPendingPreset(null);
    setIsProfileSheetOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-sheet-title"
    >
      <div className="w-full max-w-[420px] max-h-[88vh] flex flex-col rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14),0_24px_48px_rgba(0,0,0,0.85)] text-[#FFF4D9] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3.5 border-b border-[#3F2D15]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#1A120A] border-2 border-[#FFDF18] flex items-center justify-center overflow-hidden">
              <FrogMinerCoin size={36} />
            </div>
            <div>
              <h2
                id="profile-sheet-title"
                className="text-base font-black text-[#FFF4D9]"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                {APP_CONFIG.playerProfile.displayName}
              </h2>
              <p className="text-xs text-[#D5C4A4]">Scenario: {state.activePresetName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingPreset(null);
              setIsProfileSheetOpen(false);
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#D5C4A4] hover:text-[#FFF4D9] hover:bg-[#1A120A]"
            aria-label="Close profile menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-1.5 px-5 pt-3 pb-2.5 bg-[#1E140B]">
          <button
            type="button"
            onClick={() => {
              setPendingPreset(null);
              setActiveDocTab('presets');
            }}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-extrabold transition-colors ${
              activeDocTab === 'presets'
                ? 'bg-[#FFDF18] text-[#1A1105]'
                : 'bg-[#281C10] border border-[#59401D] text-[#D5C4A4] hover:text-[#FFF4D9]'
            }`}
          >
            Demo scenarios
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingPreset(null);
              setActiveDocTab('bot');
            }}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-extrabold transition-colors ${
              activeDocTab === 'bot'
                ? 'bg-[#FFDF18] text-[#1A1105]'
                : 'bg-[#281C10] border border-[#59401D] text-[#D5C4A4] hover:text-[#FFF4D9]'
            }`}
          >
            Telegram Bot
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingPreset(null);
              setActiveDocTab('handoff');
            }}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-extrabold transition-colors ${
              activeDocTab === 'handoff'
                ? 'bg-[#FFDF18] text-[#1A1105]'
                : 'bg-[#281C10] border border-[#59401D] text-[#D5C4A4] hover:text-[#FFF4D9]'
            }`}
          >
            Setup Guide
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {activeDocTab === 'presets' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h3
                    className="text-sm font-black text-[#FFF4D9]"
                    style={{ fontFamily: "'Nunito', sans-serif" }}
                  >
                    Demo scenarios
                  </h3>
                  <p className="text-xs text-[#D5C4A4]">
                    Switch game states cleanly during a live client walkthrough.
                  </p>
                </div>
                <RotateCcw className="w-4 h-4 text-[#FFDF18]" />
              </div>

              {pendingPreset ? (
                <div className="rounded-2xl bg-[#1A120A] border border-[#FFDF18]/50 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-[#FFDF18] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-[#FFF4D9]">
                        Switch to “{presets.find((p) => p.id === pendingPreset)?.title}”?
                      </h4>
                      <p className="text-xs text-[#D5C4A4] mt-1 leading-relaxed">
                        Current demo balances, tasks, and withdrawal requests will be replaced by this preset.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmPreset}
                      className="btn-gold-3d flex-1 min-h-[44px] rounded-xl text-xs font-black"
                    >
                      Confirm Switch
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingPreset(null)}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#281C10] border border-[#59401D] text-[#FFF4D9] font-bold text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {presets.map((preset) => {
                    const isCurrent = state.activePresetName === preset.title;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setPendingPreset(preset.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all min-h-[68px] ${
                          isCurrent
                            ? 'bg-[#332313] border-[#FFDF18]'
                            : 'bg-[#1A120A] border-[#59401D] hover:border-[#8C642E]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-extrabold text-[#FFF4D9]">
                            {preset.title}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              isCurrent
                                ? 'bg-[#FFDF18] text-[#1A1105]'
                                : 'bg-[#281C10] text-[#D5C4A4] border border-[#59401D]'
                            }`}
                          >
                            {isCurrent ? 'Active' : preset.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#D5C4A4] leading-relaxed">{preset.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeDocTab === 'bot' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-[#FFF4D9]">
                <Terminal className="w-4 h-4 text-[#FFDF18]" />
                Companion Bot (`bot/index.ts`)
              </div>
              <p className="text-xs text-[#D5C4A4] leading-relaxed">
                Reads <code className="text-[#FFDF18]">BOT_TOKEN</code> and{' '}
                <code className="text-[#FFDF18]">MINI_APP_URL</code> from server environment
                variables only.
              </p>
              <pre className="p-3.5 rounded-2xl bg-[#120D07] border border-[#59401D] text-[11px] text-[#FFF4D9] overflow-x-auto leading-relaxed font-mono">
{`// bot/index.ts
import { Bot, InlineKeyboard } from 'grammy';

const BOT_TOKEN = process.env.BOT_TOKEN;
const MINI_APP_URL = process.env.MINI_APP_URL;

if (!BOT_TOKEN || !MINI_APP_URL) {
  throw new Error('Set BOT_TOKEN and MINI_APP_URL');
}

const bot = new Bot(BOT_TOKEN);

bot.command('start', async (ctx) => {
  const kb = new InlineKeyboard().webApp(
    'Open FrogMint',
    MINI_APP_URL
  );
  await ctx.reply(
    'Welcome to FrogMint! Tap below to open the Mini App and mine PTS.',
    { reply_markup: kb }
  );
});

bot.start();`}
              </pre>
            </div>
          )}

          {activeDocTab === 'handoff' && (
            <div className="space-y-3 text-xs text-[#D5C4A4] leading-relaxed">
              <div className="flex items-center gap-2 text-sm font-black text-[#FFF4D9]">
                <FileText className="w-4 h-4 text-[#FFDF18]" />
                Hosting & Production Handoff
              </div>
              <div className="p-3 rounded-2xl bg-[#1A120A] border border-[#59401D] space-y-1.5">
                <p className="font-bold text-[#FFF4D9]">1. Hosting the Demo</p>
                <p>
                  Build with <code className="text-[#FFDF18]">npm run build</code> and host{' '}
                  <code className="text-[#FFDF18]">dist/</code> on any HTTPS static host (Vercel,
                  Cloudflare Pages, Netlify). The standalone URL runs immediately with zero login.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#1A120A] border border-[#59401D] space-y-1.5">
                <p className="font-bold text-[#FFF4D9]">2. Connecting @BotFather</p>
                <p>
                  Run <code className="text-[#FFDF18]">/newbot</code> in Telegram, configure the Web
                  App URL to your HTTPS link, and launch <code className="text-[#FFDF18]">bot/index.ts</code>{' '}
                  with <code className="text-[#FFDF18]">BOT_TOKEN</code> &{' '}
                  <code className="text-[#FFDF18]">MINI_APP_URL</code>.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#1A120A] border border-[#59401D] space-y-1.5">
                <p className="font-bold text-[#FFF4D9]">3. Replacing Demo State</p>
                <p>
                  Swap <code className="text-[#FFDF18]">LocalDemoStorageService</code> with a backend
                  adapter that validates <code className="text-[#FFDF18]">Telegram.WebApp.initData</code>{' '}
                  HMAC signatures, stores balances in PostgreSQL, verifies channel joins via{' '}
                  <code className="text-[#FFDF18]">getChatMember</code>, and enforces idempotency keys.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. FIVE MAIN SCREENS (HOME, TASKS, INVITE, TOP, WALLET)
// ============================================================================

// 7A. HOME SCREEN (Signature Hero Screen)
const HomeScreen: React.FC = () => {
  const {
    state,
    nowMs,
    openAdModal,
    claimMiningSession,
    startNextMiningSession,
    showToast
  } = useAppStore();

  const [justCompletedRingFlash, setJustCompletedRingFlash] = useState(false);
  const prevMiningReadyRef = useRef(state.miningReadyToClaim);

  const dailyLimitReached = state.todayAds >= APP_CONFIG.dailyAdLimit;

  // Mining State & Arc Math
  const isMiningActive =
    Boolean(state.miningEndTimestamp) &&
    !state.miningReadyToClaim &&
    nowMs < (state.miningEndTimestamp || 0);

  const isMiningReady =
    state.miningReadyToClaim ||
    (Boolean(state.miningEndTimestamp) && nowMs >= (state.miningEndTimestamp || 0));

  // Trigger single ring completion brightness flash when session finishes
  useEffect(() => {
    if (isMiningReady && !prevMiningReadyRef.current) {
      setJustCompletedRingFlash(true);
      const t = setTimeout(() => setJustCompletedRingFlash(false), 900);
      return () => clearTimeout(t);
    }
    prevMiningReadyRef.current = isMiningReady;
  }, [isMiningReady]);

  const msRemaining =
    state.miningEndTimestamp && isMiningActive
      ? Math.max(0, state.miningEndTimestamp - nowMs)
      : 0;

  const miningProgress = isMiningReady
    ? 1
    : isMiningActive
    ? Math.min(
        1,
        Math.max(
          0,
          (APP_CONFIG.miningSessionDurationMs - msRemaining) /
            APP_CONFIG.miningSessionDurationMs
        )
      )
    : 0;

  // Progress Ring SVG Geometry (236x236 viewBox around 188px coin)
  const ringSize = 236;
  const ringCenter = ringSize / 2;
  const trackRadius = 106;
  const innerDottedRadius = 96;
  const circumference = 2 * Math.PI * trackRadius;
  const strokeDashoffset = circumference * (1 - miningProgress);

  // Leading edge amber glint position on the circular arc
  const angleRad = (miningProgress * 360 - 90) * (Math.PI / 180);
  const glintX = ringCenter + trackRadius * Math.cos(angleRad);
  const glintY = ringCenter + trackRadius * Math.sin(angleRad);

  const handleClaimMining = () => {
    const ok = claimMiningSession();
    if (ok) {
      showToast(`+${formatPoints(APP_CONFIG.miningSessionReward)} ${APP_CONFIG.pointLabel} claimed!`);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Large Mining Hero Card */}
      <section
        aria-label="Daily mining hero"
        className={`relative overflow-hidden rounded-[24px] bg-[#281C10] border transition-all duration-500 shadow-[inset_0_1px_0_rgba(255,244,217,0.14),0_14px_30px_rgba(0,0,0,0.5)] px-4 pt-4 pb-4 flex flex-col items-center text-center ${
          justCompletedRingFlash
            ? 'border-[#FFDF18] shadow-[0_0_28px_rgba(255,223,24,0.35)]'
            : 'border-[#59401D]'
        }`}
      >
        {/* Soft Amber Spotlight Behind Coin */}
        <div
          className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-[230px] h-[230px] rounded-full bg-[#FFDF18]/18 blur-[44px]"
          aria-hidden="true"
        />

        {/* Centered Frog Coin + Luminous Golden Progress Ring */}
        <div className="relative w-[224px] h-[224px] sm:w-[236px] sm:h-[236px] flex items-center justify-center">
          <svg
            className="w-full h-full overflow-visible"
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="goldArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFE95C" />
                <stop offset="55%" stopColor="#FFDF18" />
                <stop offset="100%" stopColor="#E69500" />
              </linearGradient>
              <filter id="arcGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer Bronze Track */}
            <circle
              cx={ringCenter}
              cy={ringCenter}
              r={trackRadius}
              stroke="#3F2B13"
              strokeWidth="11"
              fill="none"
            />
            <circle
              cx={ringCenter}
              cy={ringCenter}
              r={trackRadius}
              stroke="#59401D"
              strokeWidth="1"
              fill="none"
              opacity="0.7"
            />

            {/* Fine Dotted Inner Rim */}
            <circle
              cx={ringCenter}
              cy={ringCenter}
              r={innerDottedRadius}
              stroke="#8C642E"
              strokeWidth="2"
              strokeDasharray="2.5 5.5"
              fill="none"
              opacity="0.8"
            />

            {/* Luminous Golden Progress Arc */}
            {miningProgress > 0 && (
              <g transform={`rotate(-90 ${ringCenter} ${ringCenter})`}>
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={trackRadius}
                  stroke="url(#goldArcGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  filter="url(#arcGlow)"
                />
              </g>
            )}

            {/* Leading Edge Amber Glint */}
            {miningProgress > 0.01 && miningProgress < 0.999 && (
              <g>
                <circle cx={glintX} cy={glintY} r="9" fill="#FFDF18" opacity="0.35" />
                <circle cx={glintX} cy={glintY} r="4.5" fill="#FFFBE0" />
              </g>
            )}
          </svg>

          {/* Center Mascot Coin (184px inside ring) */}
          <div className="absolute inset-0 flex items-center justify-center">
            <FrogMinerCoin size={178} animated />
          </div>
        </div>

        {/* Oversized Gold HH:MM:SS Countdown */}
        <div
          className="mt-2 text-[44px] leading-none font-black tracking-tight text-[#FFDF18] tabular-nums drop-shadow-[0_2px_10px_rgba(255,223,24,0.22)]"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          {isMiningReady ? '00:00:00' : isMiningActive ? formatCountdown(msRemaining) : '24:00:00'}
        </div>

        {/* Sub-caption */}
        <p className="mt-1.5 text-xs font-semibold text-[#D5C4A4]">
          <span className="text-[#FFF4D9] font-bold">
            {formatPoints(APP_CONFIG.miningSessionReward)} {APP_CONFIG.pointLabel}
          </span>{' '}
          at session completion
        </p>

        {/* Bottom Card Status / Action */}
        <div className="w-full mt-3.5">
          {isMiningReady ? (
            <button
              type="button"
              onClick={handleClaimMining}
              className="btn-gold-3d w-full min-h-[48px] rounded-2xl text-base font-black flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Claim {formatPoints(APP_CONFIG.miningSessionReward)} {APP_CONFIG.pointLabel}
            </button>
          ) : isMiningActive ? (
            <div className="w-full min-h-[44px] rounded-2xl bg-[#1A120A] border border-[#59401D] px-4 flex items-center justify-center gap-2 text-xs font-bold text-[#D5C4A4]">
              <Clock className="w-4 h-4 text-[#FFDF18]" />
              <span>Mining in progress</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={startNextMiningSession}
              className="btn-gold-3d w-full min-h-[48px] rounded-2xl text-sm font-black flex items-center justify-center gap-2"
            >
              <Pickaxe className="w-4 h-4" />
              Start next session
            </button>
          )}
        </div>
      </section>

      {/* Three Compact Stats Row (Reference-inspired 3-column cocoa tiles) */}
      <section aria-label="Session statistics" className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[20px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.1)] p-2.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5C4A4]">
            Today’s PTS
          </div>
          <div
            className="text-base font-black text-[#FFF4D9] tabular-nums mt-0.5"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            +{formatPoints(state.todayEarnings)}
          </div>
        </div>

        <div className="rounded-[20px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.1)] p-2.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5C4A4]">
            Ads Today
          </div>
          <div
            className="text-base font-black text-[#FFDF18] tabular-nums mt-0.5"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            {state.todayAds}/{APP_CONFIG.dailyAdLimit}
          </div>
        </div>

        <div className="rounded-[20px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.1)] p-2.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5C4A4]">
            Lifetime Ads
          </div>
          <div
            className="text-base font-black text-[#FFF4D9] tabular-nums mt-0.5"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            {formatPoints(state.lifetimeAds)}
          </div>
        </div>
      </section>

      {/* Wide Primary Ad Action Button */}
      <section aria-label="Watch demo ad">
        <button
          type="button"
          disabled={dailyLimitReached}
          onClick={openAdModal}
          className={`w-full min-h-[52px] rounded-2xl text-base font-black flex items-center justify-center gap-2.5 ${
            dailyLimitReached
              ? 'bg-[#281C10] border border-[#59401D] text-[#8E7A5B] cursor-not-allowed'
              : 'btn-gold-3d'
          }`}
        >
          <Play className="w-5 h-5 fill-current" />
          <span>
            {dailyLimitReached
              ? `Daily limit reached · Resets in ${getTimeUntilNextUtcMidnight()}`
              : `Watch demo ad · +${APP_CONFIG.adRewardAmount} ${APP_CONFIG.pointLabel}`}
          </span>
        </button>
      </section>
    </div>
  );
};

// 7B. TASKS SCREEN
const TasksScreen: React.FC = () => {
  const { state, setActiveChannelModal, claimTaskReward, openAdModal, showToast } = useAppStore();

  const dailyLimitReached = state.todayAds >= APP_CONFIG.dailyAdLimit;
  const remainingAdsToday = Math.max(0, APP_CONFIG.dailyAdLimit - state.todayAds);

  const communityStatus: TaskStatus = state.tasksClaimed.community
    ? 'claimed'
    : state.channelJoinedSimulated.community
    ? 'claimable'
    : 'locked';

  const updatesStatus: TaskStatus = state.tasksClaimed.updates
    ? 'claimed'
    : state.channelJoinedSimulated.updates
    ? 'claimable'
    : 'locked';

  const watch10AdsStatus: TaskStatus = state.tasksClaimed.watch10Ads
    ? 'claimed'
    : state.lifetimeAds >= APP_CONFIG.activityTasks.watch10Ads.target
    ? 'claimable'
    : 'locked';

  const miningMilestoneStatus: TaskStatus = state.tasksClaimed.claimMining
    ? 'claimed'
    : state.totalMiningSessionsClaimed >= 1
    ? 'claimable'
    : 'locked';

  const completedCount = [
    communityStatus === 'claimed',
    updatesStatus === 'claimed',
    watch10AdsStatus === 'claimed',
    miningMilestoneStatus === 'claimed'
  ].filter(Boolean).length;

  const handleClaim = (
    taskId: 'community' | 'updates' | 'watch10Ads' | 'claimMining',
    reward: number
  ) => {
    const ok = claimTaskReward(taskId);
    if (ok) {
      showToast(`+${formatPoints(reward)} ${APP_CONFIG.pointLabel} claimed!`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Screen Heading + Summary */}
      <div className="flex items-end justify-between">
        <div>
          <h1
            className="text-2xl font-black text-[#FFF4D9] tracking-tight"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            Tasks
          </h1>
          <p className="text-xs text-[#D5C4A4] mt-0.5">
            {completedCount} of 4 milestones completed ·{' '}
            <span className="text-[#FFDF18] font-bold tabular-nums">
              {formatPoints(state.taskRewardsTotal)} {APP_CONFIG.pointLabel}
            </span>{' '}
            earned
          </p>
        </div>
      </div>

      {/* Compact Featured Demo Ad Row (Inspired by Reference "Sponsored ad" card) */}
      <section
        aria-label="Sponsored demo ad"
        className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14)] p-3.5 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
            <Play className="w-5 h-5 text-[#FFDF18] fill-current" />
          </div>
          <div className="min-w-0">
            <div
              className="text-sm font-black text-[#FFF4D9]"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              Demo ad boost
            </div>
            <div className="text-xs text-[#D5C4A4] tabular-nums mt-0.5">
              +{APP_CONFIG.adRewardAmount} {APP_CONFIG.pointLabel} per ad · {remainingAdsToday} left
              today
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={dailyLimitReached}
          onClick={openAdModal}
          className={`min-h-[44px] px-4 rounded-xl text-xs font-black shrink-0 ${
            dailyLimitReached
              ? 'bg-[#1A120A] border border-[#59401D] text-[#8E7A5B] cursor-not-allowed'
              : 'btn-gold-3d'
          }`}
        >
          {dailyLimitReached ? 'Cap Hit' : 'Watch'}
        </button>
      </section>

      {/* Four Milestones List */}
      <section className="space-y-3" aria-label="Milestone tasks">
        {/* 1. Join Community Channel */}
        <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
              {communityStatus === 'locked' ? (
                <Lock className="w-4 h-4 text-[#FFDF18]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#FFDF18]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#FFF4D9] truncate">
                {APP_CONFIG.channels.community.title}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-xs">
                <span className="font-bold text-[#FFDF18]">
                  +{APP_CONFIG.channels.community.reward} {APP_CONFIG.pointLabel}
                </span>
                <span className="text-[#D5C4A4] tabular-nums">
                  · {communityStatus === 'locked' ? '0/1' : '1/1'}
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {communityStatus === 'claimed' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#9E8A68] text-xs font-extrabold">
                <Check className="w-3.5 h-3.5 text-[#FFDF18]" />
                Claimed
              </span>
            )}
            {communityStatus === 'claimable' && (
              <button
                type="button"
                onClick={() => handleClaim('community', APP_CONFIG.channels.community.reward)}
                className="btn-gold-3d min-h-[44px] px-4 rounded-xl text-xs font-black"
              >
                Claim
              </button>
            )}
            {communityStatus === 'locked' && (
              <button
                type="button"
                onClick={() => setActiveChannelModal('community')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#59401D] hover:border-[#FFDF18]/60 text-[#FFF4D9] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                Locked
                <ExternalLink className="w-3.5 h-3.5 text-[#FFDF18]" />
              </button>
            )}
          </div>
        </div>

        {/* 2. Join Updates Channel */}
        <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
              {updatesStatus === 'locked' ? (
                <Lock className="w-4 h-4 text-[#FFDF18]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#FFDF18]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#FFF4D9] truncate">
                {APP_CONFIG.channels.updates.title}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-xs">
                <span className="font-bold text-[#FFDF18]">
                  +{APP_CONFIG.channels.updates.reward} {APP_CONFIG.pointLabel}
                </span>
                <span className="text-[#D5C4A4] tabular-nums">
                  · {updatesStatus === 'locked' ? '0/1' : '1/1'}
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {updatesStatus === 'claimed' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#9E8A68] text-xs font-extrabold">
                <Check className="w-3.5 h-3.5 text-[#FFDF18]" />
                Claimed
              </span>
            )}
            {updatesStatus === 'claimable' && (
              <button
                type="button"
                onClick={() => handleClaim('updates', APP_CONFIG.channels.updates.reward)}
                className="btn-gold-3d min-h-[44px] px-4 rounded-xl text-xs font-black"
              >
                Claim
              </button>
            )}
            {updatesStatus === 'locked' && (
              <button
                type="button"
                onClick={() => setActiveChannelModal('updates')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#59401D] hover:border-[#FFDF18]/60 text-[#FFF4D9] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                Locked
                <ExternalLink className="w-3.5 h-3.5 text-[#FFDF18]" />
              </button>
            )}
          </div>
        </div>

        {/* 3. Complete 10 demo ads */}
        <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
              {watch10AdsStatus === 'locked' ? (
                <Lock className="w-4 h-4 text-[#FFDF18]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#FFDF18]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#FFF4D9] truncate">
                {APP_CONFIG.activityTasks.watch10Ads.title}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-xs">
                <span className="font-bold text-[#FFDF18]">
                  +{APP_CONFIG.activityTasks.watch10Ads.reward} {APP_CONFIG.pointLabel}
                </span>
                <span className="text-[#D5C4A4] tabular-nums">
                  · {Math.min(state.lifetimeAds, 10)}/10
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {watch10AdsStatus === 'claimed' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#9E8A68] text-xs font-extrabold">
                <Check className="w-3.5 h-3.5 text-[#FFDF18]" />
                Claimed
              </span>
            )}
            {watch10AdsStatus === 'claimable' && (
              <button
                type="button"
                onClick={() => handleClaim('watch10Ads', APP_CONFIG.activityTasks.watch10Ads.reward)}
                className="btn-gold-3d min-h-[44px] px-4 rounded-xl text-xs font-black"
              >
                Claim
              </button>
            )}
            {watch10AdsStatus === 'locked' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#A89474] text-xs font-extrabold tabular-nums">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            )}
          </div>
        </div>

        {/* 4. Claim 1 completed mining session */}
        <div className="rounded-[22px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
              {miningMilestoneStatus === 'locked' ? (
                <Lock className="w-4 h-4 text-[#FFDF18]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#FFDF18]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#FFF4D9] truncate">
                {APP_CONFIG.activityTasks.claimMining.title}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-xs">
                <span className="font-bold text-[#FFDF18]">
                  +{APP_CONFIG.activityTasks.claimMining.reward} {APP_CONFIG.pointLabel}
                </span>
                <span className="text-[#D5C4A4] tabular-nums">
                  · {Math.min(state.totalMiningSessionsClaimed, 1)}/1
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {miningMilestoneStatus === 'claimed' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#9E8A68] text-xs font-extrabold">
                <Check className="w-3.5 h-3.5 text-[#FFDF18]" />
                Claimed
              </span>
            )}
            {miningMilestoneStatus === 'claimable' && (
              <button
                type="button"
                onClick={() =>
                  handleClaim('claimMining', APP_CONFIG.activityTasks.claimMining.reward)
                }
                className="btn-gold-3d min-h-[44px] px-4 rounded-xl text-xs font-black"
              >
                Claim
              </button>
            )}
            {miningMilestoneStatus === 'locked' && (
              <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl bg-[#1A120A] border border-[#4A3519] text-[#A89474] text-xs font-extrabold">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

// 7C. INVITE SCREEN (Dark Invitation Pass with Stamped Frog Emblem)
const InviteScreen: React.FC = () => {
  const { showToast } = useAppStore();
  const [copiedCode, setCopiedCode] = useState(false);

  const isTelegramWebApp =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp
        ?.initData
    );

  const inviteLink = useMemo(() => {
    if (isTelegramWebApp) {
      return `https://t.me/${APP_CONFIG.referral.telegramBotUsername}/${APP_CONFIG.referral.miniAppShortName}?startapp=${APP_CONFIG.referral.defaultCode}`;
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('ref', APP_CONFIG.referral.defaultCode);
      return url.toString();
    }
    return `https://frogmint.demo/?ref=${APP_CONFIG.referral.defaultCode}`;
  }, [isTelegramWebApp]);

  const copyTextSafe = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(label);
    }
  };

  const handleCopyCode = async () => {
    await copyTextSafe(APP_CONFIG.referral.defaultCode, 'Referral code copied!');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleShareInvite = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Join ${APP_CONFIG.appName}`,
          text: `Mine demo PTS with me on ${APP_CONFIG.appName}! Code: ${APP_CONFIG.referral.defaultCode}`,
          url: inviteLink
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await copyTextSafe(inviteLink, 'Invite link copied!');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1
          className="text-2xl font-black text-[#FFF4D9] tracking-tight"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          Invite Crew
        </h1>
        <p className="text-xs text-[#D5C4A4] mt-0.5">
          Earn +{APP_CONFIG.referral.bonusPerInvite} {APP_CONFIG.pointLabel} for every active miner
        </p>
      </div>

      {/* Dark Invitation Pass Card with Stamped Frog Emblem */}
      <section
        aria-label="Invitation pass"
        className="relative overflow-hidden rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.16),0_14px_30px_rgba(0,0,0,0.5)] p-5"
      >
        {/* Stamped Watermark Frog Emblem */}
        <div
          className="pointer-events-none absolute -right-5 -top-4 opacity-25 rotate-12"
          aria-hidden="true"
        >
          <FrogMinerCoin size={132} />
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1A120A] border border-[#59401D] text-[#FFDF18] text-[11px] font-extrabold uppercase tracking-wider mb-3">
            Official Miner Pass
          </div>

          <h2
            className="text-lg font-black text-[#FFF4D9] max-w-[220px] leading-snug"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            Share your pass & grow your vault
          </h2>

          {/* Perforated Divider */}
          <div className="my-4 border-t border-dashed border-[#59401D]" />

          {/* Readable Referral Code */}
          <div className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-3.5 flex items-center justify-between gap-2 mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#D5C4A4]">
                Referral Code
              </div>
              <div className="text-lg font-black text-[#FFDF18] tracking-widest font-mono mt-0.5 select-all">
                {APP_CONFIG.referral.defaultCode}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#281C10] border border-[#59401D] hover:border-[#FFDF18] text-[#FFF4D9] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 text-[#FFDF18]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#FFDF18]" />
                  Copy
                </>
              )}
            </button>
          </div>

          {/* Primary Share Button */}
          <button
            type="button"
            onClick={handleShareInvite}
            className="btn-gold-3d w-full min-h-[48px] rounded-2xl text-sm font-black flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Share Invite Pass
          </button>
        </div>
      </section>

      {/* Referral Stats (Marked Demo Data) */}
      <section className="rounded-[22px] bg-[#281C10] border border-[#59401D] p-4">
        <div className="flex items-center justify-between mb-3">
          <h3
            className="text-sm font-black text-[#FFF4D9]"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            Crew Stats
          </h3>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1A120A] border border-[#59401D] text-[#D5C4A4]">
            Demo data
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-3">
            <div className="text-xs text-[#D5C4A4]">Total invites</div>
            <div
              className="text-xl font-black text-[#FFF4D9] tabular-nums mt-0.5"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              {APP_CONFIG.referral.demoInvitesCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-3">
            <div className="text-xs text-[#D5C4A4]">Referral PTS</div>
            <div
              className="text-xl font-black text-[#FFDF18] tabular-nums mt-0.5"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              {formatPoints(APP_CONFIG.referral.demoReferralEarnings)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// 7D. TOP (LEADERBOARD) SCREEN
const TopScreen: React.FC = () => {
  const { state } = useAppStore();

  const rankedUsers = useMemo(() => {
    const entries = [
      ...APP_CONFIG.leaderboardSeed.map((u) => ({
        ...u,
        isCurrentUser: false
      })),
      {
        id: 'current-demo-user',
        name: APP_CONFIG.playerProfile.displayName,
        handle: '@alex_frog',
        points: state.balance,
        badgeColor: '#FFDF18',
        isCurrentUser: true
      }
    ];
    return entries.sort((a, b) => b.points - a.points);
  }, [state.balance]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1
            className="text-2xl font-black text-[#FFF4D9] tracking-tight"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            Top Miners
          </h1>
          <p className="text-xs text-[#D5C4A4] mt-0.5">Ranked by available PTS balance</p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#281C10] border border-[#59401D] text-[#D5C4A4]">
          Sample rankings
        </span>
      </div>

      <section className="space-y-2.5" aria-label="Leaderboard rankings">
        {rankedUsers.map((user, idx) => {
          const isFirst = idx === 0;
          return (
            <div
              key={user.id}
              className={`rounded-[22px] p-3.5 border flex items-center justify-between gap-3 transition-all ${
                user.isCurrentUser
                  ? 'bg-[#352413] border-[#FFDF18] shadow-[0_0_20px_rgba(255,223,24,0.14)]'
                  : 'bg-[#281C10] border-[#59401D]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Rank / Gold Medal Accent for First Place */}
                {isFirst ? (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FFF3A1] via-[#FFDF18] to-[#C47D00] text-[#1A1105] font-black text-xs flex items-center justify-center shadow-md shrink-0">
                    1
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#1A120A] border border-[#59401D] text-[#D5C4A4] font-extrabold text-xs flex items-center justify-center tabular-nums shrink-0">
                    {idx + 1}
                  </div>
                )}

                <div className="w-9 h-9 rounded-full bg-[#1A120A] border border-[#59401D] flex items-center justify-center shrink-0">
                  <FrogMinerCoin size={28} />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[#FFF4D9] truncate">
                      {user.name}
                    </span>
                    {user.isCurrentUser && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FFDF18] text-[#1A1105] shrink-0">
                        You
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#D5C4A4] truncate">{user.handle}</div>
                </div>
              </div>

              {/* Right-Aligned Balance */}
              <div className="text-right shrink-0">
                <div
                  className="text-base font-black text-[#FFDF18] tabular-nums"
                  style={{ fontFamily: "'Nunito', sans-serif" }}
                >
                  {formatPoints(user.points)}
                </div>
                <div className="text-[10px] font-bold text-[#D5C4A4]">{APP_CONFIG.pointLabel}</div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};

// 7E. WALLET SCREEN (Mascot Coin Above Large Centered Gold Balance)
const WalletScreen: React.FC = () => {
  const { state, submitDemoWithdrawal, showToast } = useAppStore();
  const [amountInput, setAmountInput] = useState<string>('50000');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const minPoints = APP_CONFIG.withdrawalMinPoints;
  const minAds = APP_CONFIG.withdrawalMinLifetimeAds;

  const hasEnoughPoints = state.balance >= minPoints;
  const hasEnoughAds = state.lifetimeAds >= minAds;
  const pointsShortfall = Math.max(0, minPoints - state.balance);

  const parsedAmount = Number(amountInput.replace(/[^0-9]/g, '')) || 0;
  const isAmountValid = parsedAmount >= minPoints && parsedAmount <= state.balance;
  const canOpenConfirm = hasEnoughPoints && hasEnoughAds && isAmountValid;

  const handleMaxClick = () => {
    setAmountInput(String(Math.max(state.balance, minPoints)));
  };

  const handleConfirmWithdrawal = () => {
    if (!canOpenConfirm) return;
    const ok = submitDemoWithdrawal(parsedAmount);
    if (ok) {
      setConfirmOpen(false);
      setAmountInput(String(minPoints));
      showToast(`Demo request submitted for ${formatPoints(parsedAmount)} ${APP_CONFIG.pointLabel}`);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1
          className="text-2xl font-black text-[#FFF4D9] tracking-tight"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          Wallet
        </h1>
        <p className="text-xs text-[#D5C4A4] mt-0.5">{APP_CONFIG.tagline}</p>
      </div>

      {/* Reference-Inspired Balance Hero Card: Small Mascot Coin Above Centered Gold Balance */}
      <section
        aria-label="Wallet balance"
        className="rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14)] p-5 flex flex-col items-center text-center"
      >
        <FrogMinerCoin size={68} />
        <div className="text-xs font-semibold text-[#D5C4A4] mt-2.5">Available balance</div>
        <div
          className="text-4xl font-black text-[#FFDF18] tabular-nums tracking-tight mt-0.5"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          {formatPoints(state.balance)}
        </div>
        <div className="text-xs font-extrabold text-[#FFF4D9] mt-0.5">{APP_CONFIG.pointLabel}</div>
      </section>

      {/* Two Independent Eligibility Requirements */}
      <section className="rounded-[22px] bg-[#281C10] border border-[#59401D] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            {hasEnoughPoints ? (
              <CheckCircle2 className="w-4 h-4 text-[#FFDF18] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#E09F14] shrink-0" />
            )}
            <span className="text-[#FFF4D9] font-semibold">
              Minimum {formatPoints(minPoints)} {APP_CONFIG.pointLabel}
            </span>
          </div>
          <span
            className={`font-extrabold tabular-nums ${
              hasEnoughPoints ? 'text-[#FFDF18]' : 'text-[#D5C4A4]'
            }`}
          >
            {hasEnoughPoints
              ? 'Eligible'
              : `${formatPoints(pointsShortfall)} ${APP_CONFIG.pointLabel} needed`}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#3E2C14]">
          <div className="flex items-center gap-2">
            {hasEnoughAds ? (
              <CheckCircle2 className="w-4 h-4 text-[#FFDF18] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#E09F14] shrink-0" />
            )}
            <span className="text-[#FFF4D9] font-semibold">
              {minAds} lifetime demo ads
            </span>
          </div>
          <span
            className={`font-extrabold tabular-nums ${
              hasEnoughAds ? 'text-[#FFDF18]' : 'text-[#D5C4A4]'
            }`}
          >
            {state.lifetimeAds}/{minAds} ads
          </span>
        </div>
      </section>

      {/* Withdrawal Form Card */}
      <section className="rounded-[22px] bg-[#281C10] border border-[#59401D] p-4 space-y-3.5">
        <h2
          className="text-base font-black text-[#FFF4D9]"
          style={{ fontFamily: "'Nunito', sans-serif" }}
        >
          Request Demo Payout
        </h2>

        {/* Fictional Receiving Account */}
        <div>
          <label className="block text-xs font-bold text-[#D5C4A4] mb-1.5">
            Receiving account (fictional sample)
          </label>
          <div className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#FFF4D9] truncate">
                {APP_CONFIG.sampleReceivingAccount.label}
              </div>
              <div className="text-[11px] text-[#D5C4A4] mt-0.5">
                {APP_CONFIG.sampleReceivingAccount.provider}
              </div>
            </div>
            <ShieldCheck className="w-4 h-4 text-[#FFDF18] shrink-0" />
          </div>
        </div>

        {/* Amount Input + Max */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="wallet-amount" className="text-xs font-bold text-[#D5C4A4]">
              Amount ({APP_CONFIG.pointLabel})
            </label>
            <span className="text-[11px] text-[#D5C4A4] tabular-nums">
              Min {formatPoints(minPoints)}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-[#1A120A] border border-[#59401D] focus-within:border-[#FFDF18] px-3 py-1.5">
            <input
              id="wallet-amount"
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full bg-transparent text-base font-black text-[#FFF4D9] tabular-nums focus:outline-none min-h-[40px]"
            />
            <button
              type="button"
              onClick={handleMaxClick}
              className="min-h-[36px] px-3 rounded-xl bg-[#281C10] border border-[#59401D] text-[#FFDF18] font-extrabold text-xs hover:border-[#FFDF18] shrink-0"
            >
              Max
            </button>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="button"
          disabled={!canOpenConfirm}
          onClick={() => setConfirmOpen(true)}
          className={`w-full min-h-[48px] rounded-2xl text-sm font-black flex items-center justify-center gap-2 ${
            canOpenConfirm
              ? 'btn-gold-3d'
              : 'bg-[#1A120A] border border-[#59401D] text-[#8E7A5B] cursor-not-allowed'
          }`}
        >
          <span>Check demo withdrawal</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </section>

      {/* Local Request History */}
      <section className="rounded-[22px] bg-[#281C10] border border-[#59401D] p-4">
        <div className="flex items-center justify-between mb-3">
          <h3
            className="text-sm font-black text-[#FFF4D9]"
            style={{ fontFamily: "'Nunito', sans-serif" }}
          >
            Request History
          </h3>
          <span className="text-xs text-[#D5C4A4] tabular-nums">
            {state.withdrawals.length} {state.withdrawals.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {state.withdrawals.length === 0 ? (
          <div className="rounded-2xl bg-[#1A120A] border border-[#3E2C14] p-4 text-center text-xs text-[#D5C4A4]">
            No demo requests submitted yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {state.withdrawals.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#FFF4D9] tabular-nums">
                    -{formatPoints(entry.amount)} {APP_CONFIG.pointLabel}
                  </div>
                  <div className="text-[11px] text-[#D5C4A4] truncate mt-0.5">
                    {entry.accountLabel}
                  </div>
                  <div className="text-[10px] text-[#9E8A68] mt-0.5">{entry.timestamp}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#281C10] border border-[#FFDF18]/45 text-[#FFDF18] shrink-0">
                  {entry.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Sheet */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-withdraw-heading"
        >
          <div className="w-full max-w-[380px] rounded-[24px] bg-[#281C10] border border-[#59401D] shadow-2xl p-5 text-[#FFF4D9] space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="confirm-withdraw-heading"
                className="text-base font-black text-[#FFF4D9]"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                Confirm Demo Request
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#D5C4A4] hover:text-[#FFF4D9]"
                aria-label="Close confirmation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#1A120A] border border-[#59401D] p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#D5C4A4]">Demo amount</span>
                <span className="font-black text-[#FFDF18] tabular-nums">
                  {formatPoints(parsedAmount)} {APP_CONFIG.pointLabel}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#D5C4A4] shrink-0">Receiving vault</span>
                <span className="font-bold text-[#FFF4D9] text-right">
                  {APP_CONFIG.sampleReceivingAccount.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#D5C4A4]">Remaining balance</span>
                <span className="font-black text-[#FFF4D9] tabular-nums">
                  {formatPoints(state.balance - parsedAmount)} {APP_CONFIG.pointLabel}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#D5C4A4] leading-relaxed">
              Demo points · no cash value. Submitting reserves points locally and records a simulated “Demo request”.
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleConfirmWithdrawal}
                className="btn-gold-3d flex-1 min-h-[48px] rounded-2xl text-sm font-black"
              >
                Confirm Request
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[48px] px-4 rounded-2xl bg-[#1A120A] border border-[#59401D] text-[#FFF4D9] font-bold text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 8. ROOT APPLICATION SHELL, REWARD PARTICLES & FLOATING GOLD DOCK
// ============================================================================
export default function App() {
  const [state, setState] = useState<AppState>(() => storageService.loadState());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // First-launch splash screen (runs once per session/first launch)
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('frogmint_splash_shown');
    } catch {
      return false;
    }
  });

  // Animated balance counter & 3-particle reward burst
  const [displayBalance, setDisplayBalance] = useState<number>(state.balance);
  const [rewardBurst, setRewardBurst] = useState<RewardBurstEvent | null>(null);
  const [recentGainBadge, setRecentGainBadge] = useState<number | null>(null);

  const [isAdModalOpen, setIsAdModalOpen] = useState(false);
  const [activeChannelModal, setActiveChannelModal] = useState<'community' | 'updates' | null>(
    null
  );
  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const gainBadgeTimerRef = useRef<number | null>(null);

  // Telegram WebApp SDK Init
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            ready: () => void;
            expand: () => void;
            setHeaderColor?: (c: string) => void;
            setBackgroundColor?: (c: string) => void;
          };
        };
      }
    ).Telegram?.WebApp;

    if (tg) {
      try {
        tg.ready();
        tg.expand();
        tg.setHeaderColor?.('#120D07');
        tg.setBackgroundColor?.('#120D07');
      } catch {
        // Ignore outside Telegram
      }
    }
  }, []);

  // Count-up balance animation over 450ms whenever state.balance changes
  useEffect(() => {
    const startVal = displayBalance;
    const endVal = state.balance;
    if (startVal === endVal) return;

    const startTime = performance.now();
    const duration = 450;
    let rafId: number;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayBalance(Math.round(startVal + (endVal - startVal) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [state.balance]);

  // Trigger 3-particle burst + header gain badge on genuine reward event
  const triggerRewardChoreography = (amount: number) => {
    setRewardBurst({ id: Date.now(), amount });
    setRecentGainBadge(amount);
    if (gainBadgeTimerRef.current) clearTimeout(gainBadgeTimerRef.current);
    gainBadgeTimerRef.current = window.setTimeout(() => {
      setRecentGainBadge(null);
    }, 1600);
  };

  // 1-second timer for live countdown & UTC midnight rollover
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      setState((prev) => {
        const currentUtcDay = getUtcDayKey(new Date(current));
        let updated = prev;
        let changed = false;

        if (prev.lastUtcDayKey !== currentUtcDay) {
          updated = {
            ...updated,
            todayAds: 0,
            todayEarnings: 0,
            lastUtcDayKey: currentUtcDay
          };
          changed = true;
        }

        if (
          updated.miningEndTimestamp &&
          !updated.miningReadyToClaim &&
          current >= updated.miningEndTimestamp
        ) {
          updated = {
            ...updated,
            miningReadyToClaim: true
          };
          changed = true;
        }

        if (changed) {
          storageService.saveState(updated);
        }
        return updated;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  };

  const updateAndPersist = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      storageService.saveState(next);
      return next;
    });
  };

  const completeDemoAd = (): boolean => {
    let credited = false;
    updateAndPersist((prev) => {
      if (prev.todayAds >= APP_CONFIG.dailyAdLimit) return prev;
      credited = true;
      return {
        ...prev,
        balance: prev.balance + APP_CONFIG.adRewardAmount,
        todayEarnings: prev.todayEarnings + APP_CONFIG.adRewardAmount,
        todayAds: prev.todayAds + 1,
        lifetimeAds: prev.lifetimeAds + 1
      };
    });
    if (credited) triggerRewardChoreography(APP_CONFIG.adRewardAmount);
    return credited;
  };

  const claimMiningSession = (): boolean => {
    let claimed = false;
    updateAndPersist((prev) => {
      const expired =
        prev.miningReadyToClaim ||
        (Boolean(prev.miningEndTimestamp) && Date.now() >= (prev.miningEndTimestamp || 0));
      if (!expired) return prev;

      claimed = true;
      return {
        ...prev,
        balance: prev.balance + APP_CONFIG.miningSessionReward,
        todayEarnings: prev.todayEarnings + APP_CONFIG.miningSessionReward,
        miningEndTimestamp: null,
        miningReadyToClaim: false,
        totalMiningSessionsClaimed: prev.totalMiningSessionsClaimed + 1
      };
    });
    if (claimed) triggerRewardChoreography(APP_CONFIG.miningSessionReward);
    return claimed;
  };

  const startNextMiningSession = () => {
    updateAndPersist((prev) => {
      if (prev.miningEndTimestamp && !prev.miningReadyToClaim) return prev;
      return {
        ...prev,
        miningEndTimestamp: Date.now() + APP_CONFIG.miningSessionDurationMs,
        miningReadyToClaim: false
      };
    });
    showToast('24-hour mining session started');
  };

  const simulateChannelJoin = (channelKey: 'community' | 'updates') => {
    updateAndPersist((prev) => ({
      ...prev,
      channelJoinedSimulated: {
        ...prev.channelJoinedSimulated,
        [channelKey]: true
      }
    }));
  };

  const claimTaskReward = (
    taskId: 'community' | 'updates' | 'watch10Ads' | 'claimMining'
  ): boolean => {
    let grantedReward = 0;
    updateAndPersist((prev) => {
      if (prev.tasksClaimed[taskId]) return prev;

      let reward = 0;
      if (taskId === 'community') {
        if (!prev.channelJoinedSimulated.community) return prev;
        reward = APP_CONFIG.channels.community.reward;
      } else if (taskId === 'updates') {
        if (!prev.channelJoinedSimulated.updates) return prev;
        reward = APP_CONFIG.channels.updates.reward;
      } else if (taskId === 'watch10Ads') {
        if (prev.lifetimeAds < APP_CONFIG.activityTasks.watch10Ads.target) return prev;
        reward = APP_CONFIG.activityTasks.watch10Ads.reward;
      } else if (taskId === 'claimMining') {
        if (prev.totalMiningSessionsClaimed < 1) return prev;
        reward = APP_CONFIG.activityTasks.claimMining.reward;
      }

      grantedReward = reward;
      return {
        ...prev,
        balance: prev.balance + reward,
        todayEarnings: prev.todayEarnings + reward,
        taskRewardsTotal: prev.taskRewardsTotal + reward,
        tasksClaimed: {
          ...prev.tasksClaimed,
          [taskId]: true
        }
      };
    });
    if (grantedReward > 0) {
      triggerRewardChoreography(grantedReward);
      return true;
    }
    return false;
  };

  const submitDemoWithdrawal = (amount: number): boolean => {
    let submitted = false;
    updateAndPersist((prev) => {
      if (
        prev.balance < APP_CONFIG.withdrawalMinPoints ||
        prev.lifetimeAds < APP_CONFIG.withdrawalMinLifetimeAds ||
        amount < APP_CONFIG.withdrawalMinPoints ||
        amount > prev.balance
      ) {
        return prev;
      }

      submitted = true;
      const entry: WithdrawalEntry = {
        id: `wd-${Date.now()}`,
        amount,
        accountLabel: APP_CONFIG.sampleReceivingAccount.label,
        timestamp: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        status: 'Demo request'
      };

      return {
        ...prev,
        balance: prev.balance - amount,
        withdrawals: [entry, ...prev.withdrawals]
      };
    });
    return submitted;
  };

  const loadDemoPreset = (preset: 'original' | 'mining_ready' | 'wallet_eligible') => {
    const next = storageService.resetToPreset(preset);
    setState(next);
    setDisplayBalance(next.balance);
    setNowMs(Date.now());
    showToast(`Loaded “${next.activePresetName}”`);
  };

  const dismissWelcomeScreen = () => {
    updateAndPersist((prev) => ({ ...prev, hasSeenWelcome: true }));
  };

  const handleSplashFinish = () => {
    try {
      sessionStorage.setItem('frogmint_splash_shown', '1');
    } catch {
      // Ignore
    }
    setShowSplash(false);
  };

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'invite', label: 'Invite', icon: Users },
    { id: 'top', label: 'Top', icon: Trophy },
    { id: 'wallet', label: 'Wallet', icon: WalletIcon }
  ];

  const activeTabIndex = navItems.findIndex((item) => item.id === activeTab);

  // Count claimable tasks to show subtle dot indicator
  const hasClaimableTasks =
    (!state.tasksClaimed.community && state.channelJoinedSimulated.community) ||
    (!state.tasksClaimed.updates && state.channelJoinedSimulated.updates) ||
    (!state.tasksClaimed.watch10Ads && state.lifetimeAds >= 10) ||
    (!state.tasksClaimed.claimMining && state.totalMiningSessionsClaimed >= 1);

  const contextValue: AppContextValue = {
    state,
    activeTab,
    setActiveTab,
    nowMs,
    toastMessage,
    showToast,
    rewardBurst,
    displayBalance,
    recentGainBadge,
    completeDemoAd,
    claimMiningSession,
    startNextMiningSession,
    simulateChannelJoin,
    claimTaskReward,
    submitDemoWithdrawal,
    loadDemoPreset,
    dismissWelcomeScreen,
    isAdModalOpen,
    openAdModal: () => setIsAdModalOpen(true),
    closeAdModal: () => setIsAdModalOpen(false),
    activeChannelModal,
    setActiveChannelModal,
    isProfileSheetOpen,
    setIsProfileSheetOpen
  };

  return (
    <AppContext.Provider value={contextValue}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=Nunito:wght@800;900&display=swap');

        :root {
          --safe-top: env(safe-area-inset-top, 0px);
          --safe-bottom: env(safe-area-inset-bottom, 0px);
        }

        body {
          background-color: #120D07;
          color: #FFF4D9;
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          margin: 0;
          padding: 0;
          overflow-x: hidden;
          -webkit-tap-highlight-color: transparent;
        }

        /* Tactile 3D Gold Button with Pale-Gold Top Edge, Warm Yellow Face, Amber Bottom Edge & 3px Pressed Depth */
        .btn-gold-3d {
          background: linear-gradient(180deg, #FFF078 0%, #FFDF18 22%, #F5BE00 100%);
          color: #1A1105;
          border-top: 1px solid #FFF9B8;
          box-shadow: 0 3px 0 #9E6300, 0 8px 18px rgba(255, 223, 24, 0.22);
          transform: translateY(0);
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
                      box-shadow 140ms cubic-bezier(0.22, 1, 0.36, 1),
                      filter 140ms ease;
        }

        .btn-gold-3d:active:not(:disabled) {
          transform: translateY(2px);
          box-shadow: 0 1px 0 #9E6300, 0 3px 8px rgba(255, 223, 24, 0.16);
        }

        /* Idle Frog 2px Breathing (4s cycle) & Occasional Blink */
        @keyframes frogBreathe {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2px); }
        }

        @keyframes frogBlink {
          0%, 92%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(0.08); }
        }

        .frog-breathe-group {
          animation: frogBreathe 4s ease-in-out infinite;
          transform-origin: center;
        }

        .frog-eyes-group {
          animation: frogBlink 5.2s ease-in-out infinite;
          transform-origin: 110px 82px;
        }

        /* Tab Content Fade-in (180ms) */
        @keyframes tabFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .tab-panel-enter {
          animation: tabFadeIn 180ms ease-out forwards;
        }

        /* Three Gold Reward Particles Flying Toward Header Balance */
        @keyframes flyParticle1 {
          0% { opacity: 1; transform: translate(0, 0) scale(1); }
          100% { opacity: 0; transform: translate(86px, -290px) scale(0.45); }
        }
        @keyframes flyParticle2 {
          0% { opacity: 1; transform: translate(0, 0) scale(1.1); }
          100% { opacity: 0; transform: translate(112px, -310px) scale(0.4); }
        }
        @keyframes flyParticle3 {
          0% { opacity: 1; transform: translate(0, 0) scale(0.95); }
          100% { opacity: 0; transform: translate(65px, -275px) scale(0.45); }
        }

        .reward-particle-1 { animation: flyParticle1 620ms cubic-bezier(0.2, 0.85, 0.35, 1) forwards; }
        .reward-particle-2 { animation: flyParticle2 680ms cubic-bezier(0.2, 0.85, 0.35, 1) 50ms forwards; }
        .reward-particle-3 { animation: flyParticle3 640ms cubic-bezier(0.2, 0.85, 0.35, 1) 90ms forwards; }

        /* Pause idle animations when document is hidden or reduced motion is preferred */
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* Outer Desktop Frame / Mobile Full Viewport */}
      <div className="min-h-screen w-full bg-[#0A0704] flex justify-center">
        <div
          className="w-full max-w-[430px] min-h-screen bg-[#120D07] text-[#FFF4D9] flex flex-col relative shadow-2xl border-x border-[#2B1E10] overflow-x-hidden"
          style={{
            paddingTop: 'var(--safe-top)',
            paddingBottom: 'calc(94px + var(--safe-bottom))'
          }}
        >
          {/* Faint Edge Pattern of Lily Pads & Coin Impressions (Quiet behind center text) */}
          <svg
            className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] h-full opacity-[0.045]"
            viewBox="0 0 400 820"
            fill="none"
            aria-hidden="true"
          >
            {/* Left Edge Impressions */}
            <path d="M 18 110 A 26 26 0 1 1 36 135 L 22 122 Z" fill="#FFDF18" />
            <circle cx="24" cy="290" r="18" stroke="#FFDF18" strokeWidth="3" />
            <path d="M 12 480 A 28 28 0 1 1 34 504 L 18 492 Z" fill="#FFDF18" />
            <circle cx="28" cy="660" r="20" stroke="#FFDF18" strokeWidth="3" />

            {/* Right Edge Impressions */}
            <circle cx="376" cy="150" r="19" stroke="#FFDF18" strokeWidth="3" />
            <path d="M 382 340 A 26 26 0 1 0 364 364 L 378 352 Z" fill="#FFDF18" />
            <circle cx="374" cy="540" r="17" stroke="#FFDF18" strokeWidth="3" />
            <path d="M 384 710 A 24 24 0 1 0 366 732 L 380 720 Z" fill="#FFDF18" />
          </svg>

          {/* First-Launch Splash Screen */}
          {showSplash && <SplashLaunchScreen onComplete={handleSplashFinish} />}

          {/* First-Time Channel Welcome Screen */}
          {!showSplash && !state.hasSeenWelcome ? (
            <>
              <ChannelWelcomeScreen />
              <ChannelPreviewModal />
            </>
          ) : (
            <>
              {/* Compact Player Header (Matches Reference Top Row) */}
              <header className="sticky top-0 z-30 bg-[#120D07]/90 backdrop-blur-md px-4 pt-3 pb-2.5 flex items-center justify-between gap-2">
                {/* Left: Avatar + Display Name + Level Pill */}
                <button
                  type="button"
                  onClick={() => setIsProfileSheetOpen(true)}
                  className="min-h-[44px] flex items-center gap-2.5 text-left group"
                  aria-label="Open Demo scenarios and profile"
                >
                  <div className="w-10 h-10 rounded-full bg-[#281C10] border-2 border-[#FFDF18] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0">
                    <FrogMinerCoin size={32} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-sm font-black text-[#FFF4D9] leading-tight truncate"
                      style={{ fontFamily: "'Nunito', sans-serif" }}
                    >
                      {APP_CONFIG.playerProfile.displayName}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="px-1.5 py-0.2 rounded bg-[#FFDF18] text-[#1A1105] text-[10px] font-black leading-tight">
                        {APP_CONFIG.playerProfile.levelLabel}
                      </span>
                      <span className="text-[11px] font-semibold text-[#D5C4A4]">
                        {APP_CONFIG.playerProfile.rankTitle}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Right: Dark Gold-Rimmed Balance Pill + Demo Scenarios Quick Button */}
                <div className="flex items-center gap-2 shrink-0 relative">
                  {/* Reward Gain Floating Pill (+100 PTS) */}
                  {recentGainBadge !== null && (
                    <div className="absolute -bottom-6 right-12 px-2 py-0.5 rounded-full bg-[#FFDF18] text-[#1A1105] text-[11px] font-black tabular-nums shadow-md animate-bounce pointer-events-none">
                      +{formatPoints(recentGainBadge)}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('wallet')}
                    className="min-h-[40px] pl-2 pr-3 rounded-full bg-[#281C10] border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.12)] flex items-center gap-2 hover:border-[#FFDF18]/70 transition-colors"
                    aria-label="View Wallet balance"
                  >
                    <FrogMinerCoin size={24} />
                    <span
                      className="text-sm font-black text-[#FFF4D9] tabular-nums"
                      style={{ fontFamily: "'Nunito', sans-serif" }}
                    >
                      {formatPoints(displayBalance)}
                    </span>
                  </button>

                  {/* 4-dot Grid Button (Opens Demo Scenarios) */}
                  <button
                    type="button"
                    onClick={() => setIsProfileSheetOpen(true)}
                    className="w-10 h-10 rounded-2xl bg-[#281C10] border border-[#59401D] hover:border-[#FFDF18]/70 flex items-center justify-center text-[#FFDF18] transition-colors"
                    aria-label="Open Demo scenarios"
                  >
                    <Grid className="w-4 h-4" />
                  </button>
                </div>
              </header>

              {/* Main Content Area */}
              <main key={activeTab} className="flex-1 px-4 pt-1 pb-6 tab-panel-enter">
                {activeTab === 'home' && <HomeScreen />}
                {activeTab === 'tasks' && <TasksScreen />}
                {activeTab === 'invite' && <InviteScreen />}
                {activeTab === 'top' && <TopScreen />}
                {activeTab === 'wallet' && <WalletScreen />}
              </main>

              {/* Three Gold Reward Particles on Genuine Claim/Ad Completion */}
              {rewardBurst && (
                <div
                  key={rewardBurst.id}
                  className="pointer-events-none fixed left-1/2 top-[380px] z-50"
                  aria-hidden="true"
                >
                  <div className="reward-particle-1 absolute w-3.5 h-3.5 rounded-full bg-[#FFDF18] shadow-[0_0_10px_#FFDF18]" />
                  <div className="reward-particle-2 absolute w-4 h-4 rounded-full bg-[#FFF078] shadow-[0_0_12px_#FFDF18]" />
                  <div className="reward-particle-3 absolute w-3 h-3 rounded-full bg-[#F5BE00] shadow-[0_0_10px_#FFDF18]" />
                </div>
              )}

              {/* Toast Feedback */}
              {toastMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className="fixed left-1/2 -translate-x-1/2 bottom-[98px] z-40 px-4 py-2.5 rounded-full bg-[#281C10] border border-[#FFDF18] text-[#FFF4D9] text-xs font-extrabold shadow-xl flex items-center gap-2 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FFDF18] shrink-0" />
                  <span>{toastMessage}</span>
                </div>
              )}

              {/* Floating Five-Item Cocoa & Gold Navigation Dock */}
              <nav
                aria-label="Primary navigation"
                className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[406px] z-30 rounded-[26px] bg-[#281C10]/95 backdrop-blur-md border border-[#59401D] shadow-[inset_0_1px_0_rgba(255,244,217,0.14),0_12px_28px_rgba(0,0,0,0.75)] p-1.5"
                style={{ marginBottom: 'var(--safe-bottom)' }}
              >
                <div className="relative grid grid-cols-5 items-center">
                  {/* Sliding Raised Yellow Active Tile */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-1/5 p-0.5 transition-transform duration-200 ease-out"
                    style={{ transform: `translateX(${activeTabIndex * 100}%)` }}
                    aria-hidden="true"
                  >
                    <div className="w-full h-full rounded-[20px] bg-gradient-to-b from-[#FFF078] via-[#FFDF18] to-[#F5BE00] shadow-[0_2px_0_#9E6300,0_4px_12px_rgba(255,223,24,0.3)]" />
                  </div>

                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className="relative z-10 min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-[20px] transition-colors"
                      >
                        <div className="relative">
                          <Icon
                            className={`w-5 h-5 transition-colors ${
                              isActive ? 'text-[#1A1105]' : 'text-[#D5C4A4]'
                            }`}
                          />
                          {item.id === 'tasks' && hasClaimableTasks && !isActive && (
                            <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#FFDF18]" />
                          )}
                        </div>
                        <span
                          className={`text-[11px] leading-none font-extrabold transition-colors ${
                            isActive ? 'text-[#1A1105]' : 'text-[#D5C4A4]'
                          }`}
                          style={{ fontFamily: "'Nunito', sans-serif" }}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </nav>

              {/* Modals & Profile Presets */}
              <AdSimulationModal />
              <ChannelPreviewModal />
              <ProfileAndPresetsSheet />
            </>
          )}
        </div>
      </div>
    </AppContext.Provider>
  );
}
