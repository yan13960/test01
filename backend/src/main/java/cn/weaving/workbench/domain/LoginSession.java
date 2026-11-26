package cn.weaving.workbench.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "sessions")
public class LoginSession {
    @Id @Column(name = "token_hash", length = 64) private String tokenHash;
    @ManyToOne(optional = false) @JoinColumn(name = "user_id", nullable = false) private UserAccount user;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    protected LoginSession() { }
    public LoginSession(String tokenHash, UserAccount user, Instant expiresAt) { this.tokenHash = tokenHash; this.user = user; this.expiresAt = expiresAt; }
    public UserAccount getUser() { return user; }
    public Instant getExpiresAt() { return expiresAt; }
}
