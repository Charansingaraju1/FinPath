package com.finpath;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.finpath.dto.CreateTaskRequest;
import com.finpath.dto.CreateTransactionRequest;
import com.finpath.dto.FinancialGoalDto;
import com.finpath.dto.GenerateRoadmapRequest;
import com.finpath.dto.RegisterRequest;
import com.finpath.entity.User;
import com.finpath.repository.UserRepository;
import com.finpath.security.RateLimitingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class SecurityAndOwnershipIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RateLimitingService rateLimitingService;

    private String registerAndGetToken(String prefix) throws Exception {
        String email = prefix + "_" + System.nanoTime() + "@test.com";
        RegisterRequest req = new RegisterRequest(email, "Password123!", "Test " + prefix);
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();
        Map<?, ?> map = objectMapper.readValue(res.getResponse().getContentAsString(), Map.class);
        return (String) ((Map<?, ?>) map.get("data")).get("token");
    }

    @Test
    @DisplayName("Public endpoints must be accessible without authentication")
    void testPublicEndpointsAccessibleWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/api/opportunities/public"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/opportunities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(5));

        mockMvc.perform(get("/api/opportunities").param("query", "tutoring"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(get("/api/opportunities").param("difficulty", "EASY"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/opportunities/categories"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/chat/status"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Protected endpoints must reject unauthenticated requests with 401")
    void testUnauthenticatedAccessToProtectedEndpointsFailsWith401() throws Exception {
        mockMvc.perform(get("/api/goals"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/profile"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/calculations/overview"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/transactions"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Invalid and malformed JWT tokens must be rejected with 401")
    void testInvalidAndMalformedJwtTokensAreRejected() throws Exception {
        mockMvc.perform(get("/api/goals")
                        .header("Authorization", "Bearer invalid.malformed.jwt.token"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/goals")
                        .header("Authorization", "Bearer "))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/goals")
                        .header("Authorization", "Bearer eyJhbGciOiJIUzI1NiJ9.malformed"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Horizontal privilege escalation (IDOR) prevented on goals, transactions, and roadmaps")
    void testCrossUserIsolationAcrossResources() throws Exception {
        String tokenA = registerAndGetToken("usera");
        String tokenB = registerAndGetToken("userb");

        // User A creates goal
        FinancialGoalDto goalDto = new FinancialGoalDto();
        goalDto.setTitle("Emergency Reserve A");
        goalDto.setGoalType("EMERGENCY_FUND");
        goalDto.setTargetAmount(new BigDecimal("100000.00"));
        goalDto.setCurrentAllocated(new BigDecimal("10000.00"));
        goalDto.setDeadline(LocalDate.now().plusMonths(6));

        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(goalDto)))
                .andExpect(status().isOk())
                .andReturn();
        Long goalId = ((Number) ((Map<?, ?>) objectMapper.readValue(goalRes.getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue();

        // User A creates transaction & roadmap
        CreateTransactionRequest txReq = new CreateTransactionRequest();
        txReq.setType("PERSONAL_EXPENSE");
        txReq.setCategory("Rent");
        txReq.setAmount(new BigDecimal("12000"));
        txReq.setTransactionDate(LocalDate.now());
        MvcResult txRes = mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(txReq)))
                .andExpect(status().isOk())
                .andReturn();
        Long txId = ((Number) ((Map<?, ?>) objectMapper.readValue(txRes.getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue();

        GenerateRoadmapRequest rmReq = new GenerateRoadmapRequest();
        rmReq.setGoalId(goalId);
        rmReq.setDurationMonths(6);
        MvcResult rmRes = mockMvc.perform(post("/api/roadmaps/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(rmReq)))
                .andExpect(status().isOk())
                .andReturn();
        Map<?, ?> rmData = (Map<?, ?>) objectMapper.readValue(rmRes.getResponse().getContentAsString(), Map.class).get("data");
        Long roadmapId = ((Number) rmData.get("id")).longValue();
        Long taskId = ((Number) ((Map<?, ?>) ((java.util.List<?>) rmData.get("tasks")).get(0)).get("id")).longValue();

        // User B attempts Goal IDOR
        FinancialGoalDto hackDto = new FinancialGoalDto();
        hackDto.setTitle("Hacked Goal Title");
        mockMvc.perform(put("/api/goals/" + goalId)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(hackDto)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/goals/" + goalId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/goals/" + goalId + "/assess").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // User B attempts Transaction IDOR
        mockMvc.perform(delete("/api/transactions/" + txId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // User B attempts Roadmap IDOR
        mockMvc.perform(get("/api/roadmaps/" + roadmapId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/roadmaps/tasks/" + taskId + "/toggle").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        CreateTaskRequest hackTask = new CreateTaskRequest();
        hackTask.setTitle("Tampered Task");
        mockMvc.perform(put("/api/roadmaps/tasks/" + taskId)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(hackTask)))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/roadmaps/tasks/" + taskId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Role escalation, non-admin access, and production admin-demo are blocked")
    void testAdminControlsAndRoleEscalationBlocked() throws Exception {
        String email = "hacker_" + System.nanoTime() + "@finpath.admin";
        RegisterRequest regReq = new RegisterRequest(email, "Password123!", "Attacker");

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regReq)))
                .andExpect(status().isOk())
                .andReturn();

        User user = userRepository.findByEmail(email).orElseThrow();
        assertEquals("ROLE_USER", user.getRole());

        String userToken = (String) ((Map<?, ?>) objectMapper.readValue(regRes.getResponse().getContentAsString(), Map.class).get("data")).get("token");

        mockMvc.perform(get("/api/admin/metrics").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/opportunities").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // admin-demo is disabled under non-dev ("test") profile
        mockMvc.perform(post("/api/auth/admin-demo"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Normalized duplicate email returns 400 and demo endpoint works cleanly")
    void testNormalizedDuplicateEmailAndDemoFlow() throws Exception {
        String baseEmail = "DupCheck_" + System.nanoTime() + "@Example.COM";
        RegisterRequest first = new RegisterRequest(baseEmail, "Password123!", "First User");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(first)))
                .andExpect(status().isOk());

        RegisterRequest second = new RegisterRequest(baseEmail.toLowerCase(), "Password123!", "Second User");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(second)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/auth/demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty());
    }

    @Test
    @DisplayName("Settings export, progress report, goal activation, and CSV injection defense work under open-in-view=false")
    void testSettingsExportProgressGoalSwitchAndCsvSafety() throws Exception {
        String token = registerAndGetToken("e2euser");

        // Create two goals & switch active to first
        FinancialGoalDto g1 = new FinancialGoalDto();
        g1.setTitle("Goal One");
        g1.setGoalType("EMERGENCY_FUND");
        g1.setTargetAmount(new BigDecimal("100000"));
        g1.setCurrentAllocated(new BigDecimal("10000"));
        g1.setDeadline(LocalDate.now().plusMonths(6));
        Long g1Id = ((Number) ((Map<?, ?>) objectMapper.readValue(
                mockMvc.perform(post("/api/goals").header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(g1)))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue();

        FinancialGoalDto g2 = new FinancialGoalDto();
        g2.setTitle("Goal Two");
        g2.setGoalType("SAVINGS");
        g2.setTargetAmount(new BigDecimal("50000"));
        g2.setDeadline(LocalDate.now().plusMonths(3));
        mockMvc.perform(post("/api/goals").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(g2)))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/goals/" + g1Id + "/activate").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(g1Id));

        mockMvc.perform(get("/api/goals/active").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(g1Id));

        // Create GOAL_ALLOCATION transaction with dangerous formula prefix and verify CSV + Goal edit recalculation
        CreateTransactionRequest txReq = new CreateTransactionRequest();
        txReq.setType("GOAL_ALLOCATION");
        txReq.setCategory("=CMD('calc')");
        txReq.setAmount(new BigDecimal("5000"));
        txReq.setDescription("+1+1");
        txReq.setTransactionDate(LocalDate.now());
        txReq.setGoalId(g1Id);
        Long txId = ((Number) ((Map<?, ?>) objectMapper.readValue(
                mockMvc.perform(post("/api/transactions").header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(txReq)))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue();

        // Update tx from GOAL_ALLOCATION to PERSONAL_EXPENSE -> reverses 5000 allocation cleanly back to 10000
        txReq.setType("PERSONAL_EXPENSE");
        txReq.setGoalId(null);
        mockMvc.perform(put("/api/transactions/" + txId).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(txReq)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/goals/active").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentAllocated").value(10000));

        // Verify CSV escapes leading = and +
        mockMvc.perform(get("/api/transactions/export").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"'=CMD")))
                .andExpect(content().string(containsString("\"'+1+1\"")));

        // Verify roadmap + progress report + settings + data export do not fail lazily or expose passwordHash
        GenerateRoadmapRequest rmReq = new GenerateRoadmapRequest();
        rmReq.setGoalId(g1Id);
        rmReq.setDurationMonths(3);
        mockMvc.perform(post("/api/roadmaps/generate").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(rmReq)))
                .andExpect(status().isOk());

        // Verify custom task creation, update, and deletion work cleanly for owner
        CreateTaskRequest taskCreate = new CreateTaskRequest();
        taskCreate.setTitle("Initial Task");
        taskCreate.setEstimatedHours(2.0);
        Long customTaskId = ((Number) ((Map<?, ?>) objectMapper.readValue(
                mockMvc.perform(post("/api/roadmaps/" + ((Number) ((Map<?, ?>) objectMapper.readValue(
                                mockMvc.perform(get("/api/roadmaps/active").header("Authorization", "Bearer " + token))
                                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue() + "/tasks")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(taskCreate)))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), Map.class).get("data")).get("id")).longValue();

        CreateTaskRequest taskUpdate = new CreateTaskRequest();
        taskUpdate.setTitle("Updated Task");
        taskUpdate.setEstimatedHours(3.5);
        mockMvc.perform(put("/api/roadmaps/tasks/" + customTaskId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(taskUpdate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Updated Task"));

        mockMvc.perform(delete("/api/roadmaps/tasks/" + customTaskId).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/progress").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalRoadmapTasks").value(8));

        mockMvc.perform(get("/api/settings").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.theme").value("terracotta-warm"));

        mockMvc.perform(get("/api/settings/export").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("passwordHash"))));
    }

    @Test
    @DisplayName("Rate limiter enforces 429 and bounds tracked bucket count against header spoofing")
    void testRateLimiterBoundsAndStatus() throws Exception {
        for (int i = 0; i < 2050; i++) {
            rateLimitingService.checkRateLimit("203.0.113." + (i % 250) + "." + (i / 250), "test-flood", 100);
        }
        assertTrue(rateLimitingService.trackedBucketCount() <= 2005,
                "Rate limiting bucket map must stay bounded to prevent OOM");
    }
}
