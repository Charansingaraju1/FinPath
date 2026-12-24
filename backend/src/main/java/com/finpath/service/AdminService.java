package com.finpath.service;

import com.finpath.dto.OpportunityDto;
import com.finpath.entity.Opportunity;
import com.finpath.entity.OpportunityCategory;
import com.finpath.exception.BadRequestException;
import com.finpath.exception.ResourceNotFoundException;
import com.finpath.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class AdminService {

    private final OpportunityRepository opportunityRepository;
    private final OpportunityCategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final OpportunityValidationRepository validationRepository;
    private final OpportunityService opportunityService;

    public AdminService(OpportunityRepository opportunityRepository,
                        OpportunityCategoryRepository categoryRepository,
                        UserRepository userRepository,
                        OpportunityValidationRepository validationRepository,
                        OpportunityService opportunityService) {
        this.opportunityRepository = opportunityRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.validationRepository = validationRepository;
        this.opportunityService = opportunityService;
    }

    public Map<String, Object> getAggregateMetrics() {
        Map<String, Object> metrics = new HashMap<>();
        metrics.put("totalUsers", userRepository.count());
        metrics.put("totalOpportunities", opportunityRepository.count());
        metrics.put("approvedOpportunities", opportunityRepository.findByIsApprovedTrueOrderByBaseFitScoreDesc().size());
        metrics.put("totalValidationsInProgress", validationRepository.count());
        metrics.put("categoriesCount", categoryRepository.count());
        return metrics;
    }

    public List<OpportunityDto> getAllOpportunitiesForAdmin() {
        return opportunityRepository.findAll().stream()
                .map(o -> opportunityService.mapToDto(o, null, null, null))
                .collect(Collectors.toList());
    }

    @Transactional
    public OpportunityDto toggleOpportunityApproval(Long id) {
        Opportunity opp = opportunityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Opportunity not found"));
        opp.setIsApproved(!opp.getIsApproved());
        return opportunityService.mapToDto(opportunityRepository.save(opp), null, null, null);
    }

    @Transactional
    public OpportunityCategory createCategory(String name, String slug, String description, String icon) {
        if (name == null || name.isBlank() || slug == null || slug.isBlank()) {
            throw new BadRequestException("Category name and slug are required");
        }
        OpportunityCategory cat = new OpportunityCategory();
        cat.setName(name.trim());
        cat.setSlug(slug.trim().toLowerCase());
        cat.setDescription(description);
        cat.setIcon(icon);
        return categoryRepository.save(cat);
    }
}
