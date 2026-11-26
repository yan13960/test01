package cn.weaving.workbench.domain;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "work_items")
public class WorkItem {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false, length = 30) private String kind;
    @Column(nullable = false, length = 120) private String organization;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false) private JsonNode data;
    @Version @Column(nullable = false) private long version;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "created_by", nullable = false) private UserAccount createdBy;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "updated_by", nullable = false) private UserAccount updatedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected WorkItem() { }
    public WorkItem(String id, String kind, String organization, JsonNode data, UserAccount actor, Instant time) {
        this.id = id; this.kind = kind; this.organization = organization; this.data = data; this.createdBy = actor; this.updatedBy = actor; this.createdAt = time; this.updatedAt = time;
    }
    public String getId() { return id; }
    public String getKind() { return kind; }
    public String getOrganization() { return organization; }
    public JsonNode getData() { return data; }
    public long getVersion() { return version; }
    public UserAccount getCreatedBy() { return createdBy; }
    public UserAccount getUpdatedBy() { return updatedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void update(JsonNode data, UserAccount actor, Instant time) { this.data = data; this.updatedBy = actor; this.updatedAt = time; }
}
