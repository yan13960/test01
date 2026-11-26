package cn.weaving.workbench.web;

import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth) { this.auth = auth; }
    @GetMapping("/setup") public Map<String, Object> setup() { return auth.setupStatus(); }
    @PostMapping("/setup") @ResponseStatus(HttpStatus.CREATED) public Map<String, Object> initialize(@RequestBody Map<String, Object> body) { return auth.initialize(body); }
    @PostMapping("/auth/login") public Map<String, Object> login(@RequestBody Map<String, Object> body, HttpServletRequest request, HttpServletResponse response) { return auth.login(body, request.getRemoteAddr(), response); }
    @PostMapping("/auth/logout") public Map<String, Object> logout(@AuthenticationPrincipal UserAccount actor, HttpServletRequest request, HttpServletResponse response) { return auth.logout(actor, request, response); }
    @GetMapping("/auth/me") public Map<String, Object> me(@AuthenticationPrincipal UserAccount actor) { return Map.of("user", AuthService.publicUser(actor)); }
    @PostMapping("/auth/password") public Map<String, Object> password(@AuthenticationPrincipal UserAccount actor, @RequestBody Map<String, Object> body, HttpServletResponse response) { return auth.changePassword(actor, body, response); }
    @GetMapping("/health") public Map<String, Object> health() { return Map.of("status", "ok", "time", java.time.Instant.now().toString()); }
}
