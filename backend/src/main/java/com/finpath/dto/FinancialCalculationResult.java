package com.finpath.dto;

import java.math.BigDecimal;

public class FinancialCalculationResult {
    private BigDecimal monthlyTakeHomeIncome;
    private BigDecimal monthlyTotalExpenses;
    private BigDecimal monthlyEssentialExpenses;
    private BigDecimal monthlyDiscretionaryExpenses;
    private BigDecimal monthlyDebtRepayments;
    private BigDecimal monthlySurplus;
    private BigDecimal currentSavings;
    private BigDecimal availableStartupBudget;
    private boolean isDeficit;
    private GoalAssessmentDto activeGoalAssessment;
    private Integer healthScore;
    private String healthScoreCategory;
    private java.util.List<HealthScoreFactorDto> healthScoreFactors;

    public FinancialCalculationResult() {}

    public Integer getHealthScore() { return healthScore; }
    public void setHealthScore(Integer healthScore) { this.healthScore = healthScore; }

    public String getHealthScoreCategory() { return healthScoreCategory; }
    public void setHealthScoreCategory(String healthScoreCategory) { this.healthScoreCategory = healthScoreCategory; }

    public java.util.List<HealthScoreFactorDto> getHealthScoreFactors() { return healthScoreFactors; }
    public void setHealthScoreFactors(java.util.List<HealthScoreFactorDto> healthScoreFactors) { this.healthScoreFactors = healthScoreFactors; }

    public BigDecimal getMonthlyTakeHomeIncome() { return monthlyTakeHomeIncome; }
    public void setMonthlyTakeHomeIncome(BigDecimal monthlyTakeHomeIncome) { this.monthlyTakeHomeIncome = monthlyTakeHomeIncome; }

    public BigDecimal getMonthlyTotalExpenses() { return monthlyTotalExpenses; }
    public void setMonthlyTotalExpenses(BigDecimal monthlyTotalExpenses) { this.monthlyTotalExpenses = monthlyTotalExpenses; }

    public BigDecimal getMonthlyEssentialExpenses() { return monthlyEssentialExpenses; }
    public void setMonthlyEssentialExpenses(BigDecimal monthlyEssentialExpenses) { this.monthlyEssentialExpenses = monthlyEssentialExpenses; }

    public BigDecimal getMonthlyDiscretionaryExpenses() { return monthlyDiscretionaryExpenses; }
    public void setMonthlyDiscretionaryExpenses(BigDecimal monthlyDiscretionaryExpenses) { this.monthlyDiscretionaryExpenses = monthlyDiscretionaryExpenses; }

    public BigDecimal getMonthlyDebtRepayments() { return monthlyDebtRepayments; }
    public void setMonthlyDebtRepayments(BigDecimal monthlyDebtRepayments) { this.monthlyDebtRepayments = monthlyDebtRepayments; }

    public BigDecimal getMonthlySurplus() { return monthlySurplus; }
    public void setMonthlySurplus(BigDecimal monthlySurplus) { this.monthlySurplus = monthlySurplus; }

    public BigDecimal getCurrentSavings() { return currentSavings; }
    public void setCurrentSavings(BigDecimal currentSavings) { this.currentSavings = currentSavings; }

    public BigDecimal getAvailableStartupBudget() { return availableStartupBudget; }
    public void setAvailableStartupBudget(BigDecimal availableStartupBudget) { this.availableStartupBudget = availableStartupBudget; }

    public boolean isDeficit() { return isDeficit; }
    public void setDeficit(boolean deficit) { isDeficit = deficit; }

    public GoalAssessmentDto getActiveGoalAssessment() { return activeGoalAssessment; }
    public void setActiveGoalAssessment(GoalAssessmentDto activeGoalAssessment) { this.activeGoalAssessment = activeGoalAssessment; }
}
