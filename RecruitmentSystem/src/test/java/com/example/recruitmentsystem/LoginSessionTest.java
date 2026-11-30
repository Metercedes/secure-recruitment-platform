package com.example.recruitmentsystem;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.application.name=login-session-test")
@AutoConfigureMockMvc
class LoginSessionTest {
    private static final String PASSWORD = "Example#Session2026";

    @Autowired
    private MockMvc mockMvc;

    @Test
    void browserCanObtainACsrfCookieAndStartAnAuthenticatedSession() throws Exception {
        var cookie = mockMvc.perform(get("/api/auth/csrf")).andExpect(status().isNoContent())
                .andReturn().getResponse().getCookie("XSRF-TOKEN");
        assertThat(cookie).isNotNull();
        var session = new MockHttpSession();
        var originalId = session.getId();
        mockMvc.perform(post("/api/auth/register").cookie(cookie).header("X-XSRF-TOKEN", cookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"username":"sessionuser","password":"%s","userType":"jobseeker"}""".formatted(PASSWORD)))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/auth/login").session(session).with(request -> {
                    request.setRequestedSessionId(originalId);
                    request.setRequestedSessionIdValid(true);
                    return request;
                }).cookie(cookie)
                        .header("X-XSRF-TOKEN", cookie.getValue()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"sessionuser","password":"%s"}""".formatted(PASSWORD)))
                .andExpect(status().isOk());
        assertThat(session.getId()).isNotEqualTo(originalId);
        mockMvc.perform(get("/api/auth/session").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("sessionuser"));
    }
}
