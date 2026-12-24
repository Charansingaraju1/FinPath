package com.finpath.service;

import com.finpath.dto.UserSettingsDto;
import com.finpath.entity.User;
import com.finpath.entity.UserSettings;
import com.finpath.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class UserSettingsService {

    private final UserSettingsRepository settingsRepository;
    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final FinancialProfileRepository financialProfileRepository;
    private final FinancialGoalRepository goalRepository;
    private final TransactionRepository transactionRepository;
    private final UserProfileService userProfileService;
    private final FinancialProfileService financialProfileService;
    private final FinancialGoalService financialGoalService;
    private final TransactionService transactionService;

    public UserSettingsService(UserSettingsRepository settingsRepository,
                               UserRepository userRepository,
                               UserProfileRepository profileRepository,
                               FinancialProfileRepository financialProfileRepository,
                               FinancialGoalRepository goalRepository,
                               TransactionRepository transactionRepository,
                               UserProfileService userProfileService,
                               FinancialProfileService financialProfileService,
                               FinancialGoalService financialGoalService,
                               TransactionService transactionService) {
        this.settingsRepository = settingsRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.financialProfileRepository = financialProfileRepository;
        this.goalRepository = goalRepository;
        this.transactionRepository = transactionRepository;
        this.userProfileService = userProfileService;
        this.financialProfileService = financialProfileService;
        this.financialGoalService = financialGoalService;
        this.transactionService = transactionService;
    }

    @Transactional
    public UserSettingsDto getSettingsDto(User user) {
        UserSettings settings = settingsRepository.findByUserId(user.getId())
                .orElseGet(() -> settingsRepository.save(new UserSettings(user)));
        return mapToDto(settings);
    }

    @Transactional
    public UserSettingsDto updateSettings(User user, String theme, Boolean emailNotifications, Boolean privacyMode) {
        UserSettings settings = settingsRepository.findByUserId(user.getId())
                .orElseGet(() -> settingsRepository.save(new UserSettings(user)));
        if (theme != null && !theme.isBlank()) settings.setTheme(theme.trim());
        if (emailNotifications != null) settings.setEmailNotifications(emailNotifications);
        if (privacyMode != null) settings.setPrivacyMode(privacyMode);
        return mapToDto(settingsRepository.save(settings));
    }

    @Transactional
    public Map<String, Object> exportUserData(User user) {
        Map<String, Object> data = new HashMap<>();
        data.put("user", Map.of(
                "id", user.getId(),
                "email", user.getEmail(),
                "role", user.getRole(),
                "createdAt", user.getCreatedAt()
        ));
        data.put("profile", profileRepository.findByUserId(user.getId())
                .map(userProfileService::mapToDto)
                .orElse(null));
        data.put("financialProfile", financialProfileRepository.findByUserId(user.getId())
                .map(financialProfileService::mapToDto)
                .orElse(null));
        data.put("goals", goalRepository.findByUserIdOrderByDeadlineAsc(user.getId()).stream()
                .map(financialGoalService::mapToDto)
                .collect(Collectors.toList()));
        data.put("transactions", transactionRepository.findByUserIdOrderByTransactionDateDescCreatedAtDesc(user.getId()).stream()
                .map(transactionService::mapToDto)
                .collect(Collectors.toList()));
        data.put("settings", getSettingsDto(user));
        return data;
    }

    @Transactional
    public void deleteAccount(User user) {
        userRepository.delete(user);
    }

    public UserSettingsDto mapToDto(UserSettings settings) {
        UserSettingsDto dto = new UserSettingsDto();
        dto.setId(settings.getId());
        dto.setTheme(settings.getTheme());
        dto.setEmailNotifications(settings.getEmailNotifications());
        dto.setPrivacyMode(settings.getPrivacyMode());
        dto.setUpdatedAt(settings.getUpdatedAt());
        return dto;
    }
}
