package com.finpath;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class IntegrationAndSecurityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerUserAndGetToken(String email) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "email", email,
                "password", "Password123!",
                "displayName", "Test User"
        ));
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.path("data").path("token").asText();
    }

    @Test
    @DisplayName("Public opportunity browse & comparison endpoints work without login")
    void testPublicOpportunitiesAccess() throws Exception {
        mockMvc.perform(get("/api/opportunities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data", not(empty())))
                .andExpect(jsonPath("$.data[0].pricingModel", containsString("₹")));

        mockMvc.perform(get("/api/opportunities/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", not(empty())));

        mockMvc.perform(get("/api/opportunities/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(1));
    }

    @Test
    @DisplayName("Protected routes reject unauthenticated access cleanly with 401")
    void testProtectedEndpointsRequireAuth() throws Exception {
        mockMvc.perform(get("/api/calculations/overview"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(get("/api/transactions"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/settings/export"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Non-admin user receives 403 Forbidden on admin endpoints; Admin receives 200")
    void testAdminAuthorization() throws Exception {
        String userToken = registerUserAndGetToken("norm-" + UUID.randomUUID() + "@example.com");

        mockMvc.perform(get("/api/admin/metrics")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        MvcResult adminRes = mockMvc.perform(post("/api/auth/admin-demo"))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminRes.getResponse().getContentAsString())
                .path("data").path("token").asText();

        mockMvc.perform(get("/api/admin/opportunities")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data", not(empty())));
    }

    @Test
    @DisplayName("User data isolation prevents User B from modifying User A's transactions or goals")
    void testUserDataIsolation() throws Exception {
        String tokenA = registerUserAndGetToken("usera-" + UUID.randomUUID() + "@example.com");
        String tokenB = registerUserAndGetToken("userb-" + UUID.randomUUID() + "@example.com");

        // User A creates a goal
        String goalBody = objectMapper.writeValueAsString(Map.of(
                "goalType", "EMERGENCY_FUND",
                "title", "User A Private Goal",
                "targetAmount", 100000,
                "currentAllocated", 10000,
                "currency", "INR"
        ));
        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(goalBody))
                .andExpect(status().isOk())
                .andReturn();
        long goalId = objectMapper.readTree(goalRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // User A records GOAL_ALLOCATION transaction
        String txBody = objectMapper.writeValueAsString(Map.of(
                "type", "GOAL_ALLOCATION",
                "category", "Monthly Saving",
                "amount", 5000,
                "transactionDate", "2026-10-20",
                "goalId", goalId
        ));
        MvcResult txRes = mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(txBody))
                .andExpect(status().isOk())
                .andReturn();
        long txId = objectMapper.readTree(txRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // Verify goal allocated bumped to 15000
        mockMvc.perform(get("/api/goals")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].currentAllocated").value(15000.0));

        // User B cannot update or delete User A's goal or transaction
        mockMvc.perform(delete("/api/goals/" + goalId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/transactions/" + txId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // User A updates transaction type from GOAL_ALLOCATION -> PERSONAL_EXPENSE (must revert 5000)
        String updateTxBody = objectMapper.writeValueAsString(Map.of(
                "type", "PERSONAL_EXPENSE",
                "category", "Groceries",
                "amount", 2000,
                "transactionDate", "2026-10-20"
        ));
        mockMvc.perform(put("/api/transactions/" + txId)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateTxBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.amount").value(2000.0));

        // Goal allocated must revert cleanly back to 10000
        mockMvc.perform(get("/api/goals")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].currentAllocated").value(10000.0));
    }

    @Test
    @DisplayName("Settings, export, progress report (new user without onboarding), and account deletion work safely")
    void testSettingsExportProgressAndAccountDeletion() throws Exception {
        String token = registerUserAndGetToken("newuser-" + UUID.randomUUID() + "@example.com");

        // New user without financial data should NOT get NPE on /api/progress
        mockMvc.perform(get("/api/progress")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.plannedSavings").value(0));

        // Save problem discovery fields on UserProfile
        String profBody = objectMapper.writeValueAsString(Map.of(
                "displayName", "Aarav Patel",
                "experiencedProblems", "Manual expense reconciliation",
                "noticedProblems", "Local clinics lose track of follow-ups",
                "targetCustomerGroup", "Independent Dental Clinics",
                "realisticSolution", "Automated WhatsApp follow-up workflows",
                "spokenWithCustomers", true
        ));
        mockMvc.perform(put("/api/profile")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.noticedProblems").value("Local clinics lose track of follow-ups"))
                .andExpect(jsonPath("$.data.spokenWithCustomers").value(true));

        // Get & update settings cleanly without lazy-proxy 500 error
        mockMvc.perform(get("/api/settings")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.theme").value("terracotta-warm"));

        // Export user data cleanly without passwordHash leak or lazy proxy errors
        mockMvc.perform(get("/api/settings/export")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profile.displayName").value("Aarav Patel"))
                .andExpect(jsonPath("$.data.user.passwordHash").doesNotExist());

        // Delete account succeeds
        mockMvc.perform(delete("/api/settings/account")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Mixed-case duplicate email registration is rejected cleanly and repeated demo logins succeed")
    void testNormalizedDuplicateEmailAndFastDemoLogin() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String lowerEmail = "casecheck-" + suffix + "@example.com";
        registerUserAndGetToken(lowerEmail);

        String dupPayload = objectMapper.writeValueAsString(Map.of(
                "email", "  CaseCheck-" + suffix + "@EXAMPLE.COM ",
                "password", "Password@123",
                "displayName", "Dup User"
        ));
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(dupPayload))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty());
        mockMvc.perform(post("/api/auth/demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.email").value("alex.chen@finpath.demo"));
    }
}
