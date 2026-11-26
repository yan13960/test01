package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.AuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditRepository extends JpaRepository<AuditEvent, String> {
    List<AuditEvent> findTop500ByOrganizationOrderByCreatedAtDesc(String organization);
}
