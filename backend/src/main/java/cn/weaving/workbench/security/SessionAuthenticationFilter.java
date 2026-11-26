package cn.weaving.workbench.security;

import cn.weaving.workbench.domain.LoginSession;
import cn.weaving.workbench.repo.SessionRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;

public class SessionAuthenticationFilter extends OncePerRequestFilter {
    public static final String COOKIE_NAME = "wb_session";
    private final SessionRepository sessions;
    public SessionAuthenticationFilter(SessionRepository sessions) { this.sessions = sessions; }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null && request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) if (COOKIE_NAME.equals(cookie.getName()) && !cookie.getValue().isBlank()) {
                Optional<LoginSession> session = sessions.findByTokenHashAndExpiresAtAfter(sha256(cookie.getValue()), Instant.now());
                session.filter(value -> value.getUser().isActive()).ifPresent(value -> {
                    var authentication = new UsernamePasswordAuthenticationToken(value.getUser(), null, value.getUser().getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                });
                break;
            }
        }
        chain.doFilter(request, response);
    }

    public static String sha256(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception exception) { throw new IllegalStateException("SHA-256 is unavailable", exception); }
    }
}
