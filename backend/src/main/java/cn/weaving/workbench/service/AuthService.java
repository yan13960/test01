package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.LoginSession;
import cn.weaving.workbench.domain.OrganizationSetting;
import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.repo.SessionRepository;
import cn.weaving.workbench.repo.SettingRepository;
import cn.weaving.workbench.repo.UserRepository;
import cn.weaving.workbench.security.SessionAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {
    private static final Duration SESSION_LIFETIME = Duration.ofDays(7);
    private final UserRepository users;
    private final SessionRepository sessions;
    private final SettingRepository settings;
    private final PasswordEncoder passwords;
    private final AuditService audit;
    private final SecureRandom random = new SecureRandom();
    private final ConcurrentHashMap<String, LoginAttempt> attempts = new ConcurrentHashMap<>();
    @Value("${workbench.cookie-secure:false}") private boolean secureCookie;

    public AuthService(UserRepository users, SessionRepository sessions, SettingRepository settings, PasswordEncoder passwords, AuditService audit) {
        this.users = users; this.sessions = sessions; this.settings = settings; this.passwords = passwords; this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> setupStatus() { return Map.of("required", users.count() == 0); }

    @Transactional
    public Map<String, Object> initialize(Map<String, Object> body) {
        if (users.count() != 0) throw ApiException.conflict("管理员已初始化，请前往登录");
        String username = required(body, "username", "管理员账号", 80).toLowerCase();
        if (!username.matches("[a-z0-9._-]{3,80}")) throw ApiException.badRequest("管理员账号须为 3 至 80 位英文、数字或 ._- 符号");
        String name = required(body, "name", "姓名", 80);
        String organization = required(body, "organization", "组织名称", 120);
        String password = required(body, "password", "密码", 256);
        if (password.length() < 12) throw ApiException.badRequest("密码至少需要 12 个字符");
        if (users.count() != 0) throw ApiException.conflict("管理员已初始化，请前往登录");
        try {
            settings.saveAndFlush(new OrganizationSetting("__system__", "bootstrap", Map.of("initialized", true), Instant.now()));
        } catch (DataIntegrityViolationException exception) {
            throw ApiException.conflict("管理员已初始化，请前往登录");
        }
        UserAccount user = users.saveAndFlush(new UserAccount(UUID.randomUUID().toString(), username, name, passwords.encode(password), "admin", organization, true, Instant.now()));
        audit.record(user, "管理员初始化", "users", user.getId(), Map.of("username", username));
        return Map.of("user", publicUser(user));
    }

    @Transactional
    public Map<String, Object> login(Map<String, Object> body, String ip, HttpServletResponse response) {
        LoginAttempt attempt = attempts.compute(ip, (key, existing) -> {
            Instant now = Instant.now();
            return existing == null || existing.start.plus(Duration.ofMinutes(15)).isBefore(now) ? new LoginAttempt(1, now) : new LoginAttempt(existing.count + 1, existing.start);
        });
        if (attempt.count > 12) throw new ApiException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS, "登录尝试次数过多，请 15 分钟后重试");
        String username = String.valueOf(body.getOrDefault("username", "")).trim().toLowerCase();
        String password = String.valueOf(body.getOrDefault("password", ""));
        UserAccount user = users.findByUsernameIgnoreCase(username).orElse(null);
        if (user == null || !user.isActive() || !passwords.matches(password, user.getPassword())) {
            throw new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED, "账号或密码不正确");
        }
        attempts.remove(ip);
        byte[] raw = new byte[32]; random.nextBytes(raw); String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        sessions.save(new LoginSession(SessionAuthenticationFilter.sha256(token), user, Instant.now().plus(SESSION_LIFETIME)));
        audit.record(user, "登录", null, null, Map.of());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie(token, SESSION_LIFETIME).toString());
        return Map.of("user", publicUser(user));
    }

    @Transactional
    public Map<String, Object> logout(UserAccount user, HttpServletRequest request, HttpServletResponse response) {
        String token = cookieValue(request);
        if (token != null) sessions.deleteById(SessionAuthenticationFilter.sha256(token));
        audit.record(user, "登出", null, null, Map.of());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString());
        return Map.of("ok", true);
    }

    @Transactional
    public Map<String, Object> changePassword(UserAccount actor, Map<String, Object> body, HttpServletResponse response) {
        String current = String.valueOf(body.getOrDefault("currentPassword", ""));
        String next = String.valueOf(body.getOrDefault("password", ""));
        if (!passwords.matches(current, actor.getPassword())) throw new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED, "当前密码不正确");
        if (next.length() < 12) throw ApiException.badRequest("新密码至少需要 12 个字符");
        actor.setPasswordHash(passwords.encode(next)); users.save(actor); sessions.deleteByUser_Id(actor.getId());
        audit.record(actor, "修改登录密码", "users", actor.getId(), Map.of());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString());
        return Map.of("ok", true);
    }

    public static Map<String, Object> publicUser(UserAccount user) {
        return Map.of("id", user.getId(), "username", user.getUsername(), "name", user.getName(), "role", user.getRole(), "organization", user.getOrganization(), "active", user.isActive());
    }
    public static String required(Map<String, Object> body, String key, String label, int max) {
        String value = String.valueOf(body.getOrDefault(key, "")).trim();
        if (value.isEmpty()) throw ApiException.badRequest(label + "不能为空");
        if (value.length() > max) throw ApiException.badRequest(label + "不能超过" + max + "个字符");
        return value;
    }
    private ResponseCookie cookie(String value, Duration age) {
        return ResponseCookie.from(SessionAuthenticationFilter.COOKIE_NAME, value).httpOnly(true).secure(secureCookie).sameSite("Strict").path("/").maxAge(age).build();
    }
    private static String cookieValue(HttpServletRequest request) {
        if (request.getCookies() == null) return null;
        for (var cookie : request.getCookies()) if (SessionAuthenticationFilter.COOKIE_NAME.equals(cookie.getName())) return cookie.getValue();
        return null;
    }
    private record LoginAttempt(int count, Instant start) { }
}
