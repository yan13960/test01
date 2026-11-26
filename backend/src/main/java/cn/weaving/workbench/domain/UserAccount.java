package cn.weaving.workbench.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

@Entity
@Table(name = "users")
public class UserAccount implements UserDetails {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false, unique = true, length = 80) private String username;
    @Column(nullable = false, length = 80) private String name;
    @Column(name = "password_hash", nullable = false, length = 100) private String passwordHash;
    @Column(nullable = false, length = 20) private String role;
    @Column(nullable = false, length = 120) private String organization;
    @Column(nullable = false) private boolean active = true;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected UserAccount() { }

    public UserAccount(String id, String username, String name, String passwordHash, String role, String organization, boolean active, Instant createdAt) {
        this.id = id; this.username = username; this.name = name; this.passwordHash = passwordHash; this.role = role; this.organization = organization; this.active = active; this.createdAt = createdAt;
    }
    public String getId() { return id; }
    @Override public String getUsername() { return username; }
    public String getName() { return name; }
    @Override public String getPassword() { return passwordHash; }
    public String getRole() { return role; }
    public String getOrganization() { return organization; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public void setRole(String role) { this.role = role; }
    public void setActive(boolean active) { this.active = active; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return List.of(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase())); }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return true; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return active; }
}
