'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Plane,
  Scale,
  Share2,
  Shield,
  Sparkles,
  Target,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  CardGridSkeleton,
} from '@/components/ui/Skeletons';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import UserAvatar from '@/components/common/UserAvatar';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import api from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn, shortName } from '@/lib/utils';

interface ScoreBreakdown {
  settlementDiscipline?: number;
  transparency?: number;
  collaboration?: number;
  consistency?: number;
}

interface FairScoreBadgeItem {
  id: string;
  name: string;
  description: string;
  icon?: string;
  unlocked: boolean;
  progress?: number;
  current?: number;
  max?: number;
  points?: number;
}

interface LeaderboardRow {
  rank: number;
  name: string;
  score: number;
  tier: string;
  isCurrentUser?: boolean;
  avatarUrl?: string | null;
  streak: number;
}

interface GamificationPayload {
  fairScore: number;
  streakDays: number;
  tier: string;
  scoreBreakdown?: ScoreBreakdown;
  badges?: FairScoreBadgeItem[];
  leaderboard?: LeaderboardRow[];
}

const BADGE_ICON_MAP: Record<string, LucideIcon> = {
  Zap,
  Plane,
  Shield,
  Crown,
  Scale,
  Target,
  Sparkles,
};

const TIER_VARIANT_MAP: Record<string, BadgeVariant> = {
  Diamond: 'emerald',
  Platinum: 'emerald',
  Gold: 'amber',
  Silver: 'indigo',
  Bronze: 'secondary',
};

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export default function FairScorePage() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const [cheered, setCheered] = useState<Record<string, boolean>>({});

  const gamificationQuery = useQuery<GamificationPayload | null>({
    queryKey: ['fairscore', 'gamification', userKey],
    enabled: Boolean(userKey),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await api.get('/dashboard/gamification');
      return (res.data?.data ?? null) as GamificationPayload | null;
    },
  });

  useDataRefresh(
    useCallback(
      (detail?: { type?: string }) => {
        if (
          !detail?.type ||
          detail.type === 'expense' ||
          detail.type === 'settlement' ||
          detail.type === 'all'
        ) {
          void queryClient.invalidateQueries({ queryKey: ['fairscore'] });
        }
      },
      [queryClient],
    ),
  );

  const data = gamificationQuery.data;
  const fairScore = Math.min(1000, Math.max(0, Number(data?.fairScore ?? 0)));
  const streakDays = Math.max(0, Number(data?.streakDays ?? 0));
  const tier = data?.tier || 'Silver';
  const tierVariant = TIER_VARIANT_MAP[tier] ?? 'secondary';

  const badges = useMemo(() => data?.badges ?? [], [data?.badges]);
  const leaderboard = useMemo(() => data?.leaderboard ?? [], [data?.leaderboard]);
  const unlockedCount = useMemo(
    () => badges.filter((b) => b.unlocked).length,
    [badges],
  );

  const scoreFactors = useMemo(() => {
    const bd = data?.scoreBreakdown;
    return [
      {
        title: 'Settlement Speed',
        score: Math.min(300, Number(bd?.settlementDiscipline ?? 0)),
        max: 300,
        desc: 'How quickly you settle and confirm balances',
        barColor: '#10B981',
      },
      {
        title: 'Expense Transparency',
        score: Math.min(300, Number(bd?.transparency ?? 0)),
        max: 300,
        desc: 'Detailed splits and logged ledger entries',
        barColor: '#818CF8',
      },
      {
        title: 'Group Collaboration',
        score: Math.min(200, Number(bd?.collaboration ?? 0)),
        max: 200,
        desc: 'Active shared groups and trip ledgers',
        barColor: '#FBBF24',
      },
      {
        title: 'Consistency Streak',
        score: Math.min(200, Number(bd?.consistency ?? 0)),
        max: 200,
        desc: 'Regular activity and zero overdue balances',
        barColor: '#34D399',
      },
    ];
  }, [data?.scoreBreakdown]);

  const handleShareScore = async () => {
    const text = `My FairScore on Owino is ${fairScore}/1000 (${tier} Tier · ${streakDays}d streak)!`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('FairScore summary copied to clipboard.', 'success');
    } catch {
      showToast('Unable to copy FairScore to clipboard.', 'error');
    }
  };

  const handleCheer = (name: string) => {
    setCheered((prev) => ({ ...prev, [name]: true }));
    showToast(`Sent a cheer to ${shortName(name) || name}!`, 'success');
  };

  // SVG Circular Score Ring geometry (radius = 66, circumference = 2 * pi * 66)
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * fairScore) / 1000;
  const activeWeekSlots = Math.min(7, streakDays);

  if (gamificationQuery.isLoading && !data) {
    return (
      <AppLayout>
        <div className="space-y-4 sm:space-y-5">
          <PageHeaderSkeleton />
          <StatStripSkeleton columns={3} />
          <CardGridSkeleton cards={4} />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="FairScore"
          subtitle="Reliability rating, streak momentum, and shared ledger achievements"
          badge={<Badge variant={tierVariant}>{tier} Tier</Badge>}
          actions={
            <HeaderActionButton
              icon={Share2}
              label="Share Score"
              variant="secondary"
              hideLabelOnMobile
              disabled={!data}
              onClick={() => void handleShareScore()}
            />
          }
        />

        {gamificationQuery.isError ? (
          <ErrorState
            title="Unable to load FairScore"
            message="We couldn't retrieve your reliability metrics and badges right now."
            onRetry={() => void gamificationQuery.refetch()}
            retrying={gamificationQuery.isRefetching}
          />
        ) : !data ? (
          <EmptyState
            icon={Award}
            title="FairScore is warming up"
            description="Log your first shared expense or settle a group balance to unlock your FairScore reliability index."
            actionLabel="Add Expense"
            actionHref={routes.expenseNew}
            secondaryLabel="View Groups"
            secondaryHref={routes.groups}
          />
        ) : (
          <>
            {/* 3-Column Telemetry Strip */}
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'FairScore Index',
                  value: `${fairScore} / 1000`,
                  tone: 'emerald',
                  highlight: true,
                  icon: <Award className="h-3.5 w-3.5 text-[#34D399]" />,
                  hint: `${tier} reliability tier`,
                },
                {
                  label: 'Clarity Streak',
                  value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`,
                  tone: 'amber',
                  icon: <Flame className="h-3.5 w-3.5 text-[#FBBF24]" />,
                  hint:
                    streakDays >= 7
                      ? 'Strong daily consistency'
                      : 'Active ledger momentum',
                },
                {
                  label: 'Achievements',
                  value: `${unlockedCount} / ${badges.length || 6}`,
                  tone: 'indigo',
                  icon: <Sparkles className="h-3.5 w-3.5 text-[#818CF8]" />,
                  hint: 'Unlocked financial milestones',
                },
              ]}
            />

            {/* Hero Gauge + Streak Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              {/* SVG Circular Emerald Score Ring */}
              <Card variant="emerald" className="lg:col-span-7 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <div className="relative w-40 h-40 shrink-0">
                    <svg
                      width="100%"
                      height="100%"
                      viewBox="0 0 160 160"
                      className="-rotate-90"
                      role="img"
                      aria-label={`FairScore ${fairScore} out of 1000`}
                    >
                      <circle
                        cx="80"
                        cy="80"
                        r={radius}
                        stroke="rgba(255, 255, 255, 0.08)"
                        strokeWidth="12"
                        fill="transparent"
                      />
                      <circle
                        cx="80"
                        cy="80"
                        r={radius}
                        stroke="#10B981"
                        strokeWidth="12"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        fill="transparent"
                        style={{
                          transition: 'stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1)',
                          filter: 'drop-shadow(0 0 10px rgba(16, 185, 129, 0.45))',
                        }}
                      />
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-3xl font-bold tracking-[-0.03em] text-[#F5F5F7] tabular-nums">
                        {fairScore}
                      </span>
                      <span className="text-[11px] font-medium text-[#A1A1AA] mt-0.5">
                        out of 1000
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 text-center sm:text-left space-y-2.5">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                      <Badge variant={tierVariant}>{tier} Tier</Badge>
                      <span className="text-xs text-[#A1A1AA]">Verified Rating</span>
                    </div>
                    <h2 className="text-lg font-semibold text-[#F5F5F7]">
                      Reliability Rating
                    </h2>
                    <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-relaxed">
                      Your score reflects prompt settlements, clean itemized splits, and
                      consistent group participation. Keep pending dues minimal to reach
                      Diamond status (850+).
                    </p>
                  </div>
                </div>
              </Card>

              {/* Active Streak Card */}
              <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flame className="h-4 w-4 text-[#FBBF24]" />
                      <h2 className="text-sm font-semibold text-[#F5F5F7]">
                        Clarity Streak
                      </h2>
                    </div>
                    <Badge variant="amber">Active</Badge>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-[#FBBF24] tabular-nums">
                      {streakDays}
                    </span>
                    <span className="text-xs font-medium text-[#A1A1AA]">
                      consecutive {streakDays === 1 ? 'day' : 'days'}
                    </span>
                  </div>

                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {streakDays >= 7
                      ? 'Consistent ledger hygiene across an entire week of shared activity.'
                      : streakDays > 0
                        ? 'Active momentum. Keep logging or confirming shared expenses.'
                        : 'Log or confirm an expense today to begin your streak.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[12px] font-medium text-[#A1A1AA]">
                    7-Day Activity Window
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEK_DAYS.map((day, idx) => {
                      const active = idx < activeWeekSlots;
                      return (
                        <div
                          key={idx}
                          className={cn(
                            'py-2 rounded-xl text-center text-xs font-semibold border transition-colors',
                            active
                              ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399]'
                              : 'bg-[#141418] border-white/[0.08] text-[#71717A]',
                          )}
                        >
                          {day}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Card>
            </div>

            {/* 4 Score Factors */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                Score Factors Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {scoreFactors.map((factor) => {
                  const pct = Math.min(
                    100,
                    Math.max(4, Math.round((factor.score / factor.max) * 100)),
                  );
                  return (
                    <Card key={factor.title} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-[#F5F5F7] truncate">
                          {factor.title}
                        </h3>
                        <span
                          className="text-xs font-bold tabular-nums shrink-0"
                          style={{ color: factor.barColor }}
                        >
                          {factor.score}/{factor.max}
                        </span>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: factor.barColor,
                          }}
                        />
                      </div>

                      <p className="text-[11px] text-[#71717A] leading-relaxed">
                        {factor.desc}
                      </p>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Achievements Showcase */}
            {badges.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#F5F5F7]">
                      Badges &amp; Milestones
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Unlocked through timely settlements and transparent group splits
                    </p>
                  </div>
                  <Badge variant="emerald" className="tabular-nums">
                    {unlockedCount}/{badges.length} Unlocked
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {badges.map((badge) => {
                    const IconComp = BADGE_ICON_MAP[badge.icon || ''] || Sparkles;
                    const progressPct = Math.min(
                      100,
                      Math.max(0, Number(badge.progress ?? (badge.unlocked ? 100 : 0))),
                    );

                    return (
                      <Card
                        key={badge.id}
                        className={cn(
                          'p-4 sm:p-5 space-y-3 transition-opacity',
                          !badge.unlocked && 'opacity-70 border-dashed',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={cn(
                              'flex h-10 w-10 items-center justify-center rounded-xl border',
                              badge.unlocked
                                ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                                : 'bg-white/[0.05] border-white/[0.10] text-[#71717A]',
                            )}
                          >
                            <IconComp className="h-4 w-4" />
                          </div>

                          <Badge variant={badge.unlocked ? 'emerald' : 'outline'}>
                            {badge.unlocked ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                <span>{badge.points ?? 100} PTS</span>
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" />
                                <span>Locked</span>
                              </>
                            )}
                          </Badge>
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-[#F5F5F7]">
                            {badge.name}
                          </h3>
                          <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                            {badge.description}
                          </p>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-[#71717A] tabular-nums">
                            <span>Progress</span>
                            <span>
                              {badge.current !== undefined && badge.max !== undefined
                                ? `${badge.current}/${badge.max}`
                                : `${progressPct}%`}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-500',
                                badge.unlocked ? 'bg-[#10B981]' : 'bg-[#71717A]',
                              )}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Friend Leaderboard */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#10B981]" />
                  <span>Circle Reliability Leaderboard</span>
                </CardTitle>
                <CardDescription>
                  Compare FairScore ratings and active streaks with your group circle
                </CardDescription>
              </CardHeader>

              <CardContent className="p-0 border-t border-white/[0.07]">
                {leaderboard.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      tone="neutral"
                      icon={Users}
                      title="No circle members ranked yet"
                      description="Invite friends or join a shared group to compare FairScore reliability streaks."
                      actionLabel="Explore Friends"
                      actionHref={routes.friends}
                    />
                  </div>
                ) : (
                  <>
                    {/* Mobile Compact Rows */}
                    <div className="sm:hidden divide-y divide-white/[0.07]">
                      {leaderboard.map((row) => {
                        const rowScore = row.isCurrentUser ? fairScore : row.score;
                        const rowTier = row.isCurrentUser ? tier : row.tier;
                        const rowStreak = row.isCurrentUser ? streakDays : row.streak;

                        return (
                          <ListRow
                            key={row.rank}
                            accent={row.isCurrentUser ? 'emerald' : 'default'}
                            leading={
                              <span
                                className={cn(
                                  'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold tabular-nums',
                                  row.rank === 1
                                    ? 'bg-[#FBBF24]/15 border-[#FBBF24]/35 text-[#FBBF24]'
                                    : 'bg-[#141418] border-white/[0.12] text-[#A1A1AA]',
                                )}
                              >
                                #{row.rank}
                              </span>
                            }
                            title={
                              row.isCurrentUser
                                ? `${shortName(row.name) || 'You'} (You)`
                                : shortName(row.name) || 'Member'
                            }
                            badges={
                              <Badge variant={TIER_VARIANT_MAP[rowTier] ?? 'secondary'}>
                                {rowTier}
                              </Badge>
                            }
                            subtitle={`${rowStreak}d streak`}
                            amount={rowScore}
                            amountTone={row.isCurrentUser ? 'emerald' : 'default'}
                            trailing={
                              !row.isCurrentUser ? (
                                <Button
                                  variant={cheered[row.name] ? 'emerald-outline' : 'secondary'}
                                  size="xs"
                                  onClick={() => handleCheer(row.name)}
                                >
                                  {cheered[row.name] ? 'Cheered' : 'Cheer'}
                                </Button>
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#141418]/80 border-b border-white/[0.08] text-[12px] font-medium text-[#A1A1AA]">
                            <th className="py-3 px-4">Rank</th>
                            <th className="py-3 px-4">Member</th>
                            <th className="py-3 px-4">FairScore</th>
                            <th className="py-3 px-4">Tier</th>
                            <th className="py-3 px-4">Streak</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] text-[13px]">
                          {leaderboard.map((row) => {
                            const rowScore = row.isCurrentUser ? fairScore : row.score;
                            const rowTier = row.isCurrentUser ? tier : row.tier;
                            const rowStreak = row.isCurrentUser ? streakDays : row.streak;

                            return (
                              <tr
                                key={row.rank}
                                className={cn(
                                  'transition-colors hover:bg-white/[0.03]',
                                  row.isCurrentUser && 'bg-[#10B981]/[0.06]',
                                )}
                              >
                                <td
                                  className={cn(
                                    'py-3 px-4 font-bold tabular-nums',
                                    row.rank === 1 ? 'text-[#FBBF24]' : 'text-[#A1A1AA]',
                                  )}
                                >
                                  #{row.rank}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <UserAvatar
                                      name={row.name || 'Member'}
                                      avatarUrl={
                                        row.isCurrentUser
                                          ? (profile?.avatarUrl ?? row.avatarUrl)
                                          : row.avatarUrl
                                      }
                                      size="sm"
                                      tone={row.isCurrentUser ? 'emerald' : 'default'}
                                    />
                                    <span className="font-medium text-[#F5F5F7]">
                                      {row.name}
                                      {row.isCurrentUser ? (
                                        <span className="ml-1.5 text-xs text-[#34D399]">
                                          (You)
                                        </span>
                                      ) : null}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-semibold text-[#F5F5F7] tabular-nums">
                                  {rowScore}
                                </td>
                                <td className="py-3 px-4">
                                  <Badge variant={TIER_VARIANT_MAP[rowTier] ?? 'secondary'}>
                                    {rowTier}
                                  </Badge>
                                </td>
                                <td className="py-3 px-4 font-semibold text-[#FBBF24] tabular-nums">
                                  {rowStreak}d
                                </td>
                                <td className="py-3 px-4 text-right">
                                  {!row.isCurrentUser ? (
                                    <Button
                                      variant={
                                        cheered[row.name] ? 'emerald-outline' : 'secondary'
                                      }
                                      size="xs"
                                      onClick={() => handleCheer(row.name)}
                                    >
                                      {cheered[row.name] ? 'Cheered' : 'Cheer'}
                                    </Button>
                                  ) : (
                                    <span className="text-xs text-[#71717A]">You</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppLayout>
  );
}
