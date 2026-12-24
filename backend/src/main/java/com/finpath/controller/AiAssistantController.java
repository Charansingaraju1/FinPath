package com.finpath.controller;

import com.finpath.dto.ApiResponse;
import com.finpath.security.RateLimitingService;
import com.finpath.service.AiAssistantService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiAssistantController {

    private final AiAssistantService aiService;
    private final RateLimitingService rateLimitingService;

    public AiAssistantController(AiAssistantService aiService, RateLimitingService rateLimitingService) {
        this.aiService = aiService;
        this.rateLimitingService = rateLimitingService;
    }

    @PostMapping("/brainstorm")
    public ResponseEntity<ApiResponse<Map<String, Object>>> brainstorm(
            @RequestParam(required = false) String problem,
            @RequestParam(required = false) String customer,
            HttpServletRequest servletRequest) {
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(servletRequest), "ai:brainstorm", 20);
        return ResponseEntity.ok(ApiResponse.ok(aiService.brainstormSolutions(problem, customer)));
    }

    @PostMapping("/interview-questions")
    public ResponseEntity<ApiResponse<Map<String, Object>>> generateQuestions(
            @RequestParam(required = false) String problem,
            @RequestParam(required = false) String customer,
            HttpServletRequest servletRequest) {
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(servletRequest), "ai:interview", 20);
        return ResponseEntity.ok(ApiResponse.ok(aiService.generateInterviewQuestions(problem, customer)));
    }
}
