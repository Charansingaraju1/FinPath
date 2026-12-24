package com.finpath.service;

import com.finpath.dto.FinancialGoalDto;
import com.finpath.dto.GoalAssessmentDto;
import com.finpath.entity.FinancialGoal;
import com.finpath.entity.FinancialProfile;
import com.finpath.entity.User;
import com.finpath.exception.BadRequestException;
import com.finpath.exception.ResourceNotFoundException;
import com.finpath.repository.FinancialGoalRepository;
import com.finpath.repository.FinancialProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class FinancialGoalService {

    private final FinancialGoalRepository goalRepository;
    private final FinancialProfileRepository financialProfileRepository;
    private final FinancialCalculationService calculationService;

    public FinancialGoalService(FinancialGoalRepository goalRepository,
                                FinancialProfileRepository financialProfileRepository,
                                FinancialCalculationService calculationService) {
        this.goalRepository = goalRepository;
        this.financialProfileRepository = financialProfileRepository;
        this.calculationService = calculationService;
    }

    public List<FinancialGoalDto> getUserGoals(Long userId) {
        return goalRepository.findByUserIdOrderByDeadlineAsc(userId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public FinancialGoalDto getActiveGoal(Long userId) {
        FinancialGoal goal = goalRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                .orElse(null);
        if (goal == null) {
            List<FinancialGoal> all = goalRepository.findByUserIdOrderByDeadlineAsc(userId);
            if (!all.isEmpty()) {
                goal = all.get(0);
            }
        }
        return goal != null ? mapToDto(goal) : null;
    }

    @Transactional
    public FinancialGoalDto createGoal(User user, FinancialGoalDto dto) {
        if (dto.getTitle() == null || dto.getTitle().isBlank()) {
            throw new BadRequestException("Goal title is required");
        }
        if (dto.getTargetAmount() == null || dto.getTargetAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Target amount must be greater than zero");
        }
        BigDecimal allocated = dto.getCurrentAllocated() != null ? dto.getCurrentAllocated() : BigDecimal.ZERO;
        if (allocated.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Current allocated amount cannot be negative");
        }

        // Demote previously active primary goals so the newly created goal is cleanly the primary active target
        List<FinancialGoal> existing = goalRepository.findByUserIdOrderByDeadlineAsc(user.getId());
        for (FinancialGoal g : existing) {
            if ("ACTIVE".equals(g.getStatus())) {
                g.setStatus("PAUSED");
                goalRepository.save(g);
            }
        }

        FinancialGoal goal = new FinancialGoal();
        goal.setUser(user);
        goal.setGoalType(dto.getGoalType() != null && !dto.getGoalType().isBlank() ? dto.getGoalType().trim() : "SAVINGS");
        goal.setTitle(dto.getTitle().trim());
        goal.setTargetAmount(dto.getTargetAmount());
        goal.setCurrentAllocated(allocated);
        goal.setDeadline(dto.getDeadline() != null ? dto.getDeadline() : LocalDate.now().plusMonths(6));
        goal.setPriority(dto.getPriority() != null && !dto.getPriority().isBlank() ? dto.getPriority().trim() : "MEDIUM");
        goal.setCurrency(dto.getCurrency() != null && !dto.getCurrency().isBlank() ? dto.getCurrency().trim().toUpperCase() : "INR");
        goal.setStatus("ACTIVE");

        goal = goalRepository.save(goal);
        return mapToDto(goal);
    }

    @Transactional
    public FinancialGoalDto updateGoal(Long goalId, Long userId, FinancialGoalDto dto) {
        FinancialGoal goal = goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));

        if (dto.getGoalType() != null && !dto.getGoalType().isBlank()) goal.setGoalType(dto.getGoalType().trim());
        if (dto.getTitle() != null) {
            if (dto.getTitle().isBlank()) {
                throw new BadRequestException("Goal title cannot be blank");
            }
            goal.setTitle(dto.getTitle().trim());
        }
        if (dto.getTargetAmount() != null) {
            if (dto.getTargetAmount().compareTo(BigDecimal.ZERO) <= 0) {
                throw new BadRequestException("Target amount must be greater than zero");
            }
            goal.setTargetAmount(dto.getTargetAmount());
        }
        if (dto.getCurrentAllocated() != null) {
            if (dto.getCurrentAllocated().compareTo(BigDecimal.ZERO) < 0) {
                throw new BadRequestException("Current allocated amount cannot be negative");
            }
            goal.setCurrentAllocated(dto.getCurrentAllocated());
        }
        if (dto.getDeadline() != null) goal.setDeadline(dto.getDeadline());
        if (dto.getPriority() != null && !dto.getPriority().isBlank()) goal.setPriority(dto.getPriority().trim());
        if (dto.getCurrency() != null && !dto.getCurrency().isBlank()) goal.setCurrency(dto.getCurrency().trim().toUpperCase());
        if (dto.getStatus() != null && !dto.getStatus().isBlank()) {
            String nextStatus = dto.getStatus().trim().toUpperCase();
            if ("ACTIVE".equals(nextStatus)) {
                demoteOtherActiveGoals(userId, goalId);
            }
            goal.setStatus(nextStatus);
        }

        goal = goalRepository.save(goal);
        return mapToDto(goal);
    }

    @Transactional
    public FinancialGoalDto activateGoal(Long goalId, Long userId) {
        FinancialGoal goal = goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        demoteOtherActiveGoals(userId, goalId);
        goal.setStatus("ACTIVE");
        goal = goalRepository.save(goal);
        return mapToDto(goal);
    }

    private void demoteOtherActiveGoals(Long userId, Long activeGoalId) {
        List<FinancialGoal> all = goalRepository.findByUserIdOrderByDeadlineAsc(userId);
        for (FinancialGoal other : all) {
            if (!other.getId().equals(activeGoalId) && "ACTIVE".equals(other.getStatus())) {
                other.setStatus("PAUSED");
                goalRepository.save(other);
            }
        }
    }

    @Transactional
    public void deleteGoal(Long goalId, Long userId) {
        FinancialGoal goal = goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        boolean wasActive = "ACTIVE".equals(goal.getStatus());
        goalRepository.delete(goal);

        if (wasActive) {
            List<FinancialGoal> remaining = goalRepository.findByUserIdOrderByDeadlineAsc(userId);
            if (!remaining.isEmpty() && remaining.stream().noneMatch(g -> "ACTIVE".equals(g.getStatus()))) {
                FinancialGoal next = remaining.get(0);
                next.setStatus("ACTIVE");
                goalRepository.save(next);
            }
        }
    }

    public GoalAssessmentDto assessGoal(Long goalId, Long userId) {
        FinancialGoal goal = goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        FinancialProfile profile = financialProfileRepository.findByUserId(userId).orElse(null);
        return calculationService.assessGoalFeasibility(profile, goal, LocalDate.now());
    }

    public FinancialGoalDto mapToDto(FinancialGoal goal) {
        FinancialGoalDto dto = new FinancialGoalDto();
        dto.setId(goal.getId());
        dto.setGoalType(goal.getGoalType());
        dto.setTitle(goal.getTitle());
        dto.setTargetAmount(goal.getTargetAmount());
        dto.setCurrentAllocated(goal.getCurrentAllocated());
        dto.setDeadline(goal.getDeadline());
        dto.setPriority(goal.getPriority());
        dto.setCurrency(goal.getCurrency());
        dto.setStatus(goal.getStatus());

        BigDecimal gap = calculationService.calculateRemainingGoalGap(goal);
        long months = calculationService.calculateMonthsRemaining(goal.getDeadline(), LocalDate.now());
        BigDecimal reqMonthly = calculationService.calculateRequiredMonthlyContribution(gap, months);

        dto.setRemainingGap(gap);
        dto.setMonthsRemaining(months);
        dto.setRequiredMonthlyContribution(reqMonthly);

        if (goal.getTargetAmount() != null && goal.getTargetAmount().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal allocated = goal.getCurrentAllocated() != null ? goal.getCurrentAllocated() : BigDecimal.ZERO;
            BigDecimal progress = allocated.max(BigDecimal.ZERO)
                    .multiply(BigDecimal.valueOf(100))
                    .divide(goal.getTargetAmount(), 1, RoundingMode.HALF_UP);
            dto.setProgressPercentage(progress.min(BigDecimal.valueOf(100)));
        } else {
            dto.setProgressPercentage(BigDecimal.ZERO);
        }

        return dto;
    }
}
