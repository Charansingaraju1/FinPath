package com.finpath.service;

import com.finpath.dto.CreateTransactionRequest;
import com.finpath.dto.TransactionDto;
import com.finpath.entity.FinancialGoal;
import com.finpath.entity.Transaction;
import com.finpath.entity.User;
import com.finpath.exception.BadRequestException;
import com.finpath.exception.ResourceNotFoundException;
import com.finpath.repository.FinancialGoalRepository;
import com.finpath.repository.TransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.StringWriter;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class TransactionService {

    private static final Set<String> VALID_TYPES = Set.of(
            "PERSONAL_INCOME", "PERSONAL_EXPENSE",
            "BUSINESS_INCOME", "BUSINESS_EXPENSE",
            "SAVINGS_CONTRIBUTION", "GOAL_ALLOCATION"
    );

    private final TransactionRepository transactionRepository;
    private final FinancialGoalRepository goalRepository;

    public TransactionService(TransactionRepository transactionRepository,
                              FinancialGoalRepository goalRepository) {
        this.transactionRepository = transactionRepository;
        this.goalRepository = goalRepository;
    }

    public List<TransactionDto> getUserTransactions(Long userId) {
        return transactionRepository.findByUserIdOrderByTransactionDateDescCreatedAtDesc(userId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public TransactionDto createTransaction(User user, CreateTransactionRequest request) {
        validateType(request.getType());

        Transaction tx = new Transaction();
        tx.setUser(user);
        tx.setType(request.getType());
        tx.setCategory(request.getCategory().trim());
        tx.setAmount(request.getAmount());
        tx.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        tx.setTransactionDate(request.getTransactionDate() != null ? request.getTransactionDate() : LocalDate.now());

        if (request.getGoalId() != null) {
            FinancialGoal goal = goalRepository.findByIdAndUserId(request.getGoalId(), user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Linked goal not found"));
            tx.setGoal(goal);

            if (isGoalAllocationType(request.getType())) {
                BigDecimal current = goal.getCurrentAllocated() != null ? goal.getCurrentAllocated() : BigDecimal.ZERO;
                goal.setCurrentAllocated(current.add(request.getAmount()));
                goalRepository.save(goal);
            }
        }

        tx = transactionRepository.save(tx);
        return mapToDto(tx);
    }

    @Transactional
    public TransactionDto updateTransaction(Long id, Long userId, CreateTransactionRequest request) {
        validateType(request.getType());

        Transaction tx = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));

        // 1. Reverse prior goal allocation if previously linked & contributing
        FinancialGoal oldGoal = tx.getGoal();
        if (oldGoal != null && isGoalAllocationType(tx.getType())) {
            BigDecimal current = oldGoal.getCurrentAllocated() != null ? oldGoal.getCurrentAllocated() : BigDecimal.ZERO;
            oldGoal.setCurrentAllocated(current.subtract(tx.getAmount()).max(BigDecimal.ZERO));
            goalRepository.save(oldGoal);
        }

        // 2. Resolve updated goal ownership strictly to authenticated user
        FinancialGoal newGoal = null;
        if (request.getGoalId() != null) {
            newGoal = goalRepository.findByIdAndUserId(request.getGoalId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Linked goal not found"));
        }

        tx.setType(request.getType());
        tx.setCategory(request.getCategory().trim());
        tx.setAmount(request.getAmount());
        tx.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        if (request.getTransactionDate() != null) {
            tx.setTransactionDate(request.getTransactionDate());
        }
        tx.setGoal(newGoal);

        // 3. Apply new goal allocation if newly linked & contributing
        if (newGoal != null && isGoalAllocationType(request.getType())) {
            BigDecimal current = newGoal.getCurrentAllocated() != null ? newGoal.getCurrentAllocated() : BigDecimal.ZERO;
            newGoal.setCurrentAllocated(current.add(request.getAmount()));
            goalRepository.save(newGoal);
        }

        tx = transactionRepository.save(tx);
        return mapToDto(tx);
    }

    @Transactional
    public void deleteTransaction(Long id, Long userId) {
        Transaction tx = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));

        if (tx.getGoal() != null && isGoalAllocationType(tx.getType())) {
            FinancialGoal goal = tx.getGoal();
            BigDecimal current = goal.getCurrentAllocated() != null ? goal.getCurrentAllocated() : BigDecimal.ZERO;
            goal.setCurrentAllocated(current.subtract(tx.getAmount()).max(BigDecimal.ZERO));
            goalRepository.save(goal);
        }

        transactionRepository.delete(tx);
    }

    public Map<String, Object> getFinancialSummary(Long userId) {
        List<Transaction> all = transactionRepository.findByUserIdOrderByTransactionDateDescCreatedAtDesc(userId);

        BigDecimal personalIncome = BigDecimal.ZERO;
        BigDecimal personalExpense = BigDecimal.ZERO;
        BigDecimal businessIncome = BigDecimal.ZERO;
        BigDecimal businessExpense = BigDecimal.ZERO;
        BigDecimal savingsAllocated = BigDecimal.ZERO;

        for (Transaction t : all) {
            if (t.getType() == null) continue;
            switch (t.getType()) {
                case "PERSONAL_INCOME", "INCOME" -> personalIncome = personalIncome.add(t.getAmount());
                case "PERSONAL_EXPENSE", "EXPENSE" -> personalExpense = personalExpense.add(t.getAmount());
                case "BUSINESS_INCOME" -> businessIncome = businessIncome.add(t.getAmount());
                case "BUSINESS_EXPENSE" -> businessExpense = businessExpense.add(t.getAmount());
                case "GOAL_ALLOCATION", "SAVINGS_CONTRIBUTION", "SAVINGS" -> savingsAllocated = savingsAllocated.add(t.getAmount());
            }
        }

        Map<String, Object> summary = new HashMap<>();
        summary.put("personalIncome", personalIncome);
        summary.put("personalExpense", personalExpense);
        summary.put("businessIncome", businessIncome);
        summary.put("businessExpense", businessExpense);
        summary.put("businessNetProfit", businessIncome.subtract(businessExpense));
        summary.put("savingsAllocated", savingsAllocated);
        summary.put("totalTransactionsCount", all.size());
        return summary;
    }

    public String exportTransactionsCsv(Long userId) {
        List<Transaction> list = transactionRepository.findByUserIdOrderByTransactionDateDescCreatedAtDesc(userId);
        StringWriter sw = new StringWriter();
        sw.append("ID,Date,Type,Category,Amount (INR),Description,Goal\n");
        for (Transaction t : list) {
            sw.append(String.valueOf(t.getId())).append(",");
            sw.append(t.getTransactionDate() != null ? t.getTransactionDate().toString() : "").append(",");
            sw.append(escapeCsvCell(t.getType())).append(",");
            sw.append(escapeCsvCell(t.getCategory())).append(",");
            sw.append(t.getAmount() != null ? t.getAmount().toPlainString() : "0").append(",");
            sw.append(escapeCsvCell(t.getDescription())).append(",");
            sw.append(escapeCsvCell(t.getGoal() != null ? t.getGoal().getTitle() : "")).append("\n");
        }
        return sw.toString();
    }

    private String escapeCsvCell(String value) {
        if (value == null) return "\"\"";
        String sanitized = value;
        if (!sanitized.isEmpty()) {
            char first = sanitized.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                sanitized = "'" + sanitized;
            }
        }
        return "\"" + sanitized.replace("\"", "\"\"") + "\"";
    }

    private boolean isGoalAllocationType(String type) {
        return "GOAL_ALLOCATION".equals(type) || "SAVINGS_CONTRIBUTION".equals(type);
    }

    private void validateType(String type) {
        if (type == null || !VALID_TYPES.contains(type)) {
            throw new BadRequestException("Invalid transaction type: " + type);
        }
    }

    public TransactionDto mapToDto(Transaction t) {
        TransactionDto dto = new TransactionDto();
        dto.setId(t.getId());
        dto.setType(t.getType());
        dto.setCategory(t.getCategory());
        dto.setAmount(t.getAmount());
        dto.setDescription(t.getDescription());
        dto.setTransactionDate(t.getTransactionDate());
        if (t.getGoal() != null) {
            dto.setGoalId(t.getGoal().getId());
            dto.setGoalTitle(t.getGoal().getTitle());
        }
        dto.setCreatedAt(t.getCreatedAt());
        return dto;
    }
}
