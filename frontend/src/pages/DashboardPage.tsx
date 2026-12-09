import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Modal } from '../components/common/Modal';
import {
  FinancialOverview,
  FinancialGoal,
  Roadmap,
  DailyAction,
  Opportunity,
  Transaction
} from '../types';
import { formatCurrency, formatCompactCurrency } from '../utils/formatters';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  Target,
  Compass,
  ArrowRight,
  CheckCircle2,
  Calendar,
  Sparkles,
  Plus,
  Check,
  Pencil,
  Layers,
  Receipt
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<FinancialOverview | null>(null);
  const [activeGoal, setActiveGoal] = useState<FinancialGoal | null>(null);
  const [activeRoadmap, setActiveRoadmap] = useState<Roadmap | null>(null);
  const [dailyActions, setDailyActions] = useState<DailyAction[]>([]);
  const [savedOpportunities, setSavedOpportunities] = useState<Opportunity[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);

  // Goal Editor Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState('EMERGENCY_FUND');
  const [goalTarget, setGoalTarget] = useState<number>(500000);
  const [goalAllocated, setGoalAllocated] = useState<number>(0);
  const [goalDeadline, setGoalDeadline] = useState<string>('');
  const [goalCurrency, setGoalCurrency] = useState('INR');
  const [goalSaving, setGoalSaving] = useState(false);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const [ovData, goalData, roadmapData, actionsData, oppsData, txData] = await Promise.allSettled([
        api.getFinancialOverview(),
        api.getActiveGoal(),
        api.getActiveRoadmap(),
        api.getDailyActions(),
        api.getSavedOpportunities(),
        api.getTransactions(),
      ]);

      if (ovData.status === 'fulfilled') setOverview(ovData.value);
      if (goalData.status === 'fulfilled') setActiveGoal(goalData.value);
      if (roadmapData.status === 'fulfilled') setActiveRoadmap(roadmapData.value);
      if (actionsData.status === 'fulfilled') setDailyActions(actionsData.value);
      if (oppsData.status === 'fulfilled') setSavedOpportunities(oppsData.value);
      if (txData.status === 'fulfilled') setRecentTransactions(txData.value.slice(0, 5));

      if (ovData.status === 'rejected' && goalData.status === 'rejected') {
        setErrorMsg('Unable to load your financial metrics right now. Please try again.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleToggleTask = async (taskId: number) => {
    try {
      setErrorMsg(null);
      await api.toggleRoadmapTask(taskId);
      const [updatedRoadmap, updatedActions] = await Promise.all([
        api.getActiveRoadmap(),
        api.getDailyActions(),
      ]);
      setActiveRoadmap(updatedRoadmap);
      setDailyActions(updatedActions);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update task completion.');
    }
  };

  const openGoalEditor = () => {
    if (activeGoal) {
      setGoalTitle(activeGoal.title);
      setGoalType(activeGoal.goalType);
      setGoalTarget(activeGoal.targetAmount);
      setGoalAllocated(activeGoal.currentAllocated);
      setGoalDeadline(activeGoal.deadline);
      setGoalCurrency(activeGoal.currency || 'INR');
    } else {
      const sixMonthsOut = new Date();
      sixMonthsOut.setMonth(sixMonthsOut.getMonth() + 6);
      setGoalTitle('Emergency & Launch Reserve');
      setGoalType('EMERGENCY_FUND');
      setGoalTarget(500000);
      setGoalAllocated(0);
      setGoalDeadline(sixMonthsOut.toISOString().split('T')[0]);
      setGoalCurrency('INR');
    }
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setGoalSaving(true);
      setErrorMsg(null);
      if (activeGoal?.id) {
        await api.updateGoal(activeGoal.id, {
          title: goalTitle,
          goalType,
          targetAmount: goalTarget,
          currentAllocated: goalAllocated,
          deadline: goalDeadline,
          currency: goalCurrency,
        });
      } else {
        await api.createGoal({
          title: goalTitle,
          goalType,
          targetAmount: goalTarget,
          currentAllocated: goalAllocated,
          deadline: goalDeadline,
          currency: goalCurrency,
          priority: 'HIGH',
        });
      }
      setGoalModalOpen(false);
      await loadDashboard();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save financial goal.');
    } finally {
      setGoalSaving(false);
    }
  };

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

  const displayCurrency = activeGoal?.currency || 'INR';

  // Bar chart data for Income vs Expenses
  const cashFlowChartData = [
    {
      name: 'Cash Flow',
      Income: overview?.monthlyTakeHomeIncome || 0,
      Expenses: overview?.monthlyTotalExpenses || 0,
    },
  ];

  // Pie chart data for expense breakdown
  const expenseBreakdownData = [
    { name: 'Essential', value: overview?.monthlyEssentialExpenses || 0, color: '#C74634' },
    { name: 'Discretionary', value: overview?.monthlyDiscretionaryExpenses || 0, color: '#E7BFA9' },
    { name: 'Debt Repayments', value: overview?.monthlyDebtRepayments || 0, color: '#9E3529' },
  ].filter((item) => item.value > 0);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-left space-y-8">
      {/* Header Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5D8CB]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#49362E]">
            Welcome back, {user?.displayName || 'Friend'}
          </h1>
          <p className="text-sm sm:text-base text-[#79675E] mt-1">
            Your next step toward your financial goals starts here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!user?.onboardingCompleted && (
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-xs text-[#9E3529] bg-[#F4E2D9] border border-[#D9A28F] hover:bg-[#E7BFA9]/70 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Complete Onboarding
            </Link>
          )}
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

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#F4E2D9] border border-[#C74634]/30 text-xs text-[#9E3529] font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="font-bold underline ml-3"
          >
            Retry
          </button>
        </div>
      )}

      {/* 6 Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* 1: Monthly Income */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Take-Home</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.monthlyTakeHomeIncome, displayCurrency)}
          </div>
          <span className="text-[10px] text-[#79675E]">Monthly net income</span>
        </div>

        {/* 2: Monthly Expenses */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Expenses</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.monthlyTotalExpenses, displayCurrency)}
          </div>
          <span className="text-[10px] text-[#79675E]">Total monthly costs</span>
        </div>

        {/* 3: Surplus / Deficit */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Monthly Surplus</span>
          <div className={`text-xl font-bold font-display mt-1 ${
            (overview?.monthlySurplus || 0) >= 0 ? 'text-[#356B4B]' : 'text-[#9E3529]'
          }`}>
            {(overview?.monthlySurplus || 0) >= 0 ? '+' : ''}{formatCurrency(overview?.monthlySurplus, displayCurrency)}
          </div>
          <span className="text-[10px] text-[#79675E]">
            {(overview?.monthlySurplus || 0) >= 0 ? 'Safe monthly buffer' : 'Cash deficit'}
          </span>
        </div>

        {/* 4: Current Savings */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Savings Reserve</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {formatCurrency(overview?.currentSavings, displayCurrency)}
          </div>
          <span className="text-[10px] text-[#79675E]">Liquid bank balance</span>
        </div>

        {/* 5: Active Goal Target */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Active Target</span>
          <div className="text-xl font-bold font-display text-[#C74634] mt-1">
            {activeGoal ? formatCurrency(activeGoal.targetAmount, displayCurrency) : '—'}
          </div>
          <span className="text-[10px] text-[#79675E] truncate block">
            {activeGoal?.title || 'No active goal'}
          </span>
        </div>

        {/* 6: Remaining Gap */}
        <div className="bg-[#FFF9F1] p-4 rounded-2xl border border-[#E5D8CB] shadow-soft">
          <span className="text-[11px] font-bold text-[#79675E] uppercase tracking-wider">Remaining Gap</span>
          <div className="text-xl font-bold font-display text-[#49362E] mt-1">
            {activeGoal ? formatCurrency(activeGoal.remainingGap, displayCurrency) : '—'}
          </div>
          <span className="text-[10px] text-[#79675E]">
            {activeGoal?.monthsRemaining !== undefined ? `${activeGoal.monthsRemaining} mo remaining` : 'Set deadline'}
          </span>
        </div>
      </div>

      {/* Main Grid: Primary Goal Card + Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Primary Goal Card, Charts, Recent Transactions */}
        <div className="lg:col-span-7 space-y-6">
          {activeGoal ? (
            <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-8 border border-[#E5D8CB] shadow-soft relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E5D8CB]">
                <div>
                  <span className="text-xs font-bold text-[#C74634] uppercase tracking-wider">
                    Primary Financial Goal
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#49362E] mt-0.5">{activeGoal.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#DCE8DE] text-[#356B4B]">
                    {activeGoal.progressPercentage || 0}% Complete
                  </span>
                  <button
                    type="button"
                    onClick={openGoalEditor}
                    className="p-1.5 rounded-full text-[#79675E] hover:text-[#C74634] bg-white border border-[#E5D8CB] transition-colors"
                    title="Edit goal"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="my-5">
                <div className="flex justify-between text-xs text-[#79675E] mb-1.5">
                  <span>Allocated: {formatCurrency(activeGoal.currentAllocated, displayCurrency)}</span>
                  <span>Target: {formatCurrency(activeGoal.targetAmount, displayCurrency)}</span>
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
                    {formatCurrency(activeGoal.requiredMonthlyContribution, displayCurrency)} <span className="text-xs font-normal text-[#79675E]">/ month</span>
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

              <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#E5D8CB]">
                <Link
                  to="/roadmap"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C74634] hover:text-[#9E3529]"
                >
                  View Full Execution Roadmap <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/calculator"
                  className="text-xs font-semibold text-[#79675E] hover:text-[#49362E]"
                >
                  Model Revenue Scenarios
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFF9F1] rounded-3xl p-8 border border-[#E5D8CB] shadow-soft text-center space-y-4">
              <Target className="w-12 h-12 text-[#C74634] mx-auto opacity-70" />
              <h2 className="font-display text-2xl font-bold text-[#49362E]">Set Your First Financial Goal</h2>
              <p className="text-sm text-[#79675E] max-w-md mx-auto">
                Complete onboarding or create a target goal to assess feasibility and build your step-by-step roadmap.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-semibold text-white bg-[#C74634] hover:bg-[#9E3529] text-sm"
                >
                  Complete Onboarding <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={openGoalEditor}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-[#49362E] bg-white border border-[#E5D8CB] hover:bg-[#F4E2D9] text-sm"
                >
                  Quick Add Goal
                </button>
              </div>
            </div>
          )}

          {/* Income vs Expenses Chart */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <h3 className="font-display text-xl font-bold text-[#49362E] mb-4">Cash Flow Overview</h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlowChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#79675E" fontSize={12} />
                  <YAxis stroke="#79675E" fontSize={12} tickFormatter={(val) => formatCompactCurrency(Number(val), displayCurrency)} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(Number(val), displayCurrency), '']}
                    contentStyle={{ backgroundColor: '#FFF9F1', borderRadius: '12px', borderColor: '#E5D8CB' }}
                  />
                  <Bar dataKey="Income" fill="#356B4B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#C74634" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Transactions Widget */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5D8CB] mb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#C74634]" />
                <h3 className="font-display text-lg font-bold text-[#49362E]">Recent Transactions</h3>
              </div>
              <Link to="/transactions" className="text-xs font-bold text-[#C74634] hover:underline">
                Manage All
              </Link>
            </div>
            {recentTransactions.length > 0 ? (
              <div className="divide-y divide-[#E5D8CB]/60 text-xs">
                {recentTransactions.map((tx) => {
                  const isPos = tx.type === 'PERSONAL_INCOME' || tx.type === 'BUSINESS_INCOME';
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#49362E] truncate">{tx.category}</div>
                        <div className="text-[10px] text-[#79675E]">{tx.transactionDate} · {tx.type.replace(/_/g, ' ')}</div>
                      </div>
                      <span className={`font-bold shrink-0 ${isPos ? 'text-[#356B4B]' : 'text-[#9E3529]'}`}>
                        {isPos ? '+' : '-'}{formatCurrency(tx.amount, displayCurrency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#79675E] py-4 text-center">
                No transactions logged yet. Track personal or business inflows to measure net progress.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Active Roadmap, Today's Tasks, Expense Split, Saved Opportunities */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Roadmap Widget */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5D8CB] mb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C74634]" />
                <h3 className="font-display text-lg font-bold text-[#49362E]">Active Roadmap</h3>
              </div>
              <Link to="/roadmap" className="text-xs font-bold text-[#C74634] hover:underline">
                Open Plan
              </Link>
            </div>
            {activeRoadmap ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#49362E] truncate">{activeRoadmap.title}</span>
                  <span className="font-bold text-[#356B4B] shrink-0">{activeRoadmap.completionPercentage}%</span>
                </div>
                <div className="w-full bg-[#E5D8CB] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#356B4B] h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, activeRoadmap.completionPercentage || 0)}%` }}
                  />
                </div>
                <div className="text-[11px] text-[#79675E]">
                  {activeRoadmap.completedTasks} of {activeRoadmap.totalTasks} milestones completed ({activeRoadmap.durationMonths}-month timeline)
                </div>
              </div>
            ) : (
              <div className="text-center py-3 text-xs text-[#79675E] space-y-2">
                <p>No active roadmap yet.</p>
                <Link to="/roadmap" className="inline-block font-bold text-[#C74634] hover:underline">
                  Generate Your Execution Roadmap &rarr;
                </Link>
              </div>
            )}
          </div>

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
                      type="button"
                      onClick={() => handleToggleTask(action.taskId)}
                      className="mt-0.5 w-5 h-5 rounded-md border-2 border-[#E5D8CB] hover:border-[#C74634] flex items-center justify-center transition-colors shrink-0"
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

          {/* Expense Breakdown Pie Chart */}
          <div className="bg-[#FFF9F1] rounded-3xl p-6 border border-[#E5D8CB] shadow-soft">
            <h3 className="font-display text-lg font-bold text-[#49362E] mb-2">Monthly Expense Split</h3>
            {expenseBreakdownData.length > 0 ? (
              <>
                <div className="h-44 w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseBreakdownData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={65}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {expenseBreakdownData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => [formatCurrency(Number(val), displayCurrency), '']}
                        contentStyle={{ backgroundColor: '#FFF9F1', borderRadius: '12px', borderColor: '#E5D8CB' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 text-[11px] text-[#79675E] pt-2">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C74634]" /> Essential
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E7BFA9]" /> Discretionary
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#9E3529]" /> Debt
                  </span>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#79675E] py-8 text-center">
                Add your monthly expenses in Onboarding or Settings to visualize your expense breakdown.
              </p>
            )}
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

      {/* Edit / Create Goal Modal */}
      <Modal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={activeGoal ? 'Update Financial Goal' : 'Create Target Goal'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4 text-left">
          <div>
            <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
              Goal Title
            </label>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Goal Type
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              >
                <option value="EMERGENCY_FUND">Emergency Fund</option>
                <option value="SAVINGS">Savings Target</option>
                <option value="INCREASE_INCOME">Increase Income</option>
                <option value="REDUCE_DEBT">Debt Reduction</option>
                <option value="SMALL_BUSINESS">Small Business Launch</option>
                <option value="EDUCATION">Education</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Currency
              </label>
              <select
                value={goalCurrency}
                onChange={(e) => setGoalCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Target Amount
              </label>
              <input
                type="number"
                min="1"
                step="100"
                required
                value={goalTarget}
                onChange={(e) => setGoalTarget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Already Allocated
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={goalAllocated}
                onChange={(e) => setGoalAllocated(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
              Target Deadline
            </label>
            <input
              type="date"
              required
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5D8CB]">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#79675E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={goalSaving}
              className="px-5 py-2 rounded-full font-semibold text-xs text-white bg-[#C74634] hover:bg-[#9E3529]"
            >
              {goalSaving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
