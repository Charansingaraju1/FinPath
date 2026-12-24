package com.finpath.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Date;
import java.util.List;

@Component
public class JwtUtils {

    @Value("${finpath.jwt.secret}")
    private String jwtSecret;

    @Value("${finpath.jwt.expiration-ms:86400000}")
    private long jwtExpirationMs;

    private final Environment environment;

    public JwtUtils(Environment environment) {
        this.environment = environment;
    }

    @PostConstruct
    public void validateSecretKey() {
        if (jwtSecret == null || jwtSecret.trim().length() < 32) {
            throw new IllegalStateException("JWT Secret must be at least 32 characters (256-bit).");
        }
        List<String> profiles = Arrays.asList(environment.getActiveProfiles());
        boolean isLocalOnly = !profiles.isEmpty() && profiles.stream().allMatch(p -> "dev".equals(p) || "test".equals(p));
        if (!isLocalOnly && "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970".equals(jwtSecret.trim())) {
            throw new IllegalStateException("Production or non-dev environments cannot use the sample default JWT secret. Configure JWT_SECRET in environment variables.");
        }
    }

    private SecretKey getSigningKey() {
        byte[] keyBytes = jwtSecret.trim().getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(String email, Long userId, String role) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + jwtExpirationMs);

        return Jwts.builder()
                .subject(email)
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(getSigningKey())
                .compact();
    }

    public String getEmailFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        return claims.getSubject();
    }

    public boolean validateToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token.trim());
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
