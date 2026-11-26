package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.AuditEvent;
import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.repo.AuditRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
public class AuditService {
    private final AuditRepository repository;
    public AuditService(AuditRepository repository) { this.repository = repository; }

    public void record(UserAccount actor, String action, String kind, String id, Map<String, Object> details) {
        if (actor == null) return;
        repository.save(new AuditEvent(UUID.randomUUID().toString(), actor.getOrganization(), actor.getId(), actor.getName(), action, kind, id, details == null ? Map.of() : details, Instant.now()));
    }
}
