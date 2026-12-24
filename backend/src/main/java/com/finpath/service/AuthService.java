package com.finpath.service;

import com.finpath.dto.AuthResponse;
import com.finpath.dto.LoginRequest;
import com.finpath.dto.RegisterRequest;
import com.finpath.dto.UserDto;
import com.finpath.entity.FinancialGoal;
import com.finpath.entity.FinancialProfile;
import com.finpath.entity.User;
import com.finpath.entity.UserProfile;
import com.finpath.entity.UserSettings;
import com.finpath.exception.BadRequestException;
import com.finpath.repository.FinancialGoalRepository;
import com.finpath.repository.FinancialProfileRepository;
import com.finpath.repository.UserProfileRepository;
import com.finpath.repository.UserRepository;
import com.finpath.repository.UserSettingsRepository;
import com.finpath.security.JwtUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final FinancialProfileRepository financialProfileRepository;
    private final FinancialGoalRepository goalRepository;
    private final UserSettingsRepository settingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    public AuthService(UserRepository userRepository,
                       UserProfileRepository profileRepository,
                       FinancialProfileRepository financialProfileRepository,
                       FinancialGoalRepository goalRepository,
                       UserSettingsRepository settingsRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtils jwtUtils) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.financialProfileRepository = financialProfileRepository;
        this.goalRepository = goalRepository;
        this.settingsRepository = settingsRepository;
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
        // Public registration always assigns standard user role to prevent privilege escalation
        user.setRole("ROLE_USER");
        user = userRepository.save(user);

        UserProfile profile = new UserProfile(user);
        profile.setDisplayName(request.getDisplayName() != null && !request.getDisplayName().isBlank()
                ? request.getDisplayName().trim()
                : normalizedEmail.split("@")[0]);
        profile.setOnboardingCompleted(false);
        profileRepository.save(profile);

        FinancialProfile financialProfile = new FinancialProfile(user);
        financialProfileRepository.save(financialProfile);

        UserSettings settings = new UserSettings(user);
        settingsRepository.save(settings);

        return buildAuthResponse(user, profile.getDisplayName(), false);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().toLowerCase().trim();
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Invalid email or password");
        }

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public User getUserByEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new BadRequestException("User not found");
        }
        return userRepository.findByEmail(email.toLowerCase().trim())
                .orElseThrow(() -> new BadRequestException("User not found"));
    }

    @Transactional
    public AuthResponse getOrCreateDemoUser() {
        String email = "alex.chen@finpath.demo";
        User existing = userRepository.findByEmail(email).orElse(null);

        if (existing != null) {
            UserProfile profile = profileRepository.findByUserId(existing.getId()).orElse(null);
            boolean hasActiveInrGoal = goalRepository.findByUserIdOrderByDeadlineAsc(existing.getId())
                    .stream().anyMatch(g -> "INR".equalsIgnoreCase(g.getCurrency()));
            if (profile != null && Boolean.TRUE.equals(profile.getOnboardingCompleted()) && hasActiveInrGoal) {
                return buildAuthResponse(existing, profile.getDisplayName(), true);
            }
        }

        User user = existing;
        if (user == null) {
            RegisterRequest req = new RegisterRequest();
            req.setEmail(email);
            req.setPassword("password123");
            req.setDisplayName("Alex Chen");
            register(req);
            user = userRepository.findByEmail(email).orElseThrow();
        }

        FinancialProfile finProfile = financialProfileRepository.findByUserId(user.getId()).orElse(null);
        if (finProfile != null && (finProfile.getMonthlyTakeHomeIncome() == null
                || finProfile.getMonthlyTakeHomeIncome().compareTo(new BigDecimal("10000")) < 0)) {
            finProfile.setMonthlyTakeHomeIncome(new BigDecimal("75000.00"));
            finProfile.setOtherRecurringIncome(new BigDecimal("5000.00"));
            finProfile.setMonthlyEssentialExpenses(new BigDecimal("32000.00"));
            finProfile.setMonthlyDiscretionaryExpenses(new BigDecimal("10000.00"));
            finProfile.setMonthlyDebtRepayments(new BigDecimal("6000.00"));
            finProfile.setDebtIncludedInExpenses(false);
            finProfile.setCurrentSavings(new BigDecimal("180000.00"));
            finProfile.setAvailableStartupBudget(new BigDecimal("35000.00"));
            financialProfileRepository.save(finProfile);
        }

        if (goalRepository.findByUserIdOrderByDeadlineAsc(user.getId()).isEmpty()) {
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
            goalRepository.save(goal);
        }

        UserProfile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        if (profile != null && !Boolean.TRUE.equals(profile.getOnboardingCompleted())) {
            profile.setOnboardingCompleted(true);
            profileRepository.save(profile);
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public AuthResponse getOrCreateAdminUser() {
        String email = "admin@finpath.demo";
        User admin = userRepository.findByEmail(email).orElse(null);
        if (admin == null) {
            RegisterRequest req = new RegisterRequest();
            req.setEmail(email);
            req.setPassword("password123");
            req.setDisplayName("Platform Administrator");
            register(req);
            admin = userRepository.findByEmail(email).orElseThrow();
            admin.setRole("ROLE_ADMIN");
            admin = userRepository.save(admin);
        }
        return buildAuthResponse(admin);
    }

    private AuthResponse buildAuthResponse(User user) {
        UserProfile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        String displayName = profile != null && profile.getDisplayName() != null ? profile.getDisplayName() : user.getEmail();
        boolean onboardingDone = profile != null && Boolean.TRUE.equals(profile.getOnboardingCompleted());
        return buildAuthResponse(user, displayName, onboardingDone);
    }

    private AuthResponse buildAuthResponse(User user, String displayName, boolean onboardingDone) {
        String token = jwtUtils.generateToken(user.getEmail(), user.getId(), user.getRole());
        UserDto userDto = new UserDto(user.getId(), user.getEmail(), user.getRole(), displayName, onboardingDone);
        return new AuthResponse(token, userDto);
    }
}
