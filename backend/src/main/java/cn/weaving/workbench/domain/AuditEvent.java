package cn.weaving.workbench.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "audit_events")
public class AuditEvent {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false, length = 120) private String organization;
    @Column(name = "actor_id", nullable = false, length = 36) private String actorId;
    @Column(name = "actor_name", nullable = false, length = 80) private String actorName;
    @Column(nullable = false, length = 80) private String action;
    @Column(name = "entity_kind", length = 30) private String entityKind;
    @Column(name = "entity_id", length = 80) private String entityId;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private Map<String, Object> detail;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected AuditEvent() { }
    public AuditEvent(String id, String organization, String actorId, String actorName, String action, String entityKind, String entityId, Map<String, Object> detail, Instant createdAt) {
        this.id = id; this.organization = organization; this.actorId = actorId; this.actorName = actorName; this.action = action; this.entityKind = entityKind; this.entityId = entityId; this.detail = detail; this.createdAt = createdAt;
    }
    public String getId() { return id; }
    public String getOrganization() { return organization; }
    public String getActorName() { return actorName; }
    public String getAction() { return action; }
    public String getEntityKind() { return entityKind; }
    public String getEntityId() { return entityId; }
    public Map<String, Object> getDetail() { return detail; }
    public Instant getCreatedAt() { return createdAt; }
}
