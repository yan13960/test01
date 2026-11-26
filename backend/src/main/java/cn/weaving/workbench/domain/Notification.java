package cn.weaving.workbench.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "notifications")
public class Notification {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false, length = 120) private String organization;
    @ManyToOne(optional = false) @JoinColumn(name = "user_id", nullable = false) private UserAccount user;
    @Column(nullable = false, length = 160) private String title;
    @Column(nullable = false, length = 2000) private String body;
    @Column(nullable = false) private boolean read;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected Notification() { }
    public Notification(String id, String organization, UserAccount user, String title, String body, Instant createdAt) {
        this.id = id; this.organization = organization; this.user = user; this.title = title; this.body = body; this.createdAt = createdAt;
    }
    public String getId() { return id; }
    public UserAccount getUser() { return user; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public boolean isRead() { return read; }
    public Instant getCreatedAt() { return createdAt; }
    public void markRead() { this.read = true; }
}
