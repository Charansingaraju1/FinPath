package com.finpath.controller;

import com.finpath.dto.ApiResponse;
import com.finpath.dto.AuthResponse;
import com.finpath.dto.LoginRequest;
import com.finpath.dto.RegisterRequest;
import com.finpath.security.RateLimitingService;
import com.finpath.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final RateLimitingService rateLimitingService;
    private final Environment environment;

    @Value("${finpath.demo.enabled:true}")
    private boolean demoEnabled;

    @Value("${finpath.demo.admin-enabled:false}")
    private boolean adminDemoEnabled;

    public AuthController(AuthService authService,
                          RateLimitingService rateLimitingService,
                          Environment environment) {
        this.authService = authService;
        this.rateLimitingService = rateLimitingService;
        this.environment = environment;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request, HttpServletRequest httpRequest) {
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(httpRequest), "auth:register", 10);
        AuthResponse response = authService.register(request);
        return ResponseEntity.ok(ApiResponse.ok("Registration successful", response));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(httpRequest), "auth:login", 15);
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @PostMapping("/demo")
    public ResponseEntity<ApiResponse<AuthResponse>> demoLogin(HttpServletRequest httpRequest) {
        if (!demoEnabled) {
            throw new SecurityException("Demo login is disabled in this environment.");
        }
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(httpRequest), "auth:demo", 20);
        AuthResponse response = authService.getOrCreateDemoUser();
        return ResponseEntity.ok(ApiResponse.ok("Demo login successful", response));
    }

    @PostMapping("/admin-demo")
    public ResponseEntity<ApiResponse<AuthResponse>> adminDemoLogin(HttpServletRequest httpRequest) {
        boolean isDevProfile = Arrays.asList(environment.getActiveProfiles()).contains("dev");
        if (!adminDemoEnabled && !isDevProfile) {
            throw new SecurityException("Admin demo login is restricted to local development unless explicitly enabled.");
        }
        rateLimitingService.checkRateLimit(rateLimitingService.resolveClientIp(httpRequest), "auth:admin-demo", 10);
        AuthResponse response = authService.getOrCreateAdminUser();
        return ResponseEntity.ok(ApiResponse.ok("Admin demo login successful", response));
    }
}
