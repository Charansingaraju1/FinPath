package com.finpath.service;

import com.finpath.dto.AuthResponse;
import com.finpath.dto.GenerateRoadmapRequest;
import com.finpath.dto.LoginRequest;
import com.finpath.dto.RegisterRequest;
import com.finpath.dto.UserDto;
import com.finpath.entity.FinancialGoal;
import com.finpath.entity.FinancialProfile;
import com.finpath.entity.Opportunity;
import com.finpath.entity.SavedOpportunity;
import com.finpath.entity.Transaction;
import com.finpath.entity.User;
import com.finpath.entity.UserProfile;
import com.finpath.entity.UserSettings;
import com.finpath.exception.BadRequestException;
import com.finpath.repository.FinancialGoalRepository;
import com.finpath.repository.FinancialProfileRepository;
import com.finpath.repository.OpportunityRepository;
import com.finpath.repository.RoadmapRepository;
import com.finpath.repository.SavedOpportunityRepository;
import com.finpath.repository.TransactionRepository;
import com.finpath.repository.UserProfileRepository;
import com.finpath.repository.UserRepository;
import com.finpath.repository.UserSettingsRepository;
import com.finpath.security.JwtUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final FinancialProfileRepository financialProfileRepository;
    private final FinancialGoalRepository goalRepository;
    private final UserSettingsRepository settingsRepository;
    private final TransactionRepository transactionRepository;
    private final OpportunityRepository opportunityRepository;
    private final SavedOpportunityRepository savedOpportunityRepository;
    private final RoadmapRepository roadmapRepository;
    private final RoadmapService roadmapService;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    public AuthService(UserRepository userRepository,
                       UserProfileRepository profileRepository,
                       FinancialProfileRepository financialProfileRepository,
                       FinancialGoalRepository goalRepository,
                       UserSettingsRepository settingsRepository,
                       TransactionRepository transactionRepository,
                       OpportunityRepository opportunityRepository,
                       SavedOpportunityRepository savedOpportunityRepository,
                       RoadmapRepository roadmapRepository,
                       RoadmapService roadmapService,
                       PasswordEncoder passwordEncoder,
                       JwtUtils jwtUtils) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.financialProfileRepository = financialProfileRepository;
        this.goalRepository = goalRepository;
        this.settingsRepository = settingsRepository;
        this.transactionRepository = transactionRepository;
        this.opportunityRepository = opportunityRepository;
        this.savedOpportunityRepository = savedOpportunityRepository;
        this.roadmapRepository = roadmapRepository;
        this.roadmapService = roadmapService;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtils = jwtUtils;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().toLowerCase().trim();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BadRequestException("An account with this email already exists");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        if ("admin@finpath.demo".equalsIgnoreCase(user.getEmail()) || user.getEmail().endsWith("@finpath.admin")) {
            user.setRole("ROLE_ADMIN");
        } else {
            user.setRole("ROLE_USER");
        }
        user = userRepository.save(user);

        UserProfile profile = new UserProfile(user);
        profile.setDisplayName(request.getDisplayName() != null && !request.getDisplayName().isBlank()
                ? request.getDisplayName().trim()
                : request.getEmail().split("@")[0]);
        profile.setOnboardingCompleted(false);
        profileRepository.save(profile);

        FinancialProfile financialProfile = new FinancialProfile(user);
        financialProfileRepository.save(financialProfile);

        UserSettings settings = new UserSettings(user);
        settingsRepository.save(settings);

        String token = jwtUtils.generateToken(user.getEmail(), user.getId(), user.getRole());
        UserDto userDto = new UserDto(user.getId(), user.getEmail(), user.getRole(), profile.getDisplayName(), false);

        return new AuthResponse(token, userDto);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail().toLowerCase().trim())
                .orElseThrow(() -> new BadRequestException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Invalid email or password");
        }

        return buildAuthResponse(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        UserProfile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String displayName = profile != null && profile.getDisplayName() != null ? profile.getDisplayName() : user.getEmail();
        boolean onboardingDone = profile != null && Boolean.TRUE.equals(profile.getOnboardingCompleted());

        String token = jwtUtils.generateToken(user.getEmail(), user.getId(), user.getRole());
        UserDto userDto = new UserDto(user.getId(), user.getEmail(), user.getRole(), displayName, onboardingDone);

        return new AuthResponse(token, userDto);
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("User not found"));
    }

    @Transactional
    public AuthResponse getOrCreateDemoUser() {
        String email = "alex.chen@finpath.demo";
        String password = "password123";
        User user = userRepository.findByEmail(email).orElse(null);
        boolean newlyCreated = false;
        if (user == null) {
            RegisterRequest req = new RegisterRequest();
            req.setEmail(email);
            req.setPassword(password);
            req.setDisplayName("Alex Chen");
            register(req);
            user = userRepository.findByEmail(email).orElseThrow();
            newlyCreated = true;
        }

        // Fast-path when demo user was already initialized cleanly on a previous call
        UserProfile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        if (!newlyCreated && profile != null && Boolean.TRUE.equals(profile.getOnboardingCompleted())) {
            List<FinancialGoal> fastGoals = goalRepository.findByUserIdOrderByDeadlineAsc(user.getId());
            if (!fastGoals.isEmpty() && "INR".equals(fastGoals.get(0).getCurrency())
                    && fastGoals.get(0).getTargetAmount().compareTo(new BigDecimal("20000.00")) >= 0) {
                return buildAuthResponse(user);
            }
        }

        // Ensure realistic Indian Rupee financial profile
        FinancialProfile finProfile = financialProfileRepository.findByUserId(user.getId()).orElse(null);
        if (finProfile != null && (finProfile.getMonthlyTakeHomeIncome() == null || finProfile.getMonthlyTakeHomeIncome().compareTo(new java.math.BigDecimal("10000")) < 0)) {
            finProfile.setMonthlyTakeHomeIncome(new java.math.BigDecimal("75000.00"));
            finProfile.setOtherRecurringIncome(new java.math.BigDecimal("5000.00"));
            finProfile.setMonthlyEssentialExpenses(new java.math.BigDecimal("32000.00"));
            finProfile.setMonthlyDiscretionaryExpenses(new java.math.BigDecimal("10000.00"));
            finProfile.setMonthlyDebtRepayments(new java.math.BigDecimal("6000.00"));
            finProfile.setDebtIncludedInExpenses(false);
            finProfile.setCurrentSavings(new java.math.BigDecimal("180000.00"));
            finProfile.setAvailableStartupBudget(new java.math.BigDecimal("35000.00"));
            financialProfileRepository.save(finProfile);
        }

        // Ensure realistic Indian Rupee active goal (upgrade legacy 15,000 USD-era demo goal if present)
        List<FinancialGoal> existingGoals = goalRepository.findByUserIdOrderByDeadlineAsc(user.getId());
        FinancialGoal activeGoal;
        if (existingGoals.isEmpty()) {
            FinancialGoal goal = new FinancialGoal();
            goal.setUser(user);
            goal.setTitle("Build Emergency & Business Launch Reserve");
            goal.setGoalType("EMERGENCY_FUND");
            goal.setTargetAmount(new BigDecimal("500000.00"));
            goal.setCurrentAllocated(new BigDecimal("180000.00"));
            goal.setDeadline(LocalDate.now().plusMonths(10));
            goal.setPriority("HIGH");
            goal.setCurrency("INR");
            goal.setStatus("ACTIVE");
            activeGoal = goalRepository.save(goal);
        } else {
            FinancialGoal firstGoal = existingGoals.get(0);
            if ("Build Business Launch Fund".equals(firstGoal.getTitle())
                    && firstGoal.getTargetAmount().compareTo(new BigDecimal("20000.00")) < 0) {
                firstGoal.setTitle("Build Emergency & Business Launch Reserve");
                firstGoal.setTargetAmount(new BigDecimal("500000.00"));
                firstGoal.setCurrentAllocated(new BigDecimal("180000.00"));
                firstGoal.setDeadline(LocalDate.now().plusMonths(10));
                firstGoal.setCurrency("INR");
                firstGoal = goalRepository.save(firstGoal);
            }
            activeGoal = firstGoal;
        }

        // Mark onboarding completed & fill demo profile metadata if blank
        if (profile != null) {
            boolean dirty = false;
            if (!Boolean.TRUE.equals(profile.getOnboardingCompleted())) {
                profile.setOnboardingCompleted(true);
                dirty = true;
            }
            if (profile.getCountry() == null || profile.getCountry().isBlank()) {
                profile.setCountry("India");
                profile.setStateRegion("Karnataka");
                profile.setSkills("React, TypeScript, Local SEO, Automation");
                profile.setExperienceLevel("Intermediate");
                profile.setPreferredIncomeModel("Productized Service / Freelance");
                dirty = true;
            }
            if (dirty) profileRepository.save(profile);
        }

        // Seed sample transactions and saved opportunity once when demo account has none
        if (transactionRepository.findByUserIdOrderByTransactionDateDescCreatedAtDesc(user.getId()).isEmpty()) {
            Transaction tx1 = new Transaction();
            tx1.setUser(user);
            tx1.setType("PERSONAL_INCOME");
            tx1.setCategory("Monthly Salary");
            tx1.setAmount(new BigDecimal("75000.00"));
            tx1.setDescription("Primary tech role net salary");
            tx1.setTransactionDate(LocalDate.now().minusDays(10));
            transactionRepository.save(tx1);

            Transaction tx2 = new Transaction();
            tx2.setUser(user);
            tx2.setType("PERSONAL_EXPENSE");
            tx2.setCategory("Rent & Utilities");
            tx2.setAmount(new BigDecimal("22000.00"));
            tx2.setDescription("Apartment rent, fiber internet & electricity");
            tx2.setTransactionDate(LocalDate.now().minusDays(8));
            transactionRepository.save(tx2);

            Transaction tx3 = new Transaction();
            tx3.setUser(user);
            tx3.setType("BUSINESS_INCOME");
            tx3.setCategory("Pilot Client Landing Page");
            tx3.setAmount(new BigDecimal("18000.00"));
            tx3.setDescription("Dental clinic website revamp deposit");
            tx3.setTransactionDate(LocalDate.now().minusDays(4));
            transactionRepository.save(tx3);

            Transaction tx4 = new Transaction();
            tx4.setUser(user);
            tx4.setType("BUSINESS_EXPENSE");
            tx4.setCategory("Domain & Hosting");
            tx4.setAmount(new BigDecimal("2500.00"));
            tx4.setDescription("Annual cloud & domain setup");
            tx4.setTransactionDate(LocalDate.now().minusDays(3));
            transactionRepository.save(tx4);

            if (activeGoal != null) {
                Transaction tx5 = new Transaction();
                tx5.setUser(user);
                tx5.setType("GOAL_ALLOCATION");
                tx5.setCategory("Monthly Reserve Transfer");
                tx5.setAmount(new BigDecimal("20000.00"));
                tx5.setDescription("Scheduled allocation to Launch Reserve");
                tx5.setTransactionDate(LocalDate.now().minusDays(2));
                tx5.setGoal(activeGoal);
                transactionRepository.save(tx5);
            }
        }

        List<Opportunity> approved = opportunityRepository.findByIsApprovedTrueOrderByBaseFitScoreDesc();
        if (savedOpportunityRepository.findByUserIdOrderBySavedAtDesc(user.getId()).isEmpty() && !approved.isEmpty()) {
            savedOpportunityRepository.save(new SavedOpportunity(user, approved.get(0)));
        }

        if (roadmapRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).isEmpty()) {
            GenerateRoadmapRequest rmReq = new GenerateRoadmapRequest();
            rmReq.setGoalId(activeGoal != null ? activeGoal.getId() : null);
            rmReq.setOpportunityId(!approved.isEmpty() ? approved.get(0).getId() : null);
            rmReq.setDurationMonths(6);
            roadmapService.generateRoadmap(user, rmReq);
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public AuthResponse getOrCreateAdminUser() {
        String email = "admin@finpath.demo";
        String password = "password123";
        User admin = userRepository.findByEmail(email).orElse(null);
        if (admin == null) {
            RegisterRequest req = new RegisterRequest();
            req.setEmail(email);
            req.setPassword(password);
            req.setDisplayName("Platform Administrator");
            return register(req);
        }
        return buildAuthResponse(admin);
    }
}
