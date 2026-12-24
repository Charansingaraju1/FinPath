import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  FinancialOverview,
  FinancialGoal,
  DailyAction,
  Opportunity
} from '../types';
import { formatCurrency, formatCompactCurrency } from '../utils/formatters';
import { Modal } from '../components/common/Modal';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Check,
  Plus,
  Compass,
  Calendar,
  Sparkles,
  Target,
  PieChart as PieChartIcon,
  BarChart3,
  Receipt,
  HeartPulse,
  Info,
  Edit3,
  Trash2,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';

interface ExpenseTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      name?: string;
      category?: string;
      value?: number;
      amount?: number;
      color?: string;
    };
  }>;
  totalExpenses: number;
}

const CustomExpenseTooltip: React.FC<ExpenseTooltipProps> = ({ active, payload, totalExpenses }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    const name = item.name || item.category || 'Expense';
    const amount = Number(item.value ?? item.amount ?? 0);
    const percentage = totalExpenses > 0 ? ((amount / totalExpenses) * 100).toFixed(1) : '0.0';
    const color = item.color || '#C74634';

    return (
      <div className="bg-[#FFF9F1] px-3 py-2 rounded-xl border border-[#E5D8CB] shadow-md text-left z-50 pointer-events-none">
        <div className="flex items-center gap-1.5 mb-1">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="text-xs font-bold text-[#49362E]">{name}</span>
        </div>
        <div className="text-sm font-bold font-display text-[#C74634]">
          {formatCurrency(amount)}
        </div>
        <div className="text-[10px] font-medium text-[#79675E] mt-0.5">
          {percentage}% of monthly expenses
        </div>
      </div>
    );
  }
  return null;
};

function computeMonthsBetween(deadlineStr: string): number {
  if (!deadlineStr) return 1;
  const target = new Date(deadlineStr + 'T00:00:00');
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (Number.isNaN(target.getTime()) || target <= now) return 0;

  let months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
  const shifted = new Date(now);
  shifted.setMonth(shifted.getMonth() + months);
  if (shifted > target) {
    months -= 1;
    shifted.setTime(now.getTime());
    shifted.setMonth(shifted.getMonth() + months);
  }
  const extraDays = Math.floor((target.getTime() - shifted.getTime()) / (1000 * 60 * 60 * 24));
  if (extraDays > 15) months += 1;
  return Math.max(1, months);
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [overview, setOverview] = useState<FinancialOverview | null>(null);
  const [activeGoal, setActiveGoal] = useState<FinancialGoal | null>(null);
  const [allGoals, setAllGoals] = useState<FinancialGoal[]>([]);
  const [dailyActions, setDailyActions] = useState<DailyAction[]>([]);
  const [savedOpportunities, setSavedOpportunities] = useState<Opportunity[]>([]);
  const [expenseChartType, setExpenseChartType] = useState<'donut' | 'bar'>('donut');

  // Modals state
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);
  const [isCreateGoalOpen, setIsCreateGoalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<FinancialGoal | null>(null);

  // Goal Form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState('SAVINGS');
  const [goalTargetAmount, setGoalTargetAmount] = useState<number>(50000);
  const [goalCurrentAllocated, setGoalCurrentAllocated] = useState<number>(0);
  const [goalDeadline, setGoalDeadline] = useState<string>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().split('T')[0];
  });
  const [goalPriority, setGoalPriority] = useState('HIGH');
  const [goalFormError, setGoalFormError] = useState<string | null>(null);
  const [goalSaving, setGoalSaving] = useState(false);

  const reloadData = async () => {
    try {
      setDashboardError(null);
      const [ovData, goalData, goalsList, actionsData, oppsData] = await Promise.allSettled([
        api.getFinancialOverview(),
        api.getActiveGoal(),
        api.getGoals(),
        api.getDailyActions(),
        api.getSavedOpportunities(),
      ]);

      if (ovData.status === 'fulfilled') setOverview(ovData.value);
      if (goalData.status === 'fulfilled') setActiveGoal(goalData.value);
      if (goalsList.status === 'fulfilled') setAllGoals(goalsList.value || []);
      if (actionsData.status === 'fulfilled') setDailyActions(actionsData.value);
      if (oppsData.status === 'fulfilled') setSavedOpportunities(oppsData.value);

      if (ovData.status === 'rejected' && goalsList.status === 'rejected') {
        setDashboardError(ovData.reason instanceof Error ? ovData.reason.message : 'Unable to load dashboard metrics.');
      }
    } catch (err: unknown) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to refresh dashboard data.');
    }
  };

  useEffect(() => {
    let ignore = false;
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setDashboardError(null);
        const [ovData, goalData, goalsList, actionsData, oppsData] = await Promise.allSettled([
          api.getFinancialOverview(),
          api.getActiveGoal(),
          api.getGoals(),
          api.getDailyActions(),
          api.getSavedOpportunities(),
        ]);

        if (!ignore) {
          if (ovData.status === 'fulfilled') setOverview(ovData.value);
          if (goalData.status === 'fulfilled') setActiveGoal(goalData.value);
          if (goalsList.status === 'fulfilled') setAllGoals(goalsList.value || []);
          if (actionsData.status === 'fulfilled') setDailyActions(actionsData.value);
          if (oppsData.status === 'fulfilled') setSavedOpportunities(oppsData.value);

          if (ovData.status === 'rejected' && goalsList.status === 'rejected') {
            setDashboardError(ovData.reason instanceof Error ? ovData.reason.message : 'Unable to load dashboard metrics.');
          }
        }
      } catch (err: unknown) {
        if (!ignore) {
          setDashboardError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadDashboard();
    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleTask = async (taskId: number) => {
    try {
      setDashboardError(null);
      await api.toggleRoadmapTask(taskId);
      const updatedActions = await api.getDailyActions();
      setDailyActions(updatedActions);
    } catch (err: unknown) {
      setDashboardError(err instanceof Error ? err.message : 'Failed to update task status.');
    }
  };

  // Open create goal form
  const handleOpenCreateGoal = () => {
    setEditingGoal(null);
    setGoalTitle('');
    setGoalType('SAVINGS');
    setGoalTargetAmount(50000);
    setGoalCurrentAllocated(0);
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    setGoalDeadline(d.toISOString().split('T')[0]);
    setGoalPriority('HIGH');
    setGoalFormError(null);
    setIsCreateGoalOpen(true);
  };

  // Open edit goal form
  const handleOpenEditGoal = (goal: FinancialGoal) => {
    setEditingGoal(goal);
    setGoalTitle(goal.title);
    setGoalType(goal.goalType || 'SAVINGS');
    setGoalTargetAmount(goal.targetAmount);
    setGoalCurrentAllocated(goal.currentAllocated || 0);
    setGoalDeadline(goal.deadline ? goal.deadline.split('T')[0] : '');
    setGoalPriority(goal.priority || 'MEDIUM');
    setGoalFormError(null);
    setIsCreateGoalOpen(true);
  };

  // Save goal (create or update)
  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalFormError(null);

    if (!goalTitle.trim()) {
      setGoalFormError('Please enter a goal title.');
      return;
    }
    if (goalTargetAmount <= 0) {
      setGoalFormError('Target amount must be greater than zero.');
      return;
    }
    if (!goalDeadline) {
      setGoalFormError('Please choose a valid target deadline date.');
      return;
    }

    try {
      setGoalSaving(true);
      const goalPayload: Partial<FinancialGoal> = {
        title: goalTitle.trim(),
        goalType,
        targetAmount: Number(goalTargetAmount),
        currentAllocated: Number(goalCurrentAllocated || 0),
        deadline: goalDeadline,
        priority: goalPriority,
        currency: 'INR',
        status: 'ACTIVE',
      };

      if (editingGoal && editingGoal.id) {
        await api.updateGoal(editingGoal.id, goalPayload);
      } else {
        await api.createGoal(goalPayload);
      }

      setIsCreateGoalOpen(false);
      setEditingGoal(null);
      await reloadData();
    } catch (err: any) {
      setGoalFormError(err.message || 'Failed to save goal. Please check your inputs.');
    } finally {
      setGoalSaving(false);
    }
  };

  // Delete goal
  const confirmDeleteGoal = async () => {
    if (!goalToDelete?.id) return;
    try {
      setDashboardError(null);
      await api.deleteGoal(goalToDelete.id);
      setGoalToDelete(null);
      await reloadData();
    } catch (err: unknown) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to delete financial goal.');
    }
  };

  // Set goal as active primary target
  const handleSetActiveGoal = async (goal: FinancialGoal) => {
    if (!goal.id) return;
    try {
      setDashboardError(null);
      await api.activateGoal(goal.id);
      await reloadData();
    } catch (err: unknown) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to switch active goal.');
    }
  };

  // Calculate live preview in goal form
  const previewGap = Math.max(0, (goalTargetAmount || 0) - (goalCurrentAllocated || 0));
  const previewMonths = computeMonthsBetween(goalDeadline);
  const previewMonthlyReq = previewMonths > 0 ? Math.round(previewGap / previewMonths) : previewGap;
  const isUnrealisticTarget = overview && overview.monthlySurplus !== undefined && previewMonthlyReq > (overview.monthlySurplus > 0 ? overview.monthlySurplus * 1.5 : 1000);

  if (loading) {
    return (
      <div className="min-h-screen py-16 px-4 max-w-7xl mx-auto flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#C74634] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-[#79675E]">Loading your financial dashboard...</p>
        </div>
      </div>
    );
  }

  // Bar chart data for Income vs Expenses
  const cashFlowChartData = [
    {
      name: 'Cash Flow',
      Income: overview?.monthlyTakeHomeIncome || 0,
      Expenses: overview?.monthlyTotalExpenses || 0,
    },
  ];

  // Unified expense breakdown data calculations
  const essentialExpenses = overview?.monthlyEssentialExpenses || 0;
  const discretionaryExpenses = overview?.monthlyDiscretionaryExpenses || 0;
  const debtExpenses = overview?.monthlyDebtRepayments || 0;
  const totalExpenses = overview?.monthlyTotalExpenses || (essentialExpenses + discretionaryExpenses + debtExpenses);
  const hasExpenses = totalExpenses > 0;

  // Harmonious terracotta & warm cream palette colors
  const expenseColors = {
    essential: '#C74634',     // Primary terracotta
    discretionary: '#DE8A6D', // Warm coral terracotta
    debt: '#872719',          // Deep crimson terracotta
  };

  const categoryBreakdownData = [
    { name: 'Essential', category: 'Essential', value: essentialExpenses, amount: essentialExpenses, color: expenseColors.essential },
    { name: 'Discretionary', category: 'Discretionary', value: discretionaryExpenses, amount: discretionaryExpenses, color: expenseColors.discretionary },
    { name: 'Debt', category: 'Debt', value: debtExpenses, amount: debtExpenses, color: expenseColors.debt },
  ];

  // For donut chart: filter out zero-value segments to avoid 0-degree arc artifacts
  const donutChartData = categoryBreakdownData.filter((item) => item.value > 0);

  // For bar chart: include all categories so 0-value categories display accurately at zero
  const barChartData = categoryBreakdownData;

  const healthScore = overview?.healthScore ?? null;
  const isHealthAssessable = healthScore !== null && overview?.healthScoreCategory !== 'NOT_ASSESSABLE';
  const healthCategory = !isHealthAssessable
    ? 'Incomplete Profile'
    : overview?.healthScoreCategory === 'NEEDS_ATTENTION'
    ? 'Needs Attention'
    : overview?.healthScoreCategory || (healthScore >= 80 ? 'EXCELLENT' : healthScore >= 65 ? 'GOOD' : healthScore >= 50 ? 'FAIR' : 'Needs Attention');

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-left space-y-10">
      {dashboardError && (
        <div role="alert" className="p-4 rounded-2xl bg-[#F4E2D9] border border-[#C74634]/30 text-xs text-[#9E3529] flex items-center justify-between gap-3">
          <span>{dashboardError}</span>
          <button
            type="button"
            onClick={() => reloadData()}
            className="px-3 py-1.5 rounded-full font-semibold bg-white border border-[#D9A28F] text-[#9E3529] hover:bg-[#FFF9F1] shrink-0"
          >
            Retry
          </button>
        </div>
      )}
      {/* Header Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5D8CB]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#49362E]">
            Welcome back, {user?.displayName || 'Friend'}
          </h1>
          <p className="text-sm sm:text-base text-[#79675E] mt-1">
            Your personalized fintech command center and goal milestone tracker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsGoalsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-xs text-[#49362E] bg-[#FFF9F1] border border-[#E5D8CB] hover:bg-[#F4E2D9] shadow-2xs transition-colors"
          >
            <Target className="w-3.5 h-3.5 text-[#C74634]" />
            Goal Planner ({allGoals.length})
          </button>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-xs text-[#49362E] bg-[#FFF9F1] border border-[#E5D8CB] hover:bg-[#F4E2D9] shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#C74634]" />
            Record Transaction
          </Link>
          <Link
            to="/opportunities"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-xs text-white bg-[#C74634] hover:bg-[#9E3529] shadow-xs transition-colors"
          >
            <Compass className="w-3.5 h-3.5" />
            Find Opportunities
          </Link>
        </div>
      </div>

      {/* 6 Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* 1: Monthly Income */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Take-Home</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.monthlyTakeHomeIncome)}
          </div>
          <span className="text-[10px] text-[#79675E]">Monthly net income</span>
        </div>

        {/* 2: Monthly Expenses */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Expenses</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.monthlyTotalExpenses)}
          </div>
          <span className="text-[10px] text-[#79675E]">Total monthly costs</span>
        </div>

        {/* 3: Surplus / Deficit */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Monthly Surplus</span>
          <div className={`text-xl font-bold font-display mt-1 ${
            (overview?.monthlySurplus || 0) >= 0 ? 'text-[#356B4B]' : 'text-[#9E3529]'
          }`}>
            {(overview?.monthlySurplus || 0) >= 0 ? '+' : ''}{formatCurrency(overview?.monthlySurplus)}
          </div>
          <span className="text-[10px] text-[#79675E]">
            {(overview?.monthlySurplus || 0) >= 0 ? 'Safe monthly buffer' : 'Cash deficit'}
          </span>
        </div>

        {/* 4: Current Savings */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Savings Reserve</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.currentSavings)}
          </div>
          <span className="text-[10px] text-[#79675E]">Liquid bank balance</span>
        </div>

        {/* 5: Active Goal Target */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Active Target</span>
          <div className="text-xl font-bold font-display text-[#C74634] mt-1">
            {formatCurrency(activeGoal?.targetAmount)}
          </div>
          <span className="text-[10px] text-[#79675E] truncate block">
            {activeGoal?.title || 'No active goal'}
          </span>
        </div>

        {/* 6: Remaining Gap */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Remaining Gap</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(activeGoal?.remainingGap)}
          </div>
          <span className="text-[10px] text-[#79675E]">
            {activeGoal?.monthsRemaining ? `${activeGoal.monthsRemaining} mo remaining` : 'On track'}
          </span>
        </div>
      </div>

      {/* Feature A: Financial Health Indicator Standout Card */}
      <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-7 border border-[#E5D8CB] shadow-soft">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5D8CB]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F4E2D9] flex items-center justify-center text-[#C74634]">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold text-[#49362E]">Financial Health Indicator</h2>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  !isHealthAssessable ? 'bg-[#F6E9D8] text-[#79675E]' : healthScore >= 75 ? 'bg-[#DCE8DE] text-[#356B4B]' : healthScore >= 50 ? 'bg-[#F4E2D9] text-[#9E3529]' : 'bg-[#FDE8E4] text-[#872719]'
                }`}>
                  {healthCategory}
                </span>
              </div>
              <p className="text-xs text-[#79675E] mt-0.5">
                Deterministic 100-point resilience model based on real cash flow, liquidity, and debt ratios.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right sm:pr-2">
              <div className="text-3xl font-display font-bold text-[#49362E]">
                {isHealthAssessable ? healthScore : '—'} <span className="text-sm font-sans font-semibold text-[#79675E]">/ 100</span>
              </div>
              <span className="text-[10px] font-medium text-[#79675E]">Resilience Score</span>
            </div>
            <button
              onClick={() => setIsHealthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5D8CB] bg-white hover:bg-[#F6E9D8] text-xs font-semibold text-[#49362E] transition-colors"
            >
              <Info className="w-3.5 h-3.5 text-[#C74634]" />
              Calculation Methodology
            </button>
          </div>
        </div>

        {/* Itemized 4-Factor Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {(overview?.healthScoreFactors && overview.healthScoreFactors.length > 0 ? overview.healthScoreFactors : [
            { name: 'Profile Completeness', score: 0, maxScore: 100, status: 'INCOMPLETE', explanation: 'Complete your financial baseline in Onboarding or Settings to compute your deterministic resilience score.' },
          ]).map((factor, idx) => {
            const factorPct = Math.min(100, Math.round((factor.score / factor.maxScore) * 100));
            return (
              <div key={idx} className="p-4 rounded-2xl bg-[#F6E9D8]/50 border border-[#E5D8CB]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-[#49362E]">{factor.name}</span>
                  <span className="font-display font-bold text-[#C74634]">
                    {factor.score}/{factor.maxScore}
                  </span>
                </div>
                <div className="w-full bg-[#E5D8CB] h-2 rounded-full overflow-hidden mb-2">
                  <div
                    className="bg-[#C74634] h-full rounded-full transition-all duration-500"
                    style={{ width: `${factorPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#79675E] leading-relaxed">
                  {factor.explanation}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Primary Goal Card + Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Primary Goal Card & Feasibility */}
        <div className="lg:col-span-7 space-y-6">
          {activeGoal ? (
            <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-8 border border-[#E5D8CB] shadow-soft relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E5D8CB]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#C74634] uppercase tracking-wider">
                      Primary Financial Goal
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F4E2D9] text-[#9E3529]">
                      {activeGoal.goalType?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#49362E] mt-0.5">{activeGoal.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#DCE8DE] text-[#356B4B]">
                    {activeGoal.progressPercentage || 0}% Complete
                  </span>
                  <button
                    onClick={() => handleOpenEditGoal(activeGoal)}
                    className="p-1.5 rounded-lg border border-[#E5D8CB] bg-white hover:bg-[#F6E9D8] text-[#79675E] hover:text-[#49362E]"
                    title="Edit Goal"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="my-5">
                <div className="flex justify-between text-xs text-[#79675E] mb-1.5">
                  <span>Allocated: {formatCurrency(activeGoal.currentAllocated)}</span>
                  <span>Target: {formatCurrency(activeGoal.targetAmount)}</span>
                </div>
                <div className="w-full bg-[#E5D8CB] h-3 rounded-full overflow-hidden">
                  <div
                    className="bg-[#C74634] h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, activeGoal.progressPercentage || 0)}%` }}
                  />
                </div>
              </div>

              {/* Required Monthly Contribution & Feasibility Insight */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4 p-4 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB]">
                <div>
                  <span className="text-xs text-[#79675E]">Required Monthly Contribution:</span>
                  <div className="text-xl font-bold text-[#C74634] mt-0.5">
                    {formatCurrency(activeGoal.requiredMonthlyContribution)} <span className="text-xs font-normal text-[#79675E]">/ month</span>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#79675E]">Timeline Deadline:</span>
                  <div className="text-sm font-bold text-[#49362E] mt-1 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#79675E]" />
                    {activeGoal.deadline} ({activeGoal.monthsRemaining} months left)
                  </div>
                </div>
              </div>

              {/* Actionable Assessment Advice */}
              {overview?.activeGoalAssessment && (
                <div className="mt-4 p-4 rounded-xl bg-white border border-[#E5D8CB] text-xs text-[#79675E] space-y-2">
                  <div className="font-bold text-[#49362E] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C74634]" />
                    <span>Feasibility Assessment: {overview.activeGoalAssessment.statusLabel}</span>
                  </div>
                  <p className="leading-relaxed">{overview.activeGoalAssessment.explanation}</p>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5D8CB]">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setIsGoalsModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#49362E] bg-white border border-[#E5D8CB] px-3 py-1.5 rounded-xl hover:bg-[#F6E9D8] transition-colors"
                  >
                    <Target className="w-3.5 h-3.5 text-[#C74634]" />
                    Manage All Goals ({allGoals.length})
                  </button>
                  <button
                    onClick={handleOpenCreateGoal}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C74634] hover:text-[#9E3529]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Another Goal
                  </button>
                </div>
                <Link
                  to="/roadmap"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C74634] hover:text-[#9E3529]"
                >
                  View Full Execution Roadmap <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFF9F1] rounded-3xl p-8 border border-[#E5D8CB] shadow-soft text-center space-y-4">
              <Target className="w-12 h-12 text-[#C74634] mx-auto opacity-70" />
              <h2 className="font-display text-2xl font-bold text-[#49362E]">Set Your First Financial Goal</h2>
              <p className="text-sm text-[#79675E] max-w-md mx-auto">
                Define an emergency fund, launch budget, or savings target to generate a step-by-step roadmap and contribution formula.
              </p>
              <button
                onClick={handleOpenCreateGoal}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-semibold text-white bg-[#C74634] hover:bg-[#9E3529] text-sm shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Financial Goal
              </button>
            </div>
          )}

          {/* Income vs Expenses Chart */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <h3 className="font-display text-xl font-bold text-[#49362E] mb-4">Cash Flow Overview</h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlowChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#79675E" fontSize={12} />
                  <YAxis stroke="#79675E" fontSize={12} tickFormatter={(val) => formatCompactCurrency(Number(val))} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(Number(val)), '']}
                    contentStyle={{ backgroundColor: '#FFF9F1', borderRadius: '12px', borderColor: '#E5D8CB' }}
                  />
                  <Bar dataKey="Income" fill="#356B4B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#C74634" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: "What Should I Do Today?" & Saved Opportunities */}
        <div className="lg:col-span-5 space-y-6">
          {/* Today's Action Items */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5D8CB] mb-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#C74634]" />
                <h3 className="font-display text-xl font-bold text-[#49362E]">What Should I Do Today?</h3>
              </div>
              <Link to="/roadmap" className="text-xs font-bold text-[#C74634] hover:underline">
                Roadmap
              </Link>
            </div>

            {dailyActions.length > 0 ? (
              <div className="space-y-3">
                {dailyActions.map((action) => (
                  <div
                    key={action.taskId}
                    className="p-3.5 rounded-xl bg-white border border-[#E5D8CB] hover:border-[#C74634]/50 transition-colors flex items-start gap-3"
                  >
                    <button
                      onClick={() => handleToggleTask(action.taskId)}
                      className="mt-0.5 w-5 h-5 rounded-md border-2 border-[#E5D8CB] hover:border-[#C74634] flex items-center justify-center transition-colors"
                      aria-label="Mark task complete"
                    >
                      <Check className="w-3.5 h-3.5 text-transparent hover:text-[#C74634]" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#49362E] truncate">{action.title}</div>
                      <div className="flex items-center gap-2 text-[10px] text-[#79675E] mt-1">
                        <span className="bg-[#F4E2D9] px-1.5 py-0.5 rounded text-[#9E3529] font-medium">
                          {action.stage}
                        </span>
                        <span>{action.reason}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-[#79675E]">
                All daily priorities completed! Check your full roadmap for upcoming milestones.
              </div>
            )}
          </div>

          {/* Monthly Expense Split Interactive Card */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            {/* Header with Title and Segmented Chart Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5D8CB] mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#49362E]">Monthly Expense Split</h3>
                <p className="text-[11px] text-[#79675E]">Essential vs discretionary vs debt allocation</p>
              </div>

              {/* Segmented Control Toggle */}
              <div
                role="tablist"
                aria-label="Expense chart type"
                className="inline-flex self-start sm:self-auto p-1 bg-[#F4E2D9] rounded-xl border border-[#E5D8CB]"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-donut-chart"
                  aria-selected={expenseChartType === 'donut'}
                  aria-controls="expense-chart-view"
                  onClick={() => setExpenseChartType('donut')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C74634] ${
                    expenseChartType === 'donut'
                      ? 'bg-[#C74634] text-white shadow-xs'
                      : 'text-[#79675E] hover:text-[#49362E] hover:bg-[#FBF5EC]/60'
                  }`}
                >
                  <PieChartIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Donut</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-bar-chart"
                  aria-selected={expenseChartType === 'bar'}
                  aria-controls="expense-chart-view"
                  onClick={() => setExpenseChartType('bar')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C74634] ${
                    expenseChartType === 'bar'
                      ? 'bg-[#C74634] text-white shadow-xs'
                      : 'text-[#79675E] hover:text-[#49362E] hover:bg-[#FBF5EC]/60'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bar</span>
                </button>
              </div>
            </div>

            {/* Chart Body or Empty State */}
            <div id="expense-chart-view" role="tabpanel" aria-labelledby={expenseChartType === 'donut' ? 'tab-donut-chart' : 'tab-bar-chart'}>
              {!hasExpenses ? (
                <div className="h-52 w-full flex flex-col items-center justify-center p-6 text-center bg-[#FAF3EA]/70 rounded-2xl border border-dashed border-[#E5D8CB]">
                  <div className="w-10 h-10 rounded-full bg-[#F4E2D9] flex items-center justify-center text-[#C74634] mb-2">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-[#49362E]">No Expense Data Recorded</p>
                  <p className="text-[11px] text-[#79675E] max-w-xs mt-1">
                    Record your expenses or update your budget to see your monthly category breakdown.
                  </p>
                  <Link
                    to="/transactions"
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#C74634] hover:bg-[#9E3529] transition-colors"
                  >
                    Record Expense
                  </Link>
                </div>
              ) : expenseChartType === 'donut' ? (
                <div className="relative h-52 w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={72}
                        paddingAngle={donutChartData.length > 1 ? 4 : 0}
                        dataKey="value"
                      >
                        {donutChartData.map((entry, index) => (
                          <Cell key={`donut-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomExpenseTooltip totalExpenses={totalExpenses} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Total in center of donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-bold text-[#79675E] uppercase tracking-wider">Total</span>
                    <span className="text-sm sm:text-base font-bold text-[#49362E] font-display">
                      {formatCurrency(totalExpenses)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barChartData}
                      margin={{ top: 18, right: 10, left: -10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5D8CB" opacity={0.6} />
                      <XAxis
                        dataKey="category"
                        tick={{ fill: '#49362E', fontSize: 11, fontWeight: 600 }}
                        tickLine={false}
                        axisLine={{ stroke: '#E5D8CB' }}
                        interval={0}
                      />
                      <YAxis
                        tickFormatter={(val) => formatCompactCurrency(Number(val))}
                        tick={{ fill: '#79675E', fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        domain={[0, 'auto']}
                        width={45}
                      />
                      <Tooltip
                        content={<CustomExpenseTooltip totalExpenses={totalExpenses} />}
                        cursor={{ fill: 'rgba(231, 191, 169, 0.15)', radius: 8 }}
                      />
                      <Bar
                        dataKey="amount"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={44}
                        label={{
                          position: 'top',
                          formatter: (val: any) => (Number(val) > 0 ? formatCompactCurrency(Number(val)) : ''),
                          fill: '#79675E',
                          fontSize: 10,
                          fontWeight: 600,
                        }}
                      >
                        {barChartData.map((entry, index) => (
                          <Cell key={`bar-cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Complete Category Legend */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#E5D8CB]/60 text-center mt-2">
                {categoryBreakdownData.map((cat) => (
                  <div
                    key={cat.name}
                    className="flex flex-col items-center p-1.5 rounded-xl hover:bg-[#FAF3EA]/80 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#49362E]">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      {cat.name}
                    </span>
                    <span className="text-xs font-bold text-[#49362E] font-display mt-0.5">
                      {formatCurrency(cat.value)}
                    </span>
                    <span className="text-[10px] text-[#79675E]">
                      {totalExpenses > 0 ? `${((cat.value / totalExpenses) * 100).toFixed(1)}%` : '0.0%'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Opportunities Quick Widget */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5D8CB] mb-3">
              <h3 className="font-display text-lg font-bold text-[#49362E]">Saved Opportunities</h3>
              <Link to="/opportunities" className="text-xs font-bold text-[#C74634] hover:underline">
                View All
              </Link>
            </div>

            {savedOpportunities.length > 0 ? (
              <div className="space-y-2.5">
                {savedOpportunities.slice(0, 3).map((opp) => (
                  <Link
                    key={opp.id}
                    to={`/opportunities/${opp.id}`}
                    className="block p-3 rounded-xl bg-white border border-[#E5D8CB] hover:border-[#C74634]/60 transition-colors"
                  >
                    <div className="text-xs font-bold text-[#49362E] truncate">{opp.title}</div>
                    <div className="flex items-center justify-between text-[10px] text-[#79675E] mt-1">
                      <span>{opp.targetCustomer}</span>
                      <span className="font-semibold text-[#356B4B]">Fit: {opp.userCalculatedFitScore || opp.baseFitScore}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-xs text-[#79675E]">
                No saved opportunities yet. Explore the catalog to bookmark problems worth solving.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Feature A: Transparent Health Score Methodology Modal */}
      <Modal
        isOpen={isHealthModalOpen}
        onClose={() => setIsHealthModalOpen(false)}
        title="Financial Health Scoring Methodology"
        maxWidth="2xl"
      >
        <div className="space-y-5 text-left text-xs text-[#49362E]">
          <p className="text-sm text-[#79675E] leading-relaxed">
            FinPath computes your resilience score using a transparent 100-point formula based strictly on your verified cash flow and balance metrics. We never query external credit bureaus or sell personal data.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB]">
              <div className="flex items-center justify-between font-bold text-sm text-[#49362E] mb-1">
                <span>1. Emergency Reserve</span>
                <span className="text-[#C74634]">Max 30 pts</span>
              </div>
              <p className="text-[11px] text-[#79675E] leading-relaxed">
                <strong>Formula:</strong> Liquid Savings &divide; Total Monthly Living Expenses.<br />
                Target benchmark is 3 to 6 months of essential living costs. 6+ months awards the full 30 points; under 1 month scores lowest.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB]">
              <div className="flex items-center justify-between font-bold text-sm text-[#49362E] mb-1">
                <span>2. Monthly Cash Flow</span>
                <span className="text-[#C74634]">Max 30 pts</span>
              </div>
              <p className="text-[11px] text-[#79675E] leading-relaxed">
                <strong>Formula:</strong> Monthly Net Surplus &divide; Take-Home Income.<br />
                A monthly savings rate of 20%+ awards the full 30 points. Living break-even or running a cash deficit reduces the score proportionally.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB]">
              <div className="flex items-center justify-between font-bold text-sm text-[#49362E] mb-1">
                <span>3. Debt Burden</span>
                <span className="text-[#C74634]">Max 25 pts</span>
              </div>
              <p className="text-[11px] text-[#79675E] leading-relaxed">
                <strong>Formula:</strong> Debt Repayments &divide; Take-Home Income.<br />
                Debt service under 15% of net income earns the full 25 points. Ratios exceeding 35% trigger elevated debt risk flags.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB]">
              <div className="flex items-center justify-between font-bold text-sm text-[#49362E] mb-1">
                <span>4. Goal Pacing</span>
                <span className="text-[#C74634]">Max 15 pts</span>
              </div>
              <p className="text-[11px] text-[#79675E] leading-relaxed">
                <strong>Formula:</strong> Goal Gap &divide; Months Remaining vs Cash Surplus.<br />
                Having active financial goals with realistic monthly required contributions that fit within monthly cash flow earns up to 15 points.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF3EA] border border-[#E5D8CB] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#356B4B] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[#79675E] leading-relaxed">
              <strong className="text-[#49362E]">Privacy & Precision:</strong> All calculations execute in real time using your recorded numbers. You can improve your score by increasing liquid savings, paying down high-cost debt, or extending milestone deadlines.
            </div>
          </div>
        </div>
      </Modal>

      {/* Feature B: Goal Planner & Manager Modal */}
      <Modal
        isOpen={isGoalsModalOpen}
        onClose={() => setIsGoalsModalOpen(false)}
        title="Financial Goal Planner"
        maxWidth="2xl"
      >
        <div className="space-y-5 text-left">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5D8CB]">
            <p className="text-xs text-[#79675E]">
              Track multiple targets, manage deadlines, and ensure monthly contributions match your cash flow.
            </p>
            <button
              onClick={handleOpenCreateGoal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#C74634] hover:bg-[#9E3529] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Goal
            </button>
          </div>

          {allGoals.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Target className="w-10 h-10 text-[#C74634] mx-auto opacity-70" />
              <div className="text-sm font-bold text-[#49362E]">No Financial Goals Created</div>
              <p className="text-xs text-[#79675E] max-w-sm mx-auto">
                Create an emergency fund, launch budget, or savings target to start tracking progress.
              </p>
              <button
                onClick={handleOpenCreateGoal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white bg-[#C74634]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Your First Goal
              </button>
            </div>
          ) : (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              {allGoals.map((goal) => {
                const isActive = activeGoal?.id === goal.id;
                return (
                  <div
                    key={goal.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      isActive ? 'bg-[#FAF3EA] border-[#C74634]/60 shadow-xs' : 'bg-white border-[#E5D8CB]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#49362E]">{goal.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F4E2D9] text-[#9E3529]">
                          {goal.goalType?.replace(/_/g, ' ')}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DCE8DE] text-[#356B4B]">
                            Active Primary
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!isActive && (
                          <button
                            onClick={() => handleSetActiveGoal(goal)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[#E5D8CB] hover:bg-[#F6E9D8] text-[#49362E]"
                          >
                            Set Active
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenEditGoal(goal)}
                          className="p-1.5 rounded-lg border border-[#E5D8CB] hover:bg-[#F6E9D8] text-[#79675E]"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setGoalToDelete(goal)}
                          className="p-1.5 rounded-lg border border-[#E5D8CB] hover:bg-[#FDE8E4] text-[#872719]"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full bg-[#E5D8CB] h-2 rounded-full overflow-hidden my-2">
                      <div
                        className="bg-[#C74634] h-full rounded-full"
                        style={{ width: `${Math.min(100, goal.progressPercentage || 0)}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#79675E] pt-1">
                      <div>
                        <span>Target: </span>
                        <strong className="text-[#49362E]">{formatCurrency(goal.targetAmount)}</strong>
                      </div>
                      <div>
                        <span>Allocated: </span>
                        <strong className="text-[#49362E]">{formatCurrency(goal.currentAllocated)}</strong>
                      </div>
                      <div>
                        <span>Required / Mo: </span>
                        <strong className="text-[#C74634]">{formatCurrency(goal.requiredMonthlyContribution)}</strong>
                      </div>
                      <div>
                        <span>Deadline: </span>
                        <strong className="text-[#49362E]">{goal.deadline}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Feature B: Create / Edit Goal Modal with Live Formula Preview */}
      <Modal
        isOpen={isCreateGoalOpen}
        onClose={() => setIsCreateGoalOpen(false)}
        title={editingGoal ? 'Edit Financial Goal' : 'Create Financial Goal'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4 text-left">
          {goalFormError && (
            <div className="p-3 rounded-xl bg-[#FDE8E4] border border-[#C74634]/40 text-xs text-[#872719] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{goalFormError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#49362E] mb-1">Goal Title</label>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g. 6-Month Emergency Fund, SaaS Launch Budget"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#49362E] mb-1">Goal Category</label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
              >
                <option value="SAVINGS">Savings</option>
                <option value="EMERGENCY_FUND">Emergency Fund</option>
                <option value="BUSINESS_LAUNCH">Business Launch</option>
                <option value="DEBT_PAYOFF">Debt Payoff</option>
                <option value="INVESTMENT">Investment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#49362E] mb-1">Priority</label>
              <select
                value={goalPriority}
                onChange={(e) => setGoalPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
              >
                <option value="HIGH">High Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="LOW">Low Priority</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#49362E] mb-1">Target Amount (₹)</label>
              <input
                type="number"
                min="100"
                step="any"
                required
                value={goalTargetAmount}
                onChange={(e) => setGoalTargetAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#49362E] mb-1">Current Savings (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={goalCurrentAllocated}
                onChange={(e) => setGoalCurrentAllocated(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#49362E] mb-1">Target Completion Date</label>
            <input
              type="date"
              required
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E] focus:outline-hidden focus:ring-2 focus:ring-[#C74634]"
            />
          </div>

          {/* Real-Time Mathematical Contribution Preview */}
          <div className="p-3.5 rounded-2xl bg-[#F6E9D8] border border-[#E5D8CB] text-xs space-y-1.5">
            <div className="flex items-center justify-between text-[#79675E]">
              <span>Remaining Gap:</span>
              <strong className="text-[#49362E]">{formatCurrency(previewGap)}</strong>
            </div>
            <div className="flex items-center justify-between text-[#79675E]">
              <span>Timeline:</span>
              <strong className="text-[#49362E]">{previewMonths} months</strong>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-[#E5D8CB]">
              <span className="font-bold text-[#49362E]">Required Monthly Savings:</span>
              <span className="font-display font-bold text-sm text-[#C74634]">
                {formatCurrency(previewMonthlyReq)} / mo
              </span>
            </div>
            <div className="text-[10px] text-[#79675E] text-center pt-1">
              Formula: (Target Amount - Current Savings) &divide; Months Remaining
            </div>
          </div>

          {/* Graceful Unrealistic Target Warning */}
          {isUnrealisticTarget && (
            <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C74634]/40 text-[11px] text-[#9E3529] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C74634]" />
              <div>
                <strong>Ambitious Target Alert:</strong> The required savings of {formatCurrency(previewMonthlyReq)}/month exceeds your estimated monthly surplus of {formatCurrency(overview?.monthlySurplus || 0)}. Consider extending the deadline or trimming discretionary spending.
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5D8CB]">
            <button
              type="button"
              onClick={() => setIsCreateGoalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#79675E] hover:text-[#49362E] hover:bg-[#F6E9D8] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={goalSaving}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#C74634] hover:bg-[#9E3529] disabled:opacity-50 transition-colors shadow-xs"
            >
              {goalSaving ? 'Saving...' : editingGoal ? 'Update Goal' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Goal Confirmation Modal */}
      <Modal
        isOpen={goalToDelete !== null}
        onClose={() => setGoalToDelete(null)}
        title="Delete Financial Goal?"
        maxWidth="sm"
      >
        <div className="space-y-4 text-left">
          <p className="text-xs text-[#79675E] leading-relaxed">
            Are you sure you want to delete <strong className="text-[#49362E]">{goalToDelete?.title}</strong>? Any linked transactions will remain in your ledger, but the goal target will be removed.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalToDelete(null)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#79675E] hover:bg-[#F6E9D8]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteGoal}
              className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#9E3529] hover:bg-[#C74634]"
            >
              Delete Goal
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
