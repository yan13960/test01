package cn.weaving.workbench.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.io.Serializable;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;

@Entity
@Table(name = "org_settings")
@IdClass(OrganizationSetting.Key.class)
public class OrganizationSetting {
    @Id @Column(nullable = false, length = 120) private String organization;
    @Id @Column(name = "setting_key", nullable = false, length = 60) private String settingKey;
    @JdbcTypeCode(SqlTypes.JSON) @Column(name = "setting_value", nullable = false) private Map<String, Object> value;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    protected OrganizationSetting() { }
    public OrganizationSetting(String organization, String settingKey, Map<String, Object> value, Instant updatedAt) { this.organization = organization; this.settingKey = settingKey; this.value = value; this.updatedAt = updatedAt; }
    public String getOrganization() { return organization; }
    public String getSettingKey() { return settingKey; }
    public Map<String, Object> getValue() { return value; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void update(Map<String, Object> value, Instant updatedAt) { this.value = value; this.updatedAt = updatedAt; }
    public static class Key implements Serializable {
        private String organization; private String settingKey;
        public Key() { }
        public Key(String organization, String settingKey) { this.organization = organization; this.settingKey = settingKey; }
        @Override public boolean equals(Object o) { if (this == o) return true; if (!(o instanceof Key key)) return false; return Objects.equals(organization, key.organization) && Objects.equals(settingKey, key.settingKey); }
        @Override public int hashCode() { return Objects.hash(organization, settingKey); }
    }
}
