package com.finpath;

import com.finpath.entity.FinancialProfile;
import com.finpath.entity.Opportunity;
import com.finpath.entity.UserProfile;
import com.finpath.service.OpportunityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class OpportunityFitScoreTest {

    private OpportunityService opportunityService;

    @BeforeEach
    void setUp() {
        opportunityService = new OpportunityService(null, null, null, null, null);
    }

    @Test
    @DisplayName("Should reward strong skill and budget match with high fit score")
    void testCalculateUserFitScore_HighMatch() {
        Opportunity opp = new Opportunity();
        opp.setBaseFitScore(85);
        opp.setInitialCostMin(new BigDecimal("100.00"));
        opp.setInitialCostMax(new BigDecimal("300.00"));
        opp.setRequiredSkills("HTML, React, CSS, design");

        UserProfile profile = new UserProfile();
        profile.setAvailableHoursPerWeek(20);
        profile.setSkills("React, CSS, web development");

        FinancialProfile finProfile = new FinancialProfile();
        finProfile.setAvailableStartupBudget(new BigDecimal("1000.00"));

        int score = opportunityService.calculateUserFitScore(opp, profile, finProfile);
        assertTrue(score >= 80, "Fit score should be high for aligned profile");
    }

    @Test
    @DisplayName("Should reduce fit score when user has limited budget and hours")
    void testCalculateUserFitScore_ConstrainedProfile() {
        Opportunity opp = new Opportunity();
        opp.setBaseFitScore(75);
        opp.setInitialCostMin(new BigDecimal("500.00"));
        opp.setInitialCostMax(new BigDecimal("1500.00"));
        opp.setRequiredSkills("Java, Spring, DevOps");

        UserProfile profile = new UserProfile();
        profile.setAvailableHoursPerWeek(4);
        profile.setSkills("Writing, photography");

        FinancialProfile finProfile = new FinancialProfile();
        finProfile.setAvailableStartupBudget(new BigDecimal("50.00"));

        int score = opportunityService.calculateUserFitScore(opp, profile, finProfile);
        assertTrue(score < 60, "Fit score should be constrained when skills and budget do not match");
    }

    @Test
    @DisplayName("Should score opportunity fitting 8h/week higher than 15-20h/week when other attributes match")
    void testCalculateUserFitScore_TimeCommitmentFit() {
        UserProfile student = new UserProfile();
        student.setAvailableHoursPerWeek(8);
        student.setSkills("React, design");

        FinancialProfile budget = new FinancialProfile();
        budget.setAvailableStartupBudget(new BigDecimal("100.00"));

        Opportunity lightOpp = new Opportunity();
        lightOpp.setBaseFitScore(80);
        lightOpp.setRequiredSkills("React, design");
        lightOpp.setInitialCostMin(new BigDecimal("50.00"));
        lightOpp.setInitialCostMax(new BigDecimal("100.00"));
        lightOpp.setTimeCommitment("4-6 hrs/week");

        Opportunity heavyOpp = new Opportunity();
        heavyOpp.setBaseFitScore(80);
        heavyOpp.setRequiredSkills("React, design");
        heavyOpp.setInitialCostMin(new BigDecimal("50.00"));
        heavyOpp.setInitialCostMax(new BigDecimal("100.00"));
        heavyOpp.setTimeCommitment("15-20 hrs/week");

        int lightScore = opportunityService.calculateUserFitScore(lightOpp, student, budget);
        int heavyScore = opportunityService.calculateUserFitScore(heavyOpp, student, budget);

        assertTrue(lightScore > heavyScore,
                "Expected 4-6 hrs/week (" + lightScore + ") to score higher than 15-20 hrs/week (" + heavyScore + ")");
    }

    @Test
    @DisplayName("Should match concise 2-3 character skill tokens like AI, UI, UX, SQL")
    void testCalculateUserFitScore_ShortSkillTokens() {
        Opportunity opp = new Opportunity();
        opp.setBaseFitScore(80);
        opp.setRequiredSkills("UI, UX, SQL");
        opp.setInitialCostMin(BigDecimal.ZERO);
        opp.setInitialCostMax(new BigDecimal("1000"));
        opp.setTimeCommitment("5-8 hrs/week");

        UserProfile matchedProfile = new UserProfile();
        matchedProfile.setAvailableHoursPerWeek(10);
        matchedProfile.setSkills("UI/UX, SQL");

        UserProfile unmatchedProfile = new UserProfile();
        unmatchedProfile.setAvailableHoursPerWeek(10);
        unmatchedProfile.setSkills("Accounting");

        FinancialProfile fin = new FinancialProfile();
        fin.setAvailableStartupBudget(new BigDecimal("5000"));

        int matchedScore = opportunityService.calculateUserFitScore(opp, matchedProfile, fin);
        int unmatchedScore = opportunityService.calculateUserFitScore(opp, unmatchedProfile, fin);

        assertTrue(matchedScore > unmatchedScore,
                "Expected UI/UX/SQL skill match (" + matchedScore + ") > unmatched (" + unmatchedScore + ")");
    }
}
