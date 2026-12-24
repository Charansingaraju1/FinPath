package com.finpath.service;

import com.finpath.dto.FinancialCalculationResult;
import com.finpath.dto.GoalAssessmentDto;
import com.finpath.dto.HealthScoreFactorDto;
import com.finpath.entity.FinancialGoal;
import com.finpath.entity.FinancialProfile;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Service
public class FinancialCalculationService {

    /**
     * Calculate monthly surplus:
     * Take-home income + other recurring income - (essential expenses + discretionary expenses + debt repayments if not already included)
     */
    public BigDecimal calculateMonthlySurplus(FinancialProfile profile) {
        if (profile == null) {
            return BigDecimal.ZERO;
        }

        BigDecimal income = safe(profile.getMonthlyTakeHomeIncome()).add(safe(profile.getOtherRecurringIncome()));
        BigDecimal expenses = safe(profile.getMonthlyEssentialExpenses())
                .add(safe(profile.getMonthlyDiscretionaryExpenses()));

        if (!Boolean.TRUE.equals(profile.getDebtIncludedInExpenses())) {
            expenses = expenses.add(safe(profile.getMonthlyDebtRepayments()));
        }

        return income.subtract(expenses);
    }

    /**
     * Calculate remaining goal gap:
     * max(0, target amount - amount already allocated)
     */
    public BigDecimal calculateRemainingGoalGap(FinancialGoal goal) {
        if (goal == null || goal.getTargetAmount() == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal target = safe(goal.getTargetAmount());
        BigDecimal current = safe(goal.getCurrentAllocated());
        BigDecimal gap = target.subtract(current);
        return gap.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : gap;
    }

    /**
     * Calculate remaining months until deadline.
     * Handles zero months, past deadlines safely.
     */
    public long calculateMonthsRemaining(LocalDate deadline, LocalDate currentDate) {
        if (deadline == null) return 1;
        LocalDate now = currentDate != null ? currentDate : LocalDate.now();
        if (deadline.isBefore(now) || deadline.isEqual(now)) {
            return 0;
        }
        long months = ChronoUnit.MONTHS.between(now, deadline);
        long days = ChronoUnit.DAYS.between(now.plusMonths(months), deadline);
        if (days > 15) {
            months += 1;
        }
        return Math.max(1, months);
    }

    /**
     * Calculate required monthly contribution:
     * remaining goal gap / months remaining
     */
    public BigDecimal calculateRequiredMonthlyContribution(BigDecimal remainingGap, long monthsRemaining) {
        if (remainingGap == null || remainingGap.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        if (monthsRemaining <= 0) {
            return remainingGap; // past deadline or due immediately
        }
        return remainingGap.divide(BigDecimal.valueOf(monthsRemaining), 2, RoundingMode.HALF_UP);
    }

    /**
     * Assess whether a goal appears Achievable, Potentially Achievable, Unlikely, or Not Assessable.
     */
    public GoalAssessmentDto assessGoalFeasibility(FinancialProfile profile, FinancialGoal goal, LocalDate currentDate) {
        GoalAssessmentDto assessment = new GoalAssessmentDto();
        List<String> recommendations = new ArrayList<>();
        List<String> assumptions = new ArrayList<>();

        if (profile == null || goal == null || goal.getTargetAmount() == null) {
            assessment.setStatus("NOT_ASSESSABLE");
            assessment.setStatusLabel("Information Incomplete");
            assessment.setExplanation("Please complete your financial profile and set a target goal amount to assess feasibility.");
            assessment.setActionableRecommendations(List.of("Enter your income and expenses", "Set a target amount and deadline"));
            return assessment;
        }

        LocalDate now = currentDate != null ? currentDate : LocalDate.now();
        BigDecimal remainingGap = calculateRemainingGoalGap(goal);
        long months = calculateMonthsRemaining(goal.getDeadline(), now);
        BigDecimal surplus = calculateMonthlySurplus(profile);
        BigDecimal requiredMonthly = calculateRequiredMonthlyContribution(remainingGap, months);
        BigDecimal shortfallOrSurplus = surplus.subtract(requiredMonthly);

        assessment.setMonthlySurplus(surplus);
        assessment.setRequiredMonthlyContribution(requiredMonthly);
        assessment.setMonthlyShortfallOrSurplus(shortfallOrSurplus);
        assessment.setMonthsRemaining(months);
        assessment.setRemainingGap(remainingGap);

        assumptions.add("Calculations are based strictly on deterministic monthly cash-flow arithmetic.");
        assumptions.add("No speculative investment returns or stock market gains are assumed.");
        assumptions.add("Debt repayments and essential living costs are preserved as non-negotiable baselines.");

        if (remainingGap.compareTo(BigDecimal.ZERO) <= 0) {
            assessment.setStatus("ACHIEVABLE");
            assessment.setStatusLabel("Goal Reached");
            assessment.setExplanation("Congratulations! You have already met or exceeded your target allocated amount.");
            recommendations.add("Maintain this reserve or allocate surplus to your next financial milestone.");
        } else if (goal.getDeadline() != null && goal.getDeadline().isBefore(now)) {
            assessment.setStatus("UNLIKELY");
            assessment.setStatusLabel("Deadline Has Passed");
            assessment.setExplanation("The target deadline for this goal has already elapsed. Consider extending the deadline to make it realistic.");
            recommendations.add("Update the goal deadline to allow a realistic contribution schedule.");
            recommendations.add("Allocate any existing liquid savings toward closing the current gap.");
        } else if (goal.getDeadline() != null && goal.getDeadline().isEqual(now)) {
            assessment.setStatus("UNLIKELY");
            assessment.setStatusLabel("Due Today");
            assessment.setExplanation(String.format(
                    "Your goal deadline is today with ₹%s remaining. Extending the timeline allows a realistic monthly savings cadence.",
                    remainingGap.toPlainString()));
            recommendations.add("Extend the goal deadline to reflect a realistic multi-month savings schedule.");
        } else if (surplus.compareTo(requiredMonthly) >= 0) {
            assessment.setStatus("ACHIEVABLE");
            assessment.setStatusLabel("Achievable Under Current Budget");
            assessment.setExplanation(String.format(
                    "Your current monthly surplus of ₹%s comfortably covers the required ₹%s/month contribution.",
                    surplus.toPlainString(), requiredMonthly.toPlainString()));
            recommendations.add(String.format("Set up an automatic monthly transfer of ₹%s towards this goal.", requiredMonthly.toPlainString()));
            recommendations.add("Direct any unexpected windfalls to reach your target ahead of schedule.");
        } else {
            BigDecimal discretionary = safe(profile.getMonthlyDiscretionaryExpenses());
            BigDecimal potentialSurplusWithCuts = surplus.add(discretionary);

            if (potentialSurplusWithCuts.compareTo(requiredMonthly) >= 0) {
                assessment.setStatus("POTENTIALLY_ACHIEVABLE");
                assessment.setStatusLabel("Achievable With Expense Adjustments");
                BigDecimal gapToClose = requiredMonthly.subtract(surplus);
                assessment.setExplanation(String.format(
                        "You currently fall short by ₹%s/month, but trimming discretionary spending by ₹%s or finding a small side service could close the gap.",
                        gapToClose.toPlainString(), gapToClose.toPlainString()));
                recommendations.add(String.format("Review discretionary expenses to free up ₹%s each month.", gapToClose.toPlainString()));
                recommendations.add("Explore practical micro-services matching your skills to earn supplemental income.");
            } else {
                assessment.setStatus("UNLIKELY");
                assessment.setStatusLabel("Requires Additional Income or Timeline Extension");
                BigDecimal monthlyGap = requiredMonthly.subtract(surplus);
                assessment.setExplanation(String.format(
                        "At your current timeline (%d months), you need an additional ₹%s/month beyond your current cash flow.",
                        months, monthlyGap.toPlainString()));
                recommendations.add("Explore opportunities on FinPath to generate sustainable extra income.");
                recommendations.add(String.format("Consider extending the deadline by %d to %d months to lower the monthly hurdle.",
                        months, months * 2));
                recommendations.add("Check if existing savings can be safely allocated without compromising your emergency fund.");
            }
        }

        assessment.setActionableRecommendations(recommendations);
        assessment.setAssumptions(assumptions);
        return assessment;
    }

    public FinancialCalculationResult calculateOverview(FinancialProfile profile, FinancialGoal activeGoal) {
        FinancialCalculationResult result = new FinancialCalculationResult();
        if (profile != null) {
            BigDecimal income = safe(profile.getMonthlyTakeHomeIncome()).add(safe(profile.getOtherRecurringIncome()));
            BigDecimal essential = safe(profile.getMonthlyEssentialExpenses());
            BigDecimal discretionary = safe(profile.getMonthlyDiscretionaryExpenses());
            BigDecimal debt = safe(profile.getMonthlyDebtRepayments());
            BigDecimal totalExpenses = essential.add(discretionary);
            if (!Boolean.TRUE.equals(profile.getDebtIncludedInExpenses())) {
                totalExpenses = totalExpenses.add(debt);
            }

            BigDecimal surplus = income.subtract(totalExpenses);

            result.setMonthlyTakeHomeIncome(income);
            result.setMonthlyEssentialExpenses(essential);
            result.setMonthlyDiscretionaryExpenses(discretionary);
            result.setMonthlyDebtRepayments(debt);
            result.setMonthlyTotalExpenses(totalExpenses);
            result.setMonthlySurplus(surplus);
            result.setDeficit(surplus.compareTo(BigDecimal.ZERO) < 0);
            result.setCurrentSavings(safe(profile.getCurrentSavings()));
            result.setAvailableStartupBudget(safe(profile.getAvailableStartupBudget()));
        } else {
            result.setMonthlyTakeHomeIncome(BigDecimal.ZERO);
            result.setMonthlyTotalExpenses(BigDecimal.ZERO);
            result.setMonthlyEssentialExpenses(BigDecimal.ZERO);
            result.setMonthlyDiscretionaryExpenses(BigDecimal.ZERO);
            result.setMonthlyDebtRepayments(BigDecimal.ZERO);
            result.setMonthlySurplus(BigDecimal.ZERO);
            result.setDeficit(false);
            result.setCurrentSavings(BigDecimal.ZERO);
            result.setAvailableStartupBudget(BigDecimal.ZERO);
        }

        if (activeGoal != null) {
            result.setActiveGoalAssessment(assessGoalFeasibility(profile, activeGoal, LocalDate.now()));
        }

        populateHealthScore(result, profile, result.getActiveGoalAssessment());

        return result;
    }

    public void populateHealthScore(FinancialCalculationResult result, FinancialProfile profile, GoalAssessmentDto goalAssessment) {
        if (profile == null || (safe(profile.getMonthlyTakeHomeIncome()).compareTo(BigDecimal.ZERO) <= 0 &&
                safe(profile.getMonthlyEssentialExpenses()).compareTo(BigDecimal.ZERO) <= 0)) {
            result.setHealthScore(null);
            result.setHealthScoreCategory("NOT_ASSESSABLE");
            result.setHealthScoreFactors(List.of(
                    new HealthScoreFactorDto("Profile Completeness", 0, 100, "INCOMPLETE",
                            "Please enter your income and expense details to generate your transparent Financial Health Score.")
            ));
            return;
        }

        BigDecimal income = safe(result.getMonthlyTakeHomeIncome());
        BigDecimal totalExpenses = safe(result.getMonthlyTotalExpenses());
        BigDecimal surplus = safe(result.getMonthlySurplus());
        BigDecimal savings = safe(result.getCurrentSavings());
        BigDecimal debt = safe(result.getMonthlyDebtRepayments());

        List<HealthScoreFactorDto> factors = new ArrayList<>();
        int totalScore = 0;

        // 1. Emergency Reserve Coverage (30 pts)
        int reserveScore;
        String reserveStatus;
        String reserveMsg;
        BigDecimal monthsCoverage = BigDecimal.ZERO;
        if (totalExpenses.compareTo(BigDecimal.ZERO) > 0) {
            monthsCoverage = savings.divide(totalExpenses, 1, RoundingMode.HALF_UP);
        }
        if (monthsCoverage.compareTo(BigDecimal.valueOf(6)) >= 0) {
            reserveScore = 30;
            reserveStatus = "EXCELLENT";
            reserveMsg = String.format("Strong safety reserve: covers %.1f months of living expenses (benchmark is 6+ months).", monthsCoverage.doubleValue());
        } else if (monthsCoverage.compareTo(BigDecimal.valueOf(3)) >= 0) {
            reserveScore = 20;
            reserveStatus = "GOOD";
            reserveMsg = String.format("Adequate reserve: covers %.1f months of living expenses (recommended target is 6 months).", monthsCoverage.doubleValue());
        } else if (monthsCoverage.compareTo(BigDecimal.valueOf(1)) >= 0) {
            reserveScore = 10;
            reserveStatus = "FAIR";
            reserveMsg = String.format("Minimal reserve: covers %.1f months of expenses. Building an emergency fund should be prioritized.", monthsCoverage.doubleValue());
        } else {
            reserveScore = 5;
            reserveStatus = "NEEDS_ATTENTION";
            reserveMsg = "Less than 1 month of living expenses saved. An unexpected expense could cause debt or distress.";
        }
        factors.add(new HealthScoreFactorDto("Emergency Reserve", reserveScore, 30, reserveStatus, reserveMsg));
        totalScore += reserveScore;

        // 2. Savings Rate / Cash Flow Surplus (30 pts)
        int savingsScore;
        String savingsStatus;
        String savingsMsg;
        BigDecimal savingsRate = BigDecimal.ZERO;
        if (income.compareTo(BigDecimal.ZERO) > 0) {
            savingsRate = surplus.multiply(BigDecimal.valueOf(100)).divide(income, 1, RoundingMode.HALF_UP);
        }
        if (savingsRate.compareTo(BigDecimal.valueOf(20)) >= 0) {
            savingsScore = 30;
            savingsStatus = "EXCELLENT";
            savingsMsg = String.format("Outstanding cash flow: saving %.1f%% of net monthly income (benchmark is 20%%+).", savingsRate.doubleValue());
        } else if (savingsRate.compareTo(BigDecimal.valueOf(10)) >= 0) {
            savingsScore = 20;
            savingsStatus = "GOOD";
            savingsMsg = String.format("Solid savings rate: saving %.1f%% of monthly take-home income.", savingsRate.doubleValue());
        } else if (savingsRate.compareTo(BigDecimal.ZERO) > 0) {
            savingsScore = 10;
            savingsStatus = "FAIR";
            savingsMsg = String.format("Modest surplus: saving %.1f%% of income. Trimming small discretionary expenses can accelerate goals.", savingsRate.doubleValue());
        } else {
            savingsScore = 0;
            savingsStatus = "NEEDS_ATTENTION";
            savingsMsg = "Monthly cash flow is in deficit. Expenses exceed net income.";
        }
        factors.add(new HealthScoreFactorDto("Monthly Cash Flow", savingsScore, 30, savingsStatus, savingsMsg));
        totalScore += savingsScore;

        // 3. Debt Burden / DTI (25 pts)
        int debtScore;
        String debtStatus;
        String debtMsg;
        BigDecimal debtRate = BigDecimal.ZERO;
        if (income.compareTo(BigDecimal.ZERO) > 0) {
            debtRate = debt.multiply(BigDecimal.valueOf(100)).divide(income, 1, RoundingMode.HALF_UP);
        }
        if (debtRate.compareTo(BigDecimal.valueOf(15)) <= 0) {
            debtScore = 25;
            debtStatus = "EXCELLENT";
            debtMsg = String.format("Low debt burden: debt commitments consume %.1f%% of net income (safe threshold is < 15%%).", debtRate.doubleValue());
        } else if (debtRate.compareTo(BigDecimal.valueOf(35)) <= 0) {
            debtScore = 18;
            debtStatus = "GOOD";
            debtMsg = String.format("Moderate debt repayments: consuming %.1f%% of net income.", debtRate.doubleValue());
        } else if (debtRate.compareTo(BigDecimal.valueOf(50)) <= 0) {
            debtScore = 10;
            debtStatus = "FAIR";
            debtMsg = String.format("Elevated debt burden: consuming %.1f%% of income. Consider targeted debt reduction.", debtRate.doubleValue());
        } else {
            debtScore = 0;
            debtStatus = "NEEDS_ATTENTION";
            debtMsg = String.format("Critical debt burden: consuming %.1f%% of net income.", debtRate.doubleValue());
        }
        factors.add(new HealthScoreFactorDto("Debt Burden (DTI)", debtScore, 25, debtStatus, debtMsg));
        totalScore += debtScore;

        // 4. Goal Alignment & Pacing (15 pts)
        int goalScore;
        String goalStatus;
        String goalMsg;
        if (goalAssessment != null && "ACHIEVABLE".equals(goalAssessment.getStatus())) {
            goalScore = 15;
            goalStatus = "EXCELLENT";
            goalMsg = "Active financial goal is on-track under current monthly cash flow.";
        } else if (goalAssessment != null && "POTENTIALLY_ACHIEVABLE".equals(goalAssessment.getStatus())) {
            goalScore = 10;
            goalStatus = "GOOD";
            goalMsg = "Active goal is attainable with modest budget optimization or supplemental income.";
        } else if (goalAssessment != null && "UNLIKELY".equals(goalAssessment.getStatus())) {
            goalScore = 5;
            goalStatus = "FAIR";
            goalMsg = "Goal timeline is tight; extending deadline or unlocking new income streams will restore pacing.";
        } else {
            goalScore = 8;
            goalStatus = "FAIR";
            goalMsg = "No primary financial goal configured yet. Setting a clear milestone increases financial progress.";
        }
        factors.add(new HealthScoreFactorDto("Goal Pacing", goalScore, 15, goalStatus, goalMsg));
        totalScore += goalScore;

        result.setHealthScore(Math.min(100, Math.max(0, totalScore)));
        if (totalScore >= 80) result.setHealthScoreCategory("EXCELLENT");
        else if (totalScore >= 65) result.setHealthScoreCategory("GOOD");
        else if (totalScore >= 50) result.setHealthScoreCategory("FAIR");
        else result.setHealthScoreCategory("NEEDS_ATTENTION");

        result.setHealthScoreFactors(factors);
    }

    private BigDecimal safe(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }
}
