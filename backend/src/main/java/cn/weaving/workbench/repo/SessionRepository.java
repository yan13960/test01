package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.LoginSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.Optional;

public interface SessionRepository extends JpaRepository<LoginSession, String> {
    Optional<LoginSession> findByTokenHashAndExpiresAtAfter(String tokenHash, Instant now);
    void deleteByUser_Id(String userId);
}
